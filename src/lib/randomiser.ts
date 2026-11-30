/**
 * The two draws. Pure functions: same inputs + same seed => same output.
 * Inputs are sorted by id first, so the order data comes back from the
 * database never changes the result.
 */
import { LEAD_KEYS, SLOT_KEYS, type LeadKey, type RoleKey, type SlotKey } from "./constants";
import { makeRng, pick, shuffle } from "./prng";
import type { Problem } from "./types";

// ---------------------------------------------------------------------------
// Randomiser 1: roles
// ---------------------------------------------------------------------------

export interface RoleDrawPerson {
  id: string;
  choices: RoleKey[];
}

export interface RoleDrawInput {
  seed: string;
  people: RoleDrawPerson[];
  problems: Problem[];
  startups: number;
  coFounderSeats: number;
}

export type ChoiceHit = 1 | 2 | 3 | "none";

export interface RoleDrawStartup {
  id: string;
  problemKey: string;
  founderId: string;
  coFounderIds: string[];
}

export interface RoleDrawResult {
  seed: string;
  startups: number;
  coFounderSeats: number;
  assignments: Record<string, RoleKey>;
  /** Which of their choices each person got. */
  hit: Record<string, ChoiceHit>;
  teams: RoleDrawStartup[];
  roleCounts: Record<RoleKey, number>;
  leadCap: number;
}

export function clampSeats(people: number, startups: number, coFounderSeats: number, problems: number) {
  const s = Math.max(0, Math.min(startups, problems, people));
  const left = Math.max(0, people - s);
  // Between 1 and 2 co-founders per startup, and never more than the people left.
  const c = Math.min(Math.max(coFounderSeats, s), 2 * s, left);
  return { startups: s, coFounderSeats: c };
}

/** Default shape for a given number of registrations. */
export function defaultShape(registrations: number, maxStartups = 12) {
  const startups = Math.max(1, Math.min(maxStartups, Math.floor(registrations / 8)));
  return { startups, coFounderSeats: Math.round(startups * 1.5) };
}

export function runRoleDraw(input: RoleDrawInput): RoleDrawResult {
  const rng = makeRng(`roles:${input.seed}`);
  const people = input.people.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const { startups: S, coFounderSeats: C } = clampSeats(people.length, input.startups, input.coFounderSeats, input.problems.length);

  const assigned = new Map<string, RoleKey>();
  const hit: Record<string, ChoiceHit> = {};
  const founders: string[] = [];
  const cofounders: string[] = [];

  const level = (p: RoleDrawPerson, role: RoleKey): ChoiceHit => {
    const i = p.choices.indexOf(role);
    return i === -1 ? "none" : ((i + 1) as 1 | 2 | 3);
  };
  const give = (p: RoleDrawPerson, role: RoleKey) => {
    assigned.set(p.id, role);
    hit[p.id] = level(p, role);
    if (role === "founder") founders.push(p.id);
    if (role === "cofounder") cofounders.push(p.id);
  };
  const free = () => people.filter((p) => !assigned.has(p.id));

  // 1. Founders.
  const founderFirst = shuffle(people.filter((p) => p.choices[0] === "founder"), rng);
  for (const p of founderFirst) {
    if (founders.length < S) give(p, "founder");
    else if (cofounders.length < C) give(p, "cofounder"); // founder overflow -> co-founder first
  }
  for (const lvl of [1, 2]) {
    if (founders.length >= S) break;
    for (const p of shuffle(free().filter((p) => p.choices[lvl] === "founder"), rng)) {
      if (founders.length >= S) break;
      give(p, "founder");
    }
  }
  if (founders.length < S) {
    for (const p of shuffle(free(), rng)) {
      if (founders.length >= S) break;
      give(p, "founder");
    }
  }

  // 2. Co-founders: whoever ranked it highest, 1st choice first.
  for (const lvl of [0, 1, 2]) {
    if (cofounders.length >= C) break;
    for (const p of shuffle(free().filter((p) => p.choices[lvl] === "cofounder"), rng)) {
      if (cofounders.length >= C) break;
      give(p, "cofounder");
    }
  }
  // Every startup needs at least one co-founder; top up at random if short.
  if (cofounders.length < S) {
    for (const p of shuffle(free(), rng)) {
      if (cofounders.length >= S) break;
      give(p, "cofounder");
    }
  }

  // 3. Leads.
  const rest = shuffle(free(), rng);
  const leadCap = rest.length ? Math.ceil(rest.length / LEAD_KEYS.length) : 0;
  const leadCount: Record<LeadKey, number> = { tech: 0, design: 0, marketing: 0, research: 0, opsFinance: 0 };
  for (const p of rest) {
    const choice = p.choices.find(
      (c): c is LeadKey => (LEAD_KEYS as readonly string[]).includes(c) && leadCount[c as LeadKey] < leadCap,
    );
    let role: LeadKey;
    if (choice) role = choice;
    else {
      const min = Math.min(...LEAD_KEYS.map((k) => leadCount[k]));
      role = LEAD_KEYS.find((k) => leadCount[k] === min)!;
    }
    leadCount[role]++;
    give(p, role);
  }

  // 4. Startup draw.
  const problems = shuffle(
    input.problems.slice().sort((a, b) => (a.key < b.key ? -1 : 1)),
    rng,
  ).slice(0, S);
  const teams: RoleDrawStartup[] = founders.map((fid, i) => ({
    id: problems[i].key,
    problemKey: problems[i].key,
    founderId: fid,
    coFounderIds: [],
  }));
  const dealtCos = shuffle(cofounders, rng);
  const order = shuffle(
    teams.map((_, i) => i),
    rng,
  );
  dealtCos.forEach((cid, i) => {
    teams[order[i % teams.length]].coFounderIds.push(cid);
  });

  const roleCounts = { founder: 0, cofounder: 0, tech: 0, design: 0, marketing: 0, research: 0, opsFinance: 0 } as Record<RoleKey, number>;
  for (const r of assigned.values()) roleCounts[r]++;

  return {
    seed: input.seed,
    startups: S,
    coFounderSeats: C,
    assignments: Object.fromEntries(assigned),
    hit,
    teams,
    roleCounts,
    leadCap,
  };
}

// ---------------------------------------------------------------------------
// Randomiser 2: team draw
// ---------------------------------------------------------------------------

export interface TeamDrawStartup {
  id: string;
  founderId: string | null;
  coFounderIds: string[];
  slots: Record<SlotKey, string | null>;
  shortlist: Record<SlotKey, string[]>;
  dissolved?: boolean;
}

export interface TeamDrawPerson {
  id: string;
  assignedRole: RoleKey | null;
  startupId: string | null;
  present: boolean;
}

export interface TeamDrawInput {
  seed: string;
  startups: TeamDrawStartup[];
  people: TeamDrawPerson[];
}

export interface Placement {
  startupId: string;
  slot: SlotKey;
  personId: string;
}

export interface TeamDrawResult {
  seed: string;
  slotOrder: { startupId: string; slot: SlotKey }[];
  placements: Placement[];
  openSlots: { startupId: string; slot: SlotKey }[];
  freeAgents: string[];
}

export function runTeamDraw(input: TeamDrawInput): TeamDrawResult {
  const rng = makeRng(`teams:${input.seed}`);
  const startups = input.startups.filter((s) => !s.dissolved).sort((a, b) => (a.id < b.id ? -1 : 1));
  const people = new Map(input.people.map((p) => [p.id, p]));

  const isEligibleLead = (id: string) => {
    const p = people.get(id);
    return !!p && p.present && (LEAD_KEYS as readonly string[]).includes(p.assignedRole ?? "") && !p.startupId;
  };

  const allSlots: { startupId: string; slot: SlotKey }[] = [];
  for (const s of startups) for (const slot of SLOT_KEYS) allSlots.push({ startupId: s.id, slot });
  const slotOrder = shuffle(allSlots, rng);

  const placed = new Set<string>();
  const placements: Placement[] = [];
  const openSlots: { startupId: string; slot: SlotKey }[] = [];
  const byId = new Map(startups.map((s) => [s.id, s]));

  for (const { startupId, slot } of slotOrder) {
    const s = byId.get(startupId)!;
    if (s.slots[slot]) continue; // already filled by an organiser
    const candidates = (s.shortlist[slot] ?? [])
      .slice()
      .sort()
      .filter((id) => !placed.has(id) && isEligibleLead(id));
    if (candidates.length) {
      const personId = pick(candidates, rng);
      placed.add(personId);
      placements.push({ startupId, slot, personId });
    } else {
      openSlots.push({ startupId, slot });
    }
  }

  const freeAgents = input.people
    .filter((p) => !placed.has(p.id) && isEligibleLead(p.id))
    .map((p) => p.id)
    .sort();

  return { seed: input.seed, slotOrder, placements, openSlots, freeAgents };
}
