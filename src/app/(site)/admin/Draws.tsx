"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Field, Input, Label, Notice, cx } from "@/components/ui";
import { ROLE_KEYS, ROLE_LABELS, SLOT_KEYS, SLOT_LABELS } from "@/lib/constants";
import { adminAction } from "@/lib/http";
import { useDraw, usePeople, useProblemTitles, useSettings, useStartups } from "@/lib/live";
import { randomSeed } from "@/lib/prng";
import { defaultShape, type RoleDrawResult, type TeamDrawResult } from "@/lib/randomiser";
import { fmtDateTime } from "@/lib/time";
import { Section, useAction } from "./shared";

export function Draws() {
  return (
    <div className="space-y-5">
      <RoleDraw />
      <TeamDraw />
    </div>
  );
}

function SeedInput({ seed, setSeed }: { seed: string; setSeed: (s: string) => void }) {
  return (
    <Field label="Seed" hint="Same seed + same data = same result. Write it down.">
      <div className="flex gap-2">
        <Input value={seed} onChange={(e) => setSeed(e.target.value)} className="font-mono" />
        <Button variant="secondary" onClick={() => setSeed(randomSeed())} aria-label="Random seed">
          <Icon name="dice" />
        </Button>
      </div>
    </Field>
  );
}

function DangerReset({ action, label }: { action: string; label: string }) {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (!open)
    return (
      <button className="text-sm font-semibold text-stamp underline" onClick={() => setOpen(true)}>
        {label}…
      </button>
    );
  return (
    <div className="rounded-lg border border-stamp/40 bg-stamp-2 p-3">
      <p className="text-sm text-stamp">
        This undoes the draw for everyone. Type <b>RESET</b> to confirm.
      </p>
      <div className="mt-2 flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} className="font-mono" />
        <Button variant="danger" disabled={text !== "RESET"} busy={busy === action} onClick={() => run(action, () => adminAction(action, { confirm: text }), "Reset done").then(() => setOpen(false))}>
          Reset
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function RoleDraw() {
  const { settings } = useSettings();
  const { people, byId } = usePeople();
  const { run, busy } = useAction();
  const titles = useProblemTitles();
  const [seed, setSeed] = useState(randomSeed);
  const [preview, setPreview] = useState<{ id: string; result: RoleDrawResult } | null>(null);
  const [shape, setShape] = useState<{ startups: string; coFounderSeats: string } | null>(null);
  const confirmed = useDraw(settings.rolesDrawId);
  const suggested = defaultShape(people.length);

  const st = shape ?? { startups: String(settings.startups), coFounderSeats: String(settings.coFounderSeats) };
  const shapeDirty = shape !== null && (shape.startups !== String(settings.startups) || shape.coFounderSeats !== String(settings.coFounderSeats));

  async function saveShape(s = st) {
    await run("shape", () => adminAction("settings", { patch: { startups: Number(s.startups), coFounderSeats: Number(s.coFounderSeats) } }), "Shape saved");
    setShape(null);
    setPreview(null);
  }

  const name = (id: string) => byId.get(id)?.name ?? id;

  return (
    <Section title={<>Randomiser 1 · Roles {settings.rolesLocked && <Badge tone="ok">Locked</Badge>}</>}>
      {settings.rolesLocked ? (
        <div className="space-y-3">
          <Notice tone="ok" title="Role draw confirmed">
            Seed <code className="font-mono font-bold">{String(confirmed?.seed ?? "…")}</code>
            {confirmed?.confirmedAt ? ` · confirmed ${fmtDateTime(String(confirmed.confirmedAt))}` : ""}. To change one person&apos;s role, use the People or Teams tab.
          </Notice>
          <DangerReset action="resetRoles" label="Reset role draw (deletes startups and applications)" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Startups">
              <Input type="number" min={1} max={12} value={st.startups} onChange={(e) => setShape({ ...st, startups: e.target.value })} />
            </Field>
            <Field label="Co-founder seats">
              <Input type="number" min={1} max={24} value={st.coFounderSeats} onChange={(e) => setShape({ ...st, coFounderSeats: e.target.value })} />
            </Field>
            <div className="flex items-end gap-2">
              <Button variant="secondary" disabled={!shapeDirty} busy={busy === "shape"} onClick={() => saveShape()}>
                Save
              </Button>
            </div>
          </div>
          <p className="text-sm text-muted">
            For {people.length} registrations the default is {suggested.startups} startups and {suggested.coFounderSeats} co-founder seats.{" "}
            {(suggested.startups !== settings.startups || suggested.coFounderSeats !== settings.coFounderSeats) && (
              <button className="font-semibold text-ink underline" onClick={() => saveShape({ startups: String(suggested.startups), coFounderSeats: String(suggested.coFounderSeats) })}>
                Use default
              </button>
            )}
          </p>
          <SeedInput seed={seed} setSeed={setSeed} />
          <div className="flex flex-wrap gap-2">
            <Button
              busy={busy === "previewRoles"}
              disabled={shapeDirty}
              onClick={async () => {
                const r = await run("previewRoles", () => adminAction<{ id: string; result: RoleDrawResult }>("previewRoles", { seed }));
                if (r) setPreview(r);
              }}
            >
              {preview ? "Run preview again" : "Run role randomiser (preview)"}
            </Button>
            {preview && (
              <Button
                variant="ok"
                busy={busy === "confirmRoles"}
                onClick={() => run("confirmRoles", () => adminAction("confirmRoles", { drawId: preview.id }), "Roles confirmed. Phase: Roles out").then(() => setPreview(null))}
              >
                Confirm and save
              </Button>
            )}
          </div>
          {preview && (
            <div className="space-y-4 rounded-xl border border-dashed border-line p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Label>Preview · not saved yet</Label>
                <Badge tone="ink">seed {preview.result.seed}</Badge>
                <Badge>lead cap {preview.result.leadCap}</Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ROLE_KEYS.map((r) => (
                  <Badge key={r}>
                    {ROLE_LABELS[r]}: <b>{preview.result.roleCounts[r]}</b>
                  </Badge>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 text-sm">
                {([1, 2, 3, "none"] as const).map((h) => {
                  const n = Object.values(preview.result.hit).filter((x) => x === h).length;
                  return (
                    <Badge key={String(h)} tone={h === 1 ? "ok" : h === "none" ? "stamp" : "muted"}>
                      {h === "none" ? "Got none of their choices" : `Got ${h === 1 ? "1st" : h === 2 ? "2nd" : "3rd"} choice`}: <b>{n}</b>
                    </Badge>
                  );
                })}
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {preview.result.teams.map((t) => (
                  <div key={t.id} className="rounded-lg bg-paper-2 p-3 text-sm">
                    <div className="font-bold">{titles.get(t.problemKey) ?? t.problemKey}</div>
                    <div>
                      <span className="text-muted">Founder:</span> {name(t.founderId)}
                    </div>
                    <div>
                      <span className="text-muted">Co-founders:</span> {t.coFounderIds.map(name).join(", ") || "—"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

function TeamDraw() {
  const { settings } = useSettings();
  const { byId, people } = usePeople();
  const { startups } = useStartups();
  const { run, busy } = useAction();
  const [seed, setSeed] = useState(randomSeed);
  const [preview, setPreview] = useState<{ id: string; result: TeamDrawResult } | null>(null);
  const confirmed = useDraw(settings.teamsDrawId);
  const name = (id: string) => byId.get(id)?.name ?? id;
  const title = (id: string) => startups.find((s) => s.id === id)?.title ?? id;

  const notPresentShortlisted = new Set(
    startups.flatMap((s) => SLOT_KEYS.flatMap((k) => s.shortlist[k])).filter((id) => !byId.get(id)?.present),
  );

  return (
    <Section title={<>Randomiser 2 · Team draw {settings.teamsLocked && <Badge tone="ok">Locked</Badge>}</>}>
      {!settings.rolesLocked ? (
        <p className="text-sm text-muted">Confirm the role draw first.</p>
      ) : settings.teamsLocked ? (
        <div className="space-y-3">
          <Notice tone="ok" title="Team draw confirmed">
            Seed <code className="font-mono font-bold">{String(confirmed?.seed ?? "…")}</code>. Place free agents in the Teams tab.
          </Notice>
          <DangerReset action="resetTeams" label="Reset team draw (keeps founders and shortlists)" />
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            Goes through every slot in random order and picks one person from that slot&apos;s shortlist. It skips anyone already placed and anyone not checked in.
            {notPresentShortlisted.size > 0 && (
              <span className="text-stamp"> {notPresentShortlisted.size} shortlisted people aren&apos;t checked in and will be skipped.</span>
            )}{" "}
            {people.filter((p) => p.present).length} checked in.
          </p>
          <SeedInput seed={seed} setSeed={setSeed} />
          <div className="flex flex-wrap gap-2">
            <Button
              busy={busy === "previewTeams"}
              onClick={async () => {
                const r = await run("previewTeams", () => adminAction<{ id: string; result: TeamDrawResult }>("previewTeams", { seed }));
                if (r) setPreview(r);
              }}
            >
              {preview ? "Run preview again" : "Run team draw (preview)"}
            </Button>
            {preview && (
              <Button variant="ok" busy={busy === "confirmTeams"} onClick={() => run("confirmTeams", () => adminAction("confirmTeams", { drawId: preview.id }), "Teams confirmed. Phase: Teams").then(() => setPreview(null))}>
                Confirm and save
              </Button>
            )}
          </div>
          {preview && (
            <div className="space-y-4 rounded-xl border border-dashed border-line p-4">
              <div className="flex flex-wrap gap-2">
                <Label>Preview · not saved yet</Label>
                <Badge tone="ink">seed {preview.result.seed}</Badge>
                <Badge tone="ok">{preview.result.placements.length} placed</Badge>
                <Badge tone="warn">{preview.result.openSlots.length} open slots</Badge>
                <Badge tone="stamp">{preview.result.freeAgents.length} free agents</Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {startups
                  .filter((s) => !s.dissolved)
                  .map((s) => (
                    <div key={s.id} className="rounded-lg bg-paper-2 p-3 text-sm">
                      <div className="font-bold">{s.title}</div>
                      <ul className="mt-1 space-y-0.5">
                        {SLOT_KEYS.map((k) => {
                          const pl = preview.result.placements.find((p) => p.startupId === s.id && p.slot === k);
                          return (
                            <li key={k} className={cx(!pl && !s.slots[k] && "text-muted")}>
                              <span className="text-muted">{SLOT_LABELS[k]}:</span> {pl ? name(pl.personId) : s.slots[k] ? name(s.slots[k]!) : "open"}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
              </div>
              {preview.result.freeAgents.length > 0 && (
                <div className="text-sm">
                  <Label>Free agents</Label>
                  <p>{preview.result.freeAgents.map(name).join(", ")}</p>
                </div>
              )}
              <p className="text-xs text-muted">Open slots: {preview.result.openSlots.map((o) => `${title(o.startupId)} ${SLOT_LABELS[o.slot]}`).join(" · ") || "none"}</p>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
