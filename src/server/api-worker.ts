/// <reference types="@cloudflare/workers-types" />
/**
 * Local development only: runs just the backend (Durable Object) on :8787
 * while `next dev` serves the pages on :3000 and proxies /api to here.
 */
import { EventDO, type Env } from "./event-do";

export { EventDO };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) return env.EVENT.get(env.EVENT.idFromName("main")).fetch(req);
    return new Response("Backend only. Open the Next.js dev server on :3000.", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
