"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Pass } from "@/components/Pass";
import { StartupCard, StartupIcon } from "@/components/StartupCard";
import { Badge, Button, Label, LinkButton, Loading, Notice, PageTitle, cx } from "@/components/ui";
import { isLead, MAX_APPLICATIONS, ROLE_LABELS, SLOT_LABELS, type SlotKey } from "@/lib/constants";
import { api, ApiError } from "@/lib/http";
import { useApplications, useMyPerson, useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { accentVars, startupLook } from "@/lib/look";
import { applicationsAreOpen, effectivePhase, fmtTime } from "@/lib/time";
import type { Person, Startup } from "@/lib/types";

export default function MyCard() {
  const { me, person, ready } = useMyPerson();
  const { settings } = useSettings();
  const { startups } = useStartups();
  const { byId } = usePeople();
  const now = useNow(5000);

  if (!ready) return <Loading kind="card" />;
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
      <Pass person={person} rolesOut={settings.rolesLocked} startup={myStartup} />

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
          const a = startupLook(s.problemKey);
          return (
            <article
              key={s.id}
              style={accentVars(a)}
              className={cx(
                "glass lift relative flex flex-col gap-3 overflow-hidden rounded-[24px] p-5",
                mine && "outline-2 outline-offset-2 outline-[var(--a)]",
              )}
            >
              <div className="flex items-start gap-3">
                <StartupIcon problemKey={s.problemKey} />
                <div className="min-w-0 flex-1">
                  <Label>File {String(i + 1).padStart(2, "0")}</Label>
                  <h3 className="text-[18px] leading-tight font-semibold tracking-[-0.02em]">{s.title}</h3>
                </div>
                {mine && <span className="stamp animate-stamp text-[var(--a-ink)]">✓ Applied</span>}
              </div>
              <p className="text-[15px] leading-snug font-medium">{s.problem}</p>
              <p className="rounded-[16px] bg-[var(--a-soft)] px-3.5 py-2.5 text-[14px] leading-relaxed">
                <span className="font-semibold text-[var(--a-ink)]">Hint · </span>
                {s.hint}
              </p>
              <p className="text-xs text-muted"><Icon name="founder" className="mr-1 inline size-3.5 align-[-2px] text-[var(--blue)]" />{founders.join(", ") || "—"}</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className={cx("rounded-full bg-paper-2 px-2 py-0.5", s.slots[role] && "line-through")}>
                  <b>{s.appCounts[role]}</b> applied for {SLOT_LABELS[role].replace(" Lead", "")}
                </span>
                <span className="rounded-full bg-paper-2 px-2 py-0.5">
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
