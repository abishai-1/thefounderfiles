/**
 * Rehearses Saturday with N simulated phones against a running backend.
 * WIPES ALL DATA first, so only point it at a local or test deployment.
 *
 *   npm run loadtest -- --people 150 --yes-wipe [--url http://127.0.0.1:8787] [--password PW]
 *
 * What it does, all at full concurrency:
 *  1. N people register (fake), role draw runs
 *  2. every phone logs in and opens a live connection
 *  3. every lead applies to 3 startups at once
 *  4. founders AND co-founders shortlist the same slots at the same time (race test)
 *  5. team draw, then every team member types into the boxes over the live connection
 *  6. checks that every phone ended up with exactly the same data as the server
 */
import { existsSync, readFileSync } from "node:fs";

const argv = process.argv.slice(2);
const opt = (n: string) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const base = (opt("url") ?? "http://127.0.0.1:8787").replace(/\/$/, "");
const N = Number(opt("people") ?? 150);
const devVar = (name: string) =>
  process.env[name] ??
  (existsSync(".dev.vars")
    ? readFileSync(".dev.vars", "utf8")
        .split(/\r?\n/)
        .find((l) => l.startsWith(`${name}=`))
        ?.slice(name.length + 1)
    : undefined);
const password = opt("password") ?? devVar("ADMIN_PASSWORD");
const wsBase = base.replace(/^http/, "ws");

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const timings: Record<string, number[]> = {};
const errors: string[] = [];

async function call(path: string, body?: unknown, cookie?: string, method = body === undefined ? "GET" : "POST", label = path) {
  const t0 = performance.now();
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  (timings[label] ??= []).push(performance.now() - t0);
  const text = await res.text();
  let json: J = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* csv etc */
  }
  return { ok: res.ok, status: res.status, json, cookie: (res.headers.get("set-cookie") ?? "").split(";")[0] };
}

class Phone {
  ws!: WebSocket;
  rev = -1;
  data: J | null = null;
  seq = 0;
  acks = new Map<number, { t0: number; resolve: (ok: boolean) => void }>();
  constructor(
    public pid: string,
    public cookie: string,
  ) {}
  open() {
    return new Promise<void>((resolve, reject) => {
      // Node's built-in WebSocket (undici) accepts extra headers, which we need for the session cookie.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.ws = new (WebSocket as any)(`${wsBase}/api/live`, { headers: { cookie: this.cookie } });
      const to = setTimeout(() => reject(new Error("ws open timeout")), 15000);
      this.ws.onmessage = (e) => {
        if (e.data === "pong") return;
        const raw = String(e.data);
        // One Node process plays 150 phones; parsing every patch right away would make the
        // *test* the bottleneck. Queue patches and apply them in order when checking.
        if (this.data && raw.startsWith('{"t":"patch"')) {
          this.queue.push(raw);
          return;
        }
        this.handle(raw, resolve, to);
      };
      this.ws.onerror = () => reject(new Error("ws error"));
    });
  }
  queue: string[] = [];
  drain() {
    const q = this.queue;
    this.queue = [];
    for (const raw of q) this.handle(raw);
  }
  handle(raw: string, resolve?: () => void, to?: ReturnType<typeof setTimeout>) {
    const m = JSON.parse(raw);
    if (m.t === "snap") {
      this.data = m.data;
      this.rev = m.rev;
      clearTimeout(to);
      resolve?.();
    } else if (m.t === "patch") {
      if (m.rev <= this.rev) return; // already included in a newer snapshot
      if (m.rev !== this.rev + 1) {
        errors.push(`phone ${this.pid}: missed patch ${this.rev + 1} (got ${m.rev})`);
        this.rev = m.rev;
        return;
      }
      for (const [col, id, v] of m.ch) {
        if (col === "settings") this.data!.settings = v;
        else if (v === null) delete this.data![col][id];
        else this.data![col][id] = v;
      }
      this.rev = m.rev;
    } else if (m.t === "ack") {
      const a = this.acks.get(m.seq);
      if (a) {
        (timings["ws team save (ack)"] ??= []).push(performance.now() - a.t0);
        a.resolve(m.ok);
        if (!m.ok) errors.push(`ws save: ${m.error}`);
      }
    }
  }
  save(field: string, value: string) {
    return new Promise<boolean>((resolve) => {
      const seq = ++this.seq;
      this.acks.set(seq, { t0: performance.now(), resolve });
      this.ws.send(JSON.stringify({ t: "team", seq, field, value }));
    });
  }
}

const pct = (xs: number[], p: number) => {
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] ?? 0;
};
const step = (msg: string) => console.log(`\n▶ ${msg}`);
const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const isLead = (r: string) => ["tech", "design", "marketing", "research", "opsFinance"].includes(r);

async function main() {
  if (!argv.includes("--yes-wipe")) throw new Error("This wipes all data. Re-run with --yes-wipe (local or test deployments only).");
  if (!password) throw new Error("No admin password: pass --password or set ADMIN_PASSWORD in .dev.vars");

  step(`Admin login on ${base}`);
  const adm = await call("/api/admin/login", { password });
  if (!adm.ok) throw new Error(`admin login failed: ${adm.status} ${JSON.stringify(adm.json)}`);
  const A = adm.cookie;
  const act = async (body: J) => {
    const r = await call("/api/admin/action", body, A, "POST", `admin:${body.action}`);
    if (!r.ok) throw new Error(`${body.action}: ${r.json.error}`);
    return r.json;
  };

  step(`Wipe and register ${N} people`);
  await call("/api/admin/dev", { cmd: "wipe", confirm: "RESET" }, A);
  const fake = await call("/api/admin/dev", { cmd: "fake", arg: N }, A);
  if (!fake.ok) throw new Error(fake.json.error);

  step("Role draw");
  const preview = await act({ action: "previewRoles", seed: "loadtest" });
  await act({ action: "confirmRoles", drawId: preview.id });

  const now = Date.now();
  const ist = (t: number) => new Date(t + 5.5 * 3600e3).toISOString().slice(0, 19) + "+05:30";
  await act({
    action: "settings",
    patch: { eventDate: ist(now).slice(0, 10), applicationsCloseAt: ist(now + 30 * 60e3), shortlistLockAt: ist(now + 40 * 60e3) },
  });
  await act({ action: "setPhase", phase: "applications" });

  const people = (await call("/api/admin/people", undefined, A)).json.people as J[];
  console.log(`  ${people.length} people, ${people.filter((p) => isLead(p.assignedRole)).length} leads`);

  step(`${people.length} phones log in at the same moment`);
  const t0 = performance.now();
  const logins = await Promise.all(people.map((p) => call("/api/login", { email: p.email, last4: p.phone.slice(-4) }, undefined, "POST", "login")));
  logins.forEach((l, i) => !l.ok && errors.push(`login ${people[i].email}: ${l.json.error}`));
  console.log(`  done in ${Math.round(performance.now() - t0)} ms`);

  step(`${people.length} live connections`);
  const phones = people.map((p, i) => new Phone(p.id, logins[i].cookie));
  const t1 = performance.now();
  await Promise.all(phones.map((ph) => ph.open()));
  console.log(`  all connected with a snapshot in ${Math.round(performance.now() - t1)} ms`);
  const byPid = new Map(phones.map((p) => [p.pid, p]));

  step("Every lead applies to 3 startups at once");
  const startups = Object.keys(phones[0].data!.startups);
  const leads = people.filter((p) => isLead(p.assignedRole));
  const applyResults = await Promise.all(
    leads.flatMap((p) => {
      const picks = startups.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      return picks.map((sid, j) =>
        call("/api/applications", { startupId: sid, slot: j === 2 ? "flex" : p.assignedRole }, byPid.get(p.id)!.cookie, "POST", "apply"),
      );
    }),
  );
  applyResults.forEach((r) => !r.ok && errors.push(`apply: ${r.json.error}`));
  // Everyone also tries a 4th, which must be refused.
  const fourth = await Promise.all(leads.map((p) => call("/api/applications", { startupId: startups[0], slot: "flex" }, byPid.get(p.id)!.cookie, "POST", "apply")));
  const wrongly4 = fourth.filter((r) => r.ok).length;
  console.log(`  ${applyResults.filter((r) => r.ok).length} applications, 4th-application refusals: ${fourth.length - wrongly4}/${fourth.length}`);

  step("Founders and co-founders shortlist the same slots simultaneously");
  phones[0].drain();
  const snapNow = phones[0].data!;
  const shortlistCalls: Promise<unknown>[] = [];
  for (const st of Object.values(snapNow.startups) as J[]) {
    const runners = [st.founderId, ...st.coFounderIds];
    for (const slot of ["tech", "design", "marketing", "research", "opsFinance", "flex"]) {
      const apps = (Object.values(snapNow.apps) as J[]).filter((a) => a.startupId === st.id && a.slot === slot);
      for (const runner of runners) {
        for (const a of apps.slice().sort(() => Math.random() - 0.5).slice(0, 4)) {
          shortlistCalls.push(call("/api/shortlist", { applicationId: a.id, on: true }, byPid.get(runner)!.cookie, "POST", "shortlist"));
        }
      }
    }
  }
  await Promise.all(shortlistCalls);

  step("Lock shortlists and run the team draw");
  await act({ action: "closeNow", field: "applicationsCloseAt" });
  await act({ action: "closeNow", field: "shortlistLockAt" });
  const teams = await act({ action: "previewTeams", seed: "loadtest" });
  await act({ action: "confirmTeams", drawId: teams.id });
  console.log(`  placed ${teams.result.placements.length}, open slots ${teams.result.openSlots.length}, free agents ${teams.result.freeAgents.length}`);
  await act({ action: "setPhase", phase: "discussion" });
  await new Promise((r) => setTimeout(r, 800));
  for (const ph of phones) ph.drain();

  step("Every team member types into the boxes (10 saves each, over the live connection)");
  const members = phones.filter((ph) => ph.data!.people[ph.pid]?.startupId);
  await Promise.all(
    members.map(async (ph) => {
      for (let i = 0; i < 10; i++) {
        await ph.save(pick(["b1", "b2", "b3", "b4", "b5"]), `typed by ${ph.pid} #${i} ${"x".repeat(Math.floor(Math.random() * 400))}`);
      }
    }),
  );

  step("Checking every phone has exactly the server's data");
  await new Promise((r) => setTimeout(r, 1500));
  for (const ph of phones) ph.drain();
  const truth = phones[0];
  const fresh = new Phone(people[0].id, logins[0].cookie);
  await fresh.open(); // a brand-new connection = what the server holds right now
  const want = JSON.stringify({ s: fresh.data!.startups, p: fresh.data!.people, a: fresh.data!.apps });
  let mismatched = 0;
  for (const ph of phones) {
    const got = JSON.stringify({ s: ph.data!.startups, p: ph.data!.people, a: ph.data!.apps });
    if (got !== want) mismatched++;
  }
  // Invariants on the final data.
  const final = fresh.data!;
  const seats = new Map<string, string>();
  let doubles = 0;
  let overShortlist = 0;
  for (const st of Object.values(final.startups) as J[]) {
    for (const id of [st.founderId, ...st.coFounderIds, ...Object.values(st.slots)].filter(Boolean) as string[]) {
      if (seats.has(id)) doubles++;
      seats.set(id, st.id);
    }
    for (const k of Object.keys(st.shortlist)) if (st.shortlist[k].length > 3) overShortlist++;
  }
  const overApplied = Object.values(
    (Object.values(final.apps) as J[]).filter((a) => a.status !== "withdrawn").reduce((m: J, a) => ((m[a.personId] = (m[a.personId] ?? 0) + 1), m), {}),
  ).filter((n) => (n as number) > 3).length;

  const usage = (await call("/api/admin/usage", undefined, A)).json;
  for (const ph of [...phones, fresh]) ph.ws.close();

  console.log("\n================ RESULT ================");
  console.log(`phones in sync with server : ${phones.length - mismatched}/${phones.length} (latest rev ${fresh.rev}, phone[0] rev ${truth.rev})`);
  console.log(`person in two startups     : ${doubles}`);
  console.log(`shortlists over 3          : ${overShortlist}`);
  console.log(`people with >3 applications: ${overApplied}`);
  console.log(`4th applications accepted  : ${wrongly4}`);
  console.log(`unexpected errors          : ${errors.length}${errors.length ? "\n  " + [...new Set(errors)].slice(0, 8).join("\n  ") : ""}`);
  console.log("\nlatency (ms)                 n     p50    p95    max");
  for (const [k, xs] of Object.entries(timings)) {
    if (xs.length < 3) continue;
    console.log(`${k.padEnd(26)} ${String(xs.length).padStart(5)} ${pct(xs, 50).toFixed(0).padStart(7)} ${pct(xs, 95).toFixed(0).padStart(6)} ${Math.max(...xs).toFixed(0).padStart(6)}`);
  }
  console.log(`\nbillable Durable Object requests used by this whole run: ${usage.billable} (free limit 100,000/day)`);
  const pass = mismatched === 0 && doubles === 0 && overShortlist === 0 && overApplied === 0 && wrongly4 === 0 && errors.length === 0;
  console.log(pass ? "\n✅ PASS" : "\n❌ FAIL");
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error("✗", e instanceof Error ? e.message : e);
  process.exit(1);
});
