import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In `npm run dev`, the backend runs separately on :8787 (wrangler.api.jsonc).
  // In production, worker.ts routes /api/* to the Durable Object directly.
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [{ source: "/api/:path*", destination: "http://127.0.0.1:8787/api/:path*" }];
  },
};

export default nextConfig;
