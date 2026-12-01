"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { PHASE_LABELS } from "@/lib/constants";
import { api } from "@/lib/http";
import { refreshMe, useConnection, useMyPerson, useNow, useSettings, useStartups } from "@/lib/live";
import { applicationsAreOpen, effectivePhase, fmtTime, ms, shortlistIsOpen } from "@/lib/time";
import { ThemeToggle } from "./ThemeToggle";
import { Icon } from "./Icon";
import { cx } from "./ui";

const I = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const ICONS: Record<string, ReactNode> = {
  "/": I(<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />),
  "/me": I(
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="11" r="2.2" />
      <path d="M5.8 16.5c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M14.5 10h3.5M14.5 13.5h3.5" />
    </>,
  ),
  "/startups": I(
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
    </>,
  ),
  "/desk": I(<path d="M4 6h16M7 12h10M10 18h4" />),
  "/team": I(
    <>
      <circle cx="8" cy="9" r="3" />
      <circle cx="16.5" cy="10" r="2.5" />
      <path d="M2.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M14 15.2c2.5-.4 5 .9 6 3.8" />
    </>,
  ),
  "/admin": I(
    <>
      <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z" />
      <path d="m9 12 2 2 4-4" />
    </>,
  ),
};

export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cx("flex items-center gap-2.5", className)} aria-label="The Founder Files home">
      <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--blue)] text-[15px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]" aria-hidden>
        <Icon name="file" className="size-[18px]" fill={0.35} />
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.02em]">The Founder Files</span>
    </Link>
  );
}

export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const { me, person } = useMyPerson();
  const { settings } = useSettings();
  const { startups } = useStartups();
  const myStartup = person?.startupId ? startups.find((s) => s.id === person.startupId) : null;
  const runsStartup = !!myStartup && !!person && (myStartup.founderId === person.id || myStartup.coFounderIds.includes(person.id));
  const teamPhase = ["teams", "discussion", "presentations"].includes(settings.phase);

  const links = [
    { href: "/", label: "Home", show: true },
    { href: "/me", label: "My card", show: !!me.pid },
    { href: "/startups", label: "Startups", show: settings.rolesLocked },
    { href: "/desk", label: "Desk", show: runsStartup },
    { href: "/team", label: "Team", show: !!myStartup && teamPhase },
    { href: "/admin", label: "Control", show: me.admin },
  ].filter((l) => l.show);
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  async function logout() {
    await api("/api/logout").catch(() => {});
    await refreshMe();
    router.push("/");
  }

  return (
    <>
      {/* Top: two separate floating pills */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="mx-auto flex max-w-6xl items-start justify-between gap-2">
          <div data-glass-keep className="glass pointer-events-auto flex h-12 items-center rounded-full pr-4 pl-2">
            <Brand />
          </div>
          <div className="pointer-events-auto hidden md:block">
            <PhaseStrip />
          </div>
          <div data-glass-keep className="glass pointer-events-auto flex h-12 items-center gap-1.5 rounded-full pr-1.5 pl-2.5">
            <ThemeToggle />
            {me.loaded && !me.pid && path !== "/login" && (
              <Link href="/login" className="h-9 rounded-full bg-[var(--blue)] px-4 text-[13px] leading-9 font-semibold text-white">
                Log in
              </Link>
            )}
            {me.pid && (
              <button onClick={logout} className="h-9 rounded-full px-3 text-[13px] font-semibold text-foreground/60 transition hover:bg-fill hover:text-foreground">
                Log out
              </button>
            )}
          </div>
        </div>
        <div className="pointer-events-auto mt-2 flex justify-center md:hidden">
          <PhaseStrip />
        </div>
      </header>

      {/* Bottom: iOS-style tab dock */}
      {links.length > 1 && (
        <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <ul data-glass-keep className="glass-strong flex items-center gap-1 rounded-[26px] p-1.5">
            {links.map((l) => {
              const active = isActive(l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex min-w-[58px] flex-col items-center gap-0.5 rounded-[20px] px-2.5 py-1.5 text-[10.5px] font-semibold transition duration-300 sm:min-w-[72px]",
                      active ? "bg-[var(--blue)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]" : "text-foreground/60 hover:bg-fill hover:text-foreground",
                    )}
                  >
                    {ICONS[l.href]}
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      <ConnectionPill />
    </>
  );
}

function minsLeft(iso: string, now: number) {
  const m = Math.ceil((ms(iso) - now) / 60000);
  return m <= 1 ? "under a minute" : `${m} min`;
}

/** Shows only when the live connection is down, so people know the page may be stale. */
export function ConnectionPill({ className }: { className?: string }) {
  const { status, everConnected } = useConnection();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (status === "open") return setShow(false);
    const t = setTimeout(() => setShow(true), everConnected ? 2500 : 4000);
    return () => clearTimeout(t);
  }, [status, everConnected]);
  if (!show) return null;
  return (
    <div role="status" className={cx("glass-strong fixed top-20 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold", className)}>
      <span className="size-2 animate-pulse rounded-full bg-warn" />
      {everConnected ? "Reconnecting… changes will catch up" : "Connecting… check your internet"}
    </div>
  );
}

/** Current phase, next deadline and announcement, as one glass pill. */
export function PhaseStrip() {
  const { settings, ready } = useSettings();
  const now = useNow(5000);
  if (!ready) return null;
  const phase = effectivePhase(settings, now);
  if (phase === "registration" && !settings.announcement) return null;

  let detail = "";
  if (applicationsAreOpen(settings, now)) detail = `Applications close ${fmtTime(settings.applicationsCloseAt)} · ${minsLeft(settings.applicationsCloseAt, now)} left`;
  else if (phase === "shortlisting" && shortlistIsOpen(settings, now)) detail = `Shortlists lock ${fmtTime(settings.shortlistLockAt)} · ${minsLeft(settings.shortlistLockAt, now)} left`;
  else if (phase === "shortlisting") detail = "Shortlists locked · draw next";
  else if (phase === "discussion") detail = `PPT link due ${fmtTime(settings.pptDeadline)}`;

  return (
    <div data-glass-keep className="glass flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full py-1.5 pr-4 pl-1.5 text-[12.5px] font-medium">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--green)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
        <span className="size-1.5 animate-pulse rounded-full bg-white" />
        {PHASE_LABELS[phase]}
      </span>
      {detail && <span className="text-foreground/70">{detail}</span>}
      {settings.announcement && <span className="font-semibold text-[var(--indigo)]"><Icon name="marketing" className="mr-1 inline size-4 align-[-3px]" />
          {settings.announcement}</span>}
    </div>
  );
}
