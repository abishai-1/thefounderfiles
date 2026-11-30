/**
 * Test-data tools, run against a running backend (local or deployed).
 *
 *   npm run tools -- fake 150             add 150 fake students
 *   npm run tools -- present              mark everyone checked in
 *   npm run tools -- apply                every unplaced lead applies to 1-3 startups
 *   npm run tools -- shortlist            fill every startup's shortlists
 *   npm run tools -- boxes                fill every team's boxes with sample text
 *   npm run tools -- wipe                 delete everyone and reset settings (asks first)
 *
 * Options: --url https://your-site.workers.dev   (default http://127.0.0.1:8787)
 *          --password <admin password>           (default: ADMIN_PASSWORD from env or .dev.vars)
 *
 * Fake students log in with fakeNNN@test.local and the last 4 digits of 9000000NNN.
 */
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const argv = process.argv.slice(2);
const opt = (name: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const positional = argv.filter((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
const [cmd, arg] = positional;

function devVar(name: string) {
  if (process.env[name]) return process.env[name];
  if (!existsSync(".dev.vars")) return undefined;
  const line = readFileSync(".dev.vars", "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).replace(/^"|"$/g, "");
}

const base = (opt("url") ?? "http://127.0.0.1:8787").replace(/\/$/, "");
const password = opt("password") ?? devVar("ADMIN_PASSWORD");

async function main() {
  if (!cmd) {
    console.log("Usage: npm run tools -- <fake N|present|apply|shortlist|boxes|wipe> [--url URL] [--password PW]");
    process.exit(1);
  }
  if (!password) throw new Error("No admin password: pass --password or set ADMIN_PASSWORD in .dev.vars");

  const login = await fetch(`${base}/api/admin/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!login.ok) throw new Error(`Admin login failed (${login.status}): ${await login.text()}`);
  const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0];

  let confirm: string | undefined;
  if (cmd === "wipe") {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ans = await rl.question(`This deletes EVERY person, team and application on ${base}. Type RESET to continue: `);
    rl.close();
    if (ans.trim() !== "RESET") return console.log("Cancelled.");
    confirm = "RESET";
  }

  const res = await fetch(`${base}/api/admin/dev`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ cmd, arg: arg ? Number(arg) || arg : undefined, confirm }),
  });
  const body = (await res.json()) as { message?: string; error?: string };
  if (!res.ok) throw new Error(body.error ?? `Failed (${res.status})`);
  console.log(`✓ ${body.message}`);
}

main().catch((e) => {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
