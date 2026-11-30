"use client";
import { useEffect, useRef, useState } from "react";
import { saveTeamField } from "@/lib/live";
import { cx } from "./ui";

type Status = "idle" | "typing" | "saving" | "saved" | "error";

/**
 * A text field that saves ~1s after the user stops typing. Remote updates
 * (another teammate editing) are applied only while this field isn't being
 * edited, so nobody's typing gets overwritten mid-sentence.
 */
export function AutosaveField({
  field,
  remote,
  multiline,
  placeholder,
  validate,
  maxLength,
  id,
  className,
}: {
  field: string;
  remote: string;
  multiline?: boolean;
  placeholder?: string;
  validate?: (v: string) => string | null;
  maxLength?: number;
  id?: string;
  className?: string;
}) {
  const [value, setValue] = useState(remote);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const focused = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!focused.current && !dirty.current) setValue(remote);
  }, [remote]);

  async function save(v: string) {
    const msg = validate?.(v) ?? null;
    if (msg) {
      setStatus("error");
      setError(msg);
      return;
    }
    const mySeq = ++seq.current;
    setStatus("saving");
    try {
      await saveTeamField(field, v);
      if (mySeq === seq.current) {
        dirty.current = false;
        setStatus("saved");
        setError("");
      }
    } catch (e) {
      if (mySeq !== seq.current) return;
      const offline = e instanceof TypeError || /offline|timeout|fetch/i.test((e as Error).message);
      setStatus("error");
      setError(offline ? "Not saved yet: no connection. Retrying…" : (e as Error).message);
      // Keep retrying network failures until it goes through.
      if (offline) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => save(latest.current), 3000);
      }
    }
  }

  function onChange(v: string) {
    setValue(v);
    dirty.current = true;
    setStatus("typing");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(v), 1000);
  }

  // Save immediately when leaving the page with unsaved text.
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    const flush = () => {
      if (timer.current && dirty.current) {
        clearTimeout(timer.current);
        timer.current = null;
        navigator.sendBeacon?.("/api/team", new Blob([JSON.stringify({ field, value: latest.current })], { type: "application/json" }));
      }
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [field]);

  const common = {
    id,
    value,
    placeholder,
    maxLength,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
    onFocus: () => (focused.current = true),
    onBlur: () => {
      focused.current = false;
      if (timer.current && dirty.current) {
        clearTimeout(timer.current);
        save(value);
      }
    },
    className: cx(
      "w-full rounded-lg border-2 bg-card px-3 text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none",
      status === "error" ? "border-stamp" : "border-line",
      multiline ? "min-h-36 py-2 leading-relaxed" : "min-h-12",
      className,
    ),
  };

  return (
    <div>
      {multiline ? <textarea {...common} /> : <input {...common} />}
      <div className="mt-1 flex h-5 items-center justify-end gap-1 text-xs" aria-live="polite">
        {status === "typing" && <span className="text-muted">Typing…</span>}
        {status === "saving" && <span className="text-muted">Saving…</span>}
        {status === "saved" && <span className="font-semibold text-ok">✓ Saved</span>}
        {status === "error" && <span className="font-semibold text-stamp">{error}</span>}
      </div>
    </div>
  );
}
