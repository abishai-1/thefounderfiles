/**
 * The whole Saturday, end to end, against the real event rules (src/server/core.ts).
 * After every step we check the data is still consistent.
 */
import { beforeAll, describe, expect, it } from "vitest";
import problems from "../data/problems.json";
import { isLead, LEAD_KEYS, MAX_APPLICATIONS, SLOT_KEYS, type SlotKey } from "../src/lib/constants";
import * as core from "../src/server/core";
import { Changes, emptyState, HttpError, type Ctx, type State } from "../src/server/core";

const T = (hhmm: string, day = "2026-12-05") => new Date(`${day}T${hhmm}:00+05:30`).getTime();

let s: State;
function run<R>(now: number, fn: (c: Ctx) => R): R {
  return fn({ s, ch: new Changes(), now });
}
/** Runs fn expecting it to throw, and checks state was not touched. */
function rejects(now: number, fn: (c: Ctx) => unknown, status?: number) {
  const before = JSON.stringify(s);
  let err: unknown;
  try {
    run(now, fn);
  } catch (e) {
    err = e;
  }
  expect(err, "expected the operation to be refused").toBeInstanceOf(HttpError);
  if (status) expect((err as HttpError).status).toBe(status);
  expect(JSON.stringify(s), "a refused operation must not change anything").toBe(before);
  return err as HttpError;
}

function checkInvariants() {
  const seat = new Map<string, string>();
  for (const st of Object.values(s.startups)) {
    const members = [st.founderId, ...st.coFounderIds, ...SLOT_KEYS.map((k) => st.slots[k])].filter(Boolean) as string[];
    for (const id of members) {
      expect(seat.has(id), `${id} is in two startups`).toBe(false);
      seat.set(id, st.id);
      expect(s.people[id], `${id} in ${st.id} doesn't exist`).toBeTruthy();
      expect(s.people[id].startupId).toBe(st.id);
    }
    if (st.dissolved) expect(members).toHaveLength(0);
    for (const k of SLOT_KEYS) {
      const active = Object.values(s.apps).filter((a) => a.startupId === st.id && a.slot === k && a.status !== "withdrawn");
      expect(st.appCounts[k], `${st.id}.${k} count`).toBe(active.length);
      expect(st.shortlist[k].length).toBeLessThanOrEqual(3);
      for (const pid of st.shortlist[k]) expect(active.some((a) => a.personId === pid), `${pid} shortlisted without applying`).toBe(true);
    }
  }
  for (const p of Object.values(s.people)) {
    if (p.startupId) expect(seat.get(p.id), `${p.name} thinks they're in ${p.startupId}`).toBe(p.startupId);
    const active = Object.values(s.apps).filter((a) => a.personId === p.id && a.status !== "withdrawn");
    expect(active.length).toBeLessThanOrEqual(MAX_APPLICATIONS);
    expect(s.priv[p.id]).toBeTruthy();
    expect(s.emails[s.priv[p.id].email]).toBe(p.id);
  }
}

describe("Saturday, 150 people", () => {
  beforeAll(() => {
    s = emptyState();
    run(T("09:00", "2026-11-30"), (c) => core.seedProblems(c, problems));
  });

  it("registers 150 people and refuses a duplicate email", () => {
    run(T("10:00", "2026-12-01"), (c) => core.devTool(c, "fake", 150));
    expect(Object.keys(s.people)).toHaveLength(150);
    rejects(
      T("10:00", "2026-12-01"),
      (c) =>
        core.registerPerson(c, {
          name: "Copy Cat",
          email: "FAKE001@test.local",
          phone: "9876543210",
          department: "CSE",
          year: "2nd year",
          choices: ["tech", "design", "founder"],
          skills: "x",
          link: "",
          consent: true,
        }),
      409,
    );
    checkInvariants();
  });

  it("rejects bad registrations", () => {
    const e = rejects(T("10:00", "2026-12-01"), (c) =>
      core.registerPerson(c, { name: "A", email: "nope", phone: "12", department: "", year: "", choices: ["tech", "tech", "tech"], skills: "", link: "http://x", consent: false }),
    );
    expect(Object.keys((e as HttpError & { errors: object }).errors)).toEqual(expect.arrayContaining(["name", "email", "phone", "choices", "link", "consent"]));
  });

  it("logs in with email + last 4, and checks people in only on event day", () => {
    rejects(T("10:00", "2026-12-04"), (c) => core.login(c, "fake001@test.local", "0000"), 401);
    const pid = run(T("10:00", "2026-12-04"), (c) => core.login(c, " Fake001@Test.Local ", "0001"));
    expect(s.people[pid].present).toBe(false); // Friday: not event day
  });

  it("runs the role draw: preview, refuse stale confirm, confirm", () => {
    const fri = T("18:00", "2026-12-04");
    const p1 = run(fri, (c) => core.previewRoleDraw(c, "friday-1"));
    // A late registration after the preview makes the preview stale.
    run(fri, (c) =>
      core.registerPerson(c, { name: "Late Comer", email: "late@test.local", phone: "9111111111", department: "IT", year: "1st year", choices: ["tech", "design", "marketing"], skills: "late", link: "", consent: true }),
    );
    rejects(fri, (c) => core.confirmRoleDraw(c, p1.id));
    const p2 = run(fri, (c) => core.previewRoleDraw(c, "friday-2"));
    run(fri, (c) => core.confirmRoleDraw(c, p2.id));

    expect(s.settings.rolesLocked).toBe(true);
    expect(s.settings.phase).toBe("roles_out");
    expect(Object.keys(s.startups)).toHaveLength(12);
    expect(Object.values(s.people).every((p) => p.assignedRole)).toBe(true);
    expect(Object.values(s.startups).reduce((n, x) => n + x.coFounderIds.length, 0)).toBe(18);
    rejects(fri, (c) => core.previewRoleDraw(c, "again"));
    checkInvariants();
  });

  it("event day: login checks in, applications obey every rule", () => {
    const am = T("10:20");
    const pid = run(am, (c) => core.login(c, "fake002@test.local", "0002"));
    expect(s.people[pid].present).toBe(true);
    run(am, (c) => core.devTool(c, "present"));

    rejects(am, (c) => core.apply(c, Object.keys(s.people)[0], "ev", "tech")); // not open yet
    run(am, (c) => core.adminAction(c, { action: "setPhase", phase: "applications" }));

    const startups = Object.keys(s.startups).sort();
    const leads = Object.values(s.people).filter((p) => isLead(p.assignedRole));
    const founder = Object.values(s.people).find((p) => p.assignedRole === "founder")!;
    rejects(am, (c) => core.apply(c, founder.id, startups[0], "tech"));

    for (const [i, p] of leads.entries()) {
      for (let j = 0; j < 3; j++) run(am, (c) => core.apply(c, p.id, startups[(i + j * 5) % 12], j === 2 ? "flex" : (p.assignedRole as SlotKey)));
      rejects(am, (c) => core.apply(c, p.id, startups[(i + 1) % 12], "flex")); // 4th
    }
    const other = LEAD_KEYS.find((k) => k !== leads[0].assignedRole)!;
    run(am, (c) => core.withdraw(c, leads[0].id, startups[0 % 12]));
    rejects(am, (c) => core.apply(c, leads[0].id, startups[3], other)); // not their role
    run(am, (c) => core.apply(c, leads[0].id, startups[3], "flex"));
    checkInvariants();

    rejects(T("10:56"), (c) => core.apply(c, leads[1].id, startups[11], "flex")); // closed at 10:55
  });

  it("shortlisting: founders only, max 3 per slot, locks at 11:10", () => {
    const t = T("11:00");
    for (const st of Object.values(s.startups)) {
      for (const k of SLOT_KEYS) {
        const apps = Object.values(s.apps).filter((a) => a.startupId === st.id && a.slot === k && a.status === "applied");
        apps.slice(0, 3).forEach((a, i) => run(t, (c) => core.setShortlist(c, i % 2 ? st.coFounderIds[0] : st.founderId, a.id, true)));
        if (apps[3]) rejects(t, (c) => core.setShortlist(c, st.founderId, apps[3].id, true));
      }
    }
    const st = Object.values(s.startups)[0];
    const app = Object.values(s.apps).find((a) => a.startupId === st.id && a.status !== "withdrawn")!;
    const outsider = Object.values(s.people).find((p) => p.assignedRole === "founder" && p.startupId !== st.id)!;
    rejects(t, (c) => core.setShortlist(c, outsider.id, app.id, true), 403);
    rejects(T("11:11"), (c) => core.setShortlist(c, st.founderId, app.id, false));
    checkInvariants();
  });

  it("team draw places each person once, only present people, rest become free agents", () => {
    const t = T("11:12");
    // Two shortlisted leads didn't turn up.
    const absent = Object.values(s.startups)
      .flatMap((x) => x.shortlist.tech)
      .slice(0, 2);
    for (const id of absent) run(t, (c) => core.updatePerson(c, id, { present: false }));

    const prev = run(t, (c) => core.previewTeamDraw(c, "saturday"));
    run(t, (c) => core.confirmTeamDraw(c, prev.id));
    expect(s.settings.teamsLocked).toBe(true);
    for (const id of absent) expect(s.people[id].startupId).toBeNull();
    const free = Object.values(s.people).filter((p) => p.isFreeAgent);
    for (const p of free) expect(p.present && isLead(p.assignedRole) && !p.startupId).toBe(true);
    checkInvariants();
  });

  it("organisers fix things: place free agents, move people, promote, dissolve, walk-ins", () => {
    const t = T("11:25");
    const free = Object.values(s.people).filter((p) => p.isFreeAgent && !p.startupId);
    for (const p of free) {
      const open = Object.values(s.startups).flatMap((x) => SLOT_KEYS.filter((k) => !x.slots[k]).map((k) => ({ x, k })));
      if (!open.length) break;
      const { x, k } = open[0];
      run(t, (c) => core.movePerson(c, { personId: p.id, startupId: x.id, position: k, role: k === "flex" ? (p.assignedRole as SlotKey as never) : undefined }));
    }
    checkInvariants();

    // Bump: put someone into an occupied seat; the occupant is unplaced.
    const [a, b] = Object.values(s.startups);
    const mover = a.slots.design!;
    const occupant = b.slots.design!;
    const r = run(t, (c) => core.movePerson(c, { personId: mover, startupId: b.id, position: "design" }));
    expect(r.bumped).toBe(occupant);
    expect(s.people[occupant].startupId).toBeNull();
    checkInvariants();

    // Founder no-show: promote a co-founder.
    const st = Object.values(s.startups)[2];
    const oldFounder = st.founderId!;
    const co = st.coFounderIds[0];
    run(t, (c) => core.movePerson(c, { personId: co, startupId: st.id, position: "founder" }));
    expect(s.startups[st.id].founderId).toBe(co);
    expect(s.people[oldFounder].startupId).toBeNull();
    checkInvariants();

    // Dissolve and restore.
    const d = Object.values(s.startups)[5];
    run(t, (c) => core.dissolveStartup(c, d.id));
    expect(s.startups[d.id].dissolved).toBe(true);
    rejects(t, (c) => core.movePerson(c, { personId: occupant, startupId: d.id, position: "tech" }));
    run(t, (c) => core.restoreStartup(c, d.id));
    checkInvariants();

    // Walk-in, then change their role, then place them.
    const id = run(t, (c) => core.addWalkIn(c, { name: "Walk In", email: "walkin@test.local", phone: "9222222222", role: "research" }));
    expect(s.people[id].present).toBe(true);
    run(t, (c) => core.updatePerson(c, id, { assignedRole: "marketing" }));
    const target = Object.values(s.startups).find((x) => !x.dissolved)!;
    run(t, (c) => core.movePerson(c, { personId: id, startupId: target.id, position: "flex", role: "marketing" }));
    expect(s.people[id].slot).toBe("flex");
    rejects(t, (c) => core.movePerson(c, { personId: id, startupId: target.id, position: "flex", role: "founder" }));
    checkInvariants();

    // Edit email: old one stops working, new one logs in.
    run(t, (c) => core.updatePerson(c, id, { email: "walkin2@test.local" }));
    rejects(t, (c) => core.login(c, "walkin@test.local", "2222"), 401);
    expect(run(t, (c) => core.login(c, "walkin2@test.local", "2222"))).toBe(id);
    rejects(t, (c) => core.updatePerson(c, id, { email: "fake003@test.local" }), 409);
    checkInvariants();
  });

  it("team boxes: members only, during team phases, PPT link must be https", () => {
    const t = T("11:40");
    run(t, (c) => core.adminAction(c, { action: "setPhase", phase: "discussion" }));
    const st = Object.values(s.startups).find((x) => !x.dissolved && x.slots.tech)!;
    const member = st.slots.tech!;
    run(t, (c) => core.saveTeamField(c, member, "b1", "Students in small towns, about 2 crore of them"));
    run(t, (c) => core.saveTeamField(c, member, "teamName", "  Rocket  "));
    expect(s.startups[st.id].boxes.b1).toContain("2 crore");
    expect(s.startups[st.id].teamName).toBe("Rocket");
    rejects(t, (c) => core.saveTeamField(c, member, "pptLink", "http://canva.com/x"));
    run(t, (c) => core.saveTeamField(c, member, "pptLink", "https://canva.com/x"));
    const loner = Object.values(s.people).find((p) => !p.startupId)!;
    rejects(t, (c) => core.saveTeamField(c, loner.id, "b1", "x"), 403);
    checkInvariants();
  });

  it("presentation controls and deadline shortcuts", () => {
    const t = T("13:20");
    run(t, (c) => core.adminAction(c, { action: "setPhase", phase: "presentations" }));
    run(t, (c) => core.adminAction(c, { action: "shuffleOrder", seed: "x" }));
    const orders = Object.values(s.startups)
      .filter((x) => !x.dissolved)
      .map((x) => x.presentOrder)
      .sort((a, b) => a - b);
    expect(orders).toEqual(orders.map((_, i) => i + 1));
    run(t, (c) => core.adminAction(c, { action: "presentGo", index: 4 }));
    expect(s.settings.presentIndex).toBe(4);
    run(t, (c) => core.adminAction(c, { action: "extend", field: "pptDeadline", minutes: 10 }));
    expect(new Date(s.settings.pptDeadline).getTime()).toBe(T("13:30"));
    rejects(t, (c) => core.adminAction(c, { action: "setPhase", phase: "party" }));
  });

  it("resets work and leave consistent data", () => {
    const t = T("15:00");
    run(t, (c) => core.resetTeamDraw(c));
    expect(Object.values(s.people).some((p) => p.slot)).toBe(false);
    checkInvariants();
    run(t, (c) => core.resetRoleDraw(c));
    expect(Object.keys(s.startups)).toHaveLength(0);
    expect(Object.values(s.people).every((p) => !p.assignedRole)).toBe(true);
    checkInvariants();
  });
});

describe("Control room: bulk edits, content and wipe", () => {
  beforeAll(() => {
    s = emptyState();
    run(T("09:00", "2026-11-30"), (c) => core.seedProblems(c, problems));
    run(T("10:00", "2026-12-01"), (c) => core.devTool(c, "fake", 40));
  });

  it("bulk check-in, role change and delete, all or nothing", () => {
    const t = T("10:00");
    const ids = Object.keys(s.people).slice(0, 5);
    run(t, (c) => core.adminAction(c, { action: "bulkPeople", ids, op: "present" }));
    expect(ids.every((id) => s.people[id].present)).toBe(true);
    run(t, (c) => core.adminAction(c, { action: "bulkPeople", ids, op: "role", role: "tech" }));
    expect(ids.every((id) => s.people[id].assignedRole === "tech")).toBe(true);
    rejects(t, (c) => core.adminAction(c, { action: "bulkPeople", ids: [...ids, "nobody"], op: "delete" }));
    rejects(t, (c) => core.adminAction(c, { action: "bulkPeople", ids, op: "explode" }));
    run(t, (c) => core.adminAction(c, { action: "bulkPeople", ids, op: "delete" }));
    expect(ids.some((id) => s.people[id] || s.priv[id])).toBe(false);
    expect(Object.keys(s.people)).toHaveLength(35);
    checkInvariants();
  });

  it("edits, adds and deletes problems; edits flow into running startups", () => {
    const t = T("10:05");
    const key = Object.keys(s.problems)[0];
    run(t, (c) => core.adminAction(c, { action: "editProblem", key, patch: { hint: "A brand new hint" } }));
    expect(s.problems[key].hint).toBe("A brand new hint");
    rejects(t, (c) => core.adminAction(c, { action: "editProblem", key, patch: { title: "x" } }));
    const added = run(t, (c) => core.adminAction(c, { action: "addProblem", problem: { title: "Campus Food", problem: "Canteen queues are too long", hint: "", example: "" } })) as { key: string };
    expect(s.problems[added.key].title).toBe("Campus Food");
    run(t, (c) => core.adminAction(c, { action: "deleteProblem", key: added.key }));
    expect(s.problems[added.key]).toBeUndefined();

    const draw = run(t, (c) => core.previewRoleDraw(c, "bulk"));
    run(t, (c) => core.confirmRoleDraw(c, draw.id));
    const st = Object.values(s.startups)[0];
    run(t, (c) => core.adminAction(c, { action: "editProblem", key: st.problemKey, patch: { problem: "Updated problem text" } }));
    expect(s.startups[st.id].problem).toBe("Updated problem text");
    rejects(t, (c) => core.adminAction(c, { action: "deleteProblem", key: st.problemKey }));
    run(t, (c) => core.adminAction(c, { action: "editStartup", startupId: st.id, patch: { teamName: "Rocket", pptLink: "https://x.y/deck" } }));
    expect(s.startups[st.id].teamName).toBe("Rocket");
    rejects(t, (c) => core.adminAction(c, { action: "editStartup", startupId: st.id, patch: { pptLink: "http://insecure" } }));
    checkInvariants();
  });

  it("wipes every registration only with DELETE typed", () => {
    const t = T("10:10");
    rejects(t, (c) => core.adminAction(c, { action: "wipeRegistrations", confirm: "nope" }));
    run(t, (c) => core.adminAction(c, { action: "wipeRegistrations", confirm: "DELETE" }));
    expect(Object.keys(s.people)).toHaveLength(0);
    expect(Object.keys(s.startups)).toHaveLength(0);
    expect(Object.keys(s.problems).length).toBeGreaterThan(0);
    expect(s.settings.rolesLocked).toBe(false);
    expect(s.settings.phase).toBe("registration");
  });
});
