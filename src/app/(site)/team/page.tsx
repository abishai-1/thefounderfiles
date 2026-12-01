"use client";
import { AutosaveField } from "@/components/AutosaveField";
import { Card, Empty, Label, LinkButton, Loading, Notice, PageTitle } from "@/components/ui";
import { BOXES, ROLE_LABELS, SLOT_KEYS, SLOT_LABELS } from "@/lib/constants";
import { useMyPerson, useNow, usePeople, useSettings, useStartups } from "@/lib/live";
import { fmtTime, ms } from "@/lib/time";
import { isHttpsUrl } from "@/lib/validate";

export default function TeamBoxes() {
  const { me, person, ready } = useMyPerson();
  const { startups } = useStartups();
  const { byId } = usePeople();
  const { settings } = useSettings();
  const now = useNow(30000);

  if (!ready) return <Loading />;
  if (!me.pid) return <LinkButton href="/login">Log in</LinkButton>;
  const s = person?.startupId ? startups.find((x) => x.id === person.startupId) : undefined;
  if (!s) return <Empty icon="people" title="No team yet">Your team boxes appear here once you&apos;re placed.</Empty>;
  if (!["teams", "discussion", "presentations"].includes(settings.phase)) {
    return <Empty icon="content" title="Not open yet">Team boxes open once teams are formed.</Empty>;
  }

  const members = [
    s.founderId && { id: s.founderId, role: ROLE_LABELS.founder },
    ...s.coFounderIds.map((id) => ({ id, role: ROLE_LABELS.cofounder })),
    ...SLOT_KEYS.filter((k) => s.slots[k]).map((k) => ({ id: s.slots[k]!, role: SLOT_LABELS[k] })),
  ].filter(Boolean) as { id: string; role: string }[];

  const pptLate = now > ms(settings.pptDeadline);

  return (
    <div className="space-y-5">
      <PageTitle kicker={`Team boxes · ${s.title}`} title={s.teamName || "Name your startup"}>
        Anyone on the team can edit any box. Everything saves by itself.
      </PageTitle>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Card className="space-y-3">
            <div>
              <Label>Team name</Label>
              <AutosaveField field="teamName" remote={s.teamName} placeholder="What's your startup called?" maxLength={60} className="mt-1 font-display text-xl font-bold" />
            </div>
            <div className="rounded-lg bg-paper-2 p-3 text-sm">
              <div>
                <span className="font-semibold">Problem:</span> {s.problem}
              </div>
              <div className="mt-1">
                <span className="font-semibold">Hint:</span> {s.hint}
              </div>
              <div className="mt-1 text-ink-2">
                <span className="font-semibold">Look at:</span> {s.example}. Copying it as it is scores low; make it your own.
              </div>
            </div>
          </Card>

          {BOXES.map((b, i) => (
            <Card key={b.key}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-bold">
                  <span className="text-stamp">{i + 1}.</span> {b.title}
                </h2>
                <span className="label text-muted">Led by {b.ledBy}</span>
              </div>
              <label htmlFor={`box-${b.key}`} className="mt-1 block text-ink-2">
                {b.question}
              </label>
              <div className="mt-3">
                <AutosaveField id={`box-${b.key}`} field={b.key} remote={s.boxes[b.key]} multiline maxLength={3000} />
              </div>
            </Card>
          ))}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-36 lg:self-start">
          <Card className="space-y-2">
            <Label>PPT link</Label>
            <p className="text-sm text-ink-2">
              6 slides: a title slide plus one per box. Paste your Canva or Google Slides link by <b>{fmtTime(settings.pptDeadline)}</b>, with view access for anyone who has the link.
            </p>
            <AutosaveField
              field="pptLink"
              remote={s.pptLink}
              placeholder="https://"
              validate={(v) => (v.trim() && !isHttpsUrl(v.trim()) ? "Link must start with https://" : null)}
            />
            {s.pptLink ? (
              <a href={s.pptLink} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold underline">
                Open the deck ↗
              </a>
            ) : (
              pptLate && <Notice tone="stamp" title="The PPT deadline has passed. Paste your link now." />
            )}
          </Card>
          <Card>
            <Label>Your team</Label>
            <ul className="mt-2 space-y-1.5 text-sm">
              {members.map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <span className="font-semibold">
                    {byId.get(m.id)?.name ?? "…"}
                    {m.id === me.pid && <span className="font-normal text-muted"> (you)</span>}
                  </span>
                  <span className="shrink-0 text-muted">{m.role}</span>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
