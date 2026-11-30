"use client";
import { StartupCard } from "@/components/StartupCard";
import { PHASE_LABELS } from "@/lib/constants";
import { useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { applicationsAreOpen, effectivePhase, fmtTime, ms, shortlistIsOpen } from "@/lib/time";

/** Projector view: a 4x3 grid that fills a 16:9 screen. Sizes use vw so it scales with the screen. */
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
    <div className="flex h-dvh flex-col gap-[0.8vw] p-[1.2vw]">
      <header className="flex items-center justify-between">
        <div className="flex items-baseline gap-[1vw]">
          <h1 className="font-display text-[2.4vw] font-bold leading-none">
            The Founder <span className="text-stamp">Files</span>
          </h1>
          <span className="label text-[0.9vw] text-paper/60">{PHASE_LABELS[phase]}</span>
        </div>
        <div className="flex items-baseline gap-[1vw] text-right">
          {clock && <span className="text-[1.1vw] text-paper/70">{clock}</span>}
          {deadline && left > 0 && (
            <span className="font-mono text-[2.2vw] font-bold tabular-nums text-[#ffb59c]">
              {String(Math.floor(left / 60000)).padStart(2, "0")}:{String(Math.floor((left / 1000) % 60)).padStart(2, "0")}
            </span>
          )}
        </div>
      </header>
      {settings.announcement && (
        <div className="rounded-lg bg-stamp px-[1vw] py-[0.4vw] text-[1.2vw] font-semibold">{settings.announcement}</div>
      )}
      {live.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-[2vw] text-paper/50">Startups appear here after the role draw.</div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-[0.8vw]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: "1fr" }}>
          {live.map((s, i) => (
            <StartupCard key={s.id} startup={s} byId={byId} index={i + 1} big showSlots={settings.phase !== "roles_out"} />
          ))}
        </div>
      )}
    </div>
  );
}
