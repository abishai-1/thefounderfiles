import { Nav } from "@/components/Nav";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Nav />
      {/* Room for the floating top pills and the bottom tab dock */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-28 pb-32 sm:px-6 md:pt-24">{children}</main>
    </div>
  );
}
