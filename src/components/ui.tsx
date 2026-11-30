"use client";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger" | "ok";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink-2 border-ink",
  secondary: "bg-card text-ink border-ink hover:bg-paper-2",
  ghost: "bg-transparent text-ink border-transparent hover:bg-paper-2",
  danger: "bg-stamp text-white border-stamp hover:brightness-110",
  ok: "bg-ok text-white border-ok hover:brightness-110",
};
const sizes = { sm: "min-h-9 px-3 text-sm", md: "min-h-12 px-5 text-base", lg: "min-h-14 px-6 text-lg" };

export function Button({
  variant = "primary",
  size = "md",
  busy,
  className,
  children,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes; busy?: boolean }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || busy}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg border-2 font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
    >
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
    <Link
      href={href}
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg border-2 font-semibold transition active:translate-y-px",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
}

export function Card({ className, children, ...rest }: ComponentProps<"div">) {
  return (
    <div {...rest} className={cx("rounded-xl border-2 border-ink bg-card p-4 shadow-[4px_4px_0_0_var(--color-ink)] sm:p-5", className)}>
      {children}
    </div>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("label text-muted", className)}>{children}</div>;
}

export function Field({
  label,
  error,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? <p className="text-sm font-medium text-stamp">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const inputBase =
  "w-full min-h-12 rounded-lg border-2 border-line bg-card px-3 text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none aria-invalid:border-stamp";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input {...rest} className={cx(inputBase, className)} />;
}

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <select {...rest} className={cx(inputBase, "appearance-none bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-8", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%231c1a16' stroke-width='2' fill='none'/%3E%3C/svg%3E\")" }}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea {...rest} className={cx(inputBase, "min-h-32 py-2 leading-relaxed", className)} />;
}

type Tone = "ink" | "stamp" | "ok" | "warn" | "muted";
const tones: Record<Tone, string> = {
  ink: "bg-ink text-paper",
  stamp: "bg-stamp-2 text-stamp",
  ok: "bg-ok-2 text-ok",
  warn: "bg-warn-2 text-warn",
  muted: "bg-paper-2 text-ink-2",
};

export function Badge({ tone = "muted", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold", tones[tone], className)}>{children}</span>;
}

export function Notice({ tone = "muted", title, children, className }: { tone?: Tone; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cx("rounded-lg border-l-4 p-3 text-sm", tones[tone], tone === "ink" ? "border-stamp" : "border-current", className)}>
      {title && <div className="font-bold">{title}</div>}
      {children && <div className={cx(!!title && "mt-0.5", "text-ink-2", tone === "ink" && "text-paper/80")}>{children}</div>}
    </div>
  );
}

export function PageTitle({ kicker, title, children }: { kicker?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5">
      {kicker && <Label className="mb-1 text-stamp">{kicker}</Label>}
      <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
      {children && <div className="mt-2 text-ink-2">{children}</div>}
    </header>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 text-muted">
      <Spinner /> {label}…
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border-2 border-dashed border-line p-6 text-center text-muted">{children}</div>;
}
