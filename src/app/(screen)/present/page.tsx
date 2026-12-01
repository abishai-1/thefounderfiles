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
    // 16:9 frame sized in container units, so it fits any projector or window.
    <div className="flex h-dvh items-center justify-center overflow-hidden">
    <div className="grid grid-cols-[18cqw_1fr]" style={{ width: "min(100vw, 177.78dvh)", height: "min(56.25vw, 100dvh)", containerType: "size" }}>
      <aside className="flex flex-col gap-[0.3cqw] overflow-y-auto glass m-[1cqw] mr-0 rounded-[1.2cqw] p-[1cqw]">
        <div className="label mb-[0.4cqw] text-[0.75cqw] text-paper/50">Running order</div>
        {order.map((s, i) => (
          <button
            key={s.id}
            onClick={() => go(i)}
            disabled={!me.admin}
            className={cx(
              "flex items-center gap-[0.6cqw] rounded-lg px-[0.6cqw] py-[0.45cqw] text-left text-[0.95cqw] transition",
              i === idx ? "bg-white font-semibold text-[#1d1d1f] " : i < idx ? "text-paper/40" : "text-paper/80 hover:bg-white/10",
            )}
          >
            <span className="font-mono text-[0.8cqw] opacity-70">{String(i + 1).padStart(2, "0")}</span>
            <span className="truncate">{s.teamName || s.title}</span>
            {s.pptLink && <span className="ml-auto text-[0.7cqw] opacity-60">PPT</span>}
          </button>
        ))}
      </aside>

      <main className="flex min-w-0 flex-col p-[2cqw]">
        <div className="flex items-start justify-between gap-[2cqw]">
          <div className="min-w-0">
            <div className="label text-[0.9cqw] text-ios-amber">
              Team {idx + 1} of {order.length} · {cur.title}
            </div>
            <h1 className="mt-[0.3cqw] truncate font-display text-[4.5cqw] font-bold leading-none">{cur.teamName || cur.title}</h1>
            <p className="mt-[0.6cqw] max-w-[60cqw] text-[1.3cqw] text-paper/70">{cur.problem}</p>
          </div>
          {me.admin && <PitchTimer key={cur.id} />}
        </div>

        <ul className="mt-[1.2cqw] flex flex-wrap gap-[0.5cqw]">
          {members.map((m) => (
            <li key={m.id} className="glass rounded-full px-[0.9cqw] py-[0.35cqw] text-[1cqw]">
              <b>{byId.get(m.id)?.name ?? "…"}</b> <span className="text-paper/50">· {m.role}</span>
            </li>
          ))}
        </ul>

        {boxesView ? (
          <div className="mt-[1.5cqw] grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-[0.8cqw]">
            {BOXES.map((b, i) => (
              <section key={b.key} className={cx("flex min-h-0 flex-col glass rounded-[1.2cqw] p-[1.1cqw]", i === 0 && "row-span-2")}>
                <h2 className="font-display text-[1.4cqw] font-bold">
                  <span className="text-gradient">{i + 1}.</span> {b.title}
                </h2>
                <p className="text-[0.8cqw] text-paper/50">{b.question}</p>
                <p className="mt-[0.5cqw] min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap text-[1.15cqw] leading-snug">
                  {cur.boxes[b.key] || <span className="text-paper/30">Empty</span>}
                </p>
              </section>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-[1.2cqw]">
            <a
              href={cur.pptLink}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[var(--blue)] px-[3cqw] text-white py-[1.4cqw] font-display text-[2.4cqw] font-bold hover:brightness-110"
            >
              Open their PPT ↗
            </a>
            <div className="max-w-[50cqw] truncate text-[0.9cqw] text-paper/40">{cur.pptLink}</div>
          </div>
        )}

        <footer className="mt-[1cqw] flex items-center justify-between text-[0.9cqw] text-paper/50">
          <span>3 min pitch · 1 min questions · at least 2 people speak</span>
          <div className="flex items-center gap-[0.6cqw]">
            {cur.pptLink && (
              <button onClick={() => setShowBoxes((v) => !v)} className="glass rounded-full px-[1cqw] py-[0.35cqw]">
                {showBoxes ? "Show PPT button" : "Show 5 boxes"}
              </button>
            )}
            {me.admin && (
              <>
                <button onClick={() => go(idx - 1)} disabled={idx === 0} className="glass rounded-full px-[1.4cqw] py-[0.5cqw] text-[1.1cqw] font-bold text-paper disabled:opacity-30">
                  ← Previous
                </button>
                <button onClick={() => go(idx + 1)} disabled={idx >= order.length - 1} className="rounded-full bg-white px-[1.4cqw] py-[0.5cqw] text-[1.1cqw] font-semibold text-[#1d1d1f] disabled:opacity-30">
                  Next →
                </button>
              </>
            )}
          </div>
        </footer>
      </main>
    </div></div>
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
    <div className="flex shrink-0 flex-col items-end gap-[0.4cqw]">
      <div className={cx("font-mono text-[4cqw] font-bold leading-none tabular-nums", done ? "text-stamp" : inQa ? "text-ios-amber" : left < 30 && startedAt ? "text-ios-amber" : "text-paper")}>
        {mm}:{String(ss).padStart(2, "0")}
      </div>
      <div className="label text-[0.8cqw] text-paper/50">{!startedAt ? "Pitch timer" : done ? "Time" : inQa ? "Questions" : "Pitch"}</div>
      <div className="flex gap-[0.4cqw]">
        <button onClick={() => setStartedAt(Date.now())} className="glass rounded-full px-[0.9cqw] py-[0.25cqw] text-[0.85cqw] font-semibold">
          {startedAt ? "Restart" : "Start"}
        </button>
        {startedAt && (
          <button onClick={() => setStartedAt(null)} className="rounded-md px-[0.7cqw] py-[0.25cqw] text-[0.85cqw] text-paper/60">
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
