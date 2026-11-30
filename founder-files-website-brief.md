# Build: The Founder Files event website

Build a mobile-first web app for a one-day college startup-simulation event called **The Founder Files**. About 100 students use it on their phones; organisers use it on a laptop and a projector ("big screen"). Everything must update live on every device without refreshing.

## Event facts

- Date: Saturday 5 December 2026, 9:30 to 14:30 IST
- Venue: REC Seminar Hall, Saraswati Block
- All students are from the same college. Entry is free. No prizes.
- Students first fill a separate Google Form (not part of this app), join a WhatsApp group, and get this website's link there. They then **register on this website**.

## Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Firebase Firestore for data, using realtime listeners (`onSnapshot`) so every screen updates live
- Next.js API routes (server side, Firebase Admin SDK) for every write. Clients only read from Firestore, and Firestore rules block all client writes
- Deploy on Vercel. Config in `.env`: Firebase keys, `ADMIN_PASSWORD`, `SESSION_SECRET`
- Design for a 360px-wide phone first. Large tap targets, readable on a projector

## Roles

7 roles plus a flex slot. Default shape: **12 startups**, about 8 people each.

| Role | Per startup | How it's filled |
|---|---|---|
| Founder | 1 | Randomiser, before the event |
| Co-founder | 1 or 2 (6 startups get 2) | Randomiser, before the event |
| Tech Lead | 1 | Applies on event day |
| Design Lead | 1 | Applies on event day (also builds the team's PPT) |
| Marketing Lead | 1 | Applies on event day |
| Research Lead | 1 | Applies on event day |
| Operations & Finance Lead | 1 | Applies on event day |
| Flex slot | 1 | Applies on event day, open to any lead role |

If registrations are not about 100: `startups = min(12, floor(registrations / 8))`, `coFounderSeats = round(startups * 1.5)`. Store these as event settings that the admin can edit before running the randomiser.

## Phases

The admin switches the phase manually in the Control room. Every screen shows what's relevant to the current phase.

1. `registration`: registration open
2. `roles_out`: randomiser done, everyone sees their role (and founders see their startup)
3. `applications`: event day, leads apply to startups. Closes automatically at **10:55 IST**
4. `shortlisting`: founders shortlist. Locks automatically at **11:10 IST**
5. `teams`: the team draw is done, teams shown, free agents placed
6. `discussion`: teams fill in their 5 boxes, then add their PPT link
7. `presentations`: big-screen presentation mode

Auto-close times must be admin-overridable: the admin can extend or close early.

## Screens

### 1. Home (public)
- Event name, date, venue
- **Live countdown to `2026-12-05T09:00:00+05:30`** (days, hours, minutes, seconds). After that time, show the current phase instead
- Buttons: Register (while in `registration` phase) and Log in

### 2. Register (public, until Thursday 3 Dec 23:59 IST or until the admin closes it)
Fields:
- Full name, college email, phone (10 digits), department, year
- Role priorities: 1st, 2nd, 3rd choice. Three dropdowns from the 7 roles (Founder, Co-founder, Tech Lead, Design Lead, Marketing Lead, Research Lead, Operations & Finance Lead), **all three must be different**
- Skills: one line, max 80 characters
- LinkedIn or portfolio link (optional, must start with https://)
- Checkbox (required): "I agree that my name, role and skills line are shown on the event website"

Rules: one registration per email. Validate on the server. After submitting, show a confirmation and how to log in.

### 3. Log in
Email + last 4 digits of phone. No passwords. The server checks both and sets a signed httpOnly session cookie (JWT using `SESSION_SECRET`). On event day (5 Dec), the first login also sets `present = true` for that person.

### 4. My card (logged-in student)
- Their assigned role (after `roles_out`)
- Founders and co-founders: their startup card (problem, hint, real-life example) and their team members
- Leads during `applications`: browse the startup board, apply to **up to 3 startups**, either for their own assigned role or for a startup's flex slot. They can withdraw an application until applications close. Show how many applications each startup has for their role
- After the draw: their team, or "You're a free agent. An organiser will place you shortly."
- During `discussion`: a link to their team's 5 boxes

### 5. Startup board (everyone, also used on the big screen)
12 cards. Each card shows the startup's problem title, the easy problem, the hint, the real-life example, the founder and co-founders, and every slot as filled (with the person's name) or open. Add a `/board` route with a big-screen layout: large text and a grid that fits a 16:9 projector.

### 6. Founder desk (founder and co-founders of that startup)
- For each role slot (5 leads + flex): the list of applicants with name, department/year, skills line, portfolio link, and **how many startups that person applied to in total**
- A Shortlist toggle per applicant, with **max 3 per role slot**. Founder and co-founders share the same shortlist (any of them can edit)
- Locks at 11:10 or when the admin locks it
- After the draw: shows the final team

### 7. Team boxes (members of a team, during `discussion` and after)
Five text boxes, each labelled with its question and the role that leads it, with autosave (debounced, about 1 second). Any team member can edit any box; show "Saved" status.

| Box | Led by | Question |
|---|---|---|
| 1. The problem | Research Lead | Who has this problem, and how big is it? |
| 2. Our solution | Founder + Design Lead | What do you offer? Start from the hint, then make it your own |
| 3. How we build it | Tech Lead | What do you build first? Give it in 3 simple steps |
| 4. Users and money | Marketing Lead + Operations & Finance Lead | How do your first 100 customers find you, and who pays? |
| 5. How we grow | Co-founders | What changes when you go from 1 city to 10? |

Plus a "Team name" field and a "PPT link" field (Canva or Google Slides URL, must start with https://). Show a deadline note: PPT link by 13:20.

### 8. Presentation screen (`/present`, big screen)
The running order of the 12 teams, with the current team highlighted and Next/Previous buttons (admin only). Shows the current team's name, members, and a button to open their PPT link. If no PPT link exists, show the team's 5 boxes full-screen instead.

### 9. Control room (`/admin`, protected by `ADMIN_PASSWORD`)
- Stats: registrations, and demand per role at 1st, 2nd and 3rd choice
- Table of all people: search, edit any field, delete, toggle `present`
- Event settings: number of startups, co-founder seats, phase switch, application and shortlist deadlines
- **Run role randomiser** button: shows a preview and the seed, then needs a Confirm click to save. It can be re-run until confirmed; after confirming, show it as locked
- **Run team draw** button: same preview → confirm flow
- **Free agents panel:** lists unplaced present people and the open slots per startup; assign someone to a slot with a dropdown. Also allow moving any person between teams
- Export: download all data as CSV (people, teams)

## Randomiser 1: roles (Friday, before the event)

Use a **seeded PRNG** (for example mulberry32) with a seed shown to and editable by the admin, so the same seed always gives the same result. Save the seed and the full result in a `draws` document.

1. **Founders:** take everyone whose 1st choice is Founder, shuffle them, and the first `startups` of them become founders.
   - People in that group who were **not drawn** become co-founders while co-founder seats remain (in shuffled order).
   - Anyone still left goes on to their 2nd choice, then their 3rd (handled in steps 2 and 3).
   - If fewer than `startups` people chose Founder 1st, fill the remaining founder seats from people with Founder as their 2nd choice (shuffled), then 3rd, then from anyone left at random.
2. **Co-founders:** fill the remaining co-founder seats from people who ranked Co-founder highest (1st choice first, then 2nd, then 3rd, shuffled within each level), skipping anyone already assigned.
3. **Leads:** everyone else, in shuffled order, gets the highest-ranked **lead** role in their choices that still has room. The cap per lead role is `ceil(remainingPeople / 5)`, about 14. If none of their choices has room, give them the least-filled lead role.
4. **Startup draw:** shuffle the 12 problems and give one to each founder (no repeats). Shuffle the co-founders and deal them out so that `coFounderSeats - startups` startups get 2 and the rest get 1.
5. Phase moves to `roles_out` when the admin confirms.

## Randomiser 2: team draw (event day, 11:10)

Inputs: the founders' shortlists, plus `present` flags.

1. Build a list of every slot: each startup × (5 lead roles + flex).
2. Shuffle the slot list with the seed.
3. For each slot in order: candidates = that slot's shortlist, minus anyone already placed, minus anyone not `present`. If there are any candidates, pick one at random and place them. Otherwise leave the slot open.
4. Everyone who is `present`, is a lead, and wasn't placed becomes a free agent.
5. Show a preview: teams, open slots, free agents. The admin confirms, and the phase moves to `teams`. Free agents are then placed manually in the Control room.

## Data model (Firestore)

- `people/{id}`: name, email (lowercase, unique), phone, department, year, choices `[r1, r2, r3]`, skills, link, consent, assignedRole, startupId | null, present (bool), isFreeAgent (bool), createdAt
- `startups/{id}`: problemKey, title, problem, hint, example, founderId, coFounderIds `[]`, slots `{ tech, design, marketing, research, opsFinance, flex }` → personId | null, teamName, boxes `{ b1..b5 }`, pptLink, presentOrder
- `applications/{id}`: personId, startupId, slot (role key or `flex`), status: `applied | shortlisted | placed | not_placed | withdrawn`, createdAt
- `event/settings`: phase, startups, coFounderSeats, applicationsCloseAt, shortlistLockAt, countdownTarget, registrationOpen
- `draws/{id}`: type (`roles` or `teams`), seed, result snapshot, confirmedAt

Server-side rules to enforce: max 3 active applications per person; no applications after the deadline; max 3 shortlisted per startup slot; shortlist edits only by that startup's founder or co-founders; a person is placed in at most one startup.

## The 12 startup problems (seed data)

| Key | Title | Easy problem | Hint | Real-life example |
|---|---|---|---|---|
| ev | EV | Delivery riders on e-scooters lose time waiting for their batteries to charge | Swap the empty battery for a full one in 2 minutes | Battery Smart, Sun Mobility |
| fuel | Sustainable fuel | Farmers burn leftover crop stubble, which causes smog | Buy the stubble and turn it into fuel pellets or biogas | Takachar |
| edu | Education | Students in small towns can't afford good coaching | Low-cost video lessons on the phone, in local languages | Physics Wallah |
| health | Health | Villagers travel for hours to see a doctor about small problems | A video call with a doctor from the nearest health centre | eSanjeevani |
| agri | Agriculture | Farmers sell to middlemen at low prices | Connect farmers directly to shops and restaurants | Ninjacart, DeHaat |
| fintech | Fintech | Street vendors can't take digital payments or get small loans | QR payments, with the payment history used to give small loans | BharatPe |
| waste | Waste | Homes throw away dry waste that could be sold | Pick up scrap from homes and pay people for it | Kabadiwalla Connect |
| water | Water | People in apartments waste water because nobody pays for what they use | A water meter for each flat, so each pays for their own use | WEGoT |
| logistics | Logistics | Small shops need to move goods but can't afford a whole truck | Book a mini-truck by the trip from an app | Porter |
| wellness | Mental wellness | Students feel stressed but don't talk to anyone | Anonymous chat with trained listeners and counsellors | YourDOST |
| food | Food waste | Restaurants throw away good leftover food every night | Sell surplus food boxes at a discount before closing time | Too Good To Go |
| rural | Rural shops | Village shopkeepers travel to town to restock | Order stock on a phone app, delivered the next day | ElasticRun, Jumbotail |

Put these in a seed script, not hardcoded in components, so organisers can edit them.

## Testing

- A seed script that creates **100 fake students** with random role choices, so the full flow can be tested: registration → role randomiser → applications → shortlists → team draw → free agents → boxes → presentation
- Unit tests for both randomisers: the same seed gives the same result; no person is in two startups; seat counts are respected; founder overflow goes to co-founder first
- Test on a real phone and on a projector-size screen

## Out of scope

No payments, no email or SMS sending, no chat, no voting, no prizes, no scoring for judges.
