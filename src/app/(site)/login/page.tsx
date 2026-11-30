"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Field, Input, Notice, PageTitle } from "@/components/ui";
import { api, ApiError } from "@/lib/http";
import { refreshMe } from "@/lib/live";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/api/login", { email, last4 });
      await refreshMe();
      router.push("/me");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <PageTitle kicker="Log in" title="Open your card">
        No password. Use the email you registered with and the last 4 digits of your phone.
      </PageTitle>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Last 4 digits of your phone" htmlFor="last4">
            <Input
              id="last4"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              required
              className="font-mono text-2xl tracking-[0.5em]"
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
            />
          </Field>
          {error && <Notice tone="stamp" title={error} />}
          <Button type="submit" size="lg" busy={busy} className="w-full" disabled={!email || last4.length !== 4}>
            Log in
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-muted">
        Not registered? <Link href="/register" className="font-semibold text-ink underline">Register here</Link> while it&apos;s open, or find an organiser at the desk.
      </p>
    </div>
  );
}
