import { describe, expect, it } from "vitest";
import { LEAD_KEYS, ROLE_KEYS, SLOT_KEYS, type RoleKey, type SlotKey } from "../src/lib/constants";
import { makeRng, shuffle } from "../src/lib/prng";
import { runRoleDraw, runTeamDraw, type RoleDrawPerson, type TeamDrawStartup } from "../src/lib/randomiser";
import problems from "../data/problems.json";

function fakePeople(n: number, seed = "people"): RoleDrawPerson[] {
  const rng = makeRng(seed);
  return Array.from({ length: n }, (_, i) => ({
    id: `p${String(i).padStart(3, "0")}`,
    choices: shuffle(ROLE_KEYS, rng).slice(0, 3) as RoleKey[],
  }));
}

const base = { problems, startups: 12, coFounderSeats: 18 };

describe("role draw", () => {
  it("is deterministic for the same seed", () => {
    const people = fakePeople(100);
    const a = runRoleDraw({ ...base, seed: "abc", people });
    const b = runRoleDraw({ ...base, seed: "abc", people: people.slice().reverse() });
    expect(b).toEqual(a);
    const c = runRoleDraw({ ...base, seed: "xyz", people });
    expect(c.assignments).not.toEqual(a.assignments);
  });

  it("respects seat counts and gives everyone exactly one role", () => {
    const people = fakePeople(100);
    const r = runRoleDraw({ ...base, seed: "seats", people });
    expect(Object.keys(r.assignments)).toHaveLength(100);
    expect(r.roleCounts.founder).toBe(12);
    expect(r.roleCounts.cofounder).toBe(18);
    expect(r.teams).toHaveLength(12);
    expect(new Set(r.teams.map((t) => t.problemKey)).size).toBe(12);
    const twos = r.teams.filter((t) => t.coFounderIds.length === 2).length;
    const ones = r.teams.filter((t) => t.coFounderIds.length === 1).length;
    expect(twos).toBe(6);
    expect(ones).toBe(6);
    for (const k of LEAD_KEYS) expect(r.roleCounts[k]).toBeLessThanOrEqual(r.leadCap);
  });

  it("puts no person in two startups", () => {
    const r = runRoleDraw({ ...base, seed: "unique", people: fakePeople(100) });
    const ids = r.teams.flatMap((t) => [t.founderId, ...t.coFounderIds]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("sends founder overflow to co-founder first", () => {
    // 40 people want Founder first: 12 become founders, the next 18 co-founders.
    const people: RoleDrawPerson[] = Array.from({ length: 100 }, (_, i) => ({
      id: `p${String(i).padStart(3, "0")}`,
      choices: i < 40 ? ["founder", "tech", "design"] : ["tech", "design", "marketing"],
    }));
    const r = runRoleDraw({ ...base, seed: "overflow", people });
    const founderFans = people.slice(0, 40).map((p) => r.assignments[p.id]);
    expect(founderFans.filter((x) => x === "founder")).toHaveLength(12);
    expect(founderFans.filter((x) => x === "cofounder")).toHaveLength(18);
    // The remaining 10 fall through to their 2nd choice (or a lead role).
    expect(founderFans.filter((x) => x !== "founder" && x !== "cofounder")).toHaveLength(10);
  });

  it("fills founder seats from 2nd choices when 1st choices run short", () => {
    const people: RoleDrawPerson[] = Array.from({ length: 100 }, (_, i) => ({
      id: `p${String(i).padStart(3, "0")}`,
      choices: i < 5 ? ["founder", "tech", "design"] : i < 30 ? ["tech", "founder", "design"] : ["tech", "design", "marketing"],
    }));
    const r = runRoleDraw({ ...base, seed: "short", people });
    for (const p of people.slice(0, 5)) expect(r.assignments[p.id]).toBe("founder");
    const founders = Object.entries(r.assignments).filter(([, v]) => v === "founder").map(([k]) => k);
    expect(founders).toHaveLength(12);
    for (const f of founders) expect(Number(f.slice(1))).toBeLessThan(30);
  });

  it("shrinks gracefully with few registrations", () => {
    const r = runRoleDraw({ ...base, startups: 5, coFounderSeats: 8, seed: "small", people: fakePeople(40) });
    expect(r.teams).toHaveLength(5);
    expect(r.roleCounts.cofounder).toBe(8);
    expect(Object.keys(r.assignments)).toHaveLength(40);
  });
});

describe("team draw", () => {
  function setup() {
    const roles = runRoleDraw({ ...base, seed: "teams-setup", people: fakePeople(100) });
    const rng = makeRng("shortlists");
    const leads = Object.entries(roles.assignments).filter(([, r]) => (LEAD_KEYS as readonly string[]).includes(r));
    const people = Object.entries(roles.assignments).map(([id, role]) => ({
      id,
      assignedRole: role,
      startupId: null as string | null,
      present: rng() > 0.05,
    }));
    const startups: TeamDrawStartup[] = roles.teams.map((t) => {
      const shortlist = Object.fromEntries(SLOT_KEYS.map((s) => [s, [] as string[]])) as Record<SlotKey, string[]>;
      for (const slot of SLOT_KEYS) {
        const pool = leads.filter(([, r]) => slot === "flex" || r === slot).map(([id]) => id);
        shortlist[slot] = shuffle(pool, rng).slice(0, 3);
      }
      return {
        id: t.id,
        founderId: t.founderId,
        coFounderIds: t.coFounderIds,
        slots: Object.fromEntries(SLOT_KEYS.map((s) => [s, null])) as Record<SlotKey, string | null>,
        shortlist,
      };
    });
    return { people, startups };
  }

  it("is deterministic for the same seed", () => {
    const { people, startups } = setup();
    const a = runTeamDraw({ seed: "s1", people, startups });
    const b = runTeamDraw({ seed: "s1", people: people.slice().reverse(), startups: startups.slice().reverse() });
    expect(b).toEqual(a);
  });

  it("places each person at most once, only from shortlists, only if present", () => {
    const { people, startups } = setup();
    const r = runTeamDraw({ seed: "s2", people, startups });
    const ids = r.placements.map((p) => p.personId);
    expect(new Set(ids).size).toBe(ids.length);
    const byId = new Map(people.map((p) => [p.id, p]));
    for (const pl of r.placements) {
      expect(byId.get(pl.personId)!.present).toBe(true);
      const s = startups.find((s) => s.id === pl.startupId)!;
      expect(s.shortlist[pl.slot]).toContain(pl.personId);
    }
    expect(r.placements.length + r.openSlots.length).toBe(startups.length * SLOT_KEYS.length);
  });

  it("makes every unplaced present lead a free agent", () => {
    const { people, startups } = setup();
    const r = runTeamDraw({ seed: "s3", people, startups });
    const placed = new Set(r.placements.map((p) => p.personId));
    const expected = people
      .filter((p) => p.present && (LEAD_KEYS as readonly string[]).includes(p.assignedRole!) && !placed.has(p.id))
      .map((p) => p.id)
      .sort();
    expect(r.freeAgents).toEqual(expected);
  });
});
