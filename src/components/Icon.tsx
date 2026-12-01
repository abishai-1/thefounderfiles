import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Two-tone illustrations (24px grid): a line drawing in currentColor, with the
 *  shapes marked `d` washed in a soft fill of the same colour. One palette, no emoji. */
const P: Record<string, ReactNode> = {
  // ── startups ──
  ev: (
    <>
      <path className="d" d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" />
    </>
  ),
  fuel: <path className="d" d="M12 21c3.9 0 6.5-2.6 6.5-6.2 0-3.4-2.4-5.3-3.6-8.3-.4 2-1.4 3.2-2.6 3.9.2-3.1-1.2-5.8-3.8-7.4.3 3.2-2.4 5.3-3.4 8C4.5 14.4 6 21 12 21Z" />,
  edu: (
    <>
      <path className="d" d="M3 6.5 12 3l9 3.5-9 3.5z" />
      <path d="M6.5 8.5V14c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3V8.5M21 6.5V12" />
    </>
  ),
  health: (
    <>
      <path className="d" d="M12 21s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.4-8 11-8 11Z" />
      <path d="M12 9v5M9.5 11.5h5" />
    </>
  ),
  agri: (
    <>
      <path d="M12 21V9" />
      <path className="d" d="M12 13c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 10c0-3 2-5 5-5 0 3-2 5-5 5ZM12 17c-3 0-5-2-5-5 3 0 5 2 5 5ZM12 15c0-3 2-5 5-5 0 3-2 5-5 5Z" />
    </>
  ),
  fintech: (
    <>
      <rect className="d" x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h3" />
    </>
  ),
  waste: (
    <>
      <path className="d" d="M5.5 7h13l-1.2 13a1.5 1.5 0 0 1-1.5 1.3H8.2a1.5 1.5 0 0 1-1.5-1.3z" />
      <path d="M4 7h16M9.5 7V4.5h5V7M10 11v6.5M14 11v6.5" />
    </>
  ),
  water: (
    <>
      <path className="d" d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z" />
      <path d="M9 14.5a3 3 0 0 0 3 3" />
    </>
  ),
  logistics: (
    <>
      <path className="d" d="M2.5 6.5h11v9h-11z" />
      <path d="M13.5 9.5h4l3 3v3h-7" />
      <circle className="d" cx="6.5" cy="17.5" r="1.8" />
      <circle className="d" cx="16.5" cy="17.5" r="1.8" />
    </>
  ),
  wellness: (
    <>
      <path className="d" d="M9 4.5a3.5 3.5 0 0 0-3.4 4.3A3.5 3.5 0 0 0 4 15a3.5 3.5 0 0 0 4 4.5h1zM15 4.5a3.5 3.5 0 0 1 3.4 4.3A3.5 3.5 0 0 1 20 15a3.5 3.5 0 0 1-4 4.5h-1z" />
      <path d="M9 4.5h6M9 19.5h6M12 4.5v15" />
    </>
  ),
  food: (
    <>
      <path className="d" d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0Z" />
      <path d="M8 8c0-1.5 1-1.5 1-3M12 8c0-1.5 1-1.5 1-3M16 8c0-1.5 1-1.5 1-3" />
    </>
  ),
  rural: (
    <>
      <path className="d" d="M3.5 9 5 4h14l1.5 5z" />
      <path d="M3.5 9h17v1.5a2.8 2.8 0 0 1-5.7 0 2.8 2.8 0 0 1-5.6 0 2.8 2.8 0 0 1-5.7 0zM5 13v7h14v-7" />
      <path className="d" d="M10 20v-4.5h4V20" />
    </>
  ),
  // ── roles ──
  founder: (
    <>
      <path className="d" d="M3.5 8 7.5 12 12 5l4.5 7 4-4-1.8 10H5.3z" />
      <path d="M5.5 21h13" />
    </>
  ),
  cofounder: (
    <>
      <circle className="d" cx="8.5" cy="8" r="3" />
      <circle className="d" cx="16.5" cy="9" r="2.5" />
      <path d="M3 19c.7-3.2 2.9-5 5.5-5s4.8 1.8 5.5 5M14.5 14.3c2.6-.5 5.3.9 6.2 4.2" />
    </>
  ),
  tech: (
    <>
      <rect className="d" x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="m8 10-2.5 2L8 14M16 10l2.5 2-2.5 2M13 9l-2 6" />
    </>
  ),
  design: (
    <>
      <path className="d" d="m12 3 8 8-8 10-8-10z" />
      <path d="M12 3v8M4 11h16" />
    </>
  ),
  marketing: (
    <>
      <path className="d" d="M3.5 10v4h3l7 4.5v-13l-7 4.5z" />
      <path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  research: (
    <>
      <circle className="d" cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5.5 5.5" />
    </>
  ),
  opsFinance: (
    <>
      <rect className="d" x="4" y="11" width="4" height="9" rx="1" />
      <rect className="d" x="10" y="5" width="4" height="15" rx="1" />
      <rect className="d" x="16" y="13.5" width="4" height="6.5" rx="1" />
    </>
  ),
  flex: (
    <>
      <path className="d" d="M12 3.5c.6 4.4 2.2 6 6.5 6.5-4.3.5-5.9 2.1-6.5 6.5-.6-4.4-2.2-6-6.5-6.5 4.3-.5 5.9-2.1 6.5-6.5Z" />
      <path d="M18.5 16v4M16.5 18h4" />
    </>
  ),
  // ── ui ──
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pencil: (
    <>
      <path className="d" d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  trash: (
    <>
      <path className="d" d="M6 7h12l-1 13H7z" />
      <path d="M4 7h16M9.5 7V4.5h5V7" />
    </>
  ),
  move: <path d="M7 4 3.5 7.5 7 11M3.5 7.5H15M17 13l3.5 3.5L17 20M20.5 16.5H9" />,
  live: (
    <>
      <circle className="d" cx="12" cy="12" r="3" />
      <path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8" />
    </>
  ),
  people: (
    <>
      <circle className="d" cx="9" cy="8" r="3.2" />
      <path d="M3 19.5c.8-3.4 3.2-5.3 6-5.3s5.2 1.9 6 5.3M16 5a3 3 0 0 1 0 6M18 14.6c1.6.6 2.7 2.2 3 4.4" />
    </>
  ),
  teams: (
    <>
      <rect className="d" x="3" y="3.5" width="7.5" height="7.5" rx="2" />
      <rect className="d" x="13.5" y="3.5" width="7.5" height="7.5" rx="2" />
      <rect className="d" x="3" y="13" width="7.5" height="7.5" rx="2" />
      <rect className="d" x="13.5" y="13" width="7.5" height="7.5" rx="2" />
    </>
  ),
  content: (
    <>
      <path className="d" d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4M9 12h7M9 16h5" />
    </>
  ),
  screen: (
    <>
      <rect className="d" x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  qr: (
    <>
      <rect className="d" x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" />
      <rect className="d" x="14" y="3.5" width="6.5" height="6.5" rx="1.2" />
      <rect className="d" x="3.5" y="14" width="6.5" height="6.5" rx="1.2" />
      <path d="M14 14h2.5v2.5M20.5 14v.01M14 20.5h.01M17.5 17.5h3v3h-3z" />
    </>
  ),
  sparkle: (
    <>
      <path className="d" d="M12 2.5c.7 5 2.5 6.8 7.5 7.5-5 .7-6.8 2.5-7.5 7.5-.7-5-2.5-6.8-7.5-7.5 5-.7 6.8-2.5 7.5-7.5Z" />
      <path d="M19 17v4M17 19h4M5 3v3M3.5 4.5h3" />
    </>
  ),
  inbox: (
    <>
      <path className="d" d="M3.5 13.5 6 5h12l2.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z" />
      <path d="M3.5 13.5h5l1 2.5h5l1-2.5h5" />
    </>
  ),
  rocket: (
    <>
      <path className="d" d="M12 2.5c3.5 2.5 5 6.5 4.2 11.5H7.8C7 9 8.5 5 12 2.5Z" />
      <circle cx="12" cy="9" r="1.8" />
      <path d="M7.8 14 5 17v2.5l3.5-1.5M16.2 14l2.8 3v2.5L15.5 18M10.5 18.5 12 21.5l1.5-3" />
    </>
  ),
  bulb: (
    <>
      <path className="d" d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z" />
      <path d="M9.5 19h5M10.5 21.5h3" />
    </>
  ),
  chart: (
    <>
      <path className="d" d="M3.5 20.5V15l4.5-4 4 3 7.5-8v14.5z" />
      <path d="m3.5 15 4.5-4 4 3 7.5-8" />
    </>
  ),
  // ── misc ──
  file: <path className="d" d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2.5h7.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" />,
  dice: (
    <>
      <rect className="d" x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r=".6" />
      <circle cx="15" cy="15" r=".6" />
      <circle cx="12" cy="12" r=".6" />
    </>
  ),
};

/** `duo` washes the marked shapes in a soft fill; set `fill` to change its strength. */
export function Icon({ name, className, strokeWidth = 1.7, fill = 0.2 }: { name: string; className?: string; strokeWidth?: number; fill?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cx("size-5 shrink-0 [&_.d]:fill-current", className)}
      style={{ ["--duo" as string]: fill }}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <g className="[&_.d]:[fill-opacity:var(--duo)]">{P[name] ?? P.file}</g>
    </svg>
  );
}

/** A soft blue tile holding an illustration: used for startups and roles. */
export function IconTile({ name, className, iconClassName, round }: { name: string; className?: string; iconClassName?: string; round?: boolean }) {
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center border border-[color-mix(in_srgb,var(--blue)_18%,transparent)] bg-[linear-gradient(150deg,color-mix(in_srgb,var(--blue)_16%,transparent),color-mix(in_srgb,var(--blue-2)_7%,transparent))] text-[var(--blue)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
        round ? "rounded-full" : "rounded-[14px]",
        className ?? "size-11",
      )}
      aria-hidden
    >
      <Icon name={name} className={iconClassName ?? "size-[56%]"} />
    </span>
  );
}
