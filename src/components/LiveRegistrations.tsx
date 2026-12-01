"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePeople } from "@/lib/live";
import { Icon } from "./Icon";
import { SignupScene } from "./Illustrations";
import { cx } from "./ui";

/** Number that glides to its new value instead of jumping. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(a + (value - a) * eased);
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className={cx("tabular-nums", className)}>{shown}</span>;
}

function ago(iso: string, now: number) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Live sign-ups: a gliding counter, the newest faces, and who just joined. Updates by itself. */
export function LiveRegistrations({ now, cta }: { now: number; cta?: ReactNode }) {
  const { people, ready } = usePeople();
  const recent = [...people].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const today = now ? people.filter((p) => now - Date.parse(p.createdAt) < 86_400_000).length : 0;

  return (
    <div className="glass relative isolate overflow-hidden rounded-[28px] p-6 sm:p-7">
      {/* Background illustration, pale and behind everything */}
      <SignupScene className="il-bg pointer-events-none absolute -right-8 -bottom-10 -z-10 w-64 opacity-90 sm:w-80" />

      <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-end md:gap-10">
        {/* The count */}
        <div>
          <div className="flex items-center gap-2 text-[12px] font-semibold tracking-[0.1em] text-[var(--blue)] uppercase">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-[var(--blue)] opacity-60" />
              <span className="relative size-2 rounded-full bg-[var(--blue)]" />
            </span>
            Live registrations
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <CountUp value={ready ? people.length : 0} className="text-[64px] leading-none font-semibold tracking-[-0.05em]" />
            <span className="text-[17px] font-semibold text-muted">registered</span>
          </div>
          {today > 0 && <div className="mt-1 text-[13px] text-muted">+{today} in the last 24 h</div>}
        </div>

        {/* Newest faces and who just joined */}
        <div className="flex flex-col gap-3 border-t border-line pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-10">
          <div className="flex -space-x-2.5">
            {recent.slice(0, 8).map((p, i) => (
              <span
                key={p.id}
                title={p.name.split(" ")[0]}
                className="grid size-10 place-items-center rounded-full border-2 border-[var(--card)] text-[13px] font-semibold text-white shadow-sm"
                style={{ background: `color-mix(in srgb, var(--blue) ${100 - i * 8}%, var(--blue-2))`, zIndex: 10 - i }}
              >
                {initials(p.name)}
              </span>
            ))}
            {people.length > 8 && (
              <span className="grid size-10 place-items-center rounded-full border-2 border-[var(--card)] bg-fill-strong text-[12px] font-semibold text-ink-2">+{people.length - 8}</span>
            )}
          </div>
          <ul className="space-y-1.5 text-[14px]">
            {recent.slice(0, 3).map((p) => (
              <li key={p.id} className="flex animate-rise items-center gap-2">
                <Icon name="sparkle" className="size-4 shrink-0 text-[var(--blue)]" />
                <span className="truncate">
                  <b className="font-semibold">{p.name.split(" ")[0]}</b>
                  <span className="text-muted"> joined {now ? ago(p.createdAt, now) : ""}</span>
                </span>
              </li>
            ))}
            {ready && people.length === 0 && <li className="text-muted">Be the first to register.</li>}
          </ul>
          {cta && <div className="pt-1">{cta}</div>}
        </div>
      </div>
    </div>
  );
}
