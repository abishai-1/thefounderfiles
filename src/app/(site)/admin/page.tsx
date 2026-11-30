"use client";
import { useState } from "react";
import { Button, Card, Field, Input, Loading, Notice, PageTitle, cx } from "@/components/ui";
import { PHASE_LABELS } from "@/lib/constants";
import { api, ApiError } from "@/lib/http";
import { refreshMe, useMe, useNow, useSettings } from "@/lib/live";
import { effectivePhase } from "@/lib/time";
import { Dashboard } from "./Dashboard";
import { Draws } from "./Draws";
import { People } from "./People";
import { PresentTab } from "./PresentTab";
import { ActionProvider } from "./shared";
import { Teams } from "./Teams";

const TABS = [
  { key: "live", label: "Live controls" },
  { key: "draws", label: "Draws" },
  { key: "teams", label: "Teams & free agents" },
  { key: "people", label: "People" },
  { key: "present", label: "Presentations & export" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function ControlRoom() {
  const me = useMe();
  const { settings } = useSettings();
  const now = useNow(10000);
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "live";
    const h = window.location.hash.slice(1) as Tab;
    return TABS.some((t) => t.key === h) ? h : "live";
  });

  if (!me.loaded) return <Loading />;
  if (!me.admin) return <AdminLogin />;

  const choose = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
  };

  return (
    <ActionProvider>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <PageTitle kicker="Organisers only" title="Control room" />
          <div className="mb-5 flex items-center gap-2">
            <span className="rounded-full bg-ink px-3 py-1 text-sm font-semibold text-paper">{PHASE_LABELS[effectivePhase(settings, now)]}</span>
            <button
              className="text-sm text-muted underline"
              onClick={async () => {
                await api("/api/admin/logout").catch(() => {});
                await refreshMe();
              }}
            >
              Lock
            </button>
          </div>
        </div>
        <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b-2 border-ink px-4 sm:mx-0 sm:px-0">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => choose(t.key)}
              className={cx(
                "shrink-0 rounded-t-lg border-2 border-b-0 px-4 py-2.5 text-sm font-semibold",
                tab === t.key ? "-mb-0.5 border-ink bg-card" : "border-transparent text-ink-2 hover:bg-paper-2",
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
        {tab === "live" && <Dashboard />}
        {tab === "draws" && <Draws />}
        {tab === "teams" && <Teams />}
        {tab === "people" && <People />}
        {tab === "present" && <PresentTab />}
      </div>
    </ActionProvider>
  );
}

function AdminLogin() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle kicker="Organisers only" title="Control room" />
      <Card>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await api("/api/admin/login", { password: pw });
              await refreshMe();
            } catch (err) {
              setError(err instanceof ApiError ? err.message : "Network error.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label="Admin password" htmlFor="pw">
            <Input id="pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </Field>
          {error && <Notice tone="stamp" title={error} />}
          <Button type="submit" busy={busy} className="w-full">
            Unlock
          </Button>
        </form>
      </Card>
    </div>
  );
}
