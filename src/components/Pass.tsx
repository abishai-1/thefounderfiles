"use client";
import qrcode from "qrcode-generator";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { ROLE_LABELS } from "@/lib/constants";
import { ROLE_LOOK } from "@/lib/look";
import type { Person, Startup } from "@/lib/types";
import { Icon } from "./Icon";
import { cx } from "./ui";

const REVEAL_KEY = (pid: string, role: string) => `tff-revealed-${pid}-${role}`;

function seen(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return true; // storage blocked: skip the reveal rather than show it every visit
  }
}

/** The student's event pass: wallet-style card with their role and a check-in QR.
 *  The first time a role is out, the card shows its back and flips over on tap. */
export function Pass({ person, rolesOut, startup }: { person: Person; rolesOut: boolean; startup: Startup | null }) {
  const role = rolesOut ? person.assignedRole : null;
  const key = role ? REVEAL_KEY(person.id, role) : "";
  const [revealed, setRevealed] = useState(() => !role || seen(key));
  const [flipping, setFlipping] = useState(false);
  // A role that appears while the page is open gets the reveal too.
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setRevealed(!role || seen(key));
  }

  const reveal = () => {
    setFlipping(true);
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
    setTimeout(() => {
      setRevealed(true);
      setFlipping(false);
    }, 900);
  };

  const showBack = !revealed;
  return (
    <div className="mx-auto max-w-md animate-rise [perspective:1400px]">
      <div className={cx("relative transition-transform duration-[900ms] ease-[cubic-bezier(0.3,1.25,0.5,1)] [transform-style:preserve-3d]", showBack && !flipping && "[transform:rotateY(180deg)]")}>
        {/* Front */}
        <div className="[backface-visibility:hidden]">
          <PassFront person={person} role={role} startup={startup} justRevealed={flipping} />
        </div>
        {/* Back: only while the role is still a secret */}
        {showBack && (
          <button
            onClick={reveal}
            className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[28px] p-8 text-center text-white [backface-visibility:hidden] [transform:rotateY(180deg)]"
            style={{ background: "linear-gradient(150deg, var(--blue), color-mix(in srgb, var(--blue) 55%, #000))" }}
          >
            <span className="pointer-events-none absolute inset-0 opacity-25 [background:repeating-linear-gradient(45deg,transparent_0_14px,rgba(255,255,255,0.08)_14px_28px)]" />
            <span className="relative grid size-28 place-items-center rounded-full bg-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] backdrop-blur">
              <span className="absolute inset-0 animate-ping rounded-full bg-white/10 [animation-duration:2.2s]" />
              <Icon name="sparkle" className="size-14" strokeWidth={1.5} fill={0.35} />
            </span>
            <div className="relative mt-6 text-[13px] font-semibold tracking-[0.12em] uppercase opacity-80">The randomiser has spoken</div>
            <div className="relative mt-1.5 text-[30px] leading-tight font-semibold tracking-[-0.03em]">Your role is in</div>
            <span className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-semibold text-[var(--blue)] shadow-lg">
              Tap to reveal
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

function PassFront({ person, role, startup, justRevealed }: { person: Person; role: Person["assignedRole"]; startup: Startup | null; justRevealed: boolean }) {
  const card = useRef<HTMLDivElement>(null);
  const initials = person.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const passNo = person.id.slice(-6).toUpperCase();
  const icon = role ? ROLE_LOOK[role].icon : "file";

  // Gentle 3D tilt and a light sheen that follows the pointer.
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = card.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 7}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 9}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    el.style.setProperty("--shine", "1");
  };
  const leave = () => {
    const el = card.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--shine", "0");
  };

  return (
    <div
      ref={card}
      onPointerMove={move}
      onPointerLeave={leave}
      className="pass glass-strong relative overflow-hidden rounded-[28px] transition-transform duration-300 ease-out [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))]"
    >
      <span className="pass-shine pointer-events-none absolute inset-0 z-10" aria-hidden />

      {/* Header */}
      <div className="relative overflow-hidden px-6 pt-5 pb-6 text-white" style={{ background: "linear-gradient(140deg, var(--blue), var(--blue-2))" }}>
        <span className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10" aria-hidden />
        <span className="pointer-events-none absolute -bottom-24 -left-8 size-44 rounded-full bg-white/[0.07]" aria-hidden />
        <div className="relative flex items-center justify-between">
          <span className="flex items-center gap-2 text-[12px] font-semibold tracking-[0.08em] uppercase">
            <Icon name="file" className="size-4" fill={0.35} /> The Founder Files
          </span>
          {person.present ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur">
              <Icon name="check" className="size-3" strokeWidth={2.6} /> Checked in
            </span>
          ) : (
            <span className="text-[11px] font-semibold opacity-75">Pass {passNo}</span>
          )}
        </div>
        <div className="relative mt-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[12px] font-medium opacity-80">{role ? "Role" : "Roles come out Friday"}</div>
            <div key={role ?? "none"} className={cx("mt-1 text-[clamp(1.7rem,7vw,2.3rem)] leading-none font-semibold tracking-[-0.04em]", justRevealed || role ? "animate-stamp" : "")}>
              {role ? ROLE_LABELS[role] : "Registered"}
            </div>
          </div>
          <span className="relative grid size-[72px] shrink-0 place-items-center rounded-[22px] bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] backdrop-blur">
            <Icon name={icon} className="size-10" strokeWidth={1.6} fill={0.3} />
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-6 pt-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-fill text-[15px] font-semibold text-ink-2">{initials}</span>
          <div className="min-w-0">
            <h1 className="truncate text-[22px] leading-tight font-semibold tracking-[-0.03em]">{person.name}</h1>
            <p className="truncate text-[13px] text-muted">
              {person.department} · {person.year}
            </p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-[13px]">
          <PassField label="Startup" value={startup ? startup.title : "—"} />
          <PassField label="Team" value={startup?.teamName || "—"} />
          <PassField label="Pass" value={passNo} mono />
        </dl>
        {!role && (
          <div className="mt-4">
            <div className="label text-subtle">Your picks</div>
            <ol className="mt-1.5 flex flex-wrap gap-1.5 text-[13px]">
              {person.choices.map((c, i) => (
                <li key={c} className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold", i === 0 ? "bg-[color-mix(in_srgb,var(--blue)_12%,transparent)] text-[var(--blue)]" : "bg-fill text-foreground/70")}>
                  <span className="opacity-60">{i + 1}</span>
                  <Icon name={ROLE_LOOK[c].icon} className="size-3.5" />
                  {ROLE_LABELS[c]}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Perforation */}
      <div className="relative mt-5 flex items-center">
        <span className="absolute -left-3 size-6 rounded-full bg-background" />
        <span className="mx-5 flex-1 border-t-2 border-dashed border-line" />
        <span className="absolute -right-3 size-6 rounded-full bg-background" />
      </div>

      {/* QR */}
      <div className="flex items-center gap-4 px-6 pt-4 pb-6">
        <div className="rounded-[14px] bg-white p-2 shadow-[0_1px_0_rgba(0,0,0,0.04),0_8px_20px_-12px_rgba(0,0,0,0.35)]">
          <QR text={typeof window === "undefined" ? person.id : `${window.location.origin}/admin?checkin=${person.id}`} className="size-24" />
        </div>
        <div className="min-w-0 text-[13px] leading-relaxed text-muted">
          <div className="font-semibold text-foreground">Show this at the front desk</div>
          An organiser scans it to check you in. You can also just log in on event day.
        </div>
      </div>
    </div>
  );
}

function PassField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="label text-subtle">{label}</dt>
      <dd className={cx("mt-0.5 truncate font-semibold", mono && "font-mono")}>{value}</dd>
    </div>
  );
}

/** Crisp SVG QR code (dark modules drawn as one path). */
export function QR({ text, className }: { text: string; className?: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { d, n };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className={className} shapeRendering="crispEdges" role="img" aria-label="Check-in QR code">
      <path d={d} fill="#0b1020" />
    </svg>
  );
}
