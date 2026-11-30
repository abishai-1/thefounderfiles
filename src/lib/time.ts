import type { Phase } from "./constants";
import type { Settings } from "./types";

export const IST = "Asia/Kolkata";

export const DEFAULT_SETTINGS: Omit<Settings, "updatedAt"> = {
  phase: "registration",
  startups: 12,
  coFounderSeats: 18,
  registrationOpen: true,
  registrationClosesAt: "2026-12-03T23:59:00+05:30",
  countdownTarget: "2026-12-05T09:00:00+05:30",
  applicationsCloseAt: "2026-12-05T10:55:00+05:30",
  shortlistLockAt: "2026-12-05T11:10:00+05:30",
  pptDeadline: "2026-12-05T13:20:00+05:30",
  eventDate: "2026-12-05",
  rolesDrawId: null,
  rolesLocked: false,
  teamsDrawId: null,
  teamsLocked: false,
  presentIndex: 0,
  announcement: "",
};

export function ms(iso: string | null | undefined): number {
  if (!iso) return NaN;
  return new Date(iso).getTime();
}

/** Formats a Date/ISO as an IST time, e.g. "10:55". */
export function fmtTime(iso: string | number | Date): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false }).format(
    new Date(iso),
  );
}

export function fmtDateTime(iso: string | number | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** The IST calendar date (YYYY-MM-DD) of a moment. */
export function istDate(d: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts; // en-CA gives YYYY-MM-DD
}

/** Converts an ISO string to the value for <input type="datetime-local"> in IST. */
export function toIstInput(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const shifted = new Date(d.getTime() + 5.5 * 3600_000);
  return shifted.toISOString().slice(0, 16);
}

/** Converts a datetime-local value (interpreted as IST) to an ISO string with +05:30. */
export function fromIstInput(v: string): string {
  if (!v) return "";
  return `${v.length === 16 ? v + ":00" : v}+05:30`;
}

/** ISO string with +05:30 offset for a timestamp. */
export function isoIst(t: number): string {
  const shifted = new Date(t + 5.5 * 3600_000).toISOString().slice(0, 19);
  return `${shifted}+05:30`;
}

export function registrationIsOpen(s: Settings, now = Date.now()): boolean {
  return s.phase === "registration" && s.registrationOpen && now < ms(s.registrationClosesAt);
}

export function applicationsAreOpen(s: Settings, now = Date.now()): boolean {
  return s.phase === "applications" && now < ms(s.applicationsCloseAt);
}

export function shortlistIsOpen(s: Settings, now = Date.now()): boolean {
  return (s.phase === "applications" || s.phase === "shortlisting") && !s.teamsLocked && now < ms(s.shortlistLockAt);
}

/**
 * The phase as everyone should see it. Applications roll over to shortlisting
 * automatically once the application deadline passes.
 */
export function effectivePhase(s: Settings, now = Date.now()): Phase {
  if (s.phase === "applications" && now >= ms(s.applicationsCloseAt)) return "shortlisting";
  return s.phase;
}
