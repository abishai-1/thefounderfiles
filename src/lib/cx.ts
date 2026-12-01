/** Joins class names, skipping falsy values. Safe on server and client. */
export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}
