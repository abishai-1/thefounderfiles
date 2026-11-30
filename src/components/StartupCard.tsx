"use client";
import type { ReactNode } from "react";
import { SLOT_KEYS, SLOT_LABELS } from "@/lib/constants";
import type { Person, Startup } from "@/lib/types";
import { cx } from "./ui";

export function teamSize(s: Startup) {
  return (s.founderId ? 1 : 0) + s.coFounderIds.length + SLOT_KEYS.filter((k) => s.slots[k]).length;
}

export function StartupCard({
  startup: s,
  byId,
  index,
  big,
  showSlots = true,
  highlight,
  footer,
}: {
  startup: Startup;
  byId: Map<string, Person>;
  index?: number;
  big?: boolean;
  showSlots?: boolean;
  highlight?: boolean;
  footer?: ReactNode;
}) {
  const name = (id: string | null) => (id ? byId.get(id)?.name ?? "—" : null);
  const founders = [s.founderId ? name(s.founderId) : null, ...s.coFounderIds.map(name)].filter(Boolean) as string[];

  if (big) {
    return (
      <article className={cx("flex flex-col rounded-xl border border-night-3 bg-night-2 p-[1.1vw]", s.dissolved && "opacity-40")}>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-[1.6vw] font-bold leading-tight">{s.teamName || s.title}</h3>
          <span className="label text-[0.7vw] text-paper/50">#{String(index ?? s.presentOrder).padStart(2, "0")}</span>
        </div>
        {s.teamName && <div className="text-[0.85vw] text-paper/60">{s.title}</div>}
        <p className="mt-[0.4vw] text-[0.95vw] leading-snug text-paper/85">{s.problem}</p>
        <p className="mt-[0.3vw] text-[0.85vw] leading-snug text-[#ffb59c]">Hint: {s.hint}</p>
        <p className="mt-[0.2vw] text-[0.8vw] italic text-paper/50">Like: {s.example}</p>
        <div className="mt-[0.5vw] text-[0.85vw]">
          <span className="text-paper/50">Founders: </span>
          <span className="font-semibold">{founders.join(", ") || "—"}</span>
        </div>
        {showSlots && (
          <div className="mt-auto grid grid-cols-2 gap-x-[0.6vw] gap-y-[0.2vw] pt-[0.5vw] text-[0.8vw]">
            {SLOT_KEYS.map((k) => (
              <div key={k} className="flex min-w-0 items-center gap-[0.3vw]">
                <span className={cx("size-[0.55vw] shrink-0 rounded-full", s.slots[k] ? "bg-[#6fd39a]" : "border border-paper/40")} />
                <span className="truncate">
                  <span className="text-paper/50">{SLOT_LABELS[k].replace(" Lead", "")}: </span>
                  {name(s.slots[k]) ?? <span className="text-paper/40">open</span>}
                </span>
              </div>
            ))}
          </div>
        )}
      </article>
    );
  }

  return (
    <article
      className={cx(
        "relative flex flex-col rounded-xl border-2 border-ink bg-card shadow-[4px_4px_0_0_var(--color-ink)]",
        highlight && "ring-4 ring-stamp/40",
        s.dissolved && "opacity-50",
      )}
    >
      {/* folder tab */}
      <div className="absolute -top-3 left-4 rounded-t-md border-2 border-b-0 border-ink bg-paper-2 px-2 pt-0.5 label text-ink-2">
        File {String(index ?? s.presentOrder).padStart(2, "0")}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-5">
        <div>
          <h3 className="font-display text-xl font-bold leading-tight">{s.teamName || s.title}</h3>
          {s.teamName && <div className="text-sm text-muted">{s.title}</div>}
          {s.dissolved && <span className="stamp mt-1 inline-block text-xs text-stamp">Dissolved</span>}
        </div>
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="label text-muted">The problem</dt>
            <dd className="text-ink">{s.problem}</dd>
          </div>
          <div>
            <dt className="label text-muted">Hint</dt>
            <dd className="text-ink">{s.hint}</dd>
          </div>
          <div>
            <dt className="label text-muted">Real-life example</dt>
            <dd className="text-ink-2 italic">{s.example}</dd>
          </div>
        </dl>
        <div className="rounded-lg bg-paper-2 p-2.5 text-sm">
          <div className="label text-muted">Founder · Co-founders</div>
          <div className="font-semibold">
            {name(s.founderId) ?? "—"}
            {s.coFounderIds.length > 0 && <span className="font-normal text-ink-2"> · {s.coFounderIds.map(name).join(", ")}</span>}
          </div>
        </div>
        {showSlots && (
          <ul className="grid grid-cols-1 gap-1 text-sm min-[420px]:grid-cols-2">
            {SLOT_KEYS.map((k) => {
              const n = name(s.slots[k]);
              return (
                <li key={k} className="flex items-center justify-between gap-2 rounded-md border border-line px-2 py-1.5">
                  <span className="min-w-0">
                    <span className="block text-xs text-muted">{SLOT_LABELS[k]}</span>
                    <span className={cx("block truncate font-medium", !n && "text-muted")}>{n ?? "Open"}</span>
                  </span>
                  <span className={cx("stamp shrink-0 text-[10px]", n ? "text-ok" : "text-muted/70")}>{n ? "Filled" : "Open"}</span>
                </li>
              );
            })}
          </ul>
        )}
        {footer && <div className="mt-auto pt-1">{footer}</div>}
      </div>
    </article>
  );
}
