import { ROLE_KEYS, type RoleKey } from "./constants";

export interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  department: string;
  year: string;
  choices: RoleKey[];
  skills: string;
  link: string;
  consent: boolean;
}

export const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "PG / other"];

export function normEmail(e: string) {
  return e.trim().toLowerCase();
}

export function normPhone(p: string) {
  const digits = p.replace(/\D/g, "");
  // Accept +91 / 0 prefixes typed by habit.
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function isHttpsUrl(v: string) {
  if (!v.startsWith("https://")) return false;
  try {
    new URL(v);
    return true;
  } catch {
    return false;
  }
}

/** Returns a map of field -> error message. Empty map means valid. */
export function validateRegistration(i: Partial<RegisterInput>): Record<string, string> {
  const e: Record<string, string> = {};
  if (!i.name || i.name.trim().length < 2) e.name = "Enter your full name.";
  if (i.name && i.name.length > 80) e.name = "Name is too long.";
  if (!i.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email.trim())) e.email = "Enter a valid college email.";
  if (!i.phone || !/^\d{10}$/.test(normPhone(i.phone))) e.phone = "Enter a 10-digit phone number.";
  if (!i.department || !i.department.trim()) e.department = "Enter your department.";
  if (!i.year || !i.year.trim()) e.year = "Choose your year.";
  const c = i.choices ?? [];
  if (c.length !== 3 || c.some((x) => !(ROLE_KEYS as readonly string[]).includes(x))) e.choices = "Pick three role choices.";
  else if (new Set(c).size !== 3) e.choices = "Your three choices must all be different.";
  if (!i.skills || !i.skills.trim()) e.skills = "Add a one-line skills note.";
  else if (i.skills.length > 80) e.skills = "Keep it to 80 characters.";
  if (i.link && i.link.trim() && !isHttpsUrl(i.link.trim())) e.link = "Link must start with https://";
  if (!i.consent) e.consent = "Please tick the box to continue.";
  return e;
}
