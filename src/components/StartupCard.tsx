"use client";
import type { ReactNode } from "react";
import { SLOT_KEYS, SLOT_LABELS } from "@/lib/constants";
import { accentVars, SLOT_LOOK, startupLook, toneGradient } from "@/lib/look";
import type { Person, Startup } from "@/lib/types";
import { Icon, IconTile } from "./Icon";
import { cx } from "./ui";

export function teamSize(s: Startup) {
  return (s.founderId ? 1 : 0) + s.coFounderIds.length + SLOT_KEYS.filter((k) => s.slots[k]).length;
}

/** Soft blue tile with the startup's illustration. */
export function StartupIcon({ problemKey, className }: { problemKey: string; className?: string }) {
  return <IconTile name={startupLook(problemKey).icon} className={className} />;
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
  const a = startupLook(s.problemKey);
  const name = (id: string | null) => (id ? byId.get(id)?.name ?? "—" : null);
  const founders = [s.founderId ? name(s.founderId) : null, ...s.coFounderIds.map(name)].filter(Boolean) as string[];
  const filled = SLOT_KEYS.filter((k) => s.slots[k]).length;

  // ---------- Projector version (container units) ----------
  if (big) {
    return (
      <article className={cx("glass relative flex flex-col overflow-hidden rounded-[1.2cqw] p-[1cqw]", s.dissolved && "opacity-30")}>
        <div className="flex items-start gap-[0.7cqw]">
          <IconTile name={a.icon} className="size-[2.6cqw] !rounded-[0.7cqw]" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[1.5cqw] leading-tight font-semibold tracking-[-0.02em]">{s.teamName || s.title}</h3>
            <div className="text-[0.75cqw] font-semibold tracking-[0.08em] text-subtle uppercase">{s.teamName ? s.title : `File ${String(index ?? s.presentOrder).padStart(2, "0")}`}</div>
          </div>
          {showSlots && <span className="rounded-full bg-fill px-[0.6cqw] py-[0.15cqw] text-[0.8cqw] font-semibold tabular-nums">{filled}/{SLOT_KEYS.length}</span>}
        </div>
        <p className="mt-[0.6cqw] text-[0.95cqw] leading-snug">{s.problem}</p>
        <p className="mt-[0.3cqw] text-[0.85cqw] leading-snug" style={{ color: `color-mix(in srgb, ${a.c} 60%, white)` }}>
          {s.hint}
        </p>
        <p className="mt-[0.2cqw] text-[0.75cqw] text-subtle">Like {s.example}</p>
        <div className="mt-[0.5cqw] text-[0.85cqw]">
          <span className="text-subtle">Founders </span>
          <span className="font-semibold">{founders.join(", ") || "—"}</span>
        </div>
        {showSlots && (
          <div className="mt-auto grid grid-cols-3 gap-x-[0.5cqw] gap-y-[0.25cqw] pt-[0.6cqw] text-[0.78cqw]">
            {SLOT_KEYS.map((k) => (
              <div key={k} className="flex min-w-0 items-center gap-[0.35cqw]">
                <span className="size-[0.55cqw] shrink-0 rounded-full" style={s.slots[k] ? { background: SLOT_LOOK[k].c } : { border: "1px solid rgba(255,255,255,0.3)" }} />
                <span className="truncate">{name(s.slots[k]) ?? <span className="text-subtle">{SLOT_LABELS[k].replace(" Lead", "")}</span>}</span>
              </div>
            ))}
          </div>
        )}
      </article>
    );
  }

  // ---------- Phone / laptop version ----------
  return (
    <article
      style={accentVars(a)}
      className={cx(
        "glass lift relative flex flex-col gap-4 overflow-hidden rounded-[26px] p-5",
        highlight && "outline-2 outline-offset-2 outline-[var(--a)]",
        s.dissolved && "opacity-50 grayscale",
      )}
    >
      <div className="flex items-center gap-3">
        <StartupIcon problemKey={s.problemKey} />
        <div className="min-w-0 flex-1">
          <div className="label text-subtle">
            File {String(index ?? s.presentOrder).padStart(2, "0")} · {s.title}
          </div>
          <h3 className="truncate text-[19px] leading-tight font-semibold tracking-[-0.02em]">{s.teamName || s.title}</h3>
        </div>
        {highlight && <span className="stamp shrink-0 text-[var(--a-ink)]">Yours</span>}
        {s.dissolved && <span className="stamp shrink-0 text-danger">Dissolved</span>}
      </div>

      <p className="text-[15px] leading-snug font-medium">{s.problem}</p>
      <p className="rounded-[16px] bg-[var(--a-soft)] px-3.5 py-2.5 text-[14px] leading-relaxed">
        <span className="font-semibold text-[var(--a-ink)]">Hint · </span>
        {s.hint}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="min-w-0">
          <Icon name="founder" className="mr-1 inline size-4 align-[-3px] text-[var(--blue)]" />
          <span className="font-semibold">{name(s.founderId) ?? "—"}</span>
          {s.coFounderIds.length > 0 && <span className="text-muted"> · {s.coFounderIds.map(name).join(", ")}</span>}
        </span>
        <span className="text-subtle">Like {s.example}</span>
      </div>

      {showSlots && (
        <>
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(filled / SLOT_KEYS.length) * 100}%`, background: toneGradient(a) }} />
            </div>
            <span className="text-[12px] font-semibold text-muted tabular-nums">
              {filled}/{SLOT_KEYS.length}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-1.5 text-[13px] sm:grid-cols-3">
            {SLOT_KEYS.map((k) => {
              const n = name(s.slots[k]);
              const l = SLOT_LOOK[k];
              return (
                <li key={k} style={accentVars(l)} className={cx("min-w-0 rounded-[14px] px-2.5 py-2", n ? "bg-[var(--a-soft)]" : "bg-fill")}>
                  <span className={cx("block truncate text-[11px] font-semibold", n ? "text-[var(--a-ink)]" : "text-subtle")}>
                    <Icon name={l.icon} className="mr-1 inline size-3.5 align-[-2px]" fill={0.25} />
                    {SLOT_LABELS[k].replace(" Lead", "")}
                  </span>
                  <span className={cx("block truncate font-medium", !n && "text-subtle")}>{n ?? "Open"}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {footer && <div className="mt-auto">{footer}</div>}
    </article>
  );
}
