import type { BoxKey, Phase, RoleKey, SlotKey } from "./constants";

/** Public person data (readable by every client). */
export interface Person {
  id: string;
  name: string;
  department: string;
  year: string;
  choices: RoleKey[];
  skills: string;
  link: string;
  consent: boolean;
  assignedRole: RoleKey | null;
  startupId: string | null;
  /** Which slot they occupy in their startup, for leads. */
  slot: SlotKey | null;
  present: boolean;
  checkedInAt: string | null;
  isFreeAgent: boolean;
  walkIn: boolean;
  createdAt: string;
}

/** Private person data (server and admin only). */
export interface PersonPrivate {
  email: string;
  phone: string;
}

export type AdminPerson = Person & PersonPrivate;

export interface Problem {
  key: string;
  title: string;
  problem: string;
  hint: string;
  example: string;
}

export type Slots = Record<SlotKey, string | null>;
export type Shortlist = Record<SlotKey, string[]>; // personIds
export type AppCounts = Record<SlotKey, number>;

export interface Startup {
  id: string;
  problemKey: string;
  title: string;
  problem: string;
  hint: string;
  example: string;
  founderId: string | null;
  coFounderIds: string[];
  slots: Slots;
  shortlist: Shortlist;
  appCounts: AppCounts;
  teamName: string;
  boxes: Record<BoxKey, string>;
  pptLink: string;
  presentOrder: number;
  dissolved: boolean;
}

export type ApplicationStatus = "applied" | "shortlisted" | "placed" | "not_placed" | "withdrawn";

export interface Application {
  id: string;
  personId: string;
  startupId: string;
  slot: SlotKey;
  status: ApplicationStatus;
  createdAt: string;
}

export interface Settings {
  phase: Phase;
  startups: number;
  coFounderSeats: number;
  registrationOpen: boolean;
  /** ISO timestamps (with +05:30 offset). */
  registrationClosesAt: string;
  countdownTarget: string;
  applicationsCloseAt: string;
  shortlistLockAt: string;
  pptDeadline: string;
  /** IST date (YYYY-MM-DD) on which first login marks a person present. */
  eventDate: string;
  rolesDrawId: string | null;
  rolesLocked: boolean;
  teamsDrawId: string | null;
  teamsLocked: boolean;
  presentIndex: number;
  announcement: string;
  updatedAt: string;
}

export interface Draw {
  id: string;
  type: "roles" | "teams";
  seed: string;
  createdAt: string;
  confirmedAt: string | null;
  result: unknown;
}
