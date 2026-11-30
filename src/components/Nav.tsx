"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PHASE_LABELS } from "@/lib/constants";
import { api } from "@/lib/http";
import { useEffect, useState } from "react";
import { refreshMe, useConnection, useMyPerson, useNow, useSettings, useStartups } from "@/lib/live";
import { applicationsAreOpen, effectivePhase, fmtTime, ms, shortlistIsOpen } from "@/lib/time";
import { cx } from "./ui";

export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cx("flex items-center gap-2", className)} aria-label="The Founder Files home">
      <svg viewBox="0 0 32 26" className="h-6 w-7 shrink-0" aria-hidden>
        <path d="M1 4a3 3 0 0 1 3-3h8l3 4h13a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3z" fill="var(--color-ink)" />
        <rect x="5" y="10" width="22" height="2.5" rx="1" fill="var(--color-stamp)" />
      </svg>
      <span className="font-display text-lg font-bold leading-none tracking-tight">
        The Founder <span className="text-stamp">Files</span>
      </span>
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

  const links: { href: string; label: string; show: boolean }[] = [
    { href: "/me", label: "My card", show: !!me.pid },
    { href: "/startups", label: "Startups", show: settings.rolesLocked },
    { href: "/desk", label: "Founder desk", show: runsStartup },
    { href: "/team", label: "Team boxes", show: !!myStartup && teamPhase },
    { href: "/admin", label: "Control room", show: me.admin },
  ];

  async function logout() {
    await api("/api/logout").catch(() => {});
    await refreshMe();
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Brand />
        <div className="flex items-center gap-2">
          {me.loaded && !me.pid && path !== "/login" && (
            <Link href="/login" className="rounded-lg border-2 border-ink px-3 py-1.5 text-sm font-semibold hover:bg-paper-2">
              Log in
            </Link>
          )}
          {me.pid && (
            <button onClick={logout} className="rounded-lg px-2 py-1.5 text-sm font-medium text-muted hover:text-ink">
              Log out
            </button>
          )}
        </div>
      </div>
      {links.some((l) => l.show) && (
        <nav className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          {links
            .filter((l) => l.show)
            .map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cx(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold",
                  path.startsWith(l.href) ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2",
                )}
              >
                {l.label}
              </Link>
            ))}
        </nav>
      )}
      <PhaseStrip />
      <ConnectionPill />
    </header>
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
  // Brief blips (phone waking up) reconnect in under a second; don't flash for those.
  useEffect(() => {
    if (status === "open") return setShow(false);
    const t = setTimeout(() => setShow(true), everConnected ? 2500 : 4000);
    return () => clearTimeout(t);
  }, [status, everConnected]);
  if (!show) return null;
  return (
    <div role="status" className={cx("fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-full bg-warn px-4 py-2 text-sm font-semibold text-white shadow-lg", className)}>
      {everConnected ? "Reconnecting… changes will catch up" : "Connecting… check your internet"}
    </div>
  );
}

export function PhaseStrip() {
  const { settings, ready } = useSettings();
  const now = useNow(5000);
  if (!ready) return null;
  const phase = effectivePhase(settings, now);
  if (phase === "registration" && !settings.announcement) return null;

  let detail = "";
  if (applicationsAreOpen(settings, now)) detail = `Applications close at ${fmtTime(settings.applicationsCloseAt)} · ${minsLeft(settings.applicationsCloseAt, now)} left`;
  else if (phase === "shortlisting" && shortlistIsOpen(settings, now)) detail = `Shortlists lock at ${fmtTime(settings.shortlistLockAt)} · ${minsLeft(settings.shortlistLockAt, now)} left`;
  else if (phase === "shortlisting") detail = "Shortlists locked. Team draw coming up.";
  else if (phase === "discussion") detail = `PPT link due by ${fmtTime(settings.pptDeadline)}`;

  return (
    <div className="bg-ink text-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-1.5 text-sm">
        <span className="label flex items-center gap-1.5 text-paper">
          <span className="size-2 animate-pulse rounded-full bg-stamp" /> {PHASE_LABELS[phase]}
        </span>
        {detail && <span className="text-paper/80">{detail}</span>}
        {settings.announcement && <span className="font-semibold text-[#ffb59c]">{settings.announcement}</span>}
      </div>
    </div>
  );
}
