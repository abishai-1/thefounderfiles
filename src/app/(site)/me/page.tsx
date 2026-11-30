"use client";
import { useState } from "react";
import { StartupCard } from "@/components/StartupCard";
import { Badge, Button, Card, Label, LinkButton, Loading, Notice, PageTitle, cx } from "@/components/ui";
import { isLead, MAX_APPLICATIONS, ROLE_LABELS, SLOT_LABELS, type SlotKey } from "@/lib/constants";
import { api, ApiError } from "@/lib/http";
import { useApplications, useMyPerson, useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { applicationsAreOpen, effectivePhase, fmtTime } from "@/lib/time";
import type { Person, Startup } from "@/lib/types";

export default function MyCard() {
  const { me, person, ready } = useMyPerson();
  const { settings } = useSettings();
  const { startups } = useStartups();
  const { byId } = usePeople();
  const now = useNow(5000);

  if (!ready) return <Loading />;
  if (!me.pid || !person) {
    return (
      <div className="mx-auto max-w-md">
        <PageTitle title="Log in to see your card" />
        <LinkButton href="/login">Log in</LinkButton>
      </div>
    );
  }

  const phase = effectivePhase(settings, now);
  const myStartup = person.startupId ? startups.find((s) => s.id === person.startupId) ?? null : null;
  const isFounderSide = person.assignedRole === "founder" || person.assignedRole === "cofounder";
  const teamPhase = ["teams", "discussion", "presentations"].includes(settings.phase);

  return (
    <div className="space-y-6">
      <IdCard person={person} rolesOut={settings.rolesLocked} />

      {!settings.rolesLocked && (
        <Notice title="Roles come out on Friday evening">
          The randomiser follows your priorities. Check back here once it runs. You don&apos;t need to refresh: this page updates by itself.
        </Notice>
      )}

      {settings.rolesLocked && teamPhase && !myStartup && person.assignedRole && (
        <Notice tone="warn" title="You're a free agent. An organiser will place you shortly.">
          Stay near the front desk. Your team will show up here the moment you&apos;re placed.
        </Notice>
      )}

      {myStartup && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold">{isFounderSide ? "Your startup" : "Your team"}</h2>
            <div className="flex flex-wrap gap-2">
              {isFounderSide && (
                <LinkButton href="/desk" size="sm" variant="secondary">
                  Founder desk
                </LinkButton>
              )}
              {teamPhase && (
                <LinkButton href="/team" size="sm">
                  Team boxes →
                </LinkButton>
              )}
            </div>
          </div>
          {phase === "discussion" && (
            <Notice tone="ink" title="Discussion is on">
              Fill in your team&apos;s 5 boxes. The PPT link is due by {fmtTime(settings.pptDeadline)}.
            </Notice>
          )}
          <div className="max-w-2xl">
            <StartupCard startup={myStartup} byId={byId} />
          </div>
        </section>
      )}

      {settings.rolesLocked && isLead(person.assignedRole) && !myStartup && !teamPhase && (
        <LeadApplications person={person} startups={startups} byId={byId} now={now} />
      )}
    </div>
  );
}

function IdCard({ person, rolesOut }: { person: Person; rolesOut: boolean }) {
  return (
    <Card className="relative overflow-hidden">
      <Label>Founder file · {person.department} · {person.year}</Label>
      <h1 className="mt-1 font-display text-3xl font-bold leading-tight">{person.name}</h1>
      <p className="mt-1 text-sm text-ink-2">{person.skills}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Label>{rolesOut ? "Your role" : "Your choices"}</Label>
          {rolesOut && person.assignedRole ? (
            <div className="stamp mt-1 inline-block -rotate-2 text-2xl text-stamp sm:text-3xl">{ROLE_LABELS[person.assignedRole]}</div>
          ) : (
            <ol className="mt-1 flex flex-wrap gap-1.5 text-sm">
              {person.choices.map((c, i) => (
                <li key={c}>
                  <Badge tone={i === 0 ? "ink" : "muted"}>
                    {i + 1}. {ROLE_LABELS[c]}
                  </Badge>
                </li>
              ))}
            </ol>
          )}
        </div>
        {person.present && <Badge tone="ok">Checked in</Badge>}
      </div>
    </Card>
  );
}

function LeadApplications({ person, startups, byId, now }: { person: Person; startups: Startup[]; byId: Map<string, Person>; now: number }) {
  const { settings } = useSettings();
  const { applications } = useApplications({ field: "personId", value: person.id });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const open = applicationsAreOpen(settings, now);
  const active = applications.filter((a) => a.status !== "withdrawn");
  const role = person.assignedRole as SlotKey;
  const live = startups.filter((s) => !s.dissolved);

  async function act(startupId: string, slot?: SlotKey) {
    setError("");
    setBusy(`${startupId}:${slot ?? "x"}`);
    try {
      if (slot) await api("/api/applications", { startupId, slot });
      else await api("/api/applications", { startupId }, "DELETE");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Network error. Try again.");
    } finally {
      setBusy(null);
    }
  }

  if (settings.phase === "roles_out" || settings.phase === "registration") {
    return (
      <Notice title="Applications open on event day">
        On Saturday, talk to the founders at their tables, then apply here to up to {MAX_APPLICATIONS} startups as a {ROLE_LABELS[person.assignedRole!]} or for their flex slot.
      </Notice>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold">Apply to startups</h2>
          <p className="text-sm text-ink-2">
            {open
              ? `Up to ${MAX_APPLICATIONS}, as ${ROLE_LABELS[person.assignedRole!]} or for a flex slot. You can withdraw until ${fmtTime(settings.applicationsCloseAt)}.`
              : "Applications are closed. Founders are shortlisting. The team draw comes next."}
          </p>
        </div>
        <Badge tone={active.length >= MAX_APPLICATIONS ? "stamp" : "ink"} className="text-sm">
          {active.length}/{MAX_APPLICATIONS} applied
        </Badge>
      </div>
      {error && <Notice tone="stamp" title={error} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {live.map((s, i) => {
          const mine = active.find((a) => a.startupId === s.id);
          const full = active.length >= MAX_APPLICATIONS;
          const founders = [s.founderId, ...s.coFounderIds].map((id) => (id ? byId.get(id)?.name : null)).filter(Boolean);
          return (
            <article key={s.id} className={cx("flex flex-col gap-3 rounded-xl border-2 bg-card p-4", mine ? "border-stamp shadow-[4px_4px_0_0_var(--color-stamp)]" : "border-ink")}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Label>File {String(i + 1).padStart(2, "0")}</Label>
                  <h3 className="font-display text-lg font-bold leading-tight">{s.title}</h3>
                </div>
                {mine && <span className="stamp -rotate-3 text-xs text-stamp">Applied</span>}
              </div>
              <p className="text-sm">{s.problem}</p>
              <p className="text-sm text-ink-2">
                <span className="font-semibold">Hint:</span> {s.hint}
              </p>
              <p className="text-xs text-muted">Founders: {founders.join(", ") || "—"}</p>
              <div className="flex gap-3 text-xs">
                <span className={cx(s.slots[role] && "line-through")}>
                  <b>{s.appCounts[role]}</b> applied for {SLOT_LABELS[role]}
                </span>
                <span>
                  <b>{s.appCounts.flex}</b> for flex
                </span>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                {mine ? (
                  <>
                    <Badge tone="stamp">as {SLOT_LABELS[mine.slot]}</Badge>
                    {open && (
                      <Button size="sm" variant="secondary" busy={busy === `${s.id}:x`} onClick={() => act(s.id)}>
                        Withdraw
                      </Button>
                    )}
                  </>
                ) : open ? (
                  <>
                    <Button size="sm" disabled={full} busy={busy === `${s.id}:${role}`} onClick={() => act(s.id, role)}>
                      Apply as {SLOT_LABELS[role].replace(" Lead", "")}
                    </Button>
                    <Button size="sm" variant="secondary" disabled={full} busy={busy === `${s.id}:flex`} onClick={() => act(s.id, "flex")}>
                      Flex slot
                    </Button>
                  </>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
