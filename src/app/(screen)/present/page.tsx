"use client";
import { useCallback, useEffect, useState } from "react";
import { BOXES, ROLE_LABELS, SLOT_KEYS, SLOT_LABELS } from "@/lib/constants";
import { adminAction } from "@/lib/http";
import { useMe, useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { cx } from "@/components/ui";

export default function PresentScreen() {
  const { startups } = useStartups();
  const { byId } = usePeople();
  const { settings } = useSettings();
  const me = useMe();
  const order = startups.filter((s) => !s.dissolved).sort((a, b) => a.presentOrder - b.presentOrder);
  const idx = Math.min(Math.max(0, settings.presentIndex), Math.max(0, order.length - 1));
  const cur = order[idx];
  const [showBoxes, setShowBoxes] = useState(false);

  const go = useCallback((i: number) => {
    if (!me.admin) return;
    adminAction("presentGo", { index: Math.max(0, Math.min(order.length - 1, i)) }).catch(() => {});
  }, [me.admin, order.length]);

  useEffect(() => setShowBoxes(false), [cur?.id]);

  useEffect(() => {
    if (!me.admin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(idx + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(idx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, idx, me.admin]);

  if (!cur) {
    return <div className="flex h-dvh items-center justify-center text-[2vw] text-paper/50">No teams yet.</div>;
  }

  const members = [
    cur.founderId && { id: cur.founderId, role: ROLE_LABELS.founder },
    ...cur.coFounderIds.map((id) => ({ id, role: ROLE_LABELS.cofounder })),
    ...SLOT_KEYS.filter((k) => cur.slots[k]).map((k) => ({ id: cur.slots[k]!, role: SLOT_LABELS[k] })),
  ].filter(Boolean) as { id: string; role: string }[];
  const boxesView = showBoxes || !cur.pptLink;

  return (
    <div className="grid h-dvh grid-cols-[18vw_1fr]">
      <aside className="flex flex-col gap-[0.3vw] overflow-y-auto border-r border-night-3 bg-night-2 p-[1vw]">
        <div className="label mb-[0.4vw] text-[0.75vw] text-paper/50">Running order</div>
        {order.map((s, i) => (
          <button
            key={s.id}
            onClick={() => go(i)}
            disabled={!me.admin}
            className={cx(
              "flex items-center gap-[0.6vw] rounded-lg px-[0.6vw] py-[0.45vw] text-left text-[0.95vw] transition",
              i === idx ? "bg-stamp font-bold text-white" : i < idx ? "text-paper/40" : "text-paper/80 hover:bg-night-3",
            )}
          >
            <span className="font-mono text-[0.8vw] opacity-70">{String(i + 1).padStart(2, "0")}</span>
            <span className="truncate">{s.teamName || s.title}</span>
            {s.pptLink && <span className="ml-auto text-[0.7vw] opacity-60">PPT</span>}
          </button>
        ))}
      </aside>

      <main className="flex min-w-0 flex-col p-[2vw]">
        <div className="flex items-start justify-between gap-[2vw]">
          <div className="min-w-0">
            <div className="label text-[0.9vw] text-[#ffb59c]">
              Team {idx + 1} of {order.length} · {cur.title}
            </div>
            <h1 className="mt-[0.3vw] truncate font-display text-[4.5vw] font-bold leading-none">{cur.teamName || cur.title}</h1>
            <p className="mt-[0.6vw] max-w-[60vw] text-[1.3vw] text-paper/70">{cur.problem}</p>
          </div>
          {me.admin && <PitchTimer key={cur.id} />}
        </div>

        <ul className="mt-[1.2vw] flex flex-wrap gap-[0.5vw]">
          {members.map((m) => (
            <li key={m.id} className="rounded-full bg-night-3 px-[0.9vw] py-[0.35vw] text-[1vw]">
              <b>{byId.get(m.id)?.name ?? "…"}</b> <span className="text-paper/50">· {m.role}</span>
            </li>
          ))}
        </ul>

        {boxesView ? (
          <div className="mt-[1.5vw] grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-[0.8vw]">
            {BOXES.map((b, i) => (
              <section key={b.key} className={cx("flex min-h-0 flex-col rounded-xl bg-night-2 p-[1vw]", i === 0 && "row-span-2")}>
                <h2 className="font-display text-[1.4vw] font-bold">
                  <span className="text-stamp">{i + 1}.</span> {b.title}
                </h2>
                <p className="text-[0.8vw] text-paper/50">{b.question}</p>
                <p className="mt-[0.5vw] min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap text-[1.15vw] leading-snug">
                  {cur.boxes[b.key] || <span className="text-paper/30">Empty</span>}
                </p>
              </section>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-[1.2vw]">
            <a
              href={cur.pptLink}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl bg-stamp px-[3vw] py-[1.4vw] font-display text-[2.4vw] font-bold text-white shadow-[0_0_0_0.4vw_rgba(200,64,26,0.25)] hover:brightness-110"
            >
              Open their PPT ↗
            </a>
            <div className="max-w-[50vw] truncate text-[0.9vw] text-paper/40">{cur.pptLink}</div>
          </div>
        )}

        <footer className="mt-[1vw] flex items-center justify-between text-[0.9vw] text-paper/50">
          <span>3 min pitch · 1 min questions · at least 2 people speak</span>
          <div className="flex items-center gap-[0.6vw]">
            {cur.pptLink && (
              <button onClick={() => setShowBoxes((v) => !v)} className="rounded-lg border border-night-3 px-[0.8vw] py-[0.3vw] hover:bg-night-3">
                {showBoxes ? "Show PPT button" : "Show 5 boxes"}
              </button>
            )}
            {me.admin && (
              <>
                <button onClick={() => go(idx - 1)} disabled={idx === 0} className="rounded-lg bg-night-3 px-[1.2vw] py-[0.5vw] text-[1.1vw] font-bold text-paper disabled:opacity-30">
                  ← Previous
                </button>
                <button onClick={() => go(idx + 1)} disabled={idx >= order.length - 1} className="rounded-lg bg-paper px-[1.2vw] py-[0.5vw] text-[1.1vw] font-bold text-night disabled:opacity-30">
                  Next →
                </button>
              </>
            )}
          </div>
        </footer>
      </main>
    </div>
  );
}

/** A local 3:00 + 1:00 timer shown on the organiser's screen. */
function PitchTimer() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const now = useNow(250);
  const elapsed = startedAt ? (now - startedAt) / 1000 : 0;
  const pitch = 180;
  const qa = 60;
  const inQa = elapsed >= pitch;
  const left = Math.max(0, (inQa ? pitch + qa : pitch) - elapsed);
  const done = elapsed >= pitch + qa;
  const mm = Math.floor(left / 60);
  const ss = Math.floor(left % 60);
  return (
    <div className="flex shrink-0 flex-col items-end gap-[0.4vw]">
      <div className={cx("font-mono text-[4vw] font-bold leading-none tabular-nums", done ? "text-stamp" : inQa ? "text-[#ffd27a]" : left < 30 && startedAt ? "text-[#ffb59c]" : "text-paper")}>
        {mm}:{String(ss).padStart(2, "0")}
      </div>
      <div className="label text-[0.8vw] text-paper/50">{!startedAt ? "Pitch timer" : done ? "Time" : inQa ? "Questions" : "Pitch"}</div>
      <div className="flex gap-[0.4vw]">
        <button onClick={() => setStartedAt(Date.now())} className="rounded-md bg-night-3 px-[0.7vw] py-[0.25vw] text-[0.85vw] font-semibold">
          {startedAt ? "Restart" : "Start"}
        </button>
        {startedAt && (
          <button onClick={() => setStartedAt(null)} className="rounded-md px-[0.7vw] py-[0.25vw] text-[0.85vw] text-paper/60">
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
