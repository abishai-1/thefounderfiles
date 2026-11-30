"use client";
import { LinkButton, Label } from "@/components/ui";
import { PHASE_BLURBS, PHASE_LABELS } from "@/lib/constants";
import { useMe, useNow, useSettings } from "@/lib/live";
import { effectivePhase, fmtDateTime, fmtTime, ms, registrationIsOpen } from "@/lib/time";

function Countdown({ target, now }: { target: number; now: number }) {
  const left = Math.max(0, target - now);
  const parts = [
    { v: Math.floor(left / 86400000), l: "days" },
    { v: Math.floor((left / 3600000) % 24), l: "hours" },
    { v: Math.floor((left / 60000) % 60), l: "min" },
    { v: Math.floor((left / 1000) % 60), l: "sec" },
  ];
  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-live="off">
      {parts.map((p) => (
        <div key={p.l} className="rounded-xl border-2 border-ink bg-ink px-1 py-3 text-center text-paper sm:py-5">
          <div className="font-display text-4xl font-bold tabular-nums sm:text-6xl">{String(p.v).padStart(2, "0")}</div>
          <div className="label mt-1 text-paper/60">{p.l}</div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { settings, ready } = useSettings();
  const me = useMe();
  const now = useNow(1000);
  const target = ms(settings.countdownTarget);
  const before = now < target;
  const phase = effectivePhase(settings, now);
  const regOpen = registrationIsOpen(settings, now);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-start">
      <section>
        <Label className="text-stamp">Case file · Startup simulation</Label>
        <h1 className="mt-2 font-display text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl">
          The Founder <span className="text-stamp">Files</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg text-ink-2">
          One Saturday. 12 startups. Founders get a real problem, leads join their team, and by lunch every team pitches a
          solution of its own.
        </p>
        <dl className="mt-6 grid max-w-xl grid-cols-1 gap-3 text-sm min-[420px]:grid-cols-2">
          <div className="rounded-lg border-2 border-ink bg-card p-3">
            <dt className="label text-muted">When</dt>
            <dd className="font-semibold">{fmtDay(settings.eventDate)} · 9:30 to 14:30 IST</dd>
          </div>
          <div className="rounded-lg border-2 border-ink bg-card p-3">
            <dt className="label text-muted">Where</dt>
            <dd className="font-semibold">REC Seminar Hall, Saraswati Block</dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          {regOpen && !me.pid && (
            <LinkButton href="/register" size="lg">
              Register
            </LinkButton>
          )}
          {me.pid ? (
            <LinkButton href="/me" size="lg" variant={regOpen ? "secondary" : "primary"}>
              Open my card
            </LinkButton>
          ) : (
            <LinkButton href="/login" size="lg" variant={regOpen ? "secondary" : "primary"}>
              Log in
            </LinkButton>
          )}
          {settings.rolesLocked && (
            <LinkButton href="/startups" size="lg" variant="ghost">
              See the startups →
            </LinkButton>
          )}
        </div>
        {ready && settings.phase === "registration" && (
          <p className="mt-3 text-sm text-muted">
            {regOpen ? `Registration closes ${fmtDateTime(settings.registrationClosesAt)} IST.` : "Registration is closed."}
          </p>
        )}
      </section>

      <section className="space-y-4">
        {/* Uses the default target until live settings arrive, so it never blanks out. */}
        {before ? (
          <>
            <Label>Doors open in</Label>
            <Countdown target={target} now={now} />
            <PhaseCard phase={phase} />
          </>
        ) : (
          <PhaseCard phase={phase} big />
        )}
        <div className="rounded-xl border-2 border-ink bg-card p-4">
          <Label>How it works</Label>
          <ol className="mt-2 space-y-2 text-sm">
            {[
              ["Register", "Rank 3 roles you'd like and add a one-line skills note."],
              ["Get your role", "The randomiser picks founders and co-founders on Friday. Everyone else becomes a lead."],
              ["Form teams", `On the day, leads apply to up to 3 startups (until ${fmtTime(settings.applicationsCloseAt)}). Founders shortlist, and the draw picks one person per slot.`],
              ["Build and pitch", "Fill in 5 boxes as a team, build a 6-slide PPT, then pitch for 3 minutes."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs font-bold text-paper">{i + 1}</span>
                <span>
                  <span className="font-semibold">{t}.</span> <span className="text-ink-2">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

function fmtDay(ymd: string) {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  if (isNaN(d.getTime())) return ymd;
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(d);
}

function PhaseCard({ phase, big }: { phase: keyof typeof PHASE_LABELS; big?: boolean }) {
  return (
    <div className="rounded-xl border-2 border-ink bg-stamp p-4 text-white shadow-[4px_4px_0_0_var(--color-ink)]">
      <div className="label text-white/80">Right now</div>
      <div className={big ? "mt-1 font-display text-4xl font-bold" : "mt-1 font-display text-2xl font-bold"}>{PHASE_LABELS[phase]}</div>
      <p className="mt-1 text-white/90">{PHASE_BLURBS[phase]}</p>
    </div>
  );
}
