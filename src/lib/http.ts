"use client";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: Record<string, string>,
  ) {
    super(message);
  }
}

export async function api<T = { ok: true }>(url: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    const j = (json ?? {}) as { error?: string; errors?: Record<string, string> };
    throw new ApiError(j.error ?? `Request failed (${res.status})`, res.status, j.errors);
  }
  return json as T;
}

export const adminAction = <T = { ok: true }>(action: string, args: Record<string, unknown> = {}) =>
  api<T>("/api/admin/action", { action, ...args });
