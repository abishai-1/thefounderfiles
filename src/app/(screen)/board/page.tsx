"use client";
import { Icon } from "@/components/Icon";
import { StartupCard } from "@/components/StartupCard";
import { PHASE_LABELS } from "@/lib/constants";
import { useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { applicationsAreOpen, effectivePhase, fmtTime, ms, shortlistIsOpen } from "@/lib/time";

/** Projector view: a 4x3 grid that fills a 16:9 screen. Sizes use cqw so it scales with the screen. */
export default function BigBoard() {
  const { startups } = useStartups();
  const { byId } = usePeople();
  const { settings } = useSettings();
  const now = useNow(1000);
  const phase = effectivePhase(settings, now);
  const live = startups.filter((s) => !s.dissolved);
  const cols = live.length <= 6 ? 3 : 4;

  let clock = "";
  if (applicationsAreOpen(settings, now)) clock = `Applications close ${fmtTime(settings.applicationsCloseAt)}`;
  else if (phase === "shortlisting" && shortlistIsOpen(settings, now)) clock = `Shortlists lock ${fmtTime(settings.shortlistLockAt)}`;
  else if (phase === "discussion") clock = `PPT link due ${fmtTime(settings.pptDeadline)}`;
  const deadline = applicationsAreOpen(settings, now) ? settings.applicationsCloseAt : phase === "shortlisting" ? settings.shortlistLockAt : null;
  const left = deadline ? Math.max(0, ms(deadline) - now) : 0;

  return (
    // A 16:9 frame that fills the screen; everything inside is sized in container units,
    // so it fits exactly on any projector resolution or browser window.
    <div className="flex h-dvh items-center justify-center overflow-hidden">
    <div className="flex flex-col gap-[0.8cqw] p-[1.2cqw]" style={{ width: "min(100vw, 177.78dvh)", height: "min(56.25vw, 100dvh)", containerType: "size" }}>
      <header className="flex items-center justify-between">
        <div className="flex items-baseline gap-[1cqw]">
          <h1 className="text-[2.3cqw] leading-none font-semibold tracking-[-0.045em]">
            The Founder <span className="text-gradient">Files</span>
          </h1>
          <span className="label inline-flex items-center gap-[0.4cqw] rounded-full bg-[var(--green)] px-[0.7cqw] py-[0.2cqw] text-[0.85cqw] font-bold text-white">
            <span className="size-[0.45cqw] animate-pulse rounded-full bg-white" />
            {PHASE_LABELS[phase]}
          </span>
        </div>
        <div className="flex items-baseline gap-[1cqw] text-right">
          {clock && <span className="text-[1.1cqw] text-paper/70">{clock}</span>}
          {deadline && left > 0 && (
            <span className="font-mono text-[2.2cqw] font-bold tabular-nums text-ios-amber">
              {String(Math.floor(left / 60000)).padStart(2, "0")}:{String(Math.floor((left / 1000) % 60)).padStart(2, "0")}
            </span>
          )}
        </div>
      </header>
      {settings.announcement && (
        <div className="glass rounded-full px-[1.2cqw] py-[0.45cqw] text-[1.15cqw] font-semibold text-white"><Icon name="marketing" className="mr-[0.4cqw] inline size-[1.3cqw] align-[-0.2cqw]" />
          {settings.announcement}</div>
      )}
      {live.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-[2cqw] text-paper/50">Startups appear here after the role draw.</div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-[0.8cqw]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: "1fr" }}>
          {live.map((s, i) => (
            <StartupCard key={s.id} startup={s} byId={byId} index={i + 1} big showSlots={settings.phase !== "roles_out"} />
          ))}
        </div>
      )}
    </div>
    </div>
  );
}
