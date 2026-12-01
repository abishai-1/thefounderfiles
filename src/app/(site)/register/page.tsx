"use client";
import { useState } from "react";
import { Button, Card, Field, Input, LinkButton, Loading, Notice, PageTitle, Select } from "@/components/ui";
import { ROLE_KEYS, ROLE_LABELS, type RoleKey } from "@/lib/constants";
import { ApiError, api } from "@/lib/http";
import { useSettings } from "@/lib/live";
import { fmtDateTime, registrationIsOpen } from "@/lib/time";
import { validateRegistration, YEARS, type RegisterInput } from "@/lib/validate";

const blank: RegisterInput = {
  name: "",
  email: "",
  phone: "",
  department: "",
  year: "",
  choices: ["" as RoleKey, "" as RoleKey, "" as RoleKey],
  skills: "",
  link: "",
  consent: false,
};

export default function RegisterPage() {
  const { settings, ready } = useSettings();
  const [f, setF] = useState<RegisterInput>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ email: string; last4: string } | null>(null);

  const set = <K extends keyof RegisterInput>(k: K, v: RegisterInput[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };
  const setChoice = (i: number, v: RoleKey) => {
    const c = [...f.choices] as RoleKey[];
    c[i] = v;
    set("choices", c);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const errs = validateRegistration(f);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/register", f);
      setDone({ email: f.email.trim().toLowerCase(), last4: f.phone.replace(/\D/g, "").slice(-4) });
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.errors) setErrors(err.errors);
      } else setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <Loading kind="card" />;

  if (done) {
    return (
      <div className="mx-auto max-w-lg">
        <Card>
          <div className="stamp inline-block -rotate-3 text-ok">Registered</div>
          <h1 className="mt-3 font-display text-3xl font-bold">You&apos;re in.</h1>
          <p className="mt-2 text-ink-2">Your roles come out on Friday evening after the randomiser runs. To see yours, log in with:</p>
          <dl className="mt-4 space-y-2 rounded-lg bg-paper-2 p-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Email</dt>
              <dd className="truncate font-semibold">{done.email}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Code</dt>
              <dd className="font-semibold">Last 4 digits of your phone ({done.last4})</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-muted">Roles are final once they&apos;re out: no trading or swapping.</p>
          <LinkButton href="/login" className="mt-5 w-full">
            Go to log in
          </LinkButton>
        </Card>
      </div>
    );
  }

  if (!registrationIsOpen(settings)) {
    return (
      <div className="mx-auto max-w-lg">
        <PageTitle kicker="Register" title="Registration is closed" />
        <Notice title="Already registered?">Log in with your email and the last 4 digits of your phone.</Notice>
        <LinkButton href="/login" className="mt-4">
          Log in
        </LinkButton>
      </div>
    );
  }

  const used = new Set(f.choices.filter(Boolean));

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle kicker="Register" title="Open your file">
        Use the same email and phone you gave in the Google Form. Closes {fmtDateTime(settings.registrationClosesAt)} IST.
      </PageTitle>
      <form onSubmit={submit} noValidate className="space-y-6">
        <Card className="space-y-4">
          <Field label="Full name" error={errors.name} htmlFor="name">
            <Input id="name" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} />
          </Field>
          <Field label="College email" error={errors.email} htmlFor="email">
            <Input id="email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} />
          </Field>
          <Field label="Phone" error={errors.phone} hint="10 digits. The last 4 are your login code." htmlFor="phone">
            <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} value={f.phone} onChange={(e) => set("phone", e.target.value)} aria-invalid={!!errors.phone} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" error={errors.department} htmlFor="dept">
              <Input id="dept" placeholder="e.g. CSE" value={f.department} onChange={(e) => set("department", e.target.value)} aria-invalid={!!errors.department} />
            </Field>
            <Field label="Year" error={errors.year} htmlFor="year">
              <Select id="year" value={f.year} onChange={(e) => set("year", e.target.value)} aria-invalid={!!errors.year}>
                <option value="">Choose…</option>
                {YEARS.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold">Role priorities</h2>
            <p className="text-sm text-ink-2">Pick three different roles. The randomiser follows your order and only draws lots when a role is oversubscribed.</p>
          </div>
          {[0, 1, 2].map((i) => (
            <Field key={i} label={`${["1st", "2nd", "3rd"][i]} choice`} htmlFor={`c${i}`}>
              <Select id={`c${i}`} value={f.choices[i]} onChange={(e) => setChoice(i, e.target.value as RoleKey)} aria-invalid={!!errors.choices}>
                <option value="">Choose a role…</option>
                {ROLE_KEYS.map((r) => (
                  <option key={r} value={r} disabled={used.has(r) && f.choices[i] !== r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </Select>
            </Field>
          ))}
          {errors.choices && <p className="text-sm font-medium text-stamp">{errors.choices}</p>}
        </Card>

        <Card className="space-y-4">
          <Field label="Skills, in one line" error={errors.skills} hint={`${f.skills.length}/80 · e.g. "Figma, made 2 college event posters"`} htmlFor="skills">
            <Input id="skills" maxLength={80} value={f.skills} onChange={(e) => set("skills", e.target.value)} aria-invalid={!!errors.skills} />
          </Field>
          <Field label="LinkedIn or portfolio (optional)" error={errors.link} hint="Must start with https://" htmlFor="link">
            <Input id="link" type="url" inputMode="url" placeholder="https://" value={f.link} onChange={(e) => set("link", e.target.value)} aria-invalid={!!errors.link} />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 has-[:checked]:border-ink">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-ink)]" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} />
            <span className="text-sm">I agree that my name, role and skills line are shown on the event website.</span>
          </label>
          {errors.consent && <p className="text-sm font-medium text-stamp">{errors.consent}</p>}
        </Card>

        {error && <Notice tone="stamp" title={error} />}
        <Button type="submit" size="lg" busy={busy} className="w-full">
          Submit registration
        </Button>
      </form>
    </div>
  );
}
