"use client";
import Link from "next/link";
import { StartupCard } from "@/components/StartupCard";
import { Empty, Loading, PageTitle } from "@/components/ui";
import { useMyPerson, usePeople, useSettings, useStartups } from "@/lib/live";

export default function StartupsPage() {
  const { startups, ready } = useStartups();
  const { byId } = usePeople();
  const { settings } = useSettings();
  const { person } = useMyPerson();

  if (!ready) return <Loading />;
  return (
    <div>
      <PageTitle kicker="Startup board" title={`${startups.filter((s) => !s.dissolved).length} startups`}>
        Every problem, hint and team, live.{" "}
        <Link href="/board" className="font-semibold underline">
          Big-screen view
        </Link>
      </PageTitle>
      {!settings.rolesLocked || startups.length === 0 ? (
        <Empty icon="rocket" title="Startups are on their way">They appear here once the role randomiser runs.</Empty>
      ) : (
        <div className="grid gap-6 pt-3 sm:grid-cols-2 xl:grid-cols-3">
          {startups.map((s, i) => (
            <StartupCard key={s.id} startup={s} byId={byId} index={i + 1} highlight={s.id === person?.startupId} />
          ))}
        </div>
      )}
    </div>
  );
}
