"use client";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Glass tile with a pointer-following sheen (mouse only). */
export function SpotlightCard({ children, className }: { children: ReactNode; className?: string; tilt?: number; dark?: boolean }) {
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  }
  return (
    <div onPointerMove={onMove} className={cx("glass group relative overflow-hidden rounded-[28px]", className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: "radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), var(--spot), transparent 45%)" }}
      />
      <div className="relative h-full">{children}</div>
    </div>
  );
}

export function PillMarquee({ items }: { items: { label: string; color: string }[]; reverse?: boolean }) {
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
      <div className="marquee gap-2 py-1">
        {[...items, ...items].map((it, i) => (
          <span key={i} aria-hidden={i >= items.length} className="glass flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium">
            <span className="size-1.5 rounded-full" style={{ background: it.color }} />
            {it.label}
          </span>
        ))}
      </div>
    </div>
  );
}
