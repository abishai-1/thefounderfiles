"use client";
import { Reveal } from "@/components/Reveal";
import { SpotlightCard } from "@/components/Spotlight";
import { IconTile } from "@/components/Icon";
import { HeroBackdrop } from "@/components/Illustrations";
import { LiveRegistrations } from "@/components/LiveRegistrations";
import { RollDigit } from "@/components/RollDigit";
import { Arrow, LinkButton, cx } from "@/components/ui";
import { PHASE_BLURBS, PHASE_LABELS, ROLE_KEYS, ROLE_LABELS } from "@/lib/constants";
import { useMe, useNow, useProblems, useSettings } from "@/lib/live";
import { ROLE_LOOK, startupLook } from "@/lib/look";
import { effectivePhase, fmtDateTime, fmtTime, ms, registrationIsOpen } from "@/lib/time";

function fmtDay(ymd: string, long = false) {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  if (isNaN(d.getTime())) return ymd;
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: long ? "long" : "short", day: "numeric", month: long ? "long" : "short" }).format(d);
}

export default function Home() {
  const { settings, ready } = useSettings();
  const me = useMe();
  const problems = useProblems();
  const now = useNow(1000);
  const target = ms(settings.countdownTarget);
  const before = now < target;
  const left = Math.max(0, target - now);
  const phase = effectivePhase(settings, now);
  const regOpen = registrationIsOpen(settings, now);

  const units = [
    { v: Math.floor(left / 86400000), l: "Days" },
    { v: Math.floor((left / 3600000) % 24), l: "Hrs" },
    { v: Math.floor((left / 60000) % 60), l: "Min" },
    { v: Math.floor((left / 1000) % 60), l: "Sec" },
  ];

  return (
    <div className="space-y-6">
      {/* ───────── Hero + ticket ───────── */}
      <section className="relative isolate grid items-center gap-8 pt-4 lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:pt-10">
        {/* Background illustration: full-bleed, pale, behind the text and ticket */}
        <div className="hero-backdrop pointer-events-none absolute -bottom-24 left-1/2 -z-10 h-[640px] w-screen -translate-x-1/2 lg:-top-24 lg:h-auto" aria-hidden>
          <HeroBackdrop className="size-full" />
        </div>
        <div className="animate-rise">
          <span className="glass inline-flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-[13px] font-medium text-foreground/75">
            <span className="rounded-full bg-[var(--blue)] px-2.5 py-0.5 text-[11px] font-semibold text-white">{fmtDay(settings.eventDate).toUpperCase()}</span>
            One-day startup simulation
          </span>
          <h1 className="mt-6">
            <span className="block text-[clamp(1rem,1.6vw,1.25rem)] font-semibold tracking-[-0.01em] text-muted">E-Cell REC presents</span>
            <span className="mt-2 block text-[clamp(2.2rem,10vw,4.6rem)] leading-[0.95] font-semibold tracking-[-0.05em] whitespace-nowrap lg:text-[clamp(3rem,5.2vw,4.5rem)]">
              The <span className="text-gradient">Founder Files</span>
            </span>
          </h1>
          <p className="mt-5 text-[clamp(1.4rem,2.6vw,2rem)] leading-tight font-semibold tracking-[-0.03em] text-foreground/80">Run a startup for one day.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {regOpen && !me.pid && (
              <LinkButton href="/register" size="lg">
                Register <Arrow className="size-4" />
              </LinkButton>
            )}
            {me.pid ? (
              <LinkButton href="/me" size="lg" variant={regOpen ? "secondary" : "primary"}>
                Open my card <Arrow className="size-4" />
              </LinkButton>
            ) : (
              <LinkButton href="/login" size="lg" variant={regOpen ? "secondary" : "primary"}>
                Log in
              </LinkButton>
            )}
          </div>
          {ready && settings.phase === "registration" && (
            <p className="mt-3 pl-1 text-[13px] text-muted">{regOpen ? `Registration closes ${fmtDateTime(settings.registrationClosesAt)} IST` : "Registration is closed"}</p>
          )}
        </div>

        {/* Event ticket */}
        <div className="glass-strong relative animate-rise overflow-hidden rounded-[30px] [animation-delay:0.15s]">
          <div className="p-6">
            <div className="flex items-center justify-between">
              <span className="label text-subtle">Admit one · The Founder Files</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--green)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-white" /> {PHASE_LABELS[phase]}
              </span>
            </div>
            <div className="mt-5 text-[13px] font-medium text-muted">{before ? "Doors open in" : "Happening now"}</div>
            {before ? (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {units.map((u) => (
                  <div key={u.l} className="rounded-[18px] bg-fill py-3 text-center">
                    <div className="flex justify-center text-[clamp(1.8rem,5vw,2.6rem)] leading-none font-semibold tracking-[-0.04em] tabular-nums" aria-label={`${u.v} ${u.l}`}>
                      {now ? String(u.v).padStart(2, "0").split("").map((d, i) => <RollDigit key={i} value={d} />) : "--"}
                    </div>
                    <div className="mt-1 text-[10px] font-semibold tracking-[0.08em] text-subtle uppercase">{u.l}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[22px] leading-snug font-semibold tracking-[-0.02em]">{PHASE_BLURBS[phase]}</p>
            )}
          </div>
          {/* perforation */}
          <div className="relative flex items-center">
            <span className="absolute -left-3 size-6 rounded-full bg-background" />
            <span className="mx-5 flex-1 border-t-2 border-dashed border-line" />
            <span className="absolute -right-3 size-6 rounded-full bg-background" />
          </div>
          <dl className="grid grid-cols-2 gap-4 p-6 text-[14px]">
            <div>
              <dt className="label text-subtle">Date</dt>
              <dd className="mt-1 font-semibold">{fmtDay(settings.eventDate, true)}</dd>
            </div>
            <div>
              <dt className="label text-subtle">Time</dt>
              <dd className="mt-1 font-semibold">9:30 to 14:30 IST</dd>
            </div>
            <div className="col-span-2">
              <dt className="label text-subtle">Venue</dt>
              <dd className="mt-1 font-semibold">REC Seminar Hall, Saraswati Block</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* ───────── Live registrations ───────── */}
      <Reveal>
        <LiveRegistrations
          now={now}
          cta={
            regOpen && !me.pid ? (
              <LinkButton href="/register" size="lg">
                Join them <Arrow className="size-4" />
              </LinkButton>
            ) : undefined
          }
        />
      </Reveal>

      {/* ───────── Bento ───────── */}
      <section className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
        {/* How it works */}
        <Reveal className="sm:col-span-2 lg:row-span-2">
          <SpotlightCard className="h-full p-6">
            <div className="label text-[var(--blue)]">How it works</div>
            <h2 className="mt-2 text-[26px] leading-tight font-semibold tracking-[-0.03em]">Four steps, one Saturday.</h2>
            <ol className="mt-5 space-y-3">
              {[
                ["Register", "Rank 3 roles you'd like and add a one-line skills note."],
                ["Get your role", "The randomiser picks founders and co-founders on Friday. Everyone else becomes a lead."],
                ["Form teams", `Leads apply to up to 3 startups until ${fmtTime(settings.applicationsCloseAt)}. Founders shortlist, and the draw picks one person per slot.`],
                ["Build and pitch", "Fill in 5 boxes together, build a 6-slide deck, then pitch for 3 minutes."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3.5 rounded-[18px] bg-fill p-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--blue)] text-[13px] font-semibold text-white">{i + 1}</span>
                  <span>
                    <span className="block font-semibold">{t}</span>
                    <span className="mt-0.5 block text-[14px] leading-relaxed text-muted">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </SpotlightCard>
        </Reveal>

        {/* Stats */}
        <Reveal delay={0.05}>
          <SpotlightCard className="h-full p-6">
            <div className="text-[56px] leading-none font-semibold tracking-[-0.05em] text-[var(--orange)]">12</div>
            <div className="mt-2 font-semibold">startups</div>
            <p className="mt-1 text-[14px] text-muted">Each one gets a real, everyday problem.</p>
          </SpotlightCard>
        </Reveal>
        <Reveal delay={0.1}>
          <SpotlightCard className="h-full p-6">
            <div className="text-[56px] leading-none font-semibold tracking-[-0.05em] text-[var(--violet)]">~8</div>
            <div className="mt-2 font-semibold">people per team</div>
            <p className="mt-1 text-[14px] text-muted">Small enough that everyone speaks.</p>
          </SpotlightCard>
        </Reveal>

        {/* Roles */}
        <Reveal delay={0.1} className="sm:col-span-2">
          <SpotlightCard className="h-full p-6">
            <div className="label text-[var(--blue)]">Roles</div>
            <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.03em]">Every startup has the same shape.</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {ROLE_KEYS.map((r) => (
                <span key={r} className="inline-flex items-center gap-2 rounded-full bg-fill py-1 pr-3.5 pl-1 text-[14px] font-medium">
                  <IconTile name={ROLE_LOOK[r].icon} round className="size-7" iconClassName="size-4" />
                  {ROLE_LABELS[r]}
                </span>
              ))}
              <span className="inline-flex items-center gap-2 rounded-full bg-fill py-1 pr-3.5 pl-1 text-[14px] font-medium">
                <IconTile name="flex" round className="size-7" iconClassName="size-4" />
                Flex slot
              </span>
            </div>
            <p className="mt-4 text-[13px] text-muted">Roles are final once the randomiser runs: no trading or swapping.</p>
          </SpotlightCard>
        </Reveal>

        {/* The 12 problems */}
        <Reveal className="sm:col-span-2">
          <SpotlightCard className="h-full p-6">
            <div className="label text-[var(--blue)]">The problems</div>
            <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.03em]">Real problems, with a hint to start from.</h2>
            <div className="mt-4 grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
              {problems.map((p) => {
                const a = startupLook(p.key);
                return (
                  <div key={p.key} className="flex items-center gap-2 rounded-[14px] bg-fill p-2 text-[13px] font-medium" title={p.problem}>
                    <IconTile name={a.icon} className="size-7 !rounded-[9px]" iconClassName="size-4" />
                    <span className="truncate">{p.title}</span>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>
        </Reveal>

        {/* The day */}
        <Reveal delay={0.05} className="sm:col-span-2">
          <SpotlightCard className="h-full p-6">
            <div className="label text-[var(--blue)]">Saturday</div>
            <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.03em]">The day at a glance.</h2>
            <ol className="mt-4">
              {[
                ["9:30", "Check in, see your role"],
                ["10:15", "Talk to founders, apply"],
                [fmtTime(settings.applicationsCloseAt), "Applications close, shortlisting"],
                [fmtTime(settings.shortlistLockAt), "Team draw, live on the big screen"],
                ["11:30", "Team discussion, 5 boxes"],
                ["12:30", "Lunch"],
                [fmtTime(settings.pptDeadline), "Presentations, 3 min each"],
              ].map(([t, d], i) => (
                <li key={d} className={cx("flex items-center gap-4 py-2 text-[14px]", i > 0 && "border-t border-line")}>
                  <span className="w-12 shrink-0 font-semibold tabular-nums">{t}</span>
                  <span className="text-foreground/80">{d}</span>
                </li>
              ))}
            </ol>
          </SpotlightCard>
        </Reveal>
      </section>
    </div>
  );
}
