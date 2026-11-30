"use client";
import { useMemo, useState } from "react";
import { Badge, Button, Field, Input, Loading, Select, cx } from "@/components/ui";
import { ROLE_KEYS, ROLE_LABELS, type RoleKey } from "@/lib/constants";
import { api } from "@/lib/http";
import { useStartups } from "@/lib/live";
import type { AdminPerson } from "@/lib/types";
import { YEARS } from "@/lib/validate";
import { Modal, MoveDialog, POSITION_LABELS, positionOf, roleLabel, Section, useAction, useAdminPeople } from "./shared";

type Filter = "all" | "present" | "absent" | "unplaced" | RoleKey;

export function People() {
  const { people, ready, reload } = useAdminPeople();
  const { startups } = useStartups();
  const { run, busy } = useAction();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<AdminPerson | null>(null);
  const [moving, setMoving] = useState<AdminPerson | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<AdminPerson | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return people.filter((p) => {
      if (filter === "present" && !p.present) return false;
      if (filter === "absent" && p.present) return false;
      if (filter === "unplaced" && (p.startupId || !p.assignedRole)) return false;
      if ((ROLE_KEYS as readonly string[]).includes(filter) && p.assignedRole !== filter) return false;
      if (!needle) return true;
      return [p.name, p.email, p.phone, p.department, p.skills].some((x) => x?.toLowerCase().includes(needle));
    });
  }, [people, q, filter]);

  const togglePresent = (p: AdminPerson) =>
    run(`present:${p.id}`, () => api("/api/admin/people", { id: p.id, present: !p.present }, "PATCH"), `${p.name}: ${p.present ? "not present" : "present"}`);

  if (!ready) return <Loading />;

  return (
    <Section
      title={`People (${rows.length}${rows.length !== people.length ? ` of ${people.length}` : ""})`}
      actions={
        <Button size="sm" onClick={() => setAdding(true)}>
          + Add walk-in
        </Button>
      }
    >
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Search name, email, phone, skills…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className="sm:w-56">
          <option value="all">Everyone</option>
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

      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="px-2 py-2">Name</th>
              <th className="px-2 py-2">Contact</th>
              <th className="px-2 py-2">Choices</th>
              <th className="px-2 py-2">Role · Team</th>
              <th className="px-2 py-2 text-center">Present</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const pos = positionOf(p, startups);
              return (
                <tr key={p.id} className="border-b border-line align-top hover:bg-paper-2/50">
                  <td className="px-2 py-2">
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-xs text-muted">
                      {p.department} · {p.year}
                    </div>
                    <div className="max-w-[220px] truncate text-xs text-ink-2" title={p.skills}>
                      {p.skills}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-xs">
                    <div className="max-w-[200px] truncate">{p.email}</div>
                    <div className="font-mono">{p.phone}</div>
                  </td>
                  <td className="px-2 py-2 text-xs">
                    {p.choices?.map((c, i) => (
                      <div key={i}>
                        {i + 1}. {ROLE_LABELS[c]}
                      </div>
                    ))}
                  </td>
                  <td className="px-2 py-2">
                    <div className="font-medium">{roleLabel(p.assignedRole)}</div>
                    <div className="text-xs text-muted">{pos.startup ? `${pos.startup.title} · ${POSITION_LABELS[pos.position!]}` : p.assignedRole ? "No team" : ""}</div>
                    <div className="mt-0.5 flex gap-1">
                      {p.isFreeAgent && !p.startupId && <Badge tone="warn">free agent</Badge>}
                      {p.walkIn && <Badge>walk-in</Badge>}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      onClick={() => togglePresent(p)}
                      disabled={busy === `present:${p.id}`}
                      className={cx("min-h-9 min-w-14 rounded-full px-3 text-xs font-bold", p.present ? "bg-ok text-white" : "bg-paper-2 text-muted")}
                      aria-pressed={p.present}
                    >
                      {p.present ? "Yes" : "No"}
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setMoving(p)}>
                      Move
                    </Button>
                    <Button size="sm" variant="ghost" className="text-stamp" onClick={() => setDeleting(p)}>
                      Delete
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && <EditDialog person={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {moving && <MoveDialog person={moving} onClose={() => setMoving(null)} />}
      {adding && <AddDialog onClose={() => setAdding(false)} />}
      {deleting && (
        <Modal title={`Delete ${deleting.name}?`} onClose={() => setDeleting(null)}>
          <p className="text-sm text-ink-2">This removes their registration, applications and team seat. It can&apos;t be undone.</p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              busy={busy === "delete"}
              onClick={() => run("delete", () => api("/api/admin/people", { id: deleting.id }, "DELETE"), "Deleted").then(() => setDeleting(null))}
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
    <Modal title="Add a walk-in" onClose={onClose}>
      <p className="mb-3 text-sm text-ink-2">For someone who missed registration. They&apos;re marked present and can log in with their email and the last 4 digits of their phone.</p>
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
