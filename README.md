# The Founder Files

Live event website for the one-day startup simulation. Everything runs on **Cloudflare's free plan**, with no other services, accounts or credit card:

- **Frontend:** Next.js 15 + Tailwind, built with OpenNext.
- **Backend:** one Cloudflare **Durable Object** (`src/server/event-do.ts`). It holds the whole event in its own SQLite storage, serves `/api/*`, and pushes every change to every open screen over a WebSocket.
- **Event rules:** all of them live in `src/server/core.ts` as plain functions, tested end to end in `tests/flow.test.ts`.

All times and deadlines are settings, changed from the Control room. Nothing is hard-coded.

## Deploy (first time, about 10 minutes)

1. Create a free account at dash.cloudflare.com (no card needed).
2. In this folder:
   ```
   npm install
   npx wrangler login                       # opens the browser once
   npx wrangler secret put ADMIN_PASSWORD   # the Control room password
   npx wrangler secret put SESSION_SECRET   # any long random string, 32+ characters
   npm run deploy
   ```
3. The site is live at `https://thefounderfiles.<your-subdomain>.workers.dev`. The 12 startup problems and the default settings load automatically on first use.

If a secret is missing when you deploy, set it and run `npm run deploy` again.

## Free-plan budget

Free counters reset at **05:30 IST**, so the whole event day counts against one daily allowance.

| Limit (per day) | Saturday, 150 people, pessimistic estimate |
|---|---|
| 100,000 Worker requests | about 20,000 |
| 100,000 Durable Object requests | about 15,000 |
| 13,000 GB-s of run time | about 3,000 |

The Control room shows live usage (**Live controls → Numbers**). A full 150-person rehearsal of the day (`npm run loadtest`) uses about 1,500.

## Local development

```
cp .dev.vars.example .dev.vars    # set ADMIN_PASSWORD and SESSION_SECRET
npm run dev:api                   # backend on :8787 (terminal 1)
npm run dev                       # pages on http://localhost:3000 (terminal 2)
npm test                          # randomiser tests + the whole-Saturday flow test
npm run preview                   # the exact production build, locally
```

## Rehearse Saturday

```
npm run loadtest -- --people 150 --yes-wipe                  # local backend; WIPES its data
npm run loadtest -- --people 150 --yes-wipe --url https://…  --password …   # a deployed copy
```

It simulates 150 phones at full speed: logins, live connections, applications, founders racing to shortlist, the team draw, and box typing. It then checks that every phone ends up with exactly the server's data and that no rule was broken.

Test data on any copy (local or deployed):

```
npm run tools -- fake 100 --url https://… --password …    # fake001@test.local, code = last 4 of 9000000001
npm run tools -- present | apply | shortlist | boxes
npm run tools -- wipe                                      # asks you to type RESET
```

**Before the real registration opens, wipe the test data:** `npm run tools -- wipe --url https://… --password …`

## Screens

| Route | Who |
|---|---|
| `/` | Everyone: countdown, then the current phase |
| `/register`, `/login` | Students |
| `/me` | My card: role, startup, applications, team |
| `/startups` | Startup board (phone/laptop) |
| `/board` | Startup board for the projector (16:9) |
| `/desk` | Founder desk: shortlisting |
| `/team` | Team boxes with autosave and the PPT link |
| `/present` | Presentation screen. The admin drives it with ←/→, Next/Previous and a pitch timer |
| `/admin` | Control room (password) |

## Control room cheat sheet

- **Live controls:** one-click phase switch; +5 / +10 min / close now on every deadline; reopen registration; an announcement banner on every screen; role demand; free-tier usage.
- **Draws:** seeded preview, then confirm. A confirm is refused if registrations or shortlists changed since the preview. Reset is behind typing `RESET`.
- **Teams & free agents:** place unplaced people with one dropdown; Move anyone; Fill any open slot; promote a co-founder if the founder is absent; dissolve or restore a startup.
- **People:** search and filter, edit any field (including role), toggle present, delete, add a walk-in.
- **Presentations & export:** running order, CSV export, **full backup download** and **restore from backup**.

## Event-day rules of thumb

- **Don't deploy during the event.** A deploy restarts the backend. Phones reconnect by themselves within seconds, but there's no reason to risk it.
- **Download a backup** before the role draw and before the team draw (Presentations & export → Backup).
- **Print the draw results** (CSV export) in case the hall Wi-Fi fails.
- Tell students to switch to **mobile data** if the Wi-Fi is slow. The site is light.

Editing a startup problem: change `data/problems.json` before the first deploy. After that, edit the startup in a backup file and restore it, before the role draw.
