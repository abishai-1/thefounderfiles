import { Nav } from "@/components/Nav";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="paper flex min-h-dvh flex-col">
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">{children}</main>
      <footer className="border-t border-line py-4 text-center text-xs text-muted">
        The Founder Files · REC Seminar Hall, Saraswati Block
      </footer>
    </div>
  );
}
