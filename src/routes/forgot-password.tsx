import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { neonAuth } from "@/integrations/neon/client";

export const Route = createFileRoute("/forgot-password")({ component: ForgotPasswordPage });

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await neonAuth.auth.requestPasswordReset({
        email: email.trim(),
        redirectTo: "https://acremap.agricapital.ci/reset-password",
      });
      if (result?.error) throw new Error(result.error.message || "La demande n'a pas abouti.");
      setMessage("Si cette adresse correspond à un compte, un lien de réinitialisation vient d'être envoyé. Consultez votre boîte de réception et vos courriers indésirables.");
    } catch (e) {
      setError((e as Error).message || "Impossible d'envoyer le lien. Réessayez plus tard.");
    } finally { setBusy(false); }
  }

  return <main className="min-h-screen flex items-center justify-center bg-background p-6">
    <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-xl border bg-card p-6">
      <div className="text-center"><Logo className="mx-auto h-16 w-16" /><h1 className="mt-3 text-xl font-bold">Récupérer l'accès</h1>
        <p className="mt-1 text-sm text-muted-foreground">Saisissez l'adresse e-mail associée à votre compte AcreMap.</p></div>
      <label className="block"><span className="text-xs font-medium text-muted-foreground">Adresse e-mail</span>
        <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 h-11 w-full rounded-lg border bg-background px-3" /></label>
      {error && <p role="alert" className="rounded bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="rounded bg-muted p-3 text-sm">{message}</p>}
      <button disabled={busy} className="h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Envoi en cours…" : "Envoyer le lien"}</button>
      <p className="text-center text-xs"><Link to="/login" className="text-primary hover:underline">Retour à la connexion</Link></p>
    </form>
  </main>;
}
