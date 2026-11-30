"use client";
import { useState } from "react";
import { teamSize } from "@/components/StartupCard";
import { Badge, Button, Input, Label, LinkButton, cx } from "@/components/ui";
import { MIN_TEAM_SIZE, PHASES, PHASE_LABELS, ROLE_KEYS, ROLE_LABELS } from "@/lib/constants";
import { adminAction } from "@/lib/http";
import { useNow, usePeople, useSettings, useStartups, useUsage } from "@/lib/live";
import { effectivePhase, fmtDateTime, fromIstInput, ms, toIstInput } from "@/lib/time";
import type { Settings } from "@/lib/types";
import { Section, useAction } from "./shared";

type DeadlineKey = "registrationClosesAt" | "applicationsCloseAt" | "shortlistLockAt" | "pptDeadline" | "countdownTarget";

const DEADLINES: { key: DeadlineKey; label: string; closable: boolean; extendable: boolean }[] = [
  { key: "registrationClosesAt", label: "Registration closes", closable: true, extendable: true },
  { key: "applicationsCloseAt", label: "Applications close", closable: true, extendable: true },
  { key: "shortlistLockAt", label: "Shortlists lock", closable: true, extendable: true },
  { key: "pptDeadline", label: "PPT link due", closable: false, extendable: true },
  { key: "countdownTarget", label: "Home countdown ends", closable: false, extendable: false },
];

export function Dashboard() {
  const { settings } = useSettings();
  const { people } = usePeople();
  const { startups } = useStartups();
  const { run, busy } = useAction();
  const now = useNow(5000);
  const eff = effectivePhase(settings, now);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const act = (key: string, action: string, args: Record<string, unknown> = {}, ok?: string) => run(key, () => adminAction(action, args), ok);

  const present = people.filter((p) => p.present).length;
  const demand = ROLE_KEYS.map((r) => ({ r, c: [0, 1, 2].map((i) => people.filter((p) => p.choices?.[i] === r).length) }));
  const assigned = ROLE_KEYS.map((r) => ({ r, n: people.filter((p) => p.assignedRole === r).length }));
  const small = startups.filter((s) => !s.dissolved && settings.teamsLocked && teamSize(s) < MIN_TEAM_SIZE);
  const freeAgents = people.filter((p) => p.present && !p.startupId && settings.teamsLocked).length;

  return (
    <div className="space-y-5">
      {/* Phase */}
      <Section
        title="Phase"
        actions={
          <>
            <LinkButton href="/board" target="_blank" size="sm" variant="secondary">
              Big board ↗
            </LinkButton>
            <LinkButton href="/present" target="_blank" size="sm" variant="secondary">
              Presentation screen ↗
            </LinkButton>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {PHASES.map((p, i) => (
            <button
              key={p}
              onClick={() => act(`phase:${p}`, "setPhase", { phase: p }, `Phase: ${PHASE_LABELS[p]}`)}
              disabled={busy !== null}
              className={cx(
                "flex min-h-16 flex-col items-start justify-center rounded-lg border-2 px-3 py-2 text-left transition",
                settings.phase === p ? "border-ink bg-ink text-paper" : "border-line hover:border-ink",
                eff === p && settings.phase !== p && "border-dashed border-stamp",
              )}
            >
              <span className="label opacity-60">Step {i + 1}</span>
              <span className="font-semibold leading-tight">{PHASE_LABELS[p]}</span>
            </button>
          ))}
        </div>
        {eff !== settings.phase && (
          <p className="mt-2 text-sm text-stamp">
            Applications have closed, so everyone sees <b>{PHASE_LABELS[eff]}</b> already.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => act("prev", "prevPhase")} busy={busy === "prev"}>
            ← Previous phase
          </Button>
          <Button onClick={() => act("next", "nextPhase")} busy={busy === "next"}>
            Next phase →
          </Button>
        </div>
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Deadlines */}
        <Section title="Timeline">
          <ul className="divide-y divide-line">
            {DEADLINES.map((d) => (
              <DeadlineRow key={d.key} d={d} settings={settings} now={now} />
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <span className="text-sm font-semibold">Registration</span>
            <Badge tone={settings.registrationOpen ? "ok" : "stamp"}>{settings.registrationOpen ? "Open" : "Closed"}</Badge>
            <Button size="sm" variant="secondary" onClick={() => act("reg", "toggleRegistration", {}, "Registration updated")} busy={busy === "reg"}>
              {settings.registrationOpen ? "Close registration" : "Reopen registration"}
            </Button>
          </div>
          <EventDate value={settings.eventDate} />
        </Section>

        {/* Announcement + stats */}
        <div className="space-y-5">
          <Section title="Announcement on every screen">
            <div className="flex gap-2">
              <Input
                value={announcement ?? settings.announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="e.g. Food waste needs more applicants!"
                maxLength={280}
              />
              <Button onClick={() => act("ann", "settings", { patch: { announcement: announcement ?? settings.announcement } }, "Posted").then(() => setAnnouncement(null))} busy={busy === "ann"}>
                Post
              </Button>
            </div>
            {settings.announcement && (
              <button className="mt-2 text-sm font-semibold text-stamp underline" onClick={() => act("ann", "settings", { patch: { announcement: "" } }, "Cleared").then(() => setAnnouncement(null))}>
                Clear announcement
              </button>
            )}
          </Section>

          <Section title="Numbers">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ["Registered", people.length],
                ["Checked in", present],
                [settings.teamsLocked ? "Unplaced" : "Startups", settings.teamsLocked ? freeAgents : startups.filter((s) => !s.dissolved).length],
              ].map(([l, v]) => (
                <div key={l as string} className="rounded-lg bg-paper-2 p-3">
                  <div className="font-display text-3xl font-bold tabular-nums">{v}</div>
                  <div className="label text-muted">{l}</div>
                </div>
              ))}
            </div>
            <UsageMeter />
            {small.length > 0 && (
              <p className="mt-3 rounded-lg bg-warn-2 p-2 text-sm text-warn">
                Under {MIN_TEAM_SIZE} people: <b>{small.map((s) => `${s.title} (${teamSize(s)})`).join(", ")}</b>
              </p>
            )}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted">
                    <th className="py-1 font-medium">Role demand</th>
                    <th className="py-1 text-right font-medium">1st</th>
                    <th className="py-1 text-right font-medium">2nd</th>
                    <th className="py-1 text-right font-medium">3rd</th>
                    {settings.rolesLocked && <th className="py-1 text-right font-medium">Assigned</th>}
                  </tr>
                </thead>
                <tbody>
                  {demand.map(({ r, c }) => (
                    <tr key={r} className="border-t border-line">
                      <td className="py-1.5">{ROLE_LABELS[r]}</td>
                      {c.map((n, i) => (
                        <td key={i} className={cx("py-1.5 text-right tabular-nums", i === 0 && "font-bold")}>
                          {n}
                        </td>
                      ))}
                      {settings.rolesLocked && <td className="py-1.5 text-right font-bold tabular-nums text-stamp">{assigned.find((a) => a.r === r)?.n}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

function DeadlineRow({ d, settings, now }: { d: (typeof DEADLINES)[number]; settings: Settings; now: number }) {
  const { run, busy } = useAction();
  const [edit, setEdit] = useState<string | null>(null);
  const t = settings[d.key];
  const passed = ms(t) <= now;
  const k = (s: string) => `${d.key}:${s}`;
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Label>{d.label}</Label>
          <div className={cx("font-semibold", passed && "text-muted line-through")}>{fmtDateTime(t)}</div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {d.extendable &&
            [5, 10].map((m) => (
              <Button key={m} size="sm" variant="secondary" busy={busy === k(`+${m}`)} onClick={() => run(k(`+${m}`), () => adminAction("extend", { field: d.key, minutes: m }), `${d.label}: +${m} min`)}>
                +{m} min
              </Button>
            ))}
          {d.closable && !passed && (
            <Button size="sm" variant="danger" busy={busy === k("close")} onClick={() => run(k("close"), () => adminAction("closeNow", { field: d.key }), `${d.label}: now`)}>
              Close now
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setEdit(edit === null ? toIstInput(t) : null)}>
            Edit
          </Button>
        </div>
      </div>
      {edit !== null && (
        <div className="mt-2 flex gap-2">
          <Input type="datetime-local" value={edit} onChange={(e) => setEdit(e.target.value)} />
          <Button
            busy={busy === k("save")}
            onClick={() => run(k("save"), () => adminAction("settings", { patch: { [d.key]: fromIstInput(edit) } }), "Saved").then(() => setEdit(null))}
          >
            Save
          </Button>
        </div>
      )}
    </li>
  );
}

/** Today's use of the Cloudflare free tier (resets 05:30 IST). */
function UsageMeter() {
  const u = useUsage();
  if (!u) return null;
  const limit = 100_000;
  const pct = Math.min(100, (u.billable / limit) * 100);
  const tone = pct > 80 ? "bg-stamp" : pct > 50 ? "bg-warn" : "bg-ok";
  return (
    <div className="mt-3 rounded-lg bg-paper-2 p-3 text-sm">
      <div className="flex justify-between">
        <span className="font-semibold">Free-tier use today</span>
        <span className="tabular-nums">
          {u.billable.toLocaleString("en-IN")} / {limit.toLocaleString("en-IN")}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
        <div className={cx("h-full rounded-full", tone)} style={{ width: `${Math.max(1, pct)}%` }} />
      </div>
      <div className="mt-1 text-xs text-muted">
        {u.httpRequests.toLocaleString("en-IN")} actions · {u.wsConnects.toLocaleString("en-IN")} connections · {u.wsMessages.toLocaleString("en-IN")} live messages. Resets 05:30 IST.
      </div>
    </div>
  );
}

function EventDate({ value }: { value: string }) {
  const { run, busy } = useAction();
  const [v, setV] = useState<string | null>(null);
  return (
    <div className="mt-3 border-t border-line pt-3">
      <Label>Event day (first login that day marks people present)</Label>
      <div className="mt-1 flex gap-2">
        <Input type="date" value={v ?? value} onChange={(e) => setV(e.target.value)} />
        <Button variant="secondary" busy={busy === "date"} disabled={v === null || v === value} onClick={() => run("date", () => adminAction("settings", { patch: { eventDate: v } }), "Saved").then(() => setV(null))}>
          Save
        </Button>
      </div>
    </div>
  );
}
