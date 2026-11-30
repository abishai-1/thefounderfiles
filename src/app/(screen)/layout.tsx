import { ConnectionPill } from "@/components/Nav";

export default function ScreenLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="night min-h-dvh">
      {children}
      <ConnectionPill />
    </div>
  );
}
