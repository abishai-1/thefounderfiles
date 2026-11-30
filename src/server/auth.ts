import { jwtVerify, SignJWT } from "jose";

export const STUDENT_COOKIE = "tff_session";
export const ADMIN_COOKIE = "tff_admin";

function key(secret: string) {
  if (!secret || secret.length < 16) throw new Error("SESSION_SECRET must be set (at least 16 characters)");
  return new TextEncoder().encode(secret);
}

export async function signToken(secret: string, payload: Record<string, unknown>, days: number) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${days}d`).sign(key(secret));
}

export async function verifyToken<T>(secret: string, token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret));
    return payload as T;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

export function cookie(name: string, value: string, opts: { days: number; secure: boolean }) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${Math.round(opts.days * 86400)}`];
  if (opts.secure) parts.push("Secure");
  return parts.join("; ");
}

export const clearCookie = (name: string, secure: boolean) => cookie(name, "", { days: 0, secure });

export interface Session {
  pid: string | null;
  admin: boolean;
}

export async function readSession(secret: string, cookieHeader: string | null): Promise<Session> {
  const c = parseCookies(cookieHeader);
  const [stu, adm] = await Promise.all([
    verifyToken<{ pid?: string }>(secret, c[STUDENT_COOKIE]),
    verifyToken<{ admin?: boolean }>(secret, c[ADMIN_COOKIE]),
  ]);
  return { pid: stu?.pid ?? null, admin: adm?.admin === true };
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}
