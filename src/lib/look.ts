/** Colours and icons per startup and role (single blue accent).
 *  Tints are mixed at render time, so they work in light and dark. */
import type { CSSProperties } from "react";
import type { RoleKey, SlotKey } from "./constants";

export interface Accent {
  c: string;
  c2: string;
  icon: string;
}

const STARTUP: Record<string, Accent> = {
  ev: { c: "var(--blue)", c2: "var(--blue-2)", icon: "ev" },
  fuel: { c: "var(--blue)", c2: "var(--blue-2)", icon: "fuel" },
  edu: { c: "var(--blue)", c2: "var(--blue-2)", icon: "edu" },
  health: { c: "var(--blue)", c2: "var(--blue-2)", icon: "health" },
  agri: { c: "var(--blue)", c2: "var(--blue-2)", icon: "agri" },
  fintech: { c: "var(--blue)", c2: "var(--blue-2)", icon: "fintech" },
  waste: { c: "var(--blue)", c2: "var(--blue-2)", icon: "waste" },
  water: { c: "var(--blue)", c2: "var(--blue-2)", icon: "water" },
  logistics: { c: "var(--blue)", c2: "var(--blue-2)", icon: "logistics" },
  wellness: { c: "var(--blue)", c2: "var(--blue-2)", icon: "wellness" },
  food: { c: "var(--blue)", c2: "var(--blue-2)", icon: "food" },
  rural: { c: "var(--blue)", c2: "var(--blue-2)", icon: "rural" },
};

const FALLBACK: Accent[] = Object.values(STARTUP);

export function startupLook(key: string | undefined | null): Accent {
  if (key && STARTUP[key]) return STARTUP[key];
  let h = 0;
  for (const ch of key ?? "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK[h % FALLBACK.length];
}

export const ROLE_LOOK: Record<RoleKey, Accent> = {
  founder: { c: "var(--blue)", c2: "var(--blue-2)", icon: "founder" },
  cofounder: { c: "var(--blue)", c2: "var(--blue-2)", icon: "cofounder" },
  tech: { c: "var(--blue)", c2: "var(--blue-2)", icon: "tech" },
  design: { c: "var(--blue)", c2: "var(--blue-2)", icon: "design" },
  marketing: { c: "var(--blue)", c2: "var(--blue-2)", icon: "marketing" },
  research: { c: "var(--blue)", c2: "var(--blue-2)", icon: "research" },
  opsFinance: { c: "var(--blue)", c2: "var(--blue-2)", icon: "opsFinance" },
};

export const SLOT_LOOK: Record<SlotKey, Accent> = {
  tech: ROLE_LOOK.tech,
  design: ROLE_LOOK.design,
  marketing: ROLE_LOOK.marketing,
  research: ROLE_LOOK.research,
  opsFinance: ROLE_LOOK.opsFinance,
  flex: { c: "var(--blue)", c2: "var(--blue-2)", icon: "flex" },
};

/** --a colour, --a-soft tint, --a-ink readable text. */
export function accentVars(a: Accent): CSSProperties {
  return {
    "--a": a.c,
    "--a2": a.c2,
    "--a-soft": `color-mix(in srgb, ${a.c} 14%, transparent)`,
    "--a-ink": `color-mix(in srgb, ${a.c} 72%, var(--foreground))`,
  } as CSSProperties;
}

/** Two-colour sweep used for icon tiles. */
export function toneGradient(a: Accent) {
  return `linear-gradient(140deg, ${a.c}, ${a.c2})`;
}
