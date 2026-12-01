"use client";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Empty, Field, Input, Loading, Select, cx } from "@/components/ui";
import { ROLE_KEYS, ROLE_LABELS, type RoleKey } from "@/lib/constants";
import { adminAction, api } from "@/lib/http";
import { useStartups } from "@/lib/live";
import type { AdminPerson } from "@/lib/types";
import { YEARS } from "@/lib/validate";
import { Modal, MoveDialog, POSITION_LABELS, positionOf, roleLabel, Section, useAction, useAdminPeople } from "./shared";

type Filter = "all" | "present" | "absent" | "unplaced" | "new" | RoleKey;

export function People() {
  const { people, ready, reload } = useAdminPeople();
  const { startups } = useStartups();
  const { run, busy } = useAction();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<AdminPerson | null>(null);
  const [moving, setMoving] = useState<AdminPerson | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<AdminPerson[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkRole, setBulkRole] = useState("");
  const [dayAgo] = useState(() => Date.now() - 86_400_000);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return people
      .filter((p) => {
        if (filter === "present" && !p.present) return false;
        if (filter === "absent" && p.present) return false;
        if (filter === "unplaced" && (p.startupId || !p.assignedRole)) return false;
        if (filter === "new" && Date.parse(p.createdAt) < dayAgo) return false;
        if ((ROLE_KEYS as readonly string[]).includes(filter) && p.assignedRole !== filter) return false;
        if (!needle) return true;
        return [p.name, p.email, p.phone, p.department, p.skills, p.id].some((x) => x?.toLowerCase().includes(needle));
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [people, q, filter, dayAgo]);

  // Only ticks on visible rows count, so a filtered-out person is never changed by accident.
  const chosen = rows.filter((p) => picked.has(p.id));
  const allOn = rows.length > 0 && chosen.length === rows.length;
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const bulk = (op: string, label: string, extra: Record<string, unknown> = {}) =>
    run(`bulk:${op}`, () => adminAction("bulkPeople", { ids: chosen.map((p) => p.id), op, ...extra }), label).then((ok) => {
      if (ok) setPicked(new Set());
      return ok;
    });

  const togglePresent = (p: AdminPerson) =>
    run(`present:${p.id}`, () => api("/api/admin/people", { id: p.id, present: !p.present }, "PATCH"), `${p.name}: ${p.present ? "not checked in" : "checked in"}`);

  if (!ready) return <Loading kind="list" />;

  const presentCount = people.filter((p) => p.present).length;

  return (
    <Section
      title={
        <span className="flex flex-wrap items-center gap-2">
          People <Badge tone="sky">{people.length} registered</Badge> <Badge tone="ok">{presentCount} checked in</Badge>
        </span>
      }
      actions={
        <Button size="sm" onClick={() => setAdding(true)}>
          <Icon name="plus" className="size-4" /> Add person
        </Button>
      }
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Search name, email, phone, skills…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className="sm:w-56">
          <option value="all">Everyone</option>
          <option value="new">Joined in the last 24 h</option>
          <option value="present">Checked in</option>
          <option value="absent">Not checked in</option>
          <option value="unplaced">Has a role, no team</option>
          {ROLE_KEYS.map((r) => (
            <option key={r} value={r}>
              Role: {ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
      </div>

      {/* Select all + bulk actions */}
      <div className={cx("sticky top-16 z-10 mb-2 flex min-h-[52px] flex-wrap items-center gap-2 rounded-[14px] px-3 py-1.5 text-sm transition", chosen.length ? "glass-strong" : "bg-fill")}>
        <label className="flex min-h-9 items-center gap-2 font-semibold">
          <input type="checkbox" className="size-5 accent-[var(--blue)]" checked={allOn} onChange={() => setPicked(allOn ? new Set() : new Set(rows.map((p) => p.id)))} />
          {chosen.length ? `${chosen.length} selected` : `Select all ${rows.length}`}
        </label>
        {chosen.length > 0 && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
            <Button size="sm" variant="secondary" busy={busy === "bulk:present"} onClick={() => bulk("present", `${chosen.length} checked in`)}>
              <Icon name="check" className="size-4" /> Check in
            </Button>
            <Button size="sm" variant="secondary" busy={busy === "bulk:absent"} onClick={() => bulk("absent", `${chosen.length} marked absent`)}>
              Mark absent
            </Button>
            <select
              value={bulkRole}
              onChange={(e) => setBulkRole(e.target.value)}
              aria-label="Set role for the selected people"
              className="h-9 rounded-full border border-line-strong bg-card px-3 text-[13px] font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-[var(--blue)]/40"
            >
              <option value="">Set role…</option>
              <option value="none">No role</option>
              {ROLE_KEYS.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {bulkRole && (
              <Button size="sm" busy={busy === "bulk:role"} onClick={() => bulk("role", "Roles updated", { role: bulkRole === "none" ? null : bulkRole }).then(() => setBulkRole(""))}>
                Apply
              </Button>
            )}
            <Button size="sm" variant="danger" onClick={() => setDeleting(chosen)}>
              <Icon name="trash" className="size-4" /> Delete
            </Button>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty icon="people">{people.length ? "Nobody matches that search." : "No registrations yet. They'll appear here live."}</Empty>
      ) : (
        <ul className="space-y-2">
          {rows.map((p) => {
            const pos = positionOf(p, startups);
            const on = picked.has(p.id);
            return (
              <li
                key={p.id}
                className={cx(
                  "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[16px] border p-3 transition sm:flex-nowrap",
                  on ? "border-[var(--blue)] bg-[color-mix(in_srgb,var(--blue)_6%,transparent)]" : "border-line bg-card",
                )}
              >
                <input type="checkbox" className="size-5 shrink-0 accent-[var(--blue)]" checked={on} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} />
                <div className="min-w-0 flex-1 basis-48">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{p.name}</span>
                    {p.walkIn && <Badge>walk-in</Badge>}
                    {p.isFreeAgent && !p.startupId && <Badge tone="warn">free agent</Badge>}
                  </div>
                  <div className="truncate text-xs text-muted">
                    {p.department} · {p.year} · {p.email} · <span className="font-mono">{p.phone}</span>
                  </div>
                </div>
                <div className="min-w-0 basis-40 text-sm">
                  <div className="font-medium">
                    {p.assignedRole ? roleLabel(p.assignedRole) : <span className="text-muted">Picks: {p.choices.map((c) => ROLE_LABELS[c].replace(" Lead", "")).join(", ")}</span>}
                  </div>
                  <div className="truncate text-xs text-muted">{pos.startup ? `${pos.startup.title} · ${POSITION_LABELS[pos.position!]}` : p.assignedRole ? "No team" : ""}</div>
                </div>
                <button
                  onClick={() => togglePresent(p)}
                  disabled={busy === `present:${p.id}`}
                  className={cx("inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold transition", p.present ? "bg-ok text-white" : "bg-fill text-muted hover:bg-fill-strong")}
                  aria-pressed={p.present}
                >
                  {p.present && <Icon name="check" className="size-3.5" strokeWidth={2.4} />}
                  {p.present ? "Checked in" : "Check in"}
                </button>
                <div className="ml-auto flex shrink-0 gap-0.5">
                  <IconBtn label="Edit" icon="pencil" onClick={() => setEditing(p)} />
                  <IconBtn label="Move to a team" icon="move" onClick={() => setMoving(p)} />
                  <IconBtn label="Delete" icon="trash" danger onClick={() => setDeleting([p])} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && <EditDialog person={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {moving && <MoveDialog person={moving} onClose={() => setMoving(null)} />}
      {adding && <AddDialog onClose={() => setAdding(false)} />}
      {deleting && (
        <Modal title={deleting.length === 1 ? `Delete ${deleting[0].name}?` : `Delete ${deleting.length} people?`} onClose={() => setDeleting(null)}>
          <p className="text-sm text-ink-2">This removes their registration, applications and team seat. It can&apos;t be undone.</p>
          {deleting.length > 1 && <p className="mt-2 max-h-28 overflow-y-auto text-xs text-muted">{deleting.map((p) => p.name).join(", ")}</p>}
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              busy={busy === "bulk:delete"}
              onClick={() =>
                run("bulk:delete", () => adminAction("bulkPeople", { ids: deleting.map((p) => p.id), op: "delete" }), deleting.length === 1 ? "Deleted" : `${deleting.length} deleted`).then(
                  (ok) => {
                    if (ok) {
                      setDeleting(null);
                      setPicked(new Set());
                    }
                  },
                )
              }
            >
              Delete
            </Button>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
          </div>
        </Modal>
      )}
    </Section>
  );
}

export function IconBtn({ label, icon, onClick, danger }: { label: string; icon: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cx("grid size-9 place-items-center rounded-full transition hover:bg-fill-strong", danger ? "text-danger" : "text-ink-2")}
    >
      <Icon name={icon} className="size-[18px]" />
    </button>
  );
}

function EditDialog({ person, onClose, onSaved }: { person: AdminPerson; onClose: () => void; onSaved: () => void }) {
  const { run, busy } = useAction();
  const [f, setF] = useState({ ...person, choices: [...(person.choices ?? [])] });
  const set = <K extends keyof AdminPerson>(k: K, v: AdminPerson[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    const patch: Record<string, unknown> = { id: person.id };
    for (const k of ["name", "email", "phone", "department", "year", "skills", "link", "present", "assignedRole"] as const) {
      if (f[k] !== person[k]) patch[k] = f[k];
    }
    if (JSON.stringify(f.choices) !== JSON.stringify(person.choices)) patch.choices = f.choices;
    if (Object.keys(patch).length === 1) return onClose();
    const ok = await run("edit", () => api("/api/admin/people", patch, "PATCH"), "Saved");
    if (ok) {
      onSaved();
      onClose();
    }
  }

  return (
    <Modal title={`Edit ${person.name}`} onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Email">
          <Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Phone">
          <Input inputMode="numeric" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <Field label="Department">
          <Input value={f.department} onChange={(e) => set("department", e.target.value)} />
        </Field>
        <Field label="Year">
          <Select value={f.year} onChange={(e) => set("year", e.target.value)}>
            {[...new Set([f.year, ...YEARS])].map((y) => (
              <option key={y}>{y}</option>
            ))}
          </Select>
        </Field>
        <Field label="Assigned role" hint="Changing a founder or co-founder role takes them out of their seat. Use Move to place them.">
          <Select value={f.assignedRole ?? ""} onChange={(e) => set("assignedRole", (e.target.value || null) as RoleKey | null)}>
            <option value="">No role</option>
            {ROLE_KEYS.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </Field>
        {[0, 1, 2].map((i) => (
          <Field key={i} label={`Choice ${i + 1}`}>
            <Select
              value={f.choices[i] ?? ""}
              onChange={(e) => {
                const c = [...f.choices];
                c[i] = e.target.value as RoleKey;
                set("choices", c);
              }}
            >
              {ROLE_KEYS.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>
        ))}
        <Field label="Skills">
          <Input value={f.skills} maxLength={80} onChange={(e) => set("skills", e.target.value)} />
        </Field>
        <Field label="Link">
          <Input value={f.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" />
        </Field>
        <label className="flex items-center gap-2 self-end py-3 text-sm font-semibold">
          <input type="checkbox" className="size-5" checked={f.present} onChange={(e) => set("present", e.target.checked)} /> Checked in
        </label>
      </div>
      <div className="mt-5 flex gap-2">
        <Button onClick={save} busy={busy === "edit"} className="flex-1">
          Save changes
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
}

function AddDialog({ onClose }: { onClose: () => void }) {
  const { run, busy } = useAction();
  const [f, setF] = useState({ name: "", email: "", phone: "", department: "", year: "", skills: "", role: "" });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title="Add a person" onClose={onClose}>
      <p className="mb-3 text-sm text-ink-2">For anyone who missed registration. They&apos;re marked as checked in and can log in with their email and the last 4 digits of their phone.</p>
      <div className="space-y-3">
        <Field label="Name">
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Email">
          <Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="Phone (10 digits)">
          <Input inputMode="numeric" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Department">
            <Input value={f.department} onChange={(e) => set("department", e.target.value)} />
          </Field>
          <Field label="Year">
            <Select value={f.year} onChange={(e) => set("year", e.target.value)}>
              <option value="">—</option>
              {YEARS.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Skills (optional)">
          <Input value={f.skills} maxLength={80} onChange={(e) => set("skills", e.target.value)} />
        </Field>
        <Field label="Role">
          <Select value={f.role} onChange={(e) => set("role", e.target.value)}>
            <option value="">Decide later</option>
            {ROLE_KEYS.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Button className="w-full" busy={busy === "add"} onClick={() => run("add", () => api("/api/admin/people", f), `${f.name} added`).then((ok) => ok && onClose())}>
          Add person
        </Button>
      </div>
    </Modal>
  );
}
