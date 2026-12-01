"use client";
import { useMemo, useState } from "react";
import { StartupCard } from "@/components/StartupCard";
import { Badge, Button, Card, Empty, Label, LinkButton, Loading, Notice, PageTitle, cx } from "@/components/ui";
import { MAX_SHORTLIST_PER_SLOT, SLOT_KEYS, SLOT_LABELS } from "@/lib/constants";
import { api, ApiError } from "@/lib/http";
import { useApplications, useMyPerson, useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { fmtTime, shortlistIsOpen } from "@/lib/time";

export default function FounderDesk() {
  const { me, person, ready } = useMyPerson();
  const { startups } = useStartups();
  const { byId } = usePeople();
  const { settings } = useSettings();
  const now = useNow(5000);
  const startup = person?.startupId ? startups.find((s) => s.id === person.startupId) : undefined;
  const { applications: mine } = useApplications({ field: "startupId", value: startup?.id });
  const { applications: all } = useApplications();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of all) if (a.status !== "withdrawn") m.set(a.personId, (m.get(a.personId) ?? 0) + 1);
    return m;
  }, [all]);

  if (!ready) return <Loading />;
  if (!me.pid) return <LinkButton href="/login">Log in</LinkButton>;
  if (!startup || !person || (startup.founderId !== person.id && !startup.coFounderIds.includes(person.id))) {
    return <Empty icon="founder" title="Founders only">The Founder desk is for founders and co-founders.</Empty>;
  }

  const open = shortlistIsOpen(settings, now);
  const active = mine.filter((a) => a.status !== "withdrawn");

  async function toggle(applicationId: string, on: boolean) {
    setError("");
    setBusy(applicationId);
    try {
      await api("/api/shortlist", { applicationId, on });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Network error. Try again.");
    } finally {
      setBusy(null);
    }
  }

  if (settings.teamsLocked) {
    return (
      <div className="space-y-4">
        <PageTitle kicker="Founder desk" title="Your final team" />
        <div className="max-w-2xl">
          <StartupCard startup={startup} byId={byId} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageTitle kicker="Founder desk" title={startup.title}>
        {open ? (
          <>
            Shortlist up to {MAX_SHORTLIST_PER_SLOT} people per slot, together with your co-founders. Locks at <b>{fmtTime(settings.shortlistLockAt)}</b>. The draw then picks one person per slot from your shortlist.
          </>
        ) : (
          <>Shortlists are locked. The team draw is next.</>
        )}
      </PageTitle>
      {error && <Notice tone="stamp" title={error} />}
      <div className="grid gap-5 lg:grid-cols-2">
        {SLOT_KEYS.map((slot) => {
          const list = active.filter((a) => a.slot === slot);
          const chosen = startup.shortlist[slot];
          return (
            <Card key={slot} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">{SLOT_LABELS[slot]}</h2>
                <Badge tone={chosen.length >= MAX_SHORTLIST_PER_SLOT ? "ok" : "muted"}>
                  {chosen.length}/{MAX_SHORTLIST_PER_SLOT} shortlisted · {list.length} applied
                </Badge>
              </div>
              {list.length === 0 ? (
                <p className="text-sm text-muted">No applicants yet.</p>
              ) : (
                <ul className="space-y-2">
                  {list
                    .slice()
                    .sort((a, b) => Number(chosen.includes(b.personId)) - Number(chosen.includes(a.personId)) || a.createdAt.localeCompare(b.createdAt))
                    .map((a) => {
                      const p = byId.get(a.personId);
                      const on = chosen.includes(a.personId);
                      const n = totals.get(a.personId) ?? 0;
                      return (
                        <li key={a.id} className={cx("flex items-start gap-3 rounded-lg border p-3", on ? "border-ok bg-ok-2/50" : "border-line")}>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold">{p?.name ?? "…"}</div>
                            <div className="text-xs text-muted">
                              {p?.department} · {p?.year}
                              {slot === "flex" && p?.assignedRole ? ` · ${SLOT_LABELS[p.assignedRole as keyof typeof SLOT_LABELS] ?? ""}` : ""}
                            </div>
                            <div className="mt-1 text-sm">{p?.skills}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              <Badge tone={n >= 3 ? "warn" : "muted"}>Applied to {n} startup{n === 1 ? "" : "s"}</Badge>
                              {p && !p.present && <Badge tone="stamp">Not checked in</Badge>}
                              {p?.link && (
                                <a href={p.link} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                                  Portfolio ↗
                                </a>
                              )}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant={on ? "ok" : "secondary"}
                            disabled={!open || (!on && chosen.length >= MAX_SHORTLIST_PER_SLOT)}
                            busy={busy === a.id}
                            onClick={() => toggle(a.id, !on)}
                            aria-pressed={on}
                            className="shrink-0"
                          >
                            {on ? "✓ Shortlisted" : "Shortlist"}
                          </Button>
                        </li>
                      );
                    })}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
      <Label>Applicants who aren&apos;t checked in are skipped by the draw.</Label>
    </div>
  );
}
