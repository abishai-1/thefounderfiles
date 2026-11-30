// Shared constants used by both client and server.

export const ROLE_KEYS = [
  "founder",
  "cofounder",
  "tech",
  "design",
  "marketing",
  "research",
  "opsFinance",
] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export const LEAD_KEYS = ["tech", "design", "marketing", "research", "opsFinance"] as const;
export type LeadKey = (typeof LEAD_KEYS)[number];

export const SLOT_KEYS = [...LEAD_KEYS, "flex"] as const;
export type SlotKey = (typeof SLOT_KEYS)[number];

export const ROLE_LABELS: Record<RoleKey, string> = {
  founder: "Founder",
  cofounder: "Co-founder",
  tech: "Tech Lead",
  design: "Design Lead",
  marketing: "Marketing Lead",
  research: "Research Lead",
  opsFinance: "Operations & Finance Lead",
};

export const SLOT_LABELS: Record<SlotKey, string> = {
  tech: "Tech Lead",
  design: "Design Lead",
  marketing: "Marketing Lead",
  research: "Research Lead",
  opsFinance: "Ops & Finance Lead",
  flex: "Flex slot",
};

export function isLead(role: string | null | undefined): role is LeadKey {
  return !!role && (LEAD_KEYS as readonly string[]).includes(role);
}

export const PHASES = [
  "registration",
  "roles_out",
  "applications",
  "shortlisting",
  "teams",
  "discussion",
  "presentations",
] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABELS: Record<Phase, string> = {
  registration: "Registration",
  roles_out: "Roles out",
  applications: "Applications",
  shortlisting: "Shortlisting",
  teams: "Teams",
  discussion: "Discussion",
  presentations: "Presentations",
};

export const PHASE_BLURBS: Record<Phase, string> = {
  registration: "Registration is open. Pick your three role choices.",
  roles_out: "Roles are out. Log in to see yours.",
  applications: "Leads: talk to the founders and apply to up to 3 startups.",
  shortlisting: "Founders are shortlisting applicants.",
  teams: "Teams are drawn. Check your card to find your team.",
  discussion: "Teams are working through their 5 boxes.",
  presentations: "Presentations are on. 3 minutes each, then 1 minute of questions.",
};

export const BOXES = [
  { key: "b1", title: "The problem", ledBy: "Research Lead", question: "Who has this problem, and how big is it?" },
  { key: "b2", title: "Our solution", ledBy: "Founder + Design Lead", question: "What do you offer? Start from the hint, then make it your own" },
  { key: "b3", title: "How we build it", ledBy: "Tech Lead", question: "What do you build first? Give it in 3 simple steps" },
  { key: "b4", title: "Users and money", ledBy: "Marketing Lead + Operations & Finance Lead", question: "How do your first 100 customers find you, and who pays?" },
  { key: "b5", title: "How we grow", ledBy: "Co-founders", question: "What changes when you go from 1 city to 10?" },
] as const;
export type BoxKey = (typeof BOXES)[number]["key"];
export const BOX_KEYS = BOXES.map((b) => b.key) as BoxKey[];

export const MAX_APPLICATIONS = 3;
export const MAX_SHORTLIST_PER_SLOT = 3;
export const MIN_TEAM_SIZE = 6;
export const MAX_STARTUPS = 12;
