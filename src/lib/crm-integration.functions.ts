import { createHmac } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { requireNeonAuth } from "@/integrations/neon/auth-middleware";
import { getNeonSql } from "@/integrations/neon/db.server";
import { parseCrmWebhookUrl } from "@/lib/crm-webhook-url";

type WebhookLot = {
  id: string; plan_id: string; parcelle_id: string; measurement_id: string; code: string;
  polygon: unknown[]; area_m2: number; target_area_m2: number; part: string; kind: string;
  label?: string | null; assignee_owner_id?: string | null; assignee_name?: string | null;
  assignee_contact?: string | null; assignee_account?: string | null;
};
function integrationEnv(name: string) {
  return process.env.VERCEL_ENV === "production"
    ? process.env[name]
    : process.env[`${name}_DEV`] ?? process.env[name];
}

export const publishMorcellementToCrm = createServerFn({ method: "POST" })
  .middleware([requireNeonAuth])
  .inputValidator((input: { plan: { id: string; parcelle_id: string; measurement_id: string; reference: string; status: string; updated_at: string; owner_id?: string | null }; lots: WebhookLot[] }) => {
    if (!input?.plan?.id || !input.plan.parcelle_id || !Array.isArray(input.lots) || input.lots.length > 2000) throw new Error("Payload de morcellement invalide.");
    for (const lot of input.lots) {
      if (!lot.code || !Number.isFinite(lot.area_m2) || lot.area_m2 < 0 || !Array.isArray(lot.polygon)) throw new Error("Un lot contient des données invalides.");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const sql = getNeonSql();
    const [config] = await sql`SELECT webhook_url, enabled FROM public.crm_integration_config WHERE id = 1`;
    const [storedSecret] = await sql`SELECT secret FROM public.crm_integration_secrets WHERE id = 'webhook_hmac'`;
    const endpoint = (config?.webhook_url ?? integrationEnv("CRM_WEBHOOK_URL"))?.trim();
    const secret = storedSecret?.secret ?? integrationEnv("CRM_WEBHOOK_SECRET");
    const enabled = config ? config.enabled === true : integrationEnv("CRM_INTEGRATION_ENABLED") === "true";
    if (!enabled) return { sent: false, configured: Boolean(endpoint && secret), disabled: true };
    if (!endpoint || !secret) return { sent: false, configured: false };
    const url = parseCrmWebhookUrl(endpoint);
    const assignedOwnerIds = [...new Set(data.lots.map((lot) => lot.assignee_owner_id).filter((id): id is string => Boolean(id)))];
    const ownerId = data.plan.owner_id ?? (assignedOwnerIds.length === 1 ? assignedOwnerIds[0] : null);
    const environment = process.env.VERCEL_ENV === "production" ? "production" : "development";
    const payload = JSON.stringify({ event: "morcellement.published", event_id: data.plan.id + ":" + data.plan.updated_at, occurred_at: new Date().toISOString(), owner_id: ownerId, plan: { ...data.plan, owner_id: ownerId }, lots: data.lots });
    const signature = createHmac("sha256", secret).update(payload).digest("hex");
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: { "content-type": "application/json", "x-acremap-signature": "sha256=" + signature, "x-acremap-environment": environment },
      body: payload, signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Le webhook CRM a répondu avec le statut " + response.status + ".");
    return { sent: true, configured: true };
  });


export const publishParcelleToCrm = createServerFn({ method: "POST" })
  .middleware([requireNeonAuth])
  .inputValidator((input: { parcelleId: string }) => {
    if (!input?.parcelleId || !/^[0-9a-f-]{36}$/i.test(input.parcelleId)) throw new Error("Parcelle invalide.");
    return { parcelleId: input.parcelleId };
  })
  .handler(async ({ data }) => {
    const sql = getNeonSql();
    const [config] = await sql`SELECT webhook_url, enabled FROM public.crm_integration_config WHERE id = 1`;
    const [storedSecret] = await sql`SELECT secret FROM public.crm_integration_secrets WHERE id = 'webhook_hmac'`;
    const endpoint = (config?.webhook_url ?? integrationEnv("CRM_WEBHOOK_URL"))?.trim();
    const secret = storedSecret?.secret ?? integrationEnv("CRM_WEBHOOK_SECRET");
    const enabled = config ? config.enabled === true : integrationEnv("CRM_INTEGRATION_ENABLED") === "true";
    if (!enabled) return { sent: false, disabled: true };
    if (!endpoint || !secret) throw new Error("La connexion CRM n'est pas configurée.");
    const [parcelle] = await sql`
      SELECT id, code, name, owner_name, owner_phone, domaine_id, convention_date, declared_area,
             convention_status, notes, source_payload, created_at, updated_at
      FROM public.parcelles WHERE id = ${data.parcelleId}::uuid
    `;
    if (!parcelle) throw new Error("Parcelle introuvable dans AcreMap.");
    const url = parseCrmWebhookUrl(endpoint);
    const payload = JSON.stringify({
      event: "parcelle.upsert",
      event_id: String(parcelle.id) + ":" + String(parcelle.updated_at),
      occurred_at: new Date().toISOString(),
      parcelle,
    });
    const signature = createHmac("sha256", secret).update(payload).digest("hex");
    const environment = process.env.VERCEL_ENV === "production" ? "production" : "development";
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: { "content-type": "application/json", "x-acremap-signature": "sha256=" + signature, "x-acremap-environment": environment },
      body: payload,
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Le webhook CRM a répondu avec le statut " + response.status + ".");
    return { sent: true };
  });
