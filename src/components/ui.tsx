"use client";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Icon } from "./Icon";
import { FolderScene } from "./Illustrations";
export { cx };

type Variant = "primary" | "secondary" | "ghost" | "danger" | "ok";

/* Liquid highlight: bright inner rim + soft drop, laid over a solid tint. */
const liquid =
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(0,0,0,0.12),0_8px_20px_-8px_var(--btn-glow,rgba(0,0,0,0.3))]";
const variants: Record<Variant, string> = {
  primary: `bg-[var(--blue)] text-white [--btn-glow:color-mix(in_srgb,var(--blue)_70%,transparent)] ${liquid}`,
  secondary: "glass text-foreground",
  ghost: "bg-transparent text-foreground hover:bg-fill",
  danger: `bg-[var(--red)] text-white [--btn-glow:color-mix(in_srgb,var(--red)_60%,transparent)] ${liquid}`,
  ok: `bg-[var(--green)] text-white [--btn-glow:color-mix(in_srgb,var(--green)_60%,transparent)] ${liquid}`,
};
const sizes = { sm: "h-9 px-4 text-[13px]", md: "h-11 px-5 text-[15px]", lg: "h-13 px-7 text-[16px]" };
const base =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition duration-300 ease-[var(--ease-ios)] hover:brightness-[1.06] active:scale-[0.96] disabled:pointer-events-none disabled:opacity-45";

export function Button({
  variant = "primary",
  size = "md",
  busy,
  className,
  children,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes; busy?: boolean }) {
  return (
    <button {...rest} disabled={rest.disabled || busy} className={cx(base, variants[variant], sizes[size], className)}>
      {busy && <Spinner />}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return (
    <Link href={href} {...rest} className={cx(base, "group", variants[variant], sizes[size], className)}>
      {children}
    </Link>
  );
}

export function Arrow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={cx("size-3.5 transition-transform duration-300 group-hover:translate-x-0.5", className)} aria-hidden>
      <path d="M3 8h10m0 0L8.5 3.5M13 8l-4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
}

export function Card({ className, children, ...rest }: ComponentProps<"div">) {
  return (
    <div {...rest} className={cx("glass rounded-[24px] p-5", className)}>
      {children}
    </div>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("label text-subtle", className)}>{children}</div>;
}

export function Field({ label, error, hint, children, htmlFor }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="pl-1 text-[13px] font-semibold text-foreground/80">
        {label}
      </label>
      {children}
      {error ? <p className="pl-1 text-[13px] font-medium text-danger">{error}</p> : hint ? <p className="pl-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const inputBase =
  "w-full min-h-11 rounded-[14px] border border-transparent bg-fill px-3.5 text-foreground transition placeholder:text-subtle focus:border-[var(--ring)] focus:bg-card focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--blue)_18%,transparent)] focus:outline-none aria-invalid:border-danger";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input {...rest} className={cx(inputBase, className)} />;
}

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <select
      {...rest}
      className={cx(inputBase, "appearance-none bg-[length:12px] bg-[right_14px_center] bg-no-repeat pr-10", className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%238e8e93' stroke-width='2' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")",
      }}
    >
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea {...rest} className={cx(inputBase, "min-h-32 py-3 leading-relaxed", className)} />;
}

type Tone = "ink" | "stamp" | "ok" | "warn" | "muted" | "sun" | "sky" | "grape";
const tones: Record<Tone, string> = {
  ink: "bg-foreground text-background",
  stamp: "bg-stamp-2 text-stamp",
  ok: "bg-ok-2 text-ok",
  warn: "bg-warn-2 text-warn",
  muted: "bg-fill text-foreground/70",
  sun: "bg-sun-2 text-warn",
  sky: "bg-sky-2 text-sky",
  grape: "bg-grape-2 text-grape",
};
const dots: Record<Tone, string> = {
  ink: "bg-foreground",
  stamp: "bg-stamp",
  ok: "bg-ok",
  warn: "bg-warn",
  muted: "bg-subtle",
  sun: "bg-warn",
  sky: "bg-sky",
  grape: "bg-grape",
};

export function Badge({ tone = "muted", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold", tones[tone], className)}>{children}</span>;
}

export function Notice({ tone = "muted", title, children, className }: { tone?: Tone; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cx("glass flex gap-3 rounded-[20px] p-4 text-[14px]", className)}>
      <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", dots[tone])} />
      <div className="min-w-0">
        {title && <div className={cx("font-semibold", tone === "stamp" ? "text-danger" : tone === "warn" ? "text-warn" : tone === "ok" ? "text-ok" : "text-foreground")}>{title}</div>}
        {children && <div className={cx(!!title && "mt-0.5", "leading-relaxed text-muted")}>{children}</div>}
      </div>
    </div>
  );
}

export function PageTitle({ kicker, title, children }: { kicker?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-7 animate-rise">
      {kicker && <div className="label mb-2 text-[var(--blue)]">{kicker}</div>}
      <h1 className="text-[clamp(2rem,5vw,3.25rem)] leading-[1.04] font-semibold tracking-[-0.04em]">{title}</h1>
      {children && <div className="mt-2 max-w-2xl leading-relaxed text-muted">{children}</div>}
    </header>
  );
}

type SkeletonKind = "cards" | "card" | "list";

/** Shimmering placeholder shaped like the page that is loading. */
export function Loading({ label = "Loading", kind = "cards" }: { label?: string; kind?: SkeletonKind }) {
  return (
    <div className="animate-rise space-y-5" role="status" aria-label={label}>
      <div className="space-y-2.5">
        <div className="skeleton h-3 w-24 rounded-full" />
        <div className="skeleton h-9 w-64 max-w-[80%] rounded-xl" />
      </div>
      {kind === "card" && <div className="skeleton mx-auto h-72 max-w-xl rounded-[30px]" />}
      {kind === "list" && (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton h-16 rounded-[16px]" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      )}
      {kind === "cards" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass space-y-3 rounded-[24px] p-5">
              <div className="flex items-center gap-3">
                <div className="skeleton size-11 rounded-[14px]" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-2.5 w-1/3 rounded-full" />
                  <div className="skeleton h-4 w-2/3 rounded-full" />
                </div>
              </div>
              <div className="skeleton h-3 w-full rounded-full" />
              <div className="skeleton h-3 w-4/5 rounded-full" />
              <div className="skeleton h-14 w-full rounded-[16px]" />
            </div>
          ))}
        </div>
      )}
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/** Friendly empty state: the folder illustration with a small icon badge for context. */
export function Empty({ children, icon = "inbox", title }: { children: ReactNode; icon?: string; title?: string }) {
  return (
    <div className="glass flex flex-col items-center rounded-[24px] px-6 py-10 text-center">
      <div className="relative w-44">
        <FolderScene className="w-full" />
        <span className="absolute bottom-3 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full bg-white text-[var(--blue)] shadow-md dark:bg-[var(--card)]">
          <Icon name={icon} className="size-5" fill={0.2} />
        </span>
      </div>
      {title && <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.02em]">{title}</h3>}
      <p className={cx("max-w-sm text-[15px] leading-relaxed text-muted", title ? "mt-1" : "mt-4")}>{children}</p>
    </div>
  );
}
