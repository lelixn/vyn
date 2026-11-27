"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { ApiError, apiFetch } from "@/lib/client-api";

function normalizeAuthErrorCode(value: string | null | undefined) {
  if (!value) return null;
  const normalized = value.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (normalized.includes("notverified")) return "EMAIL_NOT_VERIFIED";
  return value;
}

function signInErrorCode(result: { error?: string | null; url?: string | null } | undefined) {
  const fromError = normalizeAuthErrorCode(result?.error);
  if (fromError) return fromError;
  if (result?.url) {
    try {
      return normalizeAuthErrorCode(new URL(result.url, window.location.origin).searchParams.get("error"));
    } catch {
      return null;
    }
  }
  return null;
}

function friendlyAuthError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.code === "RATE_LIMITED" || error.status === 429) {
      return "Too many requests. Please wait a moment and try again.";
    }
    if (error.status === 410) return "This link has expired. Request a new one below.";
    if (error.status === 409) return "This link has already been used. You can sign in now.";
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export function AuthErrorNotice({ code }: { code?: string }) {
  const normalized = normalizeAuthErrorCode(code);
  const needsVerification = normalized === "EMAIL_NOT_VERIFIED";

  return (
    <div className="space-y-5">
      <div>
        <span className="eyebrow">Sign in interrupted</span>
        <h2 className="mt-3 font-display text-3xl">
          {needsVerification ? "Verify your email first" : "We couldn't sign you in"}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {needsVerification
            ? "Your account is not active yet. Open the link from your verification email, or request a new one below."
            : "The sign-in request could not be completed. Try again, or reset your password if you've forgotten it."}
        </p>
      </div>
      {needsVerification ? <ResendVerificationForm compact /> : null}
      <div className="flex flex-wrap gap-3 border-t border-line pt-5 text-xs">
        <Link href="/auth/signin" className="hover:text-signal-text">Back to sign in</Link>
        <Link href="/auth/reset-password" className="hover:text-signal-text">Reset password</Link>
      </div>
    </div>
  );
}

export function SignInForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") ?? "/explore";
  const justVerified = params.get("verified") === "1";
  const authError = params.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null); setErrorCode(null);
    const result = await signIn("credentials", { email, password, redirect: false });
    setBusy(false);
    const code = signInErrorCode(result);
    if (code === "EMAIL_NOT_VERIFIED") {
      setErrorCode(code);
      setError("Your email isn't verified yet. Use the link we sent you, or request a new one below.");
      return;
    }
    if (code) {
      setError("Email or password is incorrect.");
      return;
    }
    toast.success("Welcome back");
    router.push(callbackUrl);
    router.refresh();
  }

  if (authError) return <AuthErrorNotice code={authError} />;

  return (
    <div className="space-y-6">
      {justVerified ? <p role="status" className="border border-line bg-canvas p-3 text-xs text-muted">Email verified. You can sign in now.</p> : null}
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email"><Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@studio.com" /></Field>
        <Field label="Password"><Input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 10 characters" /></Field>
        {error ? <p role="alert" className="text-sm text-signal-text">{error}</p> : null}
        <Button type="submit" variant="signal" size="lg" className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
      {errorCode === "EMAIL_NOT_VERIFIED" ? (
        <div className="border-t border-line pt-5">
          <p className="eyebrow mb-3">Need a new link?</p>
          <ResendVerificationForm initialEmail={email} compact />
        </div>
      ) : null}
      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3"><span className="rule flex-1" /><span className="eyebrow">or</span><span className="rule flex-1" /></div>
          <Button variant="secondary" size="lg" className="w-full" onClick={() => signIn("google", { callbackUrl })}>Continue with Google</Button>
        </>
      ) : null}
      <div className="flex justify-between text-xs text-muted">
        <Link href="/auth/reset-password" className="hover:text-signal-text">Forgot password?</Link>
        <Link href="/auth/signup" className="hover:text-signal-text">Create an account</Link>
      </div>
    </div>
  );
}

export function ResendVerificationForm({ initialEmail = "", compact = false }: { initialEmail?: string; compact?: boolean }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null); setMessage(null);
    try {
      await apiFetch("/api/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) });
      setMessage("If that account needs verification, a new link is on its way.");
      toast.success("Verification email requested");
    } catch (caught) {
      setError(friendlyAuthError(caught, "The verification email could not be sent"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={compact ? "space-y-3" : "space-y-5"}>
      <Field label="Email">
        <Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@studio.com" />
      </Field>
      {message ? <p role="status" className="text-xs text-muted">{message}</p> : null}
      {error ? <p role="alert" className="text-sm text-signal-text">{error}</p> : null}
      <Button type="submit" variant={compact ? "secondary" : "signal"} size={compact ? "md" : "lg"} className="w-full" disabled={busy}>
        {busy ? "Sending…" : "Resend verification email"}
      </Button>
    </form>
  );
}

export function SignUpForm() {
  const [form, setForm] = useState({ name: "", email: "", username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null);
    try {
      await apiFetch("/api/auth/signup", { method: "POST", body: JSON.stringify(form) });
      setDone(true);
    } catch (err) { setError(friendlyAuthError(err, "Could not create account")); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="space-y-4">
        <h2 className="font-display text-3xl">Check your inbox</h2>
        <p className="text-sm leading-relaxed text-muted">We sent a verification link to <strong>{form.email}</strong>. Follow it to activate your account, then sign in.</p>
        <Button href="/auth/signin" variant="secondary">Go to sign in</Button>
        <div className="border-t border-line pt-5">
          <p className="eyebrow mb-3">Didn&apos;t receive it?</p>
          <ResendVerificationForm initialEmail={form.email} compact />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Name"><Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></Field>
      <Field label="Username"><Input required pattern="[a-zA-Z0-9_-]+" minLength={3} maxLength={30} value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="your-handle" /></Field>
      <Field label="Email"><Input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@studio.com" /></Field>
      <Field label="Password" hint="At least 10 characters"><Input required type="password" minLength={10} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
      {error ? <p role="alert" className="text-sm text-signal-text">{error}</p> : null}
      <Button type="submit" variant="signal" size="lg" className="w-full" disabled={busy}>{busy ? "Creating…" : "Join VYN"}</Button>
      <p className="text-center text-xs text-muted">Already a member? <Link href="/auth/signin" className="hover:text-signal-text">Sign in</Link></p>
    </form>
  );
}

export function VerifyEmailForm({ initialToken }: { initialToken: string }) {
  const router = useRouter();
  const attempted = useRef(false);
  const [token, setToken] = useState(initialToken);
  const [busy, setBusy] = useState(Boolean(initialToken));
  const [message, setMessage] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  const verify = useCallback(async (rawToken: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token: rawToken }) });
      setVerified(true);
      toast.success("Email verified. You can sign in now.");
      router.refresh();
    } catch (caught) {
      setMessage(friendlyAuthError(caught, "Verification failed"));
    } finally {
      setBusy(false);
    }
  }, [router]);

  useEffect(() => {
    if (!initialToken || attempted.current) return;
    attempted.current = true;
    void verify(initialToken);
  }, [initialToken, verify]);

  if (verified) {
    return (
      <div className="space-y-4">
        <h2 className="font-display text-3xl">You&apos;re verified</h2>
        <p className="text-sm leading-relaxed text-muted">Your account is active. Sign in to continue building your visual library.</p>
        <Button href="/auth/signin?verified=1" variant="signal" size="lg" className="w-full">Go to sign in</Button>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => { event.preventDefault(); void verify(token); }} className="space-y-5">
      <Field label="Verification token" hint="The link from your email fills this in automatically.">
        <Input required value={token} onChange={(event) => setToken(event.target.value)} />
      </Field>
      {busy ? <p role="status" className="text-sm text-muted">Verifying your email…</p> : null}
      {message ? <p role="alert" className="text-sm text-signal-text">{message}</p> : null}
      <Button type="submit" variant="signal" size="lg" className="w-full" disabled={busy || !token.trim()}>{busy ? "Verifying…" : "Verify email"}</Button>
      <div className="border-t border-line pt-5">
        <p className="eyebrow mb-3">Link expired or lost?</p>
        <ResendVerificationForm compact />
      </div>
    </form>
  );
}

export function ResetPasswordForm({ initialToken }: { initialToken: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [token] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (token) {
        await apiFetch("/api/auth/reset-password/confirm", { method: "POST", body: JSON.stringify({ token, password }) });
        toast.success("Password updated");
        router.push("/auth/signin");
      } else {
        await apiFetch("/api/auth/reset-password/request", { method: "POST", body: JSON.stringify({ email }) });
        setMessage("If that account exists, a reset link is on its way.");
      }
    } catch (err) { setMessage(friendlyAuthError(err, "Could not complete request")); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {token ? <Field label="New password"><Input required type="password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} /></Field> : <Field label="Email"><Input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></Field>}
      {message ? <p role="status" className="text-sm text-muted">{message}</p> : null}
      <Button type="submit" variant="signal" size="lg" className="w-full" disabled={busy}>{busy ? "Sending…" : token ? "Set new password" : "Send reset link"}</Button>
    </form>
  );
}
