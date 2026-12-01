/**
 * The whole event, as plain synchronous functions over one in-memory State.
 *
 * The Durable Object holds a single State, runs one operation at a time,
 * then persists whatever the operation touched. No Cloudflare APIs here, so
 * every rule can be unit tested end to end.
 *
 * Every operation validates first and mutates after; the Durable Object
 * also snapshots State before each operation and restores it on error.
 */
import {
  BOX_KEYS,
  isLead,
  MAX_APPLICATIONS,
  MAX_SHORTLIST_PER_SLOT,
  PHASES,
  ROLE_KEYS,
  SLOT_KEYS,
  type BoxKey,
  type Phase,
  type RoleKey,
  type SlotKey,
} from "../lib/constants";
import { hashSeed, makeRng, shuffle } from "../lib/prng";
import { runRoleDraw, runTeamDraw, type RoleDrawResult, type TeamDrawResult } from "../lib/randomiser";
import { applicationsAreOpen, DEFAULT_SETTINGS, istDate, isoIst, ms, shortlistIsOpen } from "../lib/time";
import type { AppCounts, Application, Draw, Person, PersonPrivate, Problem, Settings, Shortlist, Slots, Startup } from "../lib/types";
import { isHttpsUrl, normEmail, normPhone, validateRegistration, type RegisterInput } from "../lib/validate";

// ---------------------------------------------------------------------------
// State

export type StoredDraw = Draw & { inputHash: string };

export interface State {
  settings: Settings;
  people: Record<string, Person>;
  priv: Record<string, PersonPrivate>;
  /** normalised email -> person id */
  emails: Record<string, string>;
  startups: Record<string, Startup>;
  apps: Record<string, Application>;
  draws: Record<string, StoredDraw>;
  problems: Record<string, Problem>;
}

export type Col = keyof State;
export const COLS: Col[] = ["settings", "people", "priv", "emails", "startups", "apps", "draws", "problems"];

export function emptyState(): State {
  return {
    settings: { ...DEFAULT_SETTINGS, updatedAt: "" },
    people: {},
    priv: {},
    emails: {},
    startups: {},
    apps: {},
    draws: {},
    problems: {},
  };
}

/** Records which documents an operation changed, as "col/id". */
export class Changes {
  keys = new Set<string>();
  touch(col: Col, id = "main") {
    this.keys.add(`${col}/${id}`);
  }
  get size() {
    return this.keys.size;
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const bad = (msg: string) => new HttpError(400, msg);

export interface Ctx {
  s: State;
  ch: Changes;
  now: number;
}

const iso = (now: number) => new Date(now).toISOString();

// ---------------------------------------------------------------------------
// Helpers

export const emptySlots = (): Slots => Object.fromEntries(SLOT_KEYS.map((k) => [k, null])) as Slots;
export const emptyShortlist = (): Shortlist => Object.fromEntries(SLOT_KEYS.map((k) => [k, []])) as unknown as Shortlist;
export const emptyCounts = (): AppCounts => Object.fromEntries(SLOT_KEYS.map((k) => [k, 0])) as unknown as AppCounts;
const emptyBoxes = () => Object.fromEntries(BOX_KEYS.map((k) => [k, ""])) as Record<BoxKey, string>;

let idCounter = 0;
export function newId(now: number) {
  // Time-ordered, unique within this process, unguessable enough for display ids.
  const rand = Math.floor(Math.random() * 0xffffff).toString(36);
  return `${now.toString(36)}${(idCounter++ % 1296).toString(36).padStart(2, "0")}${rand}`;
}

function setPerson(c: Ctx, p: Person) {
  c.s.people[p.id] = p;
  c.ch.touch("people", p.id);
}
function patchPerson(c: Ctx, id: string, patch: Partial<Person>) {
  const p = c.s.people[id];
  if (!p) return;
  setPerson(c, { ...p, ...patch });
}
function patchStartup(c: Ctx, id: string, patch: Partial<Startup>) {
  const s = c.s.startups[id];
  if (!s) return;
  c.s.startups[id] = { ...s, ...patch };
  c.ch.touch("startups", id);
}
function patchSettings(c: Ctx, patch: Partial<Settings>) {
  c.s.settings = { ...c.s.settings, ...patch, updatedAt: iso(c.now) };
  c.ch.touch("settings");
}
function delDoc(c: Ctx, col: Exclude<Col, "settings">, id: string) {
  delete (c.s[col] as Record<string, unknown>)[id];
  c.ch.touch(col, id);
}

export function sortedStartups(s: State) {
  return Object.values(s.startups).sort((a, b) => (a.id < b.id ? -1 : 1));
}

// ---------------------------------------------------------------------------
// Problems / setup

export function seedProblems(c: Ctx, problems: Problem[]) {
  for (const p of problems) {
    c.s.problems[p.key] = p;
    c.ch.touch("problems", p.key);
  }
}

// ---------------------------------------------------------------------------
// Registration & login

function newPersonDoc(i: Omit<RegisterInput, "email" | "phone">, id: string, now: number, extra: Partial<Person> = {}): Person {
  return {
    id,
    name: i.name.trim(),
    department: i.department.trim(),
    year: i.year.trim(),
    choices: i.choices,
    skills: i.skills.trim(),
    link: (i.link ?? "").trim(),
    consent: !!i.consent,
    assignedRole: null,
    startupId: null,
    slot: null,
    present: false,
    checkedInAt: null,
    isFreeAgent: false,
    walkIn: false,
    createdAt: iso(now),
    ...extra,
  };
}

export function registerPerson(c: Ctx, i: RegisterInput, extra: Partial<Person> = {}): string {
  const errors = validateRegistration(i);
  if (Object.keys(errors).length) throw Object.assign(bad("Please fix the highlighted fields."), { errors });
  const email = normEmail(i.email);
  if (c.s.emails[email]) throw new HttpError(409, "This email is already registered. Log in instead.");
  const id = newId(c.now);
  setPerson(c, newPersonDoc(i, id, c.now, extra));
  c.s.priv[id] = { email, phone: normPhone(i.phone) };
  c.ch.touch("priv", id);
  c.s.emails[email] = id;
  c.ch.touch("emails", email);
  return id;
}

/** Returns the person id, or throws. Checks the person in on event day. */
export function login(c: Ctx, emailRaw: string, last4: string): string {
  const fail = new HttpError(401, "That email and phone don't match a registration.");
  const pid = c.s.emails[normEmail(emailRaw)];
  const priv = pid ? c.s.priv[pid] : undefined;
  const person = pid ? c.s.people[pid] : undefined;
  if (!pid || !priv || !person || priv.phone.slice(-4) !== last4.replace(/\D/g, "")) throw fail;
  if (istDate(new Date(c.now)) === c.s.settings.eventDate && !person.checkedInAt) {
    patchPerson(c, pid, { present: true, checkedInAt: iso(c.now) });
  }
  return pid;
}

// ---------------------------------------------------------------------------
// Applications & shortlists

export function apply(c: Ctx, pid: string, startupId: string, slot: SlotKey) {
  if (!(SLOT_KEYS as readonly string[]).includes(slot)) throw bad("Unknown slot.");
  if (!applicationsAreOpen(c.s.settings, c.now)) throw bad("Applications are closed.");
  const p = c.s.people[pid];
  if (!p) throw new HttpError(401, "Please log in again.");
  const s = c.s.startups[startupId];
  if (!s || s.dissolved) throw bad("That startup doesn't exist.");
  if (!isLead(p.assignedRole)) throw bad("Only leads apply to startups.");
  if (p.startupId) throw bad("You're already in a team.");
  if (slot !== "flex" && slot !== p.assignedRole) throw bad("You can apply for your own role or the flex slot.");
  const active = Object.values(c.s.apps).filter((a) => a.personId === pid && a.status !== "withdrawn");
  if (active.some((a) => a.startupId === startupId)) throw bad("You've already applied to this startup.");
  if (active.length >= MAX_APPLICATIONS) throw bad(`You can apply to at most ${MAX_APPLICATIONS} startups. Withdraw one first.`);

  const id = `${pid}_${startupId}`;
  c.s.apps[id] = { id, personId: pid, startupId, slot, status: "applied", createdAt: iso(c.now) };
  c.ch.touch("apps", id);
  patchStartup(c, startupId, { appCounts: { ...s.appCounts, [slot]: s.appCounts[slot] + 1 } });
}

export function withdraw(c: Ctx, pid: string, startupId: string) {
  if (!applicationsAreOpen(c.s.settings, c.now)) throw bad("Applications are closed, so you can't withdraw now.");
  const app = c.s.apps[`${pid}_${startupId}`];
  if (!app || app.status === "withdrawn") throw bad("No active application to withdraw.");
  const s = c.s.startups[startupId];
  c.s.apps[app.id] = { ...app, status: "withdrawn" };
  c.ch.touch("apps", app.id);
  if (s) {
    patchStartup(c, startupId, {
      appCounts: { ...s.appCounts, [app.slot]: Math.max(0, s.appCounts[app.slot] - 1) },
      shortlist: { ...s.shortlist, [app.slot]: s.shortlist[app.slot].filter((x) => x !== pid) },
    });
  }
}

export function canRunStartup(pid: string, s: Startup) {
  return s.founderId === pid || s.coFounderIds.includes(pid);
}

export function setShortlist(c: Ctx, actor: string | null, applicationId: string, on: boolean) {
  const asAdmin = actor === null;
  if (!asAdmin && !shortlistIsOpen(c.s.settings, c.now)) throw bad("Shortlists are locked.");
  const app = c.s.apps[applicationId];
  if (!app || app.status === "withdrawn") throw bad("That application was withdrawn.");
  const s = c.s.startups[app.startupId];
  if (!s) throw bad("Startup not found.");
  if (!asAdmin && !canRunStartup(actor!, s)) throw new HttpError(403, "Only this startup's founders can shortlist.");
  const list = s.shortlist[app.slot];
  let next: string[];
  if (on) {
    if (list.includes(app.personId)) return;
    if (list.length >= MAX_SHORTLIST_PER_SLOT) throw bad(`You can shortlist at most ${MAX_SHORTLIST_PER_SLOT} people for this slot.`);
    next = [...list, app.personId];
  } else {
    if (!list.includes(app.personId)) return;
    next = list.filter((x) => x !== app.personId);
  }
  patchStartup(c, s.id, { shortlist: { ...s.shortlist, [app.slot]: next } });
  c.s.apps[app.id] = { ...app, status: on ? "shortlisted" : "applied" };
  c.ch.touch("apps", app.id);
}

// ---------------------------------------------------------------------------
// Team boxes

export type TeamField = BoxKey | "teamName" | "pptLink";

export function saveTeamField(c: Ctx, pid: string, field: TeamField, valueRaw: unknown) {
  const person = c.s.people[pid];
  if (!person?.startupId) throw new HttpError(403, "You're not in a team yet.");
  if (!["teams", "discussion", "presentations"].includes(c.s.settings.phase)) throw bad("Team boxes open once teams are formed.");
  const s = c.s.startups[person.startupId];
  if (!s) throw new HttpError(403, "Your team was not found.");
  const value = String(valueRaw ?? "");
  if ((BOX_KEYS as string[]).includes(field)) {
    patchStartup(c, s.id, { boxes: { ...s.boxes, [field]: value.slice(0, 3000) } });
  } else if (field === "teamName") {
    patchStartup(c, s.id, { teamName: value.trim().slice(0, 60) });
  } else if (field === "pptLink") {
    const v = value.trim();
    if (v && !isHttpsUrl(v)) throw bad("The PPT link must start with https://");
    patchStartup(c, s.id, { pptLink: v.slice(0, 500) });
  } else throw bad("Unknown field.");
}

// ---------------------------------------------------------------------------
// Moving people (admin)

export type Position = "founder" | "cofounder" | SlotKey;

export interface MoveInput {
  personId: string;
  /** null = take them out of any team. */
  startupId: string | null;
  position?: Position;
  /** Role to give. Forced for founder/co-founder and non-flex slots. */
  role?: RoleKey | null;
}

/**
 * Puts a person in a startup position (or takes them out), keeping the person
 * and every startup consistent. A displaced occupant is unplaced and returned.
 */
export function movePerson(c: Ctx, m: MoveInput): { bumped: string | null } {
  const person = c.s.people[m.personId];
  if (!person) throw bad("Person not found.");
  let role: RoleKey | null = m.role === undefined ? person.assignedRole : m.role;
  if (role !== null && !(ROLE_KEYS as readonly string[]).includes(role)) throw bad("Unknown role.");

  // Validate the target before touching anything.
  let target: Startup | undefined;
  if (m.startupId) {
    target = c.s.startups[m.startupId];
    if (!target) throw bad("Startup not found.");
    if (target.dissolved) throw bad("That startup was dissolved. Restore it first.");
    if (!m.position) throw bad("Choose a position in the team.");
    if (!["founder", "cofounder", ...SLOT_KEYS].includes(m.position)) throw bad("Unknown position.");
    if (m.position === "flex" && !isLead(role)) throw bad("Pick which lead role this person plays in the flex slot.");
  }

  // Take them out of wherever they are.
  for (const s of Object.values(c.s.startups)) {
    const slots = { ...s.slots };
    let changed = false;
    for (const k of SLOT_KEYS)
      if (slots[k] === person.id) {
        slots[k] = null;
        changed = true;
      }
    const founderId = s.founderId === person.id ? null : s.founderId;
    const coFounderIds = s.coFounderIds.filter((x) => x !== person.id);
    if (changed || founderId !== s.founderId || coFounderIds.length !== s.coFounderIds.length) {
      patchStartup(c, s.id, { slots, founderId, coFounderIds });
    }
  }

  let slot: SlotKey | null = null;
  let bumped: string | null = null;
  if (target && m.position) {
    const t = c.s.startups[target.id]; // re-read after removal
    const pos = m.position;
    if (pos === "founder") {
      bumped = t.founderId;
      patchStartup(c, t.id, { founderId: person.id });
      role = "founder";
    } else if (pos === "cofounder") {
      patchStartup(c, t.id, { coFounderIds: [...t.coFounderIds, person.id] });
      role = "cofounder";
    } else {
      bumped = t.slots[pos];
      patchStartup(c, t.id, { slots: { ...t.slots, [pos]: person.id } });
      slot = pos;
      if (pos !== "flex") role = pos;
    }
  }

  const teamsLocked = c.s.settings.teamsLocked;
  patchPerson(c, person.id, {
    assignedRole: role,
    startupId: target?.id ?? null,
    slot,
    isFreeAgent: !target && teamsLocked && person.present,
  });
  if (bumped && bumped !== person.id) {
    patchPerson(c, bumped, { startupId: null, slot: null, isFreeAgent: teamsLocked });
  } else bumped = null;
  return { bumped };
}

export function deletePerson(c: Ctx, personId: string) {
  if (!c.s.people[personId]) throw bad("Person not found.");
  movePerson(c, { personId, startupId: null });
  const apps = Object.values(c.s.apps).filter((a) => a.personId === personId);
  for (const a of apps) {
    const s = c.s.startups[a.startupId];
    if (s && a.status !== "withdrawn") {
      patchStartup(c, s.id, {
        appCounts: { ...s.appCounts, [a.slot]: Math.max(0, s.appCounts[a.slot] - 1) },
        shortlist: { ...s.shortlist, [a.slot]: s.shortlist[a.slot].filter((x) => x !== personId) },
      });
    }
    delDoc(c, "apps", a.id);
  }
  const priv = c.s.priv[personId];
  if (priv && c.s.emails[priv.email] === personId) delDoc(c, "emails", priv.email);
  delDoc(c, "priv", personId);
  delDoc(c, "people", personId);
}

export function updatePerson(c: Ctx, personId: string, patch: Partial<Person & PersonPrivate>) {
  const person = c.s.people[personId];
  if (!person) throw bad("Person not found.");
  const pub: Partial<Person> = {};
  if (patch.name !== undefined) {
    const n = String(patch.name).trim();
    if (n.length < 2 || n.length > 80) throw bad("Name must be 2 to 80 characters.");
    pub.name = n;
  }
  if (patch.department !== undefined) pub.department = String(patch.department).trim().slice(0, 80);
  if (patch.year !== undefined) pub.year = String(patch.year).trim().slice(0, 30);
  if (patch.skills !== undefined) pub.skills = String(patch.skills).trim().slice(0, 80);
  if (patch.link !== undefined) {
    const l = String(patch.link).trim();
    if (l && !isHttpsUrl(l)) throw bad("Link must start with https://");
    pub.link = l;
  }
  if (patch.choices !== undefined) {
    const ch = patch.choices;
    if (!Array.isArray(ch) || ch.length !== 3 || ch.some((x) => !(ROLE_KEYS as readonly string[]).includes(x))) throw bad("Pick three role choices.");
    pub.choices = ch;
  }
  if (patch.present !== undefined) {
    pub.present = !!patch.present;
    if (pub.present) pub.checkedInAt = person.checkedInAt ?? iso(c.now);
  }
  if (patch.assignedRole !== undefined && patch.assignedRole !== null && !(ROLE_KEYS as readonly string[]).includes(patch.assignedRole)) {
    throw bad("Unknown role.");
  }

  const priv = c.s.priv[personId] ?? { email: "", phone: "" };
  const nextPriv = { ...priv };
  if (patch.phone !== undefined) {
    const phone = normPhone(String(patch.phone));
    if (!/^\d{10}$/.test(phone)) throw bad("Phone must be 10 digits.");
    nextPriv.phone = phone;
  }
  if (patch.email !== undefined) {
    const email = normEmail(String(patch.email));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw bad("Enter a valid email.");
    if (email !== priv.email) {
      if (c.s.emails[email]) throw new HttpError(409, "Another person already uses that email.");
      nextPriv.email = email;
    }
  }

  // All validated; apply.
  if (Object.keys(pub).length) patchPerson(c, personId, pub);
  if (nextPriv.email !== priv.email) {
    if (priv.email && c.s.emails[priv.email] === personId) delDoc(c, "emails", priv.email);
    c.s.emails[nextPriv.email] = personId;
    c.ch.touch("emails", nextPriv.email);
  }
  if (nextPriv.email !== priv.email || nextPriv.phone !== priv.phone) {
    c.s.priv[personId] = nextPriv;
    c.ch.touch("priv", personId);
  }
  if (patch.assignedRole !== undefined && patch.assignedRole !== person.assignedRole) {
    const role = patch.assignedRole;
    const cur = c.s.people[personId];
    // A lead playing the flex slot keeps the seat when switching to another lead role.
    if (cur.startupId && cur.slot === "flex" && isLead(role)) patchPerson(c, personId, { assignedRole: role });
    else movePerson(c, { personId, startupId: null, role });
  }
}

/** A founder didn't turn up: dissolve and turn everyone into free agents. */
export function dissolveStartup(c: Ctx, startupId: string) {
  const s = c.s.startups[startupId];
  if (!s) throw bad("Startup not found.");
  const members = [s.founderId, ...s.coFounderIds, ...SLOT_KEYS.map((k) => s.slots[k])].filter(Boolean) as string[];
  for (const id of members) patchPerson(c, id, { startupId: null, slot: null, isFreeAgent: true });
  patchStartup(c, startupId, { dissolved: true, founderId: null, coFounderIds: [], slots: emptySlots() });
}

export function restoreStartup(c: Ctx, startupId: string) {
  if (!c.s.startups[startupId]) throw bad("Startup not found.");
  patchStartup(c, startupId, { dissolved: false });
}

// ---------------------------------------------------------------------------
// Draws

function fingerprint(x: unknown) {
  return hashSeed(JSON.stringify(x)).toString(36);
}

function roleDrawInput(s: State) {
  return {
    people: Object.values(s.people)
      .map((p) => ({ id: p.id, choices: p.choices }))
      .sort((a, b) => (a.id < b.id ? -1 : 1)),
    problems: Object.values(s.problems).sort((a, b) => (a.key < b.key ? -1 : 1)),
    startups: s.settings.startups,
    coFounderSeats: s.settings.coFounderSeats,
  };
}

function saveDraw(c: Ctx, type: "roles" | "teams", seed: string, inputHash: string, result: unknown) {
  // Keep only the latest unconfirmed preview of each type, so storage stays small.
  for (const d of Object.values(c.s.draws)) if (d.type === type && !d.confirmedAt) delDoc(c, "draws", d.id);
  const id = `${type}-${c.now.toString(36)}`;
  c.s.draws[id] = { id, type, seed, createdAt: iso(c.now), confirmedAt: null, inputHash, result };
  c.ch.touch("draws", id);
  return id;
}

export function previewRoleDraw(c: Ctx, seed: string) {
  if (c.s.settings.rolesLocked) throw bad("The role draw is already confirmed and locked.");
  const input = roleDrawInput(c.s);
  if (!input.problems.length) throw bad("No startup problems loaded.");
  if (input.people.length < 2) throw bad("Not enough registrations to run the draw.");
  const result = runRoleDraw({ ...input, seed });
  const id = saveDraw(c, "roles", seed, fingerprint(input), result);
  return { id, result };
}

export function confirmRoleDraw(c: Ctx, drawId: string) {
  const draw = c.s.draws[drawId];
  if (!draw || draw.type !== "roles") throw bad("Draw not found. Run the preview again.");
  if (c.s.settings.rolesLocked) throw bad("The role draw is already confirmed.");
  if (fingerprint(roleDrawInput(c.s)) !== draw.inputHash) {
    throw bad("Registrations or settings changed since this preview. Run the preview again.");
  }
  const r = draw.result as RoleDrawResult;
  const teamIds = new Set(r.teams.map((t) => t.id));
  const placeOf = new Map<string, string>();
  for (const t of r.teams) for (const id of [t.founderId, ...t.coFounderIds]) placeOf.set(id, t.id);

  for (const sid of Object.keys(c.s.startups)) if (!teamIds.has(sid)) delDoc(c, "startups", sid);
  for (const a of Object.values(c.s.apps)) delDoc(c, "apps", a.id);
  r.teams.forEach((t, i) => {
    const p = c.s.problems[t.problemKey];
    c.s.startups[t.id] = {
      id: t.id,
      problemKey: p.key,
      title: p.title,
      problem: p.problem,
      hint: p.hint,
      example: p.example,
      founderId: t.founderId,
      coFounderIds: t.coFounderIds,
      slots: emptySlots(),
      shortlist: emptyShortlist(),
      appCounts: emptyCounts(),
      teamName: "",
      boxes: emptyBoxes(),
      pptLink: "",
      presentOrder: i + 1,
      dissolved: false,
    };
    c.ch.touch("startups", t.id);
  });
  for (const [pid, role] of Object.entries(r.assignments)) {
    patchPerson(c, pid, { assignedRole: role, startupId: placeOf.get(pid) ?? null, slot: null, isFreeAgent: false });
  }
  c.s.draws[drawId] = { ...draw, confirmedAt: iso(c.now) };
  c.ch.touch("draws", drawId);
  patchSettings(c, { rolesLocked: true, rolesDrawId: drawId, phase: "roles_out", registrationOpen: false });
}

function teamDrawInput(s: State) {
  return {
    people: Object.values(s.people)
      .map((p) => ({ id: p.id, assignedRole: p.assignedRole, startupId: p.startupId, present: !!p.present }))
      .sort((a, b) => (a.id < b.id ? -1 : 1)),
    startups: sortedStartups(s).map((x) => ({
      id: x.id,
      founderId: x.founderId,
      coFounderIds: x.coFounderIds,
      slots: x.slots,
      shortlist: x.shortlist,
      dissolved: x.dissolved,
    })),
  };
}

export function previewTeamDraw(c: Ctx, seed: string) {
  if (!c.s.settings.rolesLocked) throw bad("Run and confirm the role draw first.");
  if (c.s.settings.teamsLocked) throw bad("The team draw is already confirmed and locked.");
  const input = teamDrawInput(c.s);
  const result = runTeamDraw({ ...input, seed });
  const id = saveDraw(c, "teams", seed, fingerprint(input), result);
  return { id, result };
}

export function confirmTeamDraw(c: Ctx, drawId: string) {
  const draw = c.s.draws[drawId];
  if (!draw || draw.type !== "teams") throw bad("Draw not found. Run the preview again.");
  if (c.s.settings.teamsLocked) throw bad("The team draw is already confirmed.");
  if (fingerprint(teamDrawInput(c.s)) !== draw.inputHash) {
    throw bad("Shortlists, attendance or teams changed since this preview. Run the preview again.");
  }
  const r = draw.result as TeamDrawResult;
  const placedAt = new Map(r.placements.map((p) => [p.personId, p]));
  for (const p of r.placements) {
    const s = c.s.startups[p.startupId];
    patchStartup(c, p.startupId, { slots: { ...s.slots, [p.slot]: p.personId } });
    patchPerson(c, p.personId, { startupId: p.startupId, slot: p.slot, isFreeAgent: false });
  }
  for (const id of r.freeAgents) patchPerson(c, id, { isFreeAgent: true });
  for (const a of Object.values(c.s.apps)) {
    if (a.status === "withdrawn") continue;
    const pl = placedAt.get(a.personId);
    c.s.apps[a.id] = { ...a, status: pl && pl.startupId === a.startupId ? "placed" : "not_placed" };
    c.ch.touch("apps", a.id);
  }
  c.s.draws[drawId] = { ...draw, confirmedAt: iso(c.now) };
  c.ch.touch("draws", drawId);
  patchSettings(c, { teamsLocked: true, teamsDrawId: drawId, phase: "teams" });
}

/** Undo the team draw: clears lead slots and free agents, keeps founders and shortlists. */
export function resetTeamDraw(c: Ctx) {
  for (const s of Object.values(c.s.startups)) patchStartup(c, s.id, { slots: emptySlots() });
  for (const p of Object.values(c.s.people)) {
    if (p.slot || p.isFreeAgent || (isLead(p.assignedRole) && p.startupId)) {
      patchPerson(c, p.id, { startupId: null, slot: null, isFreeAgent: false });
    }
  }
  for (const a of Object.values(c.s.apps)) {
    if (a.status !== "placed" && a.status !== "not_placed") continue;
    const s = c.s.startups[a.startupId];
    c.s.apps[a.id] = { ...a, status: s?.shortlist[a.slot]?.includes(a.personId) ? "shortlisted" : "applied" };
    c.ch.touch("apps", a.id);
  }
  patchSettings(c, { teamsLocked: false, teamsDrawId: null, phase: "shortlisting" });
}

/** Undo the role draw entirely: deletes startups and applications, clears roles. */
export function resetRoleDraw(c: Ctx) {
  for (const id of Object.keys(c.s.startups)) delDoc(c, "startups", id);
  for (const id of Object.keys(c.s.apps)) delDoc(c, "apps", id);
  for (const p of Object.values(c.s.people)) patchPerson(c, p.id, { assignedRole: null, startupId: null, slot: null, isFreeAgent: false });
  patchSettings(c, { rolesLocked: false, rolesDrawId: null, teamsLocked: false, teamsDrawId: null, phase: "registration", registrationOpen: true });
}

// ---------------------------------------------------------------------------
// Settings

const TIME_FIELDS = ["registrationClosesAt", "countdownTarget", "applicationsCloseAt", "shortlistLockAt", "pptDeadline"] as const;

export function updateSettings(c: Ctx, patch: Partial<Settings>) {
  const out: Partial<Settings> = {};
  if (patch.phase !== undefined) {
    if (!(PHASES as readonly string[]).includes(patch.phase)) throw bad("Unknown phase.");
    out.phase = patch.phase;
  }
  for (const k of TIME_FIELDS) {
    if (patch[k] !== undefined) {
      if (isNaN(new Date(patch[k] as string).getTime())) throw bad(`Invalid time for ${k}.`);
      out[k] = patch[k];
    }
  }
  if (patch.startups !== undefined) {
    const n = Math.floor(Number(patch.startups));
    if (!(n >= 1 && n <= 12)) throw bad("Startups must be between 1 and 12.");
    out.startups = n;
  }
  if (patch.coFounderSeats !== undefined) {
    const n = Math.floor(Number(patch.coFounderSeats));
    if (!(n >= 1 && n <= 24)) throw bad("Co-founder seats must be between 1 and 24.");
    out.coFounderSeats = n;
  }
  if (patch.registrationOpen !== undefined) out.registrationOpen = !!patch.registrationOpen;
  if (patch.eventDate !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(patch.eventDate))) throw bad("Event date must be YYYY-MM-DD.");
    out.eventDate = patch.eventDate;
  }
  if (patch.presentIndex !== undefined) out.presentIndex = Math.max(0, Math.floor(Number(patch.presentIndex)) || 0);
  if (patch.announcement !== undefined) out.announcement = String(patch.announcement).slice(0, 280);
  if (!Object.keys(out).length) return;
  patchSettings(c, out);
}

export function setPresentOrder(c: Ctx, ids: string[]) {
  ids.forEach((id, i) => {
    if (c.s.startups[id] && c.s.startups[id].presentOrder !== i + 1) patchStartup(c, id, { presentOrder: i + 1 });
  });
}

export function shufflePresentOrder(c: Ctx, seed: string) {
  const live = sortedStartups(c.s).filter((x) => !x.dissolved);
  setPresentOrder(c, shuffle(live, makeRng(`present:${seed}`)).map((x) => x.id));
  patchSettings(c, { presentIndex: 0 });
}

// ---------------------------------------------------------------------------
// One-click admin actions

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ActionBody = { action: string } & Record<string, any>;

export function adminAction(c: Ctx, b: ActionBody): unknown {
  const s = c.s.settings;
  const shift = (field: (typeof TIME_FIELDS)[number], minutes: number) => {
    const base = Math.max(c.now, ms(s[field]));
    updateSettings(c, { [field]: isoIst(base + minutes * 60_000) });
  };

  switch (b.action) {
    case "settings":
      updateSettings(c, b.patch ?? {});
      break;
    case "setPhase": {
      if (!(PHASES as readonly string[]).includes(b.phase)) throw bad("Unknown phase.");
      const patch: Partial<Settings> = { phase: b.phase as Phase };
      // Opening a phase whose deadline already passed would close it instantly; push it out.
      if (b.phase === "applications" && ms(s.applicationsCloseAt) <= c.now) patch.applicationsCloseAt = isoIst(c.now + 40 * 60_000);
      if ((b.phase === "applications" || b.phase === "shortlisting") && ms(s.shortlistLockAt) <= c.now) {
        patch.shortlistLockAt = isoIst(Math.max(c.now, ms(patch.applicationsCloseAt ?? s.applicationsCloseAt)) + 15 * 60_000);
      }
      updateSettings(c, patch);
      break;
    }
    case "nextPhase":
    case "prevPhase": {
      const i = PHASES.indexOf(s.phase);
      const j = Math.min(PHASES.length - 1, Math.max(0, i + (b.action === "nextPhase" ? 1 : -1)));
      return adminAction(c, { action: "setPhase", phase: PHASES[j] });
    }
    case "extend":
      if (!["applicationsCloseAt", "shortlistLockAt", "registrationClosesAt", "pptDeadline"].includes(b.field)) throw bad("Unknown deadline.");
      shift(b.field, Number(b.minutes) || 5);
      break;
    case "closeNow":
      if (!["applicationsCloseAt", "shortlistLockAt", "registrationClosesAt"].includes(b.field)) throw bad("Unknown deadline.");
      updateSettings(c, { [b.field]: isoIst(c.now) });
      if (b.field === "applicationsCloseAt" && s.phase === "applications") updateSettings(c, { phase: "shortlisting" });
      break;
    case "toggleRegistration":
      updateSettings(c, { registrationOpen: !s.registrationOpen });
      break;

    case "previewRoles":
      return previewRoleDraw(c, String(b.seed || "").trim() || "seed");
    case "confirmRoles":
      confirmRoleDraw(c, String(b.drawId));
      break;
    case "resetRoles":
      if (b.confirm !== "RESET") throw bad("Type RESET to confirm.");
      resetRoleDraw(c);
      break;
    case "previewTeams":
      return previewTeamDraw(c, String(b.seed || "").trim() || "seed");
    case "confirmTeams":
      confirmTeamDraw(c, String(b.drawId));
      break;
    case "resetTeams":
      if (b.confirm !== "RESET") throw bad("Type RESET to confirm.");
      resetTeamDraw(c);
      break;

    case "move":
      return movePerson(c, { personId: String(b.personId), startupId: b.startupId ? String(b.startupId) : null, position: b.position, role: b.role });
    case "shortlist":
      setShortlist(c, null, String(b.applicationId), !!b.on);
      break;
    case "dissolve":
      dissolveStartup(c, String(b.startupId));
      break;
    case "restore":
      restoreStartup(c, String(b.startupId));
      break;

    case "presentGo":
      updateSettings(c, { presentIndex: Number(b.index) || 0 });
      break;
    case "presentStep":
      updateSettings(c, { presentIndex: Math.max(0, s.presentIndex + (Number(b.delta) || 0)) });
      break;
    case "shuffleOrder":
      shufflePresentOrder(c, String(b.seed || c.now));
      break;
    case "setOrder":
      if (!Array.isArray(b.ids)) throw bad("Missing order.");
      setPresentOrder(c, b.ids.map(String));
      break;

    case "bulkPeople":
      return bulkPeople(c, b.ids, String(b.op), b.role);
    case "editStartup":
      editStartup(c, String(b.startupId), b.patch ?? {});
      break;
    case "editProblem":
      editProblem(c, String(b.key), b.patch ?? {});
      break;
    case "addProblem":
      return { ok: true, key: addProblem(c, b.problem ?? {}) };
    case "deleteProblem":
      deleteProblem(c, String(b.key));
      break;
    case "wipeRegistrations":
      if (b.confirm !== "DELETE") throw bad("Type DELETE to confirm.");
      wipeRegistrations(c);
      break;

    default:
      throw bad(`Unknown action ${b.action}`);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Admin: bulk edits and content

/** One action on many people at once. All ids are checked before anything changes. */
export function bulkPeople(c: Ctx, idsRaw: unknown, op: string, role?: unknown) {
  const ids = Array.isArray(idsRaw) ? [...new Set(idsRaw.map(String))] : [];
  if (!ids.length) throw bad("Pick at least one person.");
  if (ids.some((id) => !c.s.people[id])) throw bad("Someone in that list no longer exists. Refresh and try again.");
  if (op === "role" && role !== null && role !== "" && !(ROLE_KEYS as readonly string[]).includes(String(role))) throw bad("Unknown role.");
  for (const id of ids) {
    if (op === "delete") deletePerson(c, id);
    else if (op === "present" || op === "absent") updatePerson(c, id, { present: op === "present" });
    else if (op === "role") updatePerson(c, id, { assignedRole: role ? (String(role) as RoleKey) : null });
    else throw bad("Unknown bulk action.");
  }
  return { ok: true, count: ids.length };
}

type ContentPatch = Partial<Pick<Problem, "title" | "problem" | "hint" | "example">>;

function cleanContent(p: ContentPatch, requireAll: boolean): ContentPatch {
  const out: ContentPatch = {};
  const field = (k: keyof ContentPatch, min: number, max: number, label: string) => {
    const v = p[k];
    if (v === undefined) {
      if (requireAll) throw bad(`${label} is required.`);
      return;
    }
    const t = String(v).trim();
    if (t.length < min || t.length > max) throw bad(`${label} must be ${min} to ${max} characters.`);
    out[k] = t;
  };
  field("title", 2, 40, "Title");
  field("problem", 5, 300, "Problem");
  field("hint", 0, 300, "Hint");
  field("example", 0, 60, "Example");
  return out;
}

export function editStartup(c: Ctx, startupId: string, patch: ContentPatch & { teamName?: string; pptLink?: string }) {
  const s = c.s.startups[startupId];
  if (!s) throw bad("Startup not found.");
  const out: Partial<Startup> = cleanContent(patch, false);
  if (patch.teamName !== undefined) out.teamName = String(patch.teamName).trim().slice(0, 60);
  if (patch.pptLink !== undefined) {
    const l = String(patch.pptLink).trim();
    if (l && !isHttpsUrl(l)) throw bad("PPT link must start with https://");
    out.pptLink = l.slice(0, 500);
  }
  patchStartup(c, startupId, out);
}

/** Edits a problem, and the startup running it (if the draw already happened). */
export function editProblem(c: Ctx, key: string, patch: ContentPatch) {
  const p = c.s.problems[key];
  if (!p) throw bad("Problem not found.");
  const out = cleanContent(patch, false);
  c.s.problems[key] = { ...p, ...out };
  c.ch.touch("problems", key);
  for (const s of Object.values(c.s.startups)) if (s.problemKey === key) patchStartup(c, s.id, out);
}

export function addProblem(c: Ctx, patch: ContentPatch) {
  const out = cleanContent(patch, true) as Required<ContentPatch>;
  const base = out.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "problem";
  let key = base;
  for (let i = 2; c.s.problems[key]; i++) key = `${base}-${i}`;
  c.s.problems[key] = { key, ...out };
  c.ch.touch("problems", key);
  return key;
}

export function deleteProblem(c: Ctx, key: string) {
  if (!c.s.problems[key]) throw bad("Problem not found.");
  if (Object.values(c.s.startups).some((s) => s.problemKey === key && !s.dissolved)) throw bad("A startup is running this problem. Dissolve it first.");
  delDoc(c, "problems", key);
}

/** Deletes every registration, application, startup and draw. Keeps problems and timings. */
export function wipeRegistrations(c: Ctx) {
  for (const col of ["people", "priv", "emails", "startups", "apps", "draws"] as const) {
    for (const id of Object.keys(c.s[col])) delDoc(c, col, id);
  }
  patchSettings(c, { phase: "registration", rolesLocked: false, rolesDrawId: null, teamsLocked: false, teamsDrawId: null, presentIndex: 0 });
}

/** Admin "add walk-in". */
export function addWalkIn(c: Ctx, b: Record<string, string>) {
  const role = (ROLE_KEYS as readonly string[]).includes(b.role) ? (b.role as RoleKey) : null;
  const pool = ROLE_KEYS.filter((r) => r !== role);
  const choices = (role ? [role, ...pool] : ["tech", "design", "marketing"]).slice(0, 3) as RoleKey[];
  const input: RegisterInput = {
    name: b.name ?? "",
    email: b.email ?? "",
    phone: b.phone ?? "",
    department: b.department || "-",
    year: b.year || "-",
    choices,
    skills: (b.skills || "Walk-in").slice(0, 80),
    link: "",
    consent: true,
  };
  const errors = validateRegistration(input);
  if (Object.keys(errors).length) throw bad(Object.values(errors)[0]);
  return registerPerson(c, input, {
    walkIn: true,
    present: true,
    checkedInAt: iso(c.now),
    assignedRole: role,
    isFreeAgent: c.s.settings.teamsLocked,
  });
}

// ---------------------------------------------------------------------------
// Test-data tools (admin only)

const FIRST = ["Aarav", "Diya", "Ishaan", "Kavya", "Rohan", "Ananya", "Vikram", "Meera", "Arjun", "Sneha", "Karthik", "Priya", "Aditya", "Nisha", "Rahul", "Pooja", "Siddharth", "Lakshmi", "Varun", "Divya", "Harish", "Swathi", "Naveen", "Keerthi"];
const LAST = ["Iyer", "Sharma", "Reddy", "Nair", "Patel", "Kumar", "Menon", "Rao", "Gupta", "Pillai", "Singh", "Das", "Krishnan", "Joshi", "Bose"];
const DEPTS = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT", "AIDS", "BME"];
const YEARS = ["1st year", "2nd year", "3rd year", "4th year"];
const SKILLS = ["Figma, made 2 college event posters", "Python and a bit of React", "Ran the dept. Instagram page", "Excel wizard, robotics club treasurer", "Built an Arduino weather station", "Debate club, love talking to people", "Video editing in Premiere", "Surveyed 200 students for a project", "Java, DSA, competitive coding", "Organised the college fest logistics"];

export function fakeEmail(n: number) {
  return `fake${String(n).padStart(3, "0")}@test.local`;
}
export function fakePhone(n: number) {
  return `9${String(n).padStart(9, "0")}`;
}

export function devTool(c: Ctx, cmd: string, arg?: unknown): string {
  const rng = makeRng(`${cmd}:${c.now}`);
  switch (cmd) {
    case "fake": {
      const n = Math.min(300, Math.max(1, Number(arg) || 100));
      let k = Object.keys(c.s.emails).filter((e) => e.endsWith("@test.local")).length;
      for (let i = 0; i < n; i++) {
        k++;
        while (c.s.emails[fakeEmail(k)]) k++;
        const weighted: RoleKey[] = ["founder", "founder", ...ROLE_KEYS];
        const choices = [...new Set(shuffle(weighted, rng))].slice(0, 3) as RoleKey[];
        registerPerson(c, {
          name: `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`,
          email: fakeEmail(k),
          phone: fakePhone(k),
          department: DEPTS[Math.floor(rng() * DEPTS.length)],
          year: YEARS[Math.floor(rng() * YEARS.length)],
          choices,
          skills: SKILLS[Math.floor(rng() * SKILLS.length)],
          link: "",
          consent: true,
        });
      }
      return `${n} fake students added`;
    }
    case "present": {
      let n = 0;
      for (const p of Object.values(c.s.people))
        if (!p.present) {
          patchPerson(c, p.id, { present: true, checkedInAt: iso(c.now) });
          n++;
        }
      return `${n} people marked present`;
    }
    case "apply": {
      const live = sortedStartups(c.s).filter((x) => !x.dissolved);
      let n = 0;
      for (const p of Object.values(c.s.people)) {
        if (!isLead(p.assignedRole) || p.startupId) continue;
        const already = Object.values(c.s.apps).filter((a) => a.personId === p.id && a.status !== "withdrawn").length;
        for (const s of shuffle(live, rng).slice(0, Math.max(0, 1 + Math.floor(rng() * 3) - already))) {
          if (c.s.apps[`${p.id}_${s.id}`]) continue;
          const slot: SlotKey = rng() < 0.2 ? "flex" : (p.assignedRole as SlotKey);
          const id = `${p.id}_${s.id}`;
          c.s.apps[id] = { id, personId: p.id, startupId: s.id, slot, status: "applied", createdAt: iso(c.now) };
          c.ch.touch("apps", id);
          const st = c.s.startups[s.id];
          patchStartup(c, s.id, { appCounts: { ...st.appCounts, [slot]: st.appCounts[slot] + 1 } });
          n++;
        }
      }
      return `${n} applications created`;
    }
    case "shortlist": {
      let n = 0;
      for (const s of sortedStartups(c.s)) {
        for (const k of SLOT_KEYS) {
          const pool = Object.values(c.s.apps).filter((a) => a.startupId === s.id && a.slot === k && a.status === "applied");
          for (const a of shuffle(pool, rng)) {
            if (c.s.startups[s.id].shortlist[k].length >= MAX_SHORTLIST_PER_SLOT) break;
            setShortlist(c, null, a.id, true);
            n++;
          }
        }
      }
      return `${n} shortlisted`;
    }
    case "boxes": {
      for (const s of Object.values(c.s.startups)) {
        patchStartup(c, s.id, {
          teamName: s.teamName || `${s.title} Co.`,
          boxes: Object.fromEntries(BOX_KEYS.map((k, i) => [k, s.boxes[k] || `Sample answer ${i + 1} for ${s.title}.\nSecond line of thinking.`])) as Record<BoxKey, string>,
        });
      }
      return "boxes filled";
    }
    case "wipe": {
      for (const col of ["people", "priv", "emails", "startups", "apps", "draws"] as const) {
        for (const id of Object.keys(c.s[col])) delDoc(c, col, id);
      }
      c.s.settings = { ...DEFAULT_SETTINGS, updatedAt: iso(c.now) };
      c.ch.touch("settings");
      return "wiped everything except the problems";
    }
    default:
      throw bad(`Unknown tool ${cmd}`);
  }
}

// ---------------------------------------------------------------------------
// What clients get to see

export interface DrawSummary {
  id: string;
  type: "roles" | "teams";
  seed: string;
  createdAt: string;
  confirmedAt: string | null;
}

export const drawSummary = (d: StoredDraw): DrawSummary => ({ id: d.id, type: d.type, seed: d.seed, createdAt: d.createdAt, confirmedAt: d.confirmedAt });

/** Collections sent to every client. `priv` goes to admins only; `emails` never leaves. */
export function publicSnapshot(s: State) {
  return {
    settings: s.settings,
    people: s.people,
    startups: s.startups,
    apps: s.apps,
    problems: s.problems,
    draws: Object.fromEntries(Object.values(s.draws).map((d) => [d.id, drawSummary(d)])),
  };
}
