"use client";
import { useRef, useState } from "react";
import { Badge, Button, LinkButton, Notice, cx } from "@/components/ui";
import { adminAction, api } from "@/lib/http";
import { useSettings, useStartups } from "@/lib/live";
import { Section, useAction } from "./shared";

export function PresentTab() {
  const { startups } = useStartups();
  const { settings } = useSettings();
  const { run, busy } = useAction();
  const order = startups.filter((s) => !s.dissolved).sort((a, b) => a.presentOrder - b.presentOrder);
  const idx = Math.min(settings.presentIndex, Math.max(0, order.length - 1));

  const swap = (i: number, j: number) => {
    const ids = order.map((s) => s.id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return run("order", () => adminAction("setOrder", { ids }));
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <Section
        title="Running order"
        actions={
          <>
            <Button size="sm" variant="secondary" busy={busy === "shuffle"} onClick={() => run("shuffle", () => adminAction("shuffleOrder", { seed: Date.now() }), "Order shuffled")}>
              Shuffle order
            </Button>
            <LinkButton href="/present" target="_blank" size="sm">
              Open presentation screen ↗
            </LinkButton>
          </>
        }
      >
        <ol className="divide-y divide-line">
          {order.map((s, i) => (
            <li key={s.id} className={cx("flex items-center gap-3 py-2", i === idx && "font-semibold")}>
              <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-sm", i === idx ? "bg-stamp text-white" : "bg-paper-2")}>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{s.teamName || s.title}</span>
                <span className="block text-xs font-normal text-muted">{s.title}</span>
              </span>
              {s.pptLink ? (
                <a href={s.pptLink} target="_blank" rel="noopener noreferrer">
                  <Badge tone="ok">PPT ↗</Badge>
                </a>
              ) : (
                <Badge tone="stamp">No PPT</Badge>
              )}
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" disabled={i === 0 || busy === "order"} onClick={() => swap(i, i - 1)} aria-label="Move up">
                  ↑
                </Button>
                <Button size="sm" variant="ghost" disabled={i === order.length - 1 || busy === "order"} onClick={() => swap(i, i + 1)} aria-label="Move down">
                  ↓
                </Button>
                <Button size="sm" variant={i === idx ? "primary" : "secondary"} onClick={() => run("go", () => adminAction("presentGo", { index: i }))}>
                  {i === idx ? "On screen" : "Show"}
                </Button>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <div className="space-y-5">
        <Section title="Presenting now">
          <div className="font-display text-2xl font-bold">{order[idx]?.teamName || order[idx]?.title || "—"}</div>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" className="flex-1" disabled={idx === 0} busy={busy === "prev"} onClick={() => run("prev", () => adminAction("presentGo", { index: idx - 1 }))}>
              ← Previous
            </Button>
            <Button className="flex-1" disabled={idx >= order.length - 1} busy={busy === "next"} onClick={() => run("next", () => adminAction("presentGo", { index: idx + 1 }))}>
              Next →
            </Button>
          </div>
        </Section>
        <Section title="Export">
          <p className="mb-3 text-sm text-ink-2">CSV files that open in Excel or Google Sheets.</p>
          <div className="flex flex-col gap-2">
            <a href="/api/admin/export?type=people" className="rounded-lg border-2 border-ink px-4 py-3 text-center font-semibold hover:bg-paper-2">
              ⬇ People (all fields)
            </a>
            <a href="/api/admin/export?type=teams" className="rounded-lg border-2 border-ink px-4 py-3 text-center font-semibold hover:bg-paper-2">
              ⬇ Teams, boxes and PPT links
            </a>
          </div>
        </Section>
        <BackupSection />
      </div>
    </div>
  );
}

/** Full backup (everything, including emails/phones) and restore from a backup file. */
function BackupSection() {
  const { run, busy } = useAction();
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; backup: unknown; people: number } | null>(null);
  const [error, setError] = useState("");

  async function pick(f: File | undefined) {
    setError("");
    setPending(null);
    if (!f) return;
    try {
      const backup = JSON.parse(await f.text());
      if (backup?.app !== "thefounderfiles" || !backup.state) throw new Error();
      setPending({ name: f.name, backup, people: Object.keys(backup.state.people ?? {}).length });
    } catch {
      setError("That file isn't a Founder Files backup.");
    }
    if (file.current) file.current.value = "";
  }

  return (
    <Section title="Backup">
      <p className="mb-3 text-sm text-ink-2">
        Download a full backup before each draw. Restoring replaces everything on the site with the file&apos;s contents.
      </p>
      <a href="/api/admin/export?type=backup" className="block rounded-lg bg-ink px-4 py-3 text-center font-semibold text-paper hover:bg-ink-2">
        ⬇ Download full backup
      </a>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={() => file.current?.click()}>
        Restore from a backup file…
      </Button>
      {error && <Notice tone="stamp" title={error} className="mt-2" />}
      {pending && (
        <div className="mt-3 rounded-lg border-2 border-stamp bg-stamp-2 p-3 text-sm">
          <p className="text-stamp">
            Replace <b>everything</b> on the site with <b>{pending.name}</b> ({pending.people} people)? Anything changed since that backup is lost.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              variant="danger"
              size="sm"
              busy={busy === "restore"}
              onClick={() => run("restore", () => api("/api/admin/restore", { backup: pending.backup }), "Backup restored").then(() => setPending(null))}
            >
              Restore
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Section>
  );
}
