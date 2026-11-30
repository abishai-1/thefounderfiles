/// <reference types="@cloudflare/workers-types" />
/**
 * The Durable Object that IS the backend: one instance ("main") holds the
 * whole event, serves the HTTP API and pushes live changes over WebSockets.
 *
 * - State lives in memory and in this object's SQLite storage (one row per doc).
 * - Each operation runs to completion before the next one starts, so rules like
 *   "max 3 applications" can't be broken by two taps at the same moment.
 * - WebSockets use the hibernation API: idle connections cost nothing, and
 *   "ping" keep-alives are answered without waking the object.
 */
import { DurableObject } from "cloudflare:workers";
import problemsSeed from "../../data/problems.json";
import type { ClientMsg, LiveCol, ServerMsg, UsageInfo } from "../lib/wire";
import { readSession } from "./auth";
import * as core from "./core";
import { Changes, COLS, drawSummary, emptyState, HttpError, publicSnapshot, type Col, type Ctx, type State } from "./core";
import { handleHttp, type Usage } from "./http";

export interface Env {
  EVENT: DurableObjectNamespace<EventDO>;
  ADMIN_PASSWORD: string;
  SESSION_SECRET: string;
}

interface Attachment {
  pid: string | null;
  admin: boolean;
}

const utcDay = () => new Date().toISOString().slice(0, 10);

export class EventDO extends DurableObject<Env> {
  private s: State = emptyState();
  private rev = 0;
  private usageData: Usage = { day: utcDay(), httpRequests: 0, wsConnects: 0, wsMessages: 0 };

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(() => this.load());
  }

  // ---------------------------------------------------------------- storage

  private async load() {
    const all = await this.ctx.storage.list();
    const s = emptyState();
    for (const [key, value] of all) {
      if (key === "meta/rev") this.rev = Number(value) || 0;
      else if (key === "meta/usage") this.usageData = value as Usage;
      else {
        const i = key.indexOf("/");
        const col = key.slice(0, i) as Col;
        const id = key.slice(i + 1);
        if (col === "settings") s.settings = { ...s.settings, ...(value as State["settings"]) };
        else if ((COLS as string[]).includes(col)) (s[col] as Record<string, unknown>)[id] = value;
      }
    }
    this.s = s;
    // First boot: load the 12 problems and default settings.
    if (!Object.keys(s.problems).length || !all.has("settings/main")) {
      const ch = new Changes();
      const c: Ctx = { s, ch, now: Date.now() };
      if (!Object.keys(s.problems).length) core.seedProblems(c, problemsSeed);
      if (!all.has("settings/main")) ch.touch("settings");
      await this.persist(ch);
    }
  }

  private valueOf(col: Col, id: string): unknown {
    if (col === "settings") return this.s.settings;
    return (this.s[col] as Record<string, unknown>)[id];
  }

  private async persist(ch: Changes) {
    const puts: Record<string, unknown> = {};
    const dels: string[] = [];
    for (const key of ch.keys) {
      const i = key.indexOf("/");
      const v = this.valueOf(key.slice(0, i) as Col, key.slice(i + 1));
      if (v === undefined) dels.push(key);
      else puts[key] = v;
    }
    puts["meta/usage"] = this.usageData;
    // Issued without awaiting in between, so the storage layer commits them as one atomic batch.
    const ops: Promise<unknown>[] = [];
    const entries = Object.entries(puts);
    for (let i = 0; i < entries.length; i += 128) ops.push(this.ctx.storage.put(Object.fromEntries(entries.slice(i, i + 128))));
    for (let i = 0; i < dels.length; i += 128) ops.push(this.ctx.storage.delete(dels.slice(i, i + 128)));
    await Promise.all(ops);
  }

  // ---------------------------------------------------------------- mutations

  private async mutate<T>(fn: (c: Ctx) => T): Promise<T> {
    const backup = structuredClone(this.s);
    const ch = new Changes();
    let out: T;
    try {
      out = fn({ s: this.s, ch, now: Date.now() });
    } catch (e) {
      this.s = backup; // never leave half-applied changes behind
      throw e;
    }
    if (ch.size) {
      // Not awaited on purpose. Cloudflare's output gate holds back every reply and
      // broadcast until these writes are durable, and back-to-back writes are
      // coalesced, so operations don't queue behind disk latency. If a write ever
      // failed, the runtime restarts this object and it reloads the last saved state.
      this.persist(ch).catch((e) => console.error("persist failed", e));
      this.queueBroadcast(ch);
    }
    return out;
  }

  private async replace(next: State) {
    await this.ctx.storage.deleteAll();
    this.s = next;
    const ch = new Changes();
    ch.touch("settings");
    for (const col of COLS) if (col !== "settings") for (const id of Object.keys(next[col])) ch.touch(col, id);
    await this.persist(ch);
    this.pending.clear();
    this.rev++;
    await this.ctx.storage.put("meta/rev", this.rev);
    for (const ws of this.ctx.getWebSockets()) this.sendSnapshot(ws);
  }

  // ---------------------------------------------------------------- live

  private usage(): UsageInfo {
    if (this.usageData.day !== utcDay()) this.usageData = { day: utcDay(), httpRequests: 0, wsConnects: 0, wsMessages: 0 };
    const u = this.usageData;
    return { ...u, billable: u.httpRequests + u.wsConnects + Math.ceil(u.wsMessages / 20) };
  }

  private sendSnapshot(ws: WebSocket) {
    const att = (ws.deserializeAttachment() ?? { pid: null, admin: false }) as Attachment;
    const pid = att.pid && this.s.people[att.pid] ? att.pid : null;
    const msg: ServerMsg = {
      t: "snap",
      rev: this.rev,
      me: { pid, admin: att.admin },
      data: { ...publicSnapshot(this.s), priv: att.admin ? this.s.priv : {} },
      ...(att.admin ? { usage: this.usage() } : {}),
    };
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      /* socket already gone */
    }
  }

  /**
   * Changes are collected for up to 40ms and sent as one patch. Under a burst
   * (everyone pressing Apply at once) phones get one message instead of dozens,
   * and the object spends its time on the operations rather than on sending.
   */
  private pending = new Set<string>();
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  private queueBroadcast(ch: Changes) {
    for (const k of ch.keys) this.pending.add(k);
    if (!this.flushTimer) this.flushTimer = setTimeout(() => this.flush(), 40);
  }

  private flush() {
    this.flushTimer = null;
    if (!this.pending.size) return;
    const keys = this.pending;
    this.pending = new Set();
    this.rev++;
    this.ctx.storage.put("meta/rev", this.rev).catch(() => {});
    this.broadcast(keys);
  }

  private broadcast(keys: Set<string>) {
    const pub: [LiveCol, string, unknown][] = [];
    const adminOnly: [LiveCol, string, unknown][] = [];
    for (const key of keys) {
      const i = key.indexOf("/");
      const col = key.slice(0, i) as Col;
      const id = key.slice(i + 1);
      if (col === "emails") continue; // never leaves the server
      let v = this.valueOf(col, id);
      if (col === "draws" && v) v = drawSummary(v as core.StoredDraw);
      (col === "priv" ? adminOnly : pub).push([col, id, v ?? null]);
    }
    const pubMsg = JSON.stringify({ t: "patch", rev: this.rev, ch: pub } satisfies ServerMsg);
    const admMsg = JSON.stringify({ t: "patch", rev: this.rev, ch: [...pub, ...adminOnly], usage: this.usage() } satisfies ServerMsg);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as Attachment | null;
      try {
        ws.send(att?.admin ? admMsg : pubMsg);
      } catch {
        /* closed */
      }
    }
  }

  // ---------------------------------------------------------------- entry points

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/live") {
      if (req.headers.get("upgrade")?.toLowerCase() !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      this.usage();
      this.usageData.wsConnects++;
      const session = await readSession(this.env.SESSION_SECRET, req.headers.get("cookie"));
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ pid: session.pid, admin: session.admin } satisfies Attachment);
      this.sendSnapshot(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    this.usage();
    this.usageData.httpRequests++;
    return handleHttp(req, {
      state: () => this.s,
      mutate: (fn) => this.mutate(fn),
      replace: (next) => this.replace(next),
      env: this.env,
      usage: () => this.usage(),
    });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    this.usage();
    this.usageData.wsMessages++;
    if (typeof message !== "string" || message.length > 20_000) return;
    let msg: ClientMsg;
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    if (msg.t === "sync") return this.sendSnapshot(ws);
    if (msg.t === "team") {
      const att = ws.deserializeAttachment() as Attachment | null;
      const reply = (ok: boolean, error?: string) => {
        try {
          ws.send(JSON.stringify({ t: "ack", seq: msg.seq, ok, ...(error ? { error } : {}) } satisfies ServerMsg));
        } catch {
          /* closed */
        }
      };
      if (!att?.pid) return reply(false, "Please log in again.");
      try {
        await this.mutate((c) => core.saveTeamField(c, att.pid!, msg.field as core.TeamField, msg.value));
        reply(true);
      } catch (e) {
        reply(false, e instanceof HttpError ? e.message : "Couldn't save. Try again.");
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code, "closing");
    } catch {
      /* already closed */
    }
  }

  async webSocketError() {
    /* the client reconnects by itself */
  }
}
