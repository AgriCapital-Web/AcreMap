import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { neonAuth } from "@/integrations/neon/client";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (s: Record<string, unknown>): { token?: string } => ({ token: typeof s.token === "string" ? s.token : undefined }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!token) { setError("Le lien est incomplet. Demandez un nouveau lien de réinitialisation."); return; }
    if (password.length < 8) { setError("Le mot de passe doit contenir au moins 8 caractères."); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne correspondent pas."); return; }
    setBusy(true);
    try {
      const result = await neonAuth.auth.resetPassword({ newPassword: password, token });
      if (result?.error) throw new Error(result.error.message || "Le lien est invalide ou expiré.");
      navigate({ to: "/login" });
    } catch (e) { setError((e as Error).message || "La réinitialisation a échoué."); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen flex items-center justify-center bg-background p-6">
    <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-xl border bg-card p-6">
      <div className="text-center"><Logo className="mx-auto h-16 w-16" /><h1 className="mt-3 text-xl font-bold">Nouveau mot de passe</h1>
        <p className="mt-1 text-sm text-muted-foreground">Choisissez un mot de passe personnel d'au moins 8 caractères.</p></div>
      <label className="block"><span className="text-xs font-medium text-muted-foreground">Nouveau mot de passe</span>
        <input type="password" required autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 h-11 w-full rounded-lg border bg-background px-3" /></label>
      <label className="block"><span className="text-xs font-medium text-muted-foreground">Confirmer le mot de passe</span>
        <input type="password" required autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="mt-1 h-11 w-full rounded-lg border bg-background px-3" /></label>
      {error && <p role="alert" className="rounded bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <button disabled={busy || !token} className="h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Mise à jour…" : "Enregistrer le mot de passe"}</button>
      <p className="text-center text-xs"><Link to="/forgot-password" className="text-primary hover:underline">Demander un nouveau lien</Link></p>
    </form>
  </main>;
}
