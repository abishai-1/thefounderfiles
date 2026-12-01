"use client";
import { useState } from "react";
import { IconTile } from "@/components/Icon";
import { Button, Empty, Field, Input, Notice, Textarea } from "@/components/ui";
import { adminAction } from "@/lib/http";
import { useProblems, useSettings, useStartups } from "@/lib/live";
import { startupLook } from "@/lib/look";
import type { Problem, Startup } from "@/lib/types";
import { IconBtn } from "./People";
import { Modal, Section, useAction } from "./shared";

type Draft = { title: string; problem: string; hint: string; example: string };

/** Problems (what every startup works on) and each running startup's name and PPT link. */
export function Content() {
  const problems = useProblems();
  const { startups } = useStartups();
  const { settings } = useSettings();
  const { run, busy } = useAction();
  const [editing, setEditing] = useState<Problem | "new" | null>(null);
  const [team, setTeam] = useState<Startup | null>(null);
  const [removing, setRemoving] = useState<Problem | null>(null);
  const inUse = new Set(startups.filter((s) => !s.dissolved).map((s) => s.problemKey));
  const sorted = [...problems].sort((a, b) => a.title.localeCompare(b.title));

  return (
    <div className="space-y-5">
      <Section
        title={`Problems (${problems.length})`}
        actions={
          <Button size="sm" onClick={() => setEditing("new")}>
            + Add problem
          </Button>
        }
      >
        <p className="mb-3 text-sm text-muted">
          The role draw picks {settings.startups} of these. Edits show up everywhere instantly, including on startups already running them.
        </p>
        {sorted.length === 0 ? (
          <Empty icon="bulb">No problems yet. Add the first one.</Empty>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {sorted.map((p) => (
              <li key={p.key} className="flex items-start gap-3 rounded-[16px] border border-line bg-card p-3">
                <IconTile name={startupLook(p.key).icon} className="size-10" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 font-semibold">
                    {p.title}
                    {inUse.has(p.key) && <span className="rounded-full bg-[color-mix(in_srgb,var(--blue)_12%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--blue)]">running</span>}
                  </div>
                  <p className="line-clamp-2 text-sm text-ink-2">{p.problem}</p>
                  {p.hint && <p className="mt-0.5 line-clamp-1 text-xs text-muted">Hint: {p.hint}</p>}
                </div>
                <div className="flex shrink-0">
                  <IconBtn label="Edit" icon="pencil" onClick={() => setEditing(p)} />
                  {!inUse.has(p.key) && <IconBtn label="Delete" icon="trash" danger onClick={() => setRemoving(p)} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {startups.length > 0 && (
        <Section title="Team names and PPT links">
          <ul className="grid gap-2 md:grid-cols-2">
            {startups.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-[16px] border border-line bg-card p-3">
                <IconTile name={startupLook(s.problemKey).icon} className="size-10" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{s.teamName || <span className="text-muted">No team name</span>}</div>
                  <div className="truncate text-xs text-muted">
                    {s.title} · {s.pptLink ? "PPT linked" : "No PPT yet"}
                    {s.dissolved && " · dissolved"}
                  </div>
                </div>
                <IconBtn label="Edit" icon="pencil" onClick={() => setTeam(s)} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <DangerZone />

      {editing && <ProblemDialog problem={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {team && <TeamDialog startup={team} onClose={() => setTeam(null)} />}
      {removing && (
        <Modal title={`Delete "${removing.title}"?`} onClose={() => setRemoving(null)}>
          <p className="text-sm text-ink-2">It won&apos;t be used in the next role draw.</p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              busy={busy === "delProblem"}
              onClick={() => run("delProblem", () => adminAction("deleteProblem", { key: removing.key }), "Problem deleted").then((ok) => ok && setRemoving(null))}
            >
              Delete
            </Button>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProblemDialog({ problem, onClose }: { problem: Problem | null; onClose: () => void }) {
  const { run, busy } = useAction();
  const [f, setF] = useState<Draft>({ title: problem?.title ?? "", problem: problem?.problem ?? "", hint: problem?.hint ?? "", example: problem?.example ?? "" });
  const set = (k: keyof Draft, v: string) => setF((x) => ({ ...x, [k]: v }));
  const save = () =>
    run(
      "problem",
      () => (problem ? adminAction("editProblem", { key: problem.key, patch: f }) : adminAction("addProblem", { problem: f })),
      problem ? "Saved" : "Problem added",
    ).then((ok) => ok && onClose());
  return (
    <Modal title={problem ? `Edit ${problem.title}` : "Add a problem"} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title (short, e.g. Water)">
            <Input value={f.title} maxLength={40} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Real-world example (optional)">
            <Input value={f.example} maxLength={60} placeholder="e.g. WEGoT" onChange={(e) => set("example", e.target.value)} />
          </Field>
        </div>
        <Field label="Problem">
          <Textarea value={f.problem} maxLength={300} className="min-h-24" onChange={(e) => set("problem", e.target.value)} />
        </Field>
        <Field label="Hint (optional)">
          <Textarea value={f.hint} maxLength={300} className="min-h-20" onChange={(e) => set("hint", e.target.value)} />
        </Field>
        <div className="flex gap-2">
          <Button className="flex-1" busy={busy === "problem"} onClick={save}>
            {problem ? "Save changes" : "Add problem"}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function TeamDialog({ startup, onClose }: { startup: Startup; onClose: () => void }) {
  const { run, busy } = useAction();
  const [teamName, setTeamName] = useState(startup.teamName);
  const [pptLink, setPptLink] = useState(startup.pptLink);
  return (
    <Modal title={`${startup.title} startup`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Team name">
          <Input value={teamName} maxLength={60} onChange={(e) => setTeamName(e.target.value)} />
        </Field>
        <Field label="PPT link" hint="Must start with https://">
          <Input value={pptLink} placeholder="https://" onChange={(e) => setPptLink(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          <Button
            className="flex-1"
            busy={busy === "team"}
            onClick={() => run("team", () => adminAction("editStartup", { startupId: startup.id, patch: { teamName, pptLink } }), "Saved").then((ok) => ok && onClose())}
          >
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

function DangerZone() {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  return (
    <Section title="Danger zone" className="border-[color-mix(in_srgb,var(--red)_35%,transparent)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-lg text-sm text-ink-2">
          Delete every registration, application, startup and draw, for example to clear test data before the real sign-ups. Problems and timings stay. Download a backup first.
        </p>
        <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
          Delete all registrations
        </Button>
      </div>
      {open && (
        <Modal title="Delete all registrations?" onClose={() => setOpen(false)}>
          <Notice tone="stamp" title="This can't be undone">
            Everyone will have to register again.
          </Notice>
          <Field label="Type DELETE to confirm">
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" className="mt-1" />
          </Field>
          <div className="mt-4 flex gap-2">
            <Button
              variant="danger"
              disabled={typed !== "DELETE"}
              busy={busy === "wipe"}
              onClick={() =>
                run("wipe", () => adminAction("wipeRegistrations", { confirm: typed }), "All registrations deleted").then((ok) => {
                  if (ok) {
                    setOpen(false);
                    setTyped("");
                  }
                })
              }
            >
              Delete everything
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </Modal>
      )}
    </Section>
  );
}
