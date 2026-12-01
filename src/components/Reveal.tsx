"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";

type Tag = "div" | "section" | "li" | "span" | "h1" | "h2" | "p";

/** Fades up and un-blurs once it scrolls into view. */
export function Reveal({ children, className, delay = 0, as: As = "div" }: { children: ReactNode; className?: string; delay?: number; y?: number; as?: Tag }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return void el.classList.add("in");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.add("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Comp = As as "div";
  return (
    <Comp ref={ref as React.RefObject<HTMLDivElement>} className={cx("reveal", className)} style={{ "--rd": `${delay}s` } as React.CSSProperties}>
      {children}
    </Comp>
  );
}

/** Small glass pill with a coloured dot. */
export function Eyebrow({ children, className, dot = "var(--blue)" }: { children: ReactNode; className?: string; dot?: string; dark?: boolean }) {
  return (
    <span className={cx("glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-foreground/70 uppercase", className)}>
      <span className="size-1.5 rounded-full" style={{ background: dot }} />
      {children}
    </span>
  );
}

export function SectionHead({ eyebrow, title, copy, className }: { eyebrow?: string; title: ReactNode; copy?: ReactNode; align?: "left" | "center"; dark?: boolean; className?: string }) {
  return (
    <div className={cx("flex flex-col items-start gap-3", className)}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="text-[clamp(1.7rem,4vw,2.6rem)] leading-[1.05] font-semibold tracking-[-0.035em]">{title}</h2>
      {copy && <p className="max-w-2xl text-muted">{copy}</p>}
    </div>
  );
}
