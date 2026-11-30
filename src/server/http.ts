/**
 * HTTP API, served by the Durable Object. Same routes the pages call.
 */
import { BOXES, ROLE_LABELS, SLOT_KEYS, SLOT_LABELS, type SlotKey } from "../lib/constants";
import { registrationIsOpen } from "../lib/time";
import type { Person, PersonPrivate } from "../lib/types";
import type { RegisterInput } from "../lib/validate";
import { ADMIN_COOKIE, clearCookie, cookie, readSession, safeEqual, signToken, STUDENT_COOKIE, type Session } from "./auth";
import * as core from "./core";
import { HttpError, type Ctx, type State } from "./core";

export interface Env {
  ADMIN_PASSWORD: string;
  SESSION_SECRET: string;
}

export interface Usage {
  day: string;
  httpRequests: number;
  wsConnects: number;
  wsMessages: number;
}

export interface Host {
  state(): State;
  /** Runs fn against the live state, then persists and broadcasts what changed. Restores state if fn throws. */
  mutate<T>(fn: (c: Ctx) => T): Promise<T>;
  /** Replaces the whole state (restore from backup). */
  replace(next: State): Promise<void>;
  env: Env;
  usage(): Usage;
}

const json = (data: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(data ?? { ok: true }), {
    ...init,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(init.headers ?? {}) },
  });

async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  const text = await req.text();
  if (text.length > 2_000_000) throw new HttpError(413, "Request too large.");
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(400, "Invalid request body");
  }
}

// --- login rate limiting (per email and per IP, in memory) -----------------
const failures = new Map<string, { n: number; until: number }>();
function checkRate(keys: string[], now: number) {
  for (const k of keys) {
    const f = failures.get(k);
    if (f && f.n >= 8 && f.until > now) {
      throw new HttpError(429, `Too many wrong attempts. Try again in ${Math.ceil((f.until - now) / 60000)} min, or ask an organiser.`);
    }
  }
}
function noteFailure(keys: string[], now: number) {
  for (const k of keys) {
    const f = failures.get(k);
    const fresh = !f || f.until <= now;
    failures.set(k, { n: fresh ? 1 : f.n + 1, until: now + 10 * 60_000 });
  }
  if (failures.size > 5000) failures.clear();
}

// ---------------------------------------------------------------------------

export async function handleHttp(req: Request, host: Host): Promise<Response> {
  try {
    return await route(req, host);
  } catch (e) {
    if (e instanceof HttpError) {
      const errors = (e as HttpError & { errors?: Record<string, string> }).errors;
      return json({ error: e.message, ...(errors ? { errors } : {}) }, { status: e.status });
    }
    console.error(e);
    return json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
}

async function route(req: Request, host: Host): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "");
  const m = req.method;
  const secure = url.protocol === "https:";
  const secret = host.env.SESSION_SECRET;
  const session: Session = await readSession(secret, req.headers.get("cookie"));

  const requireStudent = () => {
    if (!session.pid || !host.state().people[session.pid]) throw new HttpError(401, "Please log in first.");
    return session.pid;
  };
  const requireAdmin = () => {
    if (!session.admin) throw new HttpError(401, "Admin login required.");
  };

  // ---- public ----
  if (path === "/api/me" && m === "GET") {
    const pid = session.pid && host.state().people[session.pid] ? session.pid : null;
    return json({ pid, admin: session.admin });
  }

  if (path === "/api/register" && m === "POST") {
    const b = await body<Partial<RegisterInput>>(req);
    if (!registrationIsOpen(host.state().settings)) throw new HttpError(403, "Registration is closed.");
    const input: RegisterInput = {
      name: String(b.name ?? "").slice(0, 120),
      email: String(b.email ?? "").slice(0, 200),
      phone: String(b.phone ?? "").slice(0, 20),
      department: String(b.department ?? "").slice(0, 80),
      year: String(b.year ?? "").slice(0, 30),
      choices: Array.isArray(b.choices) ? (b.choices.slice(0, 3).map(String) as RegisterInput["choices"]) : [],
      skills: String(b.skills ?? "").slice(0, 120),
      link: String(b.link ?? "").slice(0, 300),
      consent: b.consent === true,
    };
    await host.mutate((c) => core.registerPerson(c, input));
    return json({ ok: true });
  }

  if (path === "/api/login" && m === "POST") {
    const b = await body<{ email?: string; last4?: string }>(req);
    const email = String(b.email ?? "").trim().toLowerCase();
    const last4 = String(b.last4 ?? "").trim();
    if (!email || !/^\d{4}$/.test(last4)) throw new HttpError(400, "Enter your email and the last 4 digits of your phone.");
    const ip = req.headers.get("cf-connecting-ip") ?? "local";
    const keys = [`e:${email}`, `ip:${ip}`];
    const now = Date.now();
    checkRate(keys, now);
    let pid: string;
    try {
      pid = await host.mutate((c) => core.login(c, email, last4));
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) noteFailure(keys, now);
      throw e;
    }
    for (const k of keys) failures.delete(k);
    return json({ ok: true, pid }, { headers: { "set-cookie": cookie(STUDENT_COOKIE, await signToken(secret, { pid }, 30), { days: 30, secure }) } });
  }

  if (path === "/api/logout" && m === "POST") {
    return json({ ok: true }, { headers: { "set-cookie": clearCookie(STUDENT_COOKIE, secure) } });
  }

  // ---- students ----
  if (path === "/api/applications" && (m === "POST" || m === "DELETE")) {
    const pid = requireStudent();
    const b = await body<{ startupId?: string; slot?: SlotKey }>(req);
    if (!b.startupId) throw new HttpError(400, "Pick a startup.");
    if (m === "POST") {
      if (!b.slot) throw new HttpError(400, "Pick a slot.");
      await host.mutate((c) => core.apply(c, pid, String(b.startupId), b.slot!));
    } else {
      await host.mutate((c) => core.withdraw(c, pid, String(b.startupId)));
    }
    return json({ ok: true });
  }

  if (path === "/api/shortlist" && m === "POST") {
    const pid = requireStudent();
    const b = await body<{ applicationId?: string; on?: boolean }>(req);
    if (!b.applicationId || typeof b.on !== "boolean") throw new HttpError(400, "Missing application.");
    await host.mutate((c) => core.setShortlist(c, pid, String(b.applicationId), b.on!));
    return json({ ok: true });
  }

  if (path === "/api/team" && m === "POST") {
    const pid = requireStudent();
    const b = await body<{ field: core.TeamField; value: string }>(req);
    await host.mutate((c) => core.saveTeamField(c, pid, b.field, b.value));
    return json({ ok: true });
  }

  // ---- admin ----
  if (path === "/api/admin/login" && m === "POST") {
    const b = await body<{ password?: string }>(req);
    const expected = host.env.ADMIN_PASSWORD;
    if (!expected) throw new HttpError(500, "ADMIN_PASSWORD is not configured.");
    const ip = req.headers.get("cf-connecting-ip") ?? "local";
    const keys = [`admin:${ip}`];
    const now = Date.now();
    checkRate(keys, now);
    if (!b.password || !safeEqual(String(b.password), expected)) {
      noteFailure(keys, now);
      await new Promise((r) => setTimeout(r, 500));
      throw new HttpError(401, "Wrong password.");
    }
    return json({ ok: true }, { headers: { "set-cookie": cookie(ADMIN_COOKIE, await signToken(secret, { admin: true }, 7), { days: 7, secure }) } });
  }

  if (path === "/api/admin/logout" && m === "POST") {
    return json({ ok: true }, { headers: { "set-cookie": clearCookie(ADMIN_COOKIE, secure) } });
  }

  if (path.startsWith("/api/admin/")) requireAdmin();

  if (path === "/api/admin/people") {
    if (m === "GET") {
      const s = host.state();
      return json({ people: Object.values(s.people).map((p) => ({ ...p, ...(s.priv[p.id] ?? { email: "", phone: "" }) })) });
    }
    const b = await body<Record<string, unknown>>(req);
    if (m === "POST") {
      const id = await host.mutate((c) => core.addWalkIn(c, b as Record<string, string>));
      return json({ ok: true, id });
    }
    const id = String(b.id ?? "");
    if (!id) throw new HttpError(400, "Missing person id.");
    if (m === "PATCH") {
      const { id: _drop, ...patch } = b;
      void _drop;
      await host.mutate((c) => core.updatePerson(c, id, patch as Partial<Person & PersonPrivate>));
      return json({ ok: true });
    }
    if (m === "DELETE") {
      await host.mutate((c) => core.deletePerson(c, id));
      return json({ ok: true });
    }
  }

  if (path === "/api/admin/action" && m === "POST") {
    const b = await body<core.ActionBody>(req);
    const out = await host.mutate((c) => core.adminAction(c, b));
    return json(out);
  }

  if (path === "/api/admin/dev" && m === "POST") {
    const b = await body<{ cmd?: string; arg?: unknown; confirm?: string }>(req);
    if (b.cmd === "wipe" && b.confirm !== "RESET") throw new HttpError(400, "Type RESET to confirm.");
    const msg = await host.mutate((c) => core.devTool(c, String(b.cmd), b.arg));
    return json({ ok: true, message: msg });
  }

  if (path === "/api/admin/usage" && m === "GET") return json(host.usage());

  if (path === "/api/admin/export" && m === "GET") {
    return exportFile(host.state(), url.searchParams.get("type") ?? "people");
  }

  if (path === "/api/admin/restore" && m === "POST") {
    const b = await body<{ backup?: { state?: State } }>(req);
    const st = b.backup?.state;
    if (!st || typeof st !== "object" || !st.settings || !st.people || !st.startups) throw new HttpError(400, "That doesn't look like a Founder Files backup.");
    const next = core.emptyState();
    for (const col of core.COLS) if (st[col]) (next as unknown as Record<string, unknown>)[col] = st[col];
    await host.replace(next);
    return json({ ok: true });
  }

  throw new HttpError(404, "Not found.");
}

// ---------------------------------------------------------------------------
// Exports

function csv(rows: (string | number | boolean | null | undefined)[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = v === null || v === undefined ? "" : String(v);
          const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // no spreadsheet formulas
          return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
        })
        .join(","),
    )
    .join("\n");
}

function exportFile(s: State, type: string): Response {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  if (type === "backup") {
    return new Response(JSON.stringify({ app: "thefounderfiles", version: 1, exportedAt: new Date().toISOString(), state: s }), {
      headers: { "content-type": "application/json", "content-disposition": `attachment; filename="founder-files-backup-${stamp}.json"` },
    });
  }
  const startups = Object.values(s.startups).sort((a, b) => a.presentOrder - b.presentOrder);
  const name = (id: string | null) => (id ? s.people[id]?.name ?? "" : "");
  const role = (r: string | null | undefined) => (r ? ROLE_LABELS[r as keyof typeof ROLE_LABELS] ?? r : "");
  let body: string;
  if (type === "teams") {
    body = csv([
      ["Order", "Startup", "Team name", "Founder", "Co-founders", ...SLOT_KEYS.map((k) => SLOT_LABELS[k]), "PPT link", ...BOXES.map((b) => b.title), "Dissolved"],
      ...startups.map((x) => [
        x.presentOrder,
        x.title,
        x.teamName,
        name(x.founderId),
        x.coFounderIds.map(name).join("; "),
        ...SLOT_KEYS.map((k) => name(x.slots[k])),
        x.pptLink,
        ...BOXES.map((b) => x.boxes[b.key]),
        x.dissolved,
      ]),
    ]);
  } else {
    const appCount = new Map<string, number>();
    for (const a of Object.values(s.apps)) if (a.status !== "withdrawn") appCount.set(a.personId, (appCount.get(a.personId) ?? 0) + 1);
    body = csv([
      ["Name", "Email", "Phone", "Department", "Year", "Choice 1", "Choice 2", "Choice 3", "Skills", "Link", "Assigned role", "Startup", "Slot", "Present", "Free agent", "Walk-in", "Applications", "Registered at"],
      ...Object.values(s.people)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((x) => [
          x.name,
          s.priv[x.id]?.email,
          s.priv[x.id]?.phone,
          x.department,
          x.year,
          ...[0, 1, 2].map((i) => role(x.choices?.[i])),
          x.skills,
          x.link,
          role(x.assignedRole),
          x.startupId ? s.startups[x.startupId]?.title ?? x.startupId : "",
          x.slot ? SLOT_LABELS[x.slot] : "",
          x.present,
          x.isFreeAgent,
          x.walkIn,
          appCount.get(x.id) ?? 0,
          x.createdAt,
        ]),
    ]);
  }
  return new Response("﻿" + body, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="founder-files-${type}-${stamp}.csv"` },
  });
}
