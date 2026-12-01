"use client";
import { useState } from "react";
import { teamSize } from "@/components/StartupCard";
import { Badge, Button, Empty, Select, cx } from "@/components/ui";
import { isLead, LEAD_KEYS, MIN_TEAM_SIZE, ROLE_LABELS, SLOT_KEYS, SLOT_LABELS, type SlotKey } from "@/lib/constants";
import { adminAction } from "@/lib/http";
import { usePeople, useSettings, useStartups } from "@/lib/live";
import type { Person, Startup } from "@/lib/types";
import { MoveDialog, POSITION_LABELS, Section, useAction, type PositionKey } from "./shared";

export function Teams() {
  const { startups } = useStartups();
  const { people, byId } = usePeople();
  const { settings } = useSettings();
  const { run, busy } = useAction();
  const [moving, setMoving] = useState<{ person: Person; preset?: { startupId: string; position: PositionKey } } | null>(null);
  const [filling, setFilling] = useState<{ startupId: string; slot: SlotKey } | null>(null);
  const [showAbsent, setShowAbsent] = useState(false);

  const live = startups.filter((s) => !s.dissolved);
  const unplaced = people.filter((p) => !p.startupId && p.assignedRole);
  const unplacedPresent = unplaced.filter((p) => p.present);
  const unplacedAbsent = unplaced.filter((p) => !p.present);
  const openSlots = live.flatMap((s) => SLOT_KEYS.filter((k) => !s.slots[k]).map((k) => ({ s, k })));

  const place = (p: Person, startupId: string, slot: SlotKey) => {
    const role = slot === "flex" ? (isLead(p.assignedRole) ? p.assignedRole : "tech") : slot;
    return run(`place:${p.id}`, () => adminAction("move", { personId: p.id, startupId, position: slot, role }), `${p.name} → ${startups.find((s) => s.id === startupId)?.title} (${SLOT_LABELS[slot]})`);
  };

  if (!settings.rolesLocked) return <Empty icon="teams" title="No teams yet">Teams appear after the role draw.</Empty>;

  return (
    <div className="space-y-5">
      <Section
        title={
          <>
            Free agents and unplaced <Badge tone={unplacedPresent.length ? "stamp" : "ok"}>{unplacedPresent.length} present</Badge>
          </>
        }
        actions={
          unplacedAbsent.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setShowAbsent((v) => !v)}>
              {showAbsent ? "Hide" : "Show"} {unplacedAbsent.length} not checked in
            </Button>
          )
        }
      >
        {unplacedPresent.length === 0 && !showAbsent ? (
          <p className="text-sm text-muted">Everyone who&apos;s checked in has a team.</p>
        ) : (
          <ul className="divide-y divide-line">
            {[...unplacedPresent, ...(showAbsent ? unplacedAbsent : [])].map((p) => {
              const fitting = openSlots.filter(({ k }) => k === "flex" || k === p.assignedRole);
              const others = openSlots.filter((o) => !fitting.includes(o));
              return (
                <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">
                      {p.name} {!p.present && <Badge tone="stamp">not checked in</Badge>} {p.walkIn && <Badge>walk-in</Badge>}
                    </div>
                    <div className="text-sm text-muted">
                      {p.assignedRole ? ROLE_LABELS[p.assignedRole] : "No role"} · {p.skills}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Select
                      className="min-h-10 py-1 text-sm sm:w-64"
                      value=""
                      disabled={busy === `place:${p.id}`}
                      onChange={(e) => {
                        const [sid, slot] = e.target.value.split("|");
                        if (sid) place(p, sid, slot as SlotKey);
                      }}
                    >
                      <option value="">Place in an open slot…</option>
                      {fitting.length > 0 && (
                        <optgroup label="Matches their role">
                          {fitting.map(({ s, k }) => (
                            <option key={`${s.id}|${k}`} value={`${s.id}|${k}`}>
                              {s.title} · {SLOT_LABELS[k]} ({teamSize(s)} people)
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {others.length > 0 && (
                        <optgroup label="Other slots (changes their role)">
                          {others.map(({ s, k }) => (
                            <option key={`${s.id}|${k}`} value={`${s.id}|${k}`}>
                              {s.title} · {SLOT_LABELS[k]} ({teamSize(s)} people)
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </Select>
                    <Button size="sm" variant="secondary" onClick={() => setMoving({ person: p })}>
                      More…
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {startups.map((s) => (
          <TeamCard
            key={s.id}
            s={s}
            byId={byId}
            onMove={(person) => setMoving({ person })}
            onFill={(slot) => setFilling({ startupId: s.id, slot })}
          />
        ))}
      </div>

      {moving && <MoveDialog person={moving.person} preset={moving.preset} onClose={() => setMoving(null)} />}
      {filling && (
        <FillDialog
          startup={startups.find((s) => s.id === filling.startupId)!}
          slot={filling.slot}
          candidates={unplaced}
          onPick={async (p) => {
            await place(p, filling.startupId, filling.slot);
            setFilling(null);
          }}
          onClose={() => setFilling(null)}
        />
      )}
    </div>
  );
}

function TeamCard({ s, byId, onMove, onFill }: { s: Startup; byId: Map<string, Person>; onMove: (p: Person) => void; onFill: (slot: SlotKey) => void }) {
  const { run, busy } = useAction();
  const [confirmDissolve, setConfirmDissolve] = useState(false);
  const founder = s.founderId ? byId.get(s.founderId) : undefined;
  const size = teamSize(s);
  const founderMissing = !founder || !founder.present;

  const Row = ({ id, label }: { id: string; label: string }) => {
    const p = byId.get(id);
    return (
      <li className="flex items-center justify-between gap-2 py-1">
        <span className="min-w-0">
          <span className="block text-xs text-muted">{label}</span>
          <span className={cx("block truncate font-medium", p && !p.present && "text-stamp")}>
            {p?.name ?? "…"} {p && !p.present && <span className="text-xs">(absent)</span>}
          </span>
        </span>
        {p && (
          <button className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-ink-2 hover:bg-paper-2" onClick={() => onMove(p)}>
            Move
          </button>
        )}
      </li>
    );
  };

  return (
    <article className={cx("rounded-xl border bg-card p-4", s.dissolved ? "border-dashed border-line opacity-60" : "border-ink")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold leading-tight">{s.title}</h3>
          {s.teamName && <div className="text-sm text-muted">{s.teamName}</div>}
        </div>
        <Badge tone={s.dissolved ? "muted" : size < MIN_TEAM_SIZE ? "warn" : "ok"}>{s.dissolved ? "Dissolved" : `${size} people`}</Badge>
      </div>
      {!s.dissolved && (
        <>
          <ul className="mt-2 divide-y divide-line text-sm">
            {s.founderId ? <Row id={s.founderId} label="Founder" /> : <li className="py-1 text-stamp">No founder</li>}
            {s.coFounderIds.map((id) => (
              <Row key={id} id={id} label="Co-founder" />
            ))}
            {SLOT_KEYS.map((k) =>
              s.slots[k] ? (
                <Row key={k} id={s.slots[k]!} label={k === "flex" ? `Flex · ${ROLE_LABELS[byId.get(s.slots[k]!)?.assignedRole ?? "tech"]}` : SLOT_LABELS[k]} />
              ) : (
                <li key={k} className="flex items-center justify-between py-1">
                  <span>
                    <span className="block text-xs text-muted">{SLOT_LABELS[k]}</span>
                    <span className="text-muted">Open</span>
                  </span>
                  <button className="rounded-md border border-ink px-2 py-0.5 text-xs font-semibold hover:bg-paper-2" onClick={() => onFill(k)}>
                    Fill
                  </button>
                </li>
              ),
            )}
          </ul>
          {founderMissing && s.coFounderIds.length > 0 && (
            <div className="mt-3 rounded-lg bg-warn-2 p-2 text-sm">
              <div className="font-semibold text-warn">{founder ? "Founder isn't checked in." : "No founder."} Promote a co-founder:</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {s.coFounderIds.map((id) => (
                  <Button
                    key={id}
                    size="sm"
                    variant="secondary"
                    busy={busy === `promote:${id}`}
                    onClick={() => run(`promote:${id}`, () => adminAction("move", { personId: id, startupId: s.id, position: "founder" }), `${byId.get(id)?.name} is now founder`)}
                  >
                    {byId.get(id)?.name ?? id}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
        {s.dissolved ? (
          <Button size="sm" variant="secondary" busy={busy === `restore:${s.id}`} onClick={() => run(`restore:${s.id}`, () => adminAction("restore", { startupId: s.id }), "Restored")}>
            Restore startup
          </Button>
        ) : confirmDissolve ? (
          <>
            <span className="text-sm text-stamp">Everyone becomes a free agent.</span>
            <Button size="sm" variant="danger" busy={busy === `dissolve:${s.id}`} onClick={() => run(`dissolve:${s.id}`, () => adminAction("dissolve", { startupId: s.id }), "Startup dissolved").then(() => setConfirmDissolve(false))}>
              Dissolve
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmDissolve(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <button className="text-xs font-semibold text-stamp underline" onClick={() => setConfirmDissolve(true)}>
            Dissolve startup…
          </button>
        )}
      </div>
    </article>
  );
}

function FillDialog({
  startup,
  slot,
  candidates,
  onPick,
  onClose,
}: {
  startup: Startup;
  slot: SlotKey;
  candidates: Person[];
  onPick: (p: Person) => void;
  onClose: () => void;
}) {
  const { busy } = useAction();
  const sorted = candidates
    .slice()
    .sort(
      (a, b) =>
        Number(b.present) - Number(a.present) ||
        Number(b.assignedRole === slot || (slot === "flex" && LEAD_KEYS.includes(b.assignedRole as never))) -
          Number(a.assignedRole === slot || (slot === "flex" && LEAD_KEYS.includes(a.assignedRole as never))) ||
        a.name.localeCompare(b.name),
    );
  const onShortlist = new Set(startup.shortlist[slot]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[85dvh] w-full overflow-y-auto glass-strong rounded-t-xl p-5 sm:max-w-md sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-display text-xl font-bold">
          Fill {startup.title} · {POSITION_LABELS[slot]}
        </h2>
        <p className="mb-3 text-sm text-muted">Unplaced people. Checked-in first, then people whose role matches.</p>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted">Nobody is unplaced. Use Move on someone in another team.</p>
        ) : (
          <ul className="divide-y divide-line">
            {sorted.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {p.name} {onShortlist.has(p.id) && <Badge tone="ok">shortlisted</Badge>}
                  </span>
                  <span className="block text-xs text-muted">
                    {p.assignedRole ? ROLE_LABELS[p.assignedRole] : "No role"} {!p.present && "· not checked in"}
                  </span>
                </span>
                <Button size="sm" busy={busy === `place:${p.id}`} onClick={() => onPick(p)}>
                  Place
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="secondary" className="mt-4 w-full" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
