import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { neonAuth } from "@/integrations/neon/client";

type EmailOtpClient = {
  emailOtp: {
    sendVerificationOtp(input: {
      email: string;
      type: "forget-password";
    }): Promise<{ data?: unknown; error?: { message?: string } | null }>;
  };
};

export const Route = createFileRoute("/forgot-password")({ component: ForgotPasswordPage });

function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setBusy(true);
    setError("");
    try {
      const authWithEmailOtp = neonAuth.auth as unknown as EmailOtpClient;
      const result = await authWithEmailOtp.emailOtp.sendVerificationOtp({
        email: normalizedEmail,
        type: "forget-password",
      });
      if (result?.error) {
        throw new Error(result.error.message || "La demande n'a pas abouti.");
      }

      navigate({
        to: "/reset-password",
        search: { email: normalizedEmail },
      });
    } catch (err) {
      console.error("[auth] Password reset OTP request failed", err);
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'envoyer le code. Vérifiez l'adresse et réessayez.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-xl border bg-card p-6">
        <div className="text-center">
          <Logo className="mx-auto h-16 w-16" />
          <h1 className="mt-3 text-xl font-bold">Récupérer l'accès</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Saisissez l'adresse e-mail associée à votre compte AcreMap. Nous vous enverrons un code de vérification.
          </p>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Adresse e-mail</span>
          <input
            type="email"
            required
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-11 w-full rounded-lg border bg-background px-3"
          />
        </label>

        {error && (
          <p role="alert" className="rounded bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !email.trim()}
          className="h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy ? "Envoi du code…" : "Envoyer le code"}
        </button>

        <p className="text-center text-xs">
          <Link to="/login" className="text-primary hover:underline">
            Retour à la connexion
          </Link>
        </p>
      </form>
    </main>
  );
}
