"use client";
/**
 * One WebSocket to the backend keeps every screen live.
 *
 * - On connect the server sends a full snapshot; after that, small patches.
 * - If a patch is missed (gap in `rev`), we ask for a fresh snapshot.
 * - Reconnects automatically with backoff, immediately when the tab becomes
 *   visible again or the phone comes back online, and detects dead
 *   connections with a ping every 25s.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { BOX_KEYS, SLOT_KEYS } from "./constants";
import { DEFAULT_SETTINGS } from "./time";
import type { Application, Person, PersonPrivate, Problem, Settings, Startup } from "./types";
import type { DrawSummary, LiveData, ServerMsg, UsageInfo } from "./wire";

export type ConnStatus = "connecting" | "open" | "offline";

export interface Me {
  pid: string | null;
  admin: boolean;
  loaded: boolean;
}

interface Snap {
  data: LiveData | null;
  rev: number;
  me: Me;
  status: ConnStatus;
  usage?: UsageInfo;
}

const SERVER_SNAP: Snap = { data: null, rev: -1, me: { pid: null, admin: false, loaded: false }, status: "connecting" };
let snap: Snap = SERVER_SNAP;
const listeners = new Set<() => void>();
function emit(next: Partial<Snap>) {
  snap = { ...snap, ...next };
  listeners.forEach((l) => l());
}

// ---------------------------------------------------------------------------
// Connection

let ws: WebSocket | null = null;
let started = false;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let pingTimer: ReturnType<typeof setInterval> | undefined;
let pongTimer: ReturnType<typeof setTimeout> | undefined;
let snapWaiters: (() => void)[] = [];
let seq = 0;
const pending = new Map<number, { resolve: () => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();

function liveUrl() {
  const explicit = process.env.NEXT_PUBLIC_LIVE_HOST;
  // `npm run dev`: pages on :3000, backend on :8787 (cookies are shared across ports).
  const host = explicit || (location.port === "3000" ? `${location.hostname}:8787` : location.host);
  return `${location.protocol === "https:" ? "wss" : "ws"}://${host}/api/live`;
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  connect();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (ws?.readyState === WebSocket.OPEN) ping();
    else reconnectNow();
  });
  window.addEventListener("online", reconnectNow);
}

function reconnectNow() {
  retry = 0;
  connect();
}

function connect() {
  clearTimeout(retryTimer);
  if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) return;
  let sock: WebSocket;
  try {
    sock = new WebSocket(liveUrl());
  } catch {
    schedule();
    return;
  }
  ws = sock;
  if (snap.status === "open") emit({ status: "connecting" });
  sock.onopen = () => {
    retry = 0;
    clearInterval(pingTimer);
    pingTimer = setInterval(ping, 25_000);
  };
  sock.onmessage = (e) => {
    if (e.data === "pong") {
      clearTimeout(pongTimer);
      return;
    }
    try {
      handle(JSON.parse(String(e.data)) as ServerMsg);
    } catch {
      /* ignore malformed */
    }
  };
  sock.onclose = () => {
    if (ws !== sock) return;
    ws = null;
    clearInterval(pingTimer);
    clearTimeout(pongTimer);
    emit({ status: "offline" });
    for (const [, p] of pending) {
      clearTimeout(p.timer);
      p.reject(new Error("offline"));
    }
    pending.clear();
    schedule();
  };
  sock.onerror = () => {
    try {
      sock.close();
    } catch {
      /* noop */
    }
  };
}

function schedule() {
  clearTimeout(retryTimer);
  const delay = Math.min(10_000, 500 * 2 ** retry) * (0.6 + Math.random() * 0.8);
  retry++;
  retryTimer = setTimeout(connect, delay);
}

function ping() {
  const sock = ws;
  if (!sock || sock.readyState !== WebSocket.OPEN) return;
  try {
    sock.send("ping");
  } catch {
    return;
  }
  clearTimeout(pongTimer);
  // No pong within 8s: the connection is dead even if the browser hasn't noticed.
  pongTimer = setTimeout(() => {
    try {
      sock.close();
    } catch {
      /* noop */
    }
    if (ws === sock) sock.onclose?.(new CloseEvent("close"));
  }, 8_000);
}

function send(obj: unknown): boolean {
  if (!ws || ws.readyState !== WebSocket.OPEN) return false;
  try {
    ws.send(JSON.stringify(obj));
    return true;
  } catch {
    return false;
  }
}

function handle(msg: ServerMsg) {
  if (msg.t === "snap") {
    emit({ data: msg.data, rev: msg.rev, me: { ...msg.me, loaded: true }, status: "open", usage: msg.usage ?? snap.usage });
    const w = snapWaiters;
    snapWaiters = [];
    w.forEach((f) => f());
    return;
  }
  if (msg.t === "patch") {
    if (!snap.data) return;
    if (msg.rev !== snap.rev + 1) {
      send({ t: "sync" }); // missed something; get a fresh copy
      return;
    }
    const orig = snap.data;
    const next: LiveData = { ...orig };
    for (const [col, id, v] of msg.ch) {
      if (col === "settings") {
        next.settings = v as Settings;
        continue;
      }
      if (next[col] === orig[col]) (next as unknown as Record<string, unknown>)[col] = { ...orig[col] };
      const rec = next[col] as Record<string, unknown>;
      if (v === null) delete rec[id];
      else rec[id] = v;
    }
    emit({ data: next, rev: msg.rev, usage: msg.usage ?? snap.usage, status: "open" });
    return;
  }
  if (msg.t === "ack") {
    const p = pending.get(msg.seq);
    if (!p) return;
    pending.delete(msg.seq);
    clearTimeout(p.timer);
    if (msg.ok) p.resolve();
    else p.reject(new Error(msg.error || "Couldn't save."));
  }
}

/** Reconnects so the server picks up a new login cookie. Resolves on the next snapshot. */
export function refreshMe(): Promise<void> {
  start();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 8000);
    snapWaiters.push(() => {
      clearTimeout(t);
      resolve();
    });
    const old = ws;
    ws = null;
    if (old) {
      old.onclose = null;
      try {
        old.close();
      } catch {
        /* noop */
      }
    }
    reconnectNow();
  });
}

/** Saves a team box over the live connection, falling back to HTTP. */
export async function saveTeamField(field: string, value: string): Promise<void> {
  start();
  const viaHttp = async () => {
    const res = await fetch("/api/team", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ field, value }) });
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(j.error || "Couldn't save.");
    }
  };
  const id = ++seq;
  const viaWs = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("timeout"));
    }, 6000);
    pending.set(id, { resolve, reject, timer });
    if (!send({ t: "team", seq: id, field, value })) {
      clearTimeout(timer);
      pending.delete(id);
      reject(new Error("offline"));
    }
  });
  try {
    await viaWs;
  } catch (e) {
    const m = (e as Error).message;
    if (m === "offline" || m === "timeout") return viaHttp();
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Hooks

function subscribe(cb: () => void) {
  start();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function useSnap(): Snap {
  return useSyncExternalStore(subscribe, () => snap, () => SERVER_SNAP);
}

export function useConnection(): { status: ConnStatus; everConnected: boolean } {
  const s = useSnap();
  return { status: s.status, everConnected: !!s.data };
}

export function useSettings(): { settings: Settings; ready: boolean } {
  const s = useSnap();
  return { settings: s.data?.settings ?? { ...DEFAULT_SETTINGS, updatedAt: "" }, ready: !!s.data };
}

export function normalizeStartup(s: Startup): Startup {
  return {
    ...s,
    coFounderIds: s.coFounderIds ?? [],
    slots: Object.fromEntries(SLOT_KEYS.map((k) => [k, s.slots?.[k] ?? null])) as Startup["slots"],
    shortlist: Object.fromEntries(SLOT_KEYS.map((k) => [k, s.shortlist?.[k] ?? []])) as unknown as Startup["shortlist"],
    appCounts: Object.fromEntries(SLOT_KEYS.map((k) => [k, s.appCounts?.[k] ?? 0])) as unknown as Startup["appCounts"],
    boxes: Object.fromEntries(BOX_KEYS.map((k) => [k, s.boxes?.[k] ?? ""])) as Startup["boxes"],
  };
}

export function useStartups() {
  const s = useSnap();
  const rec = s.data?.startups;
  const startups = useMemo(
    () =>
      Object.values(rec ?? {})
        .map(normalizeStartup)
        .sort((a, b) => a.presentOrder - b.presentOrder || a.title.localeCompare(b.title)),
    [rec],
  );
  return { startups, ready: !!s.data };
}

export function usePeople() {
  const s = useSnap();
  const rec = s.data?.people;
  const people = useMemo(() => Object.values(rec ?? {}).sort((a: Person, b: Person) => a.name.localeCompare(b.name)), [rec]);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  return { people, byId, ready: !!s.data };
}

export function useApplications(filter?: { field: "personId" | "startupId"; value: string | null | undefined }) {
  const s = useSnap();
  const rec = s.data?.apps;
  const field = filter?.field;
  const value = filter?.value;
  const applications = useMemo(() => {
    const all = Object.values(rec ?? {}) as Application[];
    if (!field) return all;
    if (!value) return [];
    return all.filter((a) => a[field] === value);
  }, [rec, field, value]);
  return { applications, ready: !!s.data };
}

export function useDraw(id: string | null | undefined): DrawSummary | null {
  const s = useSnap();
  return id ? s.data?.draws[id] ?? null : null;
}

export function useProblems(): Problem[] {
  const rec = useSnap().data?.problems;
  return useMemo(() => Object.values(rec ?? {}).sort((a, b) => a.title.localeCompare(b.title)), [rec]);
}

export function useProblemTitles(): Map<string, string> {
  const s = useSnap();
  const rec = s.data?.problems;
  return useMemo(() => new Map(Object.values(rec ?? {}).map((p) => [p.key, p.title])), [rec]);
}

/** Admins only: email + phone for everyone. */
export function usePrivate(): Record<string, PersonPrivate> {
  return useSnap().data?.priv ?? EMPTY;
}
const EMPTY: Record<string, PersonPrivate> = {};

export function useUsage(): UsageInfo | undefined {
  return useSnap().usage;
}

export function useMe(): Me {
  return useSnap().me;
}

/** The logged-in person's live public record. */
export function useMyPerson() {
  const me = useMe();
  const { byId, ready } = usePeople();
  return { me, person: me.pid ? byId.get(me.pid) ?? null : null, ready: me.loaded && ready };
}

/**
 * Re-renders every `interval` ms with the current time. Returns 0 during
 * server rendering and hydration (so the HTML always matches), then the real
 * time from the first client render on.
 */
export function useNow(interval = 1000) {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Tick on exact multiples of `interval` (e.g. on each whole second), so a
    // countdown never skips or doubles a second because of timer drift.
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const n = Date.now();
      setNow(n);
      t = setTimeout(tick, interval - (n % interval) + 5);
    };
    tick();
    return () => clearTimeout(t);
  }, [interval]);
  return hydrated ? now : 0;
}
const noopSubscribe = () => () => {};
