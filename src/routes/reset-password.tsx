import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { neonAuth } from "@/integrations/neon/client";

type PasswordResetOtpClient = {
  forgetPassword: {
    emailOtp(input: { email: string }): Promise<{
      data?: unknown;
      error?: { message?: string } | null;
    }>;
  };
  emailOtp: {
    resetPassword(input: {
      email: string;
      otp: string;
      password: string;
    }): Promise<{ data?: unknown; error?: { message?: string } | null }>;
  };
};

export const Route = createFileRoute("/reset-password")({
  validateSearch: (s: Record<string, unknown>): { email?: string; token?: string } => ({
    email: typeof s.email === "string" ? s.email : undefined,
    token: typeof s.token === "string" ? s.token : undefined,
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { email: initialEmail, token } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [resending, setResending] = useState(false);
  const [busy, setBusy] = useState(false);

  async function resendCode() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Saisissez d'abord votre adresse e-mail.");
      return;
    }

    setResending(true);
    setError("");
    try {
      const authWithPasswordResetOtp = neonAuth.auth as unknown as PasswordResetOtpClient;
      const result = await authWithPasswordResetOtp.forgetPassword.emailOtp({
        email: normalizedEmail,
      });
      if (result?.error) {
        throw new Error(result.error.message || "Impossible de renvoyer le code.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le renvoi du code a échoué.");
    } finally {
      setResending(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!token && !normalizedEmail) {
      setError("Saisissez l'adresse e-mail associée à votre compte.");
      return;
    }
    if (!token && !/^\d{6}$/.test(otp.trim())) {
      setError("Saisissez le code de vérification à 6 chiffres reçu par e-mail.");
      return;
    }

    setBusy(true);
    try {
      let result: { data?: unknown; error?: { message?: string } | null };
      if (token) {
        const legacyResult = await neonAuth.auth.resetPassword({
          newPassword: password,
          token,
        });
        result = legacyResult as typeof result;
      } else {
        const authWithPasswordResetOtp = neonAuth.auth as unknown as PasswordResetOtpClient;
        result = await authWithPasswordResetOtp.emailOtp.resetPassword({
          email: normalizedEmail,
          otp: otp.trim(),
          password,
        });
      }

      if (result?.error) {
        throw new Error(result.error.message || "Le code est invalide ou expiré.");
      }

      navigate({ to: "/login" });
    } catch (err) {
      console.error("[auth] Password reset failed", err);
      setError(
        err instanceof Error
          ? err.message
          : "La réinitialisation a échoué. Vérifiez le code et réessayez.",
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
          <h1 className="mt-3 text-xl font-bold">Nouveau mot de passe</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {token
              ? "Choisissez un nouveau mot de passe pour votre compte."
              : "Saisissez le code reçu par e-mail, puis choisissez votre nouveau mot de passe."}
          </p>
        </div>

        {!token && (
          <>
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Adresse e-mail</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border bg-background px-3"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Code reçu par e-mail</span>
              <input
                type="text"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="[0-9]{6}"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="mt-1 h-11 w-full rounded-lg border bg-background px-3 tracking-[0.35em]"
              />
            </label>
            <div className="text-right">
              <button
                type="button"
                onClick={resendCode}
                disabled={resending || !email.trim()}
                className="text-xs text-primary hover:underline disabled:opacity-50"
              >
                {resending ? "Renvoi en cours…" : "Renvoyer le code"}
              </button>
            </div>
          </>
        )}

        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Nouveau mot de passe</span>
          <input
            type="password"
            required
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 h-11 w-full rounded-lg border bg-background px-3"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Confirmer le mot de passe</span>
          <input
            type="password"
            required
            autoComplete="new-password"
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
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
          disabled={busy || (!token && (!email.trim() || otp.length !== 6))}
          className="h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy ? "Mise à jour…" : "Enregistrer le mot de passe"}
        </button>

        <p className="text-center text-xs">
          <Link to="/forgot-password" className="text-primary hover:underline">
            Recommencer la récupération
          </Link>
        </p>
      </form>
    </main>
  );
}
