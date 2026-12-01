"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, Field, Input, Loading, Notice, PageTitle, cx } from "@/components/ui";
import { PHASE_LABELS } from "@/lib/constants";
import { api, ApiError } from "@/lib/http";
import { refreshMe, useMe, useNow, useSettings } from "@/lib/live";
import { effectivePhase } from "@/lib/time";
import { CheckinSheet } from "./Checkin";
import { Content } from "./Content";
import { Dashboard } from "./Dashboard";
import { Draws } from "./Draws";
import { People } from "./People";
import { PresentTab } from "./PresentTab";
import { ActionProvider } from "./shared";
import { Teams } from "./Teams";

const TABS = [
  { key: "live", label: "Live", icon: "live" },
  { key: "people", label: "People", icon: "people" },
  { key: "draws", label: "Draws", icon: "dice" },
  { key: "teams", label: "Teams", icon: "teams" },
  { key: "content", label: "Content", icon: "content" },
  { key: "present", label: "Pitches & export", icon: "screen" },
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
  // Scanning a student's pass opens /admin?checkin=<id>.
  const [checkin, setCheckin] = useState<string | null>(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("checkin")));

  if (!me.loaded) return <Loading kind="list" />;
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
            <span className="rounded-full bg-[var(--blue)] px-3 py-1 text-sm font-semibold text-white">{PHASE_LABELS[effectivePhase(settings, now)]}</span>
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
        <nav className="no-scrollbar glass -mx-1 flex gap-1 overflow-x-auto rounded-full p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => choose(t.key)}
              className={cx(
                "flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition",
                tab === t.key ? "bg-[var(--blue)] text-white shadow-[0_6px_16px_-8px_var(--blue)]" : "text-ink-2 hover:bg-fill-strong",
              )}
            >
              <Icon name={t.icon} className="size-4" fill={tab === t.key ? 0.35 : 0.2} />
              {t.label}
            </button>
          ))}
        </nav>
        {tab === "live" && <Dashboard />}
        {tab === "draws" && <Draws />}
        {tab === "teams" && <Teams />}
        {tab === "people" && <People />}
        {tab === "content" && <Content />}
        {tab === "present" && <PresentTab />}
        {checkin && (
          <CheckinSheet
            personId={checkin}
            onClose={() => {
              setCheckin(null);
              history.replaceState(null, "", window.location.pathname + window.location.hash);
            }}
          />
        )}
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
