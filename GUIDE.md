# How to use The Founder Files website

The site has two sides: what **students** see on their phones, and the **Control room** organisers use on a laptop. Everything updates live, so nobody needs to refresh.

Replace `<site>` below with your live address, e.g. `https://thefounderfiles.yourname.workers.dev`.

---

## Part 1: For students

### Before the event (until Thursday 3 Dec, 23:59)

1. Open the link from the WhatsApp group and tap **Register**.
2. Fill in:
   - your full name, college email, phone (10 digits), department and year
   - your **1st, 2nd and 3rd role choices**, all different:

     | Role | What you do on the day |
     |---|---|
     | Founder | Runs the team discussion, makes the final call, pitches |
     | Co-founder | Picks the team with the founder, leads the growth plan |
     | Tech Lead | How to build it, in 3 simple steps |
     | Design Lead | What the product looks like; builds the team's PPT |
     | Marketing Lead | How the first customers find out |
     | Research Lead | Who has the problem, and how big it is |
     | Operations & Finance Lead | Who pays, and what it costs |

   - a one-line skills note, e.g. "Figma, made 2 college event posters"
   - optionally, a LinkedIn or portfolio link (must start with `https://`)
3. Tick the consent box and submit. You'll see **"You're in."**

> **Your login:** your email plus the **last 4 digits of your phone**. There's no password.

### Friday evening: see your role

Log in at `<site>/login` and open **My card**. Your pass shows its back: tap **Tap to reveal** to flip it and see your role. Roles are final: no trading or swapping.

- **Founders** also see their startup: the problem, a hint, and a real company that did something similar.
- **Co-founders** see the same startup and their founder.
- **Leads** see their role. They pick a startup on Saturday.

### Saturday

**9:30 Check-in.** Log in on your phone. Your first login on the day marks you **present**, which matters: anyone not checked in is skipped by the team draw. You can also show the QR code on your **My card** pass at the front desk.

**10:15 to 10:55, leads: talk and apply.**
1. Walk round the founders' tables and talk to them.
2. On **My card**, apply to **up to 3 startups**, either for **your role** or for their **flex slot**.
3. Each card shows how many people have already applied for your role. You can **withdraw** an application and pick another until 10:55.

**10:55 to 11:10, founders and co-founders: shortlist.**
1. Open **Founder desk**.
2. For each slot, look at the applicants: skills, portfolio, and how many startups each person applied to in total.
3. Tap **Shortlist** on up to **3 people per slot**. The founder and co-founders share one list, so any of you can change it.

**11:10 The team draw.** For every slot, the randomiser picks one person from that slot's shortlist. Nobody ends up in two teams. Your team appears on **My card** straight away.
- Not picked? You'll see *"You're a free agent. An organiser will place you shortly."* Stay near the front desk.

**11:30 Team discussion.** Open **Team boxes** and fill in the 5 boxes together. Anyone on the team can edit any box, and it saves by itself; look for **✓ Saved**.

| Box | Led by |
|---|---|
| 1. The problem | Research Lead |
| 2. Our solution | Founder + Design Lead |
| 3. How we build it | Tech Lead |
| 4. Users and money | Marketing + Ops & Finance Lead |
| 5. How we grow | Co-founders |

Also give your startup a **team name**.

**12:50 PPT.** The Design Lead builds a 6-slide deck in Canva or Google Slides: a title slide plus one slide per box. Paste the link into **PPT link** on Team boxes **by 13:20**, and make sure anyone with the link can view it.

**13:20 Presentations.** 3 minutes per team plus 1 minute of questions. At least 2 people must speak.

### If something goes wrong

| Problem | Fix |
|---|---|
| "That email and phone don't match" | Use the exact email you registered with, and the last 4 digits of the phone you gave |
| "Too many wrong attempts" | Wait 10 minutes, or ask an organiser |
| "Reconnecting…" at the bottom | Your internet dropped. It catches up by itself; switch to mobile data if the Wi-Fi is slow |
| A box says "Not saved yet" | Keep the page open; it retries until it saves |
| I didn't register | Go to the front desk; an organiser can add you |

---

## Part 2: For organisers (Control room)

Open `<site>/admin` on a laptop and enter the admin password. Tap **Lock** at the top when you leave the laptop.

### The tabs

| Tab | What it's for |
|---|---|
| **Live** | Switch phase, move deadlines (+5 min, +10 min, Close now, Edit), post an announcement on every screen, registration and role-demand numbers, free-plan usage |
| **Draws** | The role randomiser (Friday) and the team draw (11:10) |
| **Teams** | Place people with no team, move anyone, fill open slots, handle a founder who doesn't show up |
| **People** | Everyone, newest first, updating live. Search, edit any detail including the role, check in, move, delete, add a person. Tick boxes (or **Select all**) to check in, mark absent, set a role or delete many people at once |
| **Content** | Edit, add or delete the startup problems and hints (edits reach running startups instantly), edit team names and PPT links, and **Delete all registrations** (type `DELETE`) |
| **Pitches & export** | Running order, CSV exports, full backup and restore |

### Projector screens

- `<site>/board`: every startup and which slots are filled. Use it during applications and after the draw.
- `<site>/present`: the presentation screen. Log in to `/admin` on the same laptop first, and you'll get **Previous / Next**, the **← →** keys, and a 3-minute pitch timer.

### Thursday night

1. **Live → Timeline:** registration closes at 23:59 automatically. To close it early, tap **Close now**; to give extra time, tap **+10 min** or **Edit**.
2. Check **Numbers → Role demand** to see how many people want each role.
3. If you tested the site with fake sign-ups, clear them before the real ones: **Content → Delete all registrations** (download a backup first).

### Friday: run the role draw

1. **Pitches & export → Download full backup.**
2. **Draws → Randomiser 1.** The number of startups and co-founder seats is filled in. For roughly 100 people that's 12 and 18. If far fewer registered, tap **Use default**.
3. Note the **seed** (or tap the dice for a new one) and tap **Run role randomiser (preview)**. Check the result: roles, how many got their 1st choice, and the founders and co-founders per startup.
4. Not happy? Change the seed and run the preview again. Happy? Tap **Confirm and save**. Everyone now sees their role, and the phase changes to **Roles out**.
5. Post in WhatsApp: *"Roles are out! Log in at `<site>` to see yours."*

### Saturday, step by step

| Time | Do this |
|---|---|
| 9:30 | Put `/board` on the projector. Students log in, which checks them in. At the desk, scan a student's pass QR with your phone camera (logged in to `/admin`) and tap **Check in**. Watch **Numbers → Checked in** |
| 10:15 | **Live → Applications** |
| 10:40 | Check `/board` for startups with few applicants and post an **announcement**, e.g. "Food waste needs a Tech Lead!" |
| 10:55 | Applications close by themselves and the phase shows **Shortlisting**. Need more time? Tap **+5 min** on *Applications close* |
| 11:10 | Shortlists lock by themselves. **Download a backup**, then **Draws → Randomiser 2 → Run team draw (preview) → Confirm and save** |
| 11:20 | **Teams:** pick an open slot for each free agent from the dropdown. Teams under 6 people are flagged |
| 11:30 | **Live → Discussion** |
| 13:20 | **Live → Presentations**. Open `/present` on the projector laptop |
| 14:30 | **Pitches & export:** download the People and Teams CSVs and a full backup |

Every deadline is just a setting. Move any of them with **+5 / +10 min**, **Close now** or **Edit**, and every screen updates within a second.

### Fixing problems on the day

| Situation | What to do |
|---|---|
| **A founder doesn't show up** | **Teams:** on that startup's card, tap a co-founder's name under *Promote a co-founder* |
| **No founder or co-founder came** | Tap **Dissolve startup…**. Everyone in it becomes a free agent; place them in other teams |
| **Someone needs a different role** | **People → Edit → Assigned role**, or **Move** them straight into a seat, which sets the role |
| **Swap or move someone between teams** | **Move** on their row (People tab) or on their name (Teams tab). If the seat is taken, the person in it is shown as unplaced so you can move them too |
| **An open slot needs filling** | **Teams → Fill** on the empty slot |
| **A walk-in didn't register** | **People → + Add person.** They're marked present and can log in with their email and the last 4 digits of their phone |
| **Someone checked in but isn't here, or the other way round** | **People:** tap their **Check in / Checked in** button |
| **A problem or hint has a typo** | **Content →** the pencil on that problem. It updates on every screen straight away |
| **The team draw needs redoing** | **Draws → Reset team draw…** and type `RESET`. Founders and shortlists are kept |
| **Something went badly wrong** | **Pitches & export → Restore from a backup file…** puts everything back to that backup |

### Keep it safe

- **Download a backup** before each draw, and at the end of the day.
- **Don't redeploy or push code** during the event. Phones reconnect by themselves, but there's no reason to risk it.
- Keep **Numbers → Free-tier use today** in view. A normal event day uses about 20% of the free allowance.
- Print the CSV exports after the team draw, in case the Wi-Fi fails.
