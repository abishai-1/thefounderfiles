import { cx } from "@/lib/cx";

// Slow, soft colour fields that give the glass something to refract.
// CSS keyframes only (.aurora-blob); paused on touch devices.
const blobs = [
  { c: "var(--blue)", s: "44vmax", x: "-10%", y: "-20%", d: 24 },
  { c: "var(--violet)", s: "38vmax", x: "60%", y: "-12%", d: 28 },
  { c: "var(--orange)", s: "30vmax", x: "68%", y: "50%", d: 32 },
  { c: "var(--teal)", s: "28vmax", x: "8%", y: "52%", d: 30 },
];

export function Aurora({ className, intensity = 0.5 }: { className?: string; intensity?: number }) {
  return (
    <div aria-hidden className={cx("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {blobs.map((b, i) => (
        <div
          key={i}
          className="aurora-blob absolute rounded-full"
          style={
            {
              width: b.s,
              height: b.s,
              left: b.x,
              top: b.y,
              background: `radial-gradient(circle at center, ${b.c}, transparent 70%)`,
              opacity: intensity,
              "--d": `${b.d}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
