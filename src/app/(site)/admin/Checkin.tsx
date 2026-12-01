"use client";
import { Icon, IconTile } from "@/components/Icon";
import { Button, Notice } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/constants";
import { api } from "@/lib/http";
import { useStartups } from "@/lib/live";
import { ROLE_LOOK } from "@/lib/look";
import { Modal, POSITION_LABELS, positionOf, useAction, useAdminPeople } from "./shared";

/** Opened by scanning a student's pass QR (/admin?checkin=<id>): one tap to check them in. */
export function CheckinSheet({ personId, onClose }: { personId: string; onClose: () => void }) {
  const { people, ready } = useAdminPeople();
  const { startups } = useStartups();
  const { run, busy } = useAction();
  const p = people.find((x) => x.id === personId);

  if (!ready) return null;
  if (!p) {
    return (
      <Modal title="Pass not found" onClose={onClose}>
        <Notice tone="stamp" title="No one with this pass">
          They may have been deleted. Search for them in People.
        </Notice>
      </Modal>
    );
  }
  const pos = positionOf(p, startups);
  return (
    <Modal title="Check-in" onClose={onClose}>
      <div className="flex items-center gap-4">
        <IconTile name={p.assignedRole ? ROLE_LOOK[p.assignedRole].icon : "people"} className="size-14" />
        <div className="min-w-0">
          <div className="text-xl font-semibold tracking-[-0.02em]">{p.name}</div>
          <div className="text-sm text-muted">
            {p.department} · {p.year}
          </div>
          <div className="text-sm text-ink-2">
            {p.assignedRole ? ROLE_LABELS[p.assignedRole] : "No role yet"}
            {pos.startup && ` · ${pos.startup.title} (${POSITION_LABELS[pos.position!]})`}
          </div>
        </div>
      </div>
      {p.present ? (
        <div className="mt-5 flex items-center gap-2 rounded-[16px] bg-ok-2 p-4 font-semibold text-ok">
          <Icon name="check" className="size-5" strokeWidth={2.4} /> Already checked in
        </div>
      ) : (
        <Button
          size="lg"
          className="mt-5 w-full"
          busy={busy === "checkin"}
          onClick={() => run("checkin", () => api("/api/admin/people", { id: p.id, present: true }, "PATCH"), `${p.name} checked in`).then((ok) => ok && onClose())}
        >
          <Icon name="check" className="size-5" strokeWidth={2.4} /> Check in {p.name.split(" ")[0]}
        </Button>
      )}
    </Modal>
  );
}
