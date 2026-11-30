/** Messages on the /api/live WebSocket. Plain "ping"/"pong" strings are keep-alives. */
import type { Application, Person, PersonPrivate, Problem, Settings, Startup } from "./types";

export interface DrawSummary {
  id: string;
  type: "roles" | "teams";
  seed: string;
  createdAt: string;
  confirmedAt: string | null;
}

export interface LiveData {
  settings: Settings;
  people: Record<string, Person>;
  startups: Record<string, Startup>;
  apps: Record<string, Application>;
  problems: Record<string, Problem>;
  draws: Record<string, DrawSummary>;
  priv: Record<string, PersonPrivate>; // admins only; empty for everyone else
}

export type LiveCol = keyof LiveData;

export interface UsageInfo {
  day: string;
  httpRequests: number;
  wsConnects: number;
  wsMessages: number;
  /** Approximate billable Durable Object requests today (free limit 100,000). */
  billable: number;
}

export type ServerMsg =
  | { t: "snap"; rev: number; me: { pid: string | null; admin: boolean }; data: LiveData; usage?: UsageInfo }
  | { t: "patch"; rev: number; ch: [LiveCol, string, unknown][]; usage?: UsageInfo }
  | { t: "ack"; seq: number; ok: boolean; error?: string };

export type ClientMsg = { t: "sync" } | { t: "team"; seq: number; field: string; value: string };
