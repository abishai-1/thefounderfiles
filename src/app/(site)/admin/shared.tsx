"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, Field, Notice, Select, cx } from "@/components/ui";
import { isLead, LEAD_KEYS, ROLE_KEYS, ROLE_LABELS, SLOT_KEYS, SLOT_LABELS, type RoleKey } from "@/lib/constants";
import { adminAction, ApiError } from "@/lib/http";
import { usePeople, usePrivate, useStartups } from "@/lib/live";
import type { AdminPerson, Person, Startup } from "@/lib/types";

// ---------------------------------------------------------------------------
// Toasts + a runner for one-click actions

type Toast = { id: number; tone: "ok" | "stamp"; text: string };
const ToastCtx = createContext<{ run: <T>(key: string, fn: () => Promise<T>, okText?: string) => Promise<T | undefined>; busy: string | null }>({
  run: async () => undefined,
  busy: null,
});

export function ActionProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const n = useRef(0);
  const push = (tone: Toast["tone"], text: string) => {
    const id = ++n.current;
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "ok" ? 2500 : 6000);
  };
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>, okText?: string) => {
    setBusy(key);
    try {
      const out = await fn();
      if (okText) push("ok", okText);
      return out;
    } catch (e) {
      push("stamp", e instanceof ApiError ? e.message : "Network error. Try again.");
      return undefined;
    } finally {
      setBusy(null);
    }
  }, []);
  return (
    <ToastCtx.Provider value={{ run, busy }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} className={cx("pointer-events-auto max-w-md rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-lg", t.tone === "ok" ? "bg-ok" : "bg-stamp")}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useAction = () => useContext(ToastCtx);

// ---------------------------------------------------------------------------
// Admin people (public live data + private email/phone)

/** Live people plus email/phone, which the server sends to admin connections only. */
export function useAdminPeople() {
  const { people, byId, ready } = usePeople();
  const priv = usePrivate();
  const merged: AdminPerson[] = useMemo(
    () => people.map((p) => ({ ...p, email: priv[p.id]?.email ?? "", phone: priv[p.id]?.phone ?? "" })),
    [people, priv],
  );
  return { people: merged, byId, ready, reload: () => {} };
}

// ---------------------------------------------------------------------------
// Modal

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cx("max-h-[92dvh] w-full overflow-y-auto glass-strong rounded-t-xl p-5 sm:rounded-xl", wide ? "sm:max-w-2xl" : "sm:max-w-md")}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-md px-2 py-1 text-2xl leading-none text-muted hover:text-ink" aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Where someone sits

export type PositionKey = "founder" | "cofounder" | (typeof SLOT_KEYS)[number];

export function positionOf(p: Person, startups: Startup[]): { startup: Startup | null; position: PositionKey | null } {
  for (const s of startups) {
    if (s.founderId === p.id) return { startup: s, position: "founder" };
    if (s.coFounderIds.includes(p.id)) return { startup: s, position: "cofounder" };
    for (const k of SLOT_KEYS) if (s.slots[k] === p.id) return { startup: s, position: k };
  }
  return { startup: null, position: null };
}

export const POSITION_LABELS: Record<PositionKey, string> = { founder: "Founder", cofounder: "Co-founder", ...SLOT_LABELS };

/** Dialog to move a person into a startup position, change role, or remove from team. */
export function MoveDialog({ person, onClose, preset }: { person: Person; onClose: () => void; preset?: { startupId: string; position: PositionKey } }) {
  const { startups } = useStartups();
  const { byId } = usePeople();
  const { run, busy } = useAction();
  const cur = positionOf(person, startups);
  const [startupId, setStartupId] = useState(preset?.startupId ?? cur.startup?.id ?? "");
  const [position, setPosition] = useState<PositionKey>(preset?.position ?? cur.position ?? (isLead(person.assignedRole) ? person.assignedRole : "flex"));
  const [role, setRole] = useState<RoleKey | "">(person.assignedRole ?? "");
  const target = startups.find((s) => s.id === startupId);

  const occupant =
    target && position === "founder"
      ? target.founderId
      : target && position !== "cofounder"
        ? target.slots[position as keyof typeof target.slots]
        : null;
  const bumping = occupant && occupant !== person.id ? byId.get(occupant)?.name ?? "someone" : null;

  async function save() {
    const ok = await run(
      "move",
      () =>
        adminAction<{ bumped: string | null }>("move", {
          personId: person.id,
          startupId: startupId || null,
          position: startupId ? position : undefined,
          role: role || null,
        }),
      startupId ? `${person.name} moved` : `${person.name} removed from team`,
    );
    if (ok) onClose();
  }

  return (
    <Modal title={`Move ${person.name}`} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-2">
          Now: <b>{person.assignedRole ? ROLE_LABELS[person.assignedRole] : "No role"}</b>
          {cur.startup ? ` in ${cur.startup.title} (${POSITION_LABELS[cur.position!]})` : ", not in a team"}
        </p>
        <Field label="Startup">
          <Select value={startupId} onChange={(e) => setStartupId(e.target.value)}>
            <option value="">No team (take them out)</option>
            {startups
              .filter((s) => !s.dissolved)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                  {s.teamName ? ` · ${s.teamName}` : ""}
                </option>
              ))}
          </Select>
        </Field>
        {startupId && (
          <Field label="Position">
            <Select value={position} onChange={(e) => setPosition(e.target.value as PositionKey)}>
              {(["founder", "cofounder", ...SLOT_KEYS] as PositionKey[]).map((k) => {
                const occ = target && k !== "cofounder" ? (k === "founder" ? target.founderId : target.slots[k]) : null;
                return (
                  <option key={k} value={k}>
                    {POSITION_LABELS[k]}
                    {occ && occ !== person.id ? ` (now ${byId.get(occ)?.name ?? "taken"})` : k === "cofounder" ? "" : " (open)"}
                  </option>
                );
              })}
            </Select>
          </Field>
        )}
        {(!startupId || position === "flex") && (
          <Field label={startupId ? "Lead role they play in the flex slot" : "Role"}>
            <Select value={role} onChange={(e) => setRole(e.target.value as RoleKey)}>
              <option value="">No role</option>
              {(startupId ? LEAD_KEYS : ROLE_KEYS).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {startupId && position !== "flex" && (
          <p className="text-xs text-muted">Their role becomes {POSITION_LABELS[position]}.</p>
        )}
        {bumping && <Notice tone="warn" title={`${bumping} will be taken out of this seat`}>They&apos;ll show up as unplaced so you can move them elsewhere.</Notice>}
        <div className="flex gap-2">
          <Button onClick={save} busy={busy === "move"} className="flex-1">
            Save
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function Section({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-xl border border-line bg-card p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export const roleLabel = (r: RoleKey | null | undefined) => (r ? ROLE_LABELS[r] : "—");
