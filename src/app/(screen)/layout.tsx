import { Aurora } from "@/components/Aurora";
import { ConnectionPill } from "@/components/Nav";

/** Projector screens: always dark, glass over a soft aurora. */
export default function ScreenLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="night relative min-h-dvh overflow-hidden">
      <Aurora intensity={0.3} className="fixed" />
      <div className="relative">{children}</div>
      <ConnectionPill />
    </div>
  );
}
