import { createFileRoute } from "@tanstack/react-router";
import { createHash } from "node:crypto";
import { getNeonSql } from "@/integrations/neon/db.server";

export const Route = createFileRoute("/api/v1/integration")({
  server: { handlers: {
    GET: async ({ request }) => {
      if (!(await authenticate(request))) return json({ error: "unauthorized" }, 401);
      const sql = getNeonSql();
      const resource = new URL(request.url).searchParams.get("resource") ?? "health";
      try {
        if (resource === "health") {
          const [row] = await sql`SELECT current_database() AS database_name, now() AS checked_at`;
          return json({ ok: true, service: "AcreMap CRM API", version: "v1", database: row.database_name, checked_at: row.checked_at });
        }
        if (resource === "owners") {
          const data = await sql`SELECT id, full_name, phone, account_code, active, source_updated_at FROM public.crm_landowners ORDER BY full_name`;
          return json({ data });
        }
        if (resource === "plans") {
          const plans = await sql`SELECT id, parcelle_id, measurement_id, reference, config, score, target_m2, total_m2, conforme, status, created_at, updated_at FROM public.morcellement_plans ORDER BY updated_at DESC LIMIT 500`;
          const ids = plans.map((item: any) => item.id);
          const lots = ids.length
            ? await sql`SELECT id, plan_id, parcelle_id, measurement_id, code, polygon, area_m2, target_area_m2, part, kind, label, assignee_name, assignee_owner_id, assignee_contact, assignee_account, is_reserve FROM public.lots WHERE plan_id = ANY(${ids}::uuid[])`
            : [];
          return json({ data: plans.map((plan: any) => ({ ...plan, lots: lots.filter((lot: any) => lot.plan_id === plan.id) })) });
        }
        return json({ error: "unknown_resource" }, 400);
      } catch {
        return json({ error: resource === "owners" ? "owners_unavailable" : resource === "plans" ? "plans_unavailable" : "database_unavailable" }, 503);
      }
    },
    POST: async ({ request }) => {
      if (!(await authenticate(request))) return json({ error: "unauthorized" }, 401);
      let body: any;
      try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
      if (body?.event === "parcels.sync") {
        if (!Array.isArray(body.parcels) || body.parcels.length > 5000) return json({ error: "invalid_payload" }, 400);
        // Defense in depth: only CRM records explicitly linked to an active
        // land convention and its landowner may enter AcreMap.
        const eligibleParcels = body.parcels.filter((parcel: any) => {
          const source = parcel?.source_payload && typeof parcel.source_payload === "object" ? parcel.source_payload : {};
          return typeof parcel?.id === "string" && Boolean(source.proprietaire_id)
            && Boolean(source.convention_id) && source.convention_status === "active";
        });
        const excluded = body.parcels.length - eligibleParcels.length;
        try {
        const rows = eligibleParcels.map((parcel: any) => {
          if (!parcel || typeof parcel.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(parcel.id.trim())) throw new Error("parcel_requires_uuid");
          const id = parcel.id.trim();
          const updatedAt = typeof parcel.source_updated_at === "string" ? parcel.source_updated_at : typeof parcel.updated_at === "string" ? parcel.updated_at : new Date().toISOString();
          return {
            id,
            code: typeof parcel.code === "string" && parcel.code.trim() ? parcel.code.trim().slice(0, 120) : "CRM-" + id.slice(0, 8),
            name: typeof parcel.name === "string" ? parcel.name.slice(0, 240) : null,
            owner_name: typeof parcel.owner_name === "string" && parcel.owner_name.trim() ? parcel.owner_name.trim().slice(0, 240) : "À compléter",
            owner_phone: typeof parcel.owner_phone === "string" ? parcel.owner_phone.slice(0, 60) : null,
            convention_date: typeof parcel.convention_date === "string" ? parcel.convention_date : null,
            convention_status: "ACTIVE",
            declared_area: Number.isFinite(Number(parcel.declared_area)) ? Number(parcel.declared_area) : null,
            notes: typeof parcel.notes === "string" ? parcel.notes : null,
            source_updated_at: updatedAt,
            source_payload: parcel.source_payload && typeof parcel.source_payload === "object" ? parcel.source_payload : parcel,
            created_at: typeof parcel.created_at === "string" ? parcel.created_at : updatedAt,
          };
        });
          if (rows.length === 0) {
            return json({ ok: true, received: 0, excluded, synced_at: new Date().toISOString() });
          }
          const sql = getNeonSql();
          const [sp] = await sql`INSERT INTO public.sps (code, name, district, region, departement, notes)
            VALUES ('SP-CRM-TO-COMPLETE', 'À compléter', 'À compléter', 'À compléter', 'À compléter',
              'Référentiel provisoire pour les parcelles synchronisées du CRM; compléter le rattachement administratif.')
            ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name RETURNING id`;
          const [domain] = await sql`INSERT INTO public.domaines (code, name, sp_id, description, notes)
            VALUES ('DOM-CRM-TO-COMPLETE', 'Domaine à compléter', ${sp.id},
              'Domaine provisoire des parcelles synchronisées depuis le CRM',
              'Remplacer ce rattachement lorsque les domaines réels seront renseignés.')
            ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name RETURNING id`;
          await sql`
            INSERT INTO public.parcelles
              (id, code, name, owner_name, owner_phone, domaine_id, convention_date, declared_area,
               convention_status, notes, created_at, updated_at, source_system, source_updated_at, source_payload)
            SELECT x.id::uuid, x.code, x.name, x.owner_name, x.owner_phone, ${domain.id}::uuid,
                   x.convention_date::timestamptz, x.declared_area, x.convention_status, x.notes,
                   x.created_at::timestamptz, x.source_updated_at::timestamptz,
                   'crm', x.source_updated_at::timestamptz, x.source_payload
            FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
              id text, code text, name text, owner_name text, owner_phone text, convention_date text,
              declared_area numeric, notes text, source_updated_at text, source_payload jsonb, created_at text,
              convention_status text
            )
            ON CONFLICT (id) DO UPDATE SET
              code = EXCLUDED.code, name = EXCLUDED.name, owner_name = EXCLUDED.owner_name,
              owner_phone = EXCLUDED.owner_phone, domaine_id = EXCLUDED.domaine_id,
              convention_date = EXCLUDED.convention_date, declared_area = EXCLUDED.declared_area,
              notes = EXCLUDED.notes, convention_status = EXCLUDED.convention_status, source_system = 'crm',
              source_updated_at = EXCLUDED.source_updated_at, source_payload = EXCLUDED.source_payload
            WHERE EXCLUDED.source_updated_at >= public.parcelles.updated_at
          `;
          return json({ ok: true, received: rows.length, excluded, synced_at: new Date().toISOString() });
        } catch {
          return json({ error: "parcels_sync_failed" }, 503);
        }
      }
      if (body?.event !== "owners.sync" || !Array.isArray(body.owners) || body.owners.length > 5000) return json({ error: "invalid_payload" }, 400);
      const rows = [];
      for (const owner of body.owners) {
        if (!owner || typeof owner.id !== "string" || !owner.id.trim() || typeof owner.full_name !== "string" || !owner.full_name.trim()) return json({ error: "owner_requires_id_and_full_name" }, 400);
        rows.push({
          id: owner.id.trim().slice(0, 128),
          full_name: owner.full_name.trim().slice(0, 240),
          phone: typeof owner.phone === "string" ? owner.phone.slice(0, 60) : null,
          account_code: typeof owner.account_code === "string" ? owner.account_code.slice(0, 120) : null,
          active: owner.active !== false,
          source_updated_at: typeof owner.updated_at === "string" ? owner.updated_at : new Date().toISOString(),
        });
      }
      try {
        const sql = getNeonSql();
        await sql`
          INSERT INTO public.crm_landowners (id, full_name, phone, account_code, active, source_updated_at)
          SELECT id, full_name, phone, account_code, active, source_updated_at
          FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
            id text, full_name text, phone text, account_code text, active boolean, source_updated_at timestamptz
          )
          ON CONFLICT (id) DO UPDATE SET
            full_name = EXCLUDED.full_name,
            phone = EXCLUDED.phone,
            account_code = EXCLUDED.account_code,
            active = EXCLUDED.active,
            source_updated_at = EXCLUDED.source_updated_at,
            updated_at = now()
        `;
        return json({ ok: true, received: rows.length, synced_at: new Date().toISOString() });
      } catch {
        return json({ error: "owners_sync_failed" }, 503);
      }
    },
  } },
});

async function authenticate(request: Request): Promise<boolean> {
  const authHeader = request.headers.get("authorization") ?? "";
  const provided = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!provided) return false;
  const providedHash = createHash("sha256").update(provided).digest();
  try {
    const sql = getNeonSql();
    const rows = await sql`SELECT id FROM public.crm_api_keys WHERE key_hash = ${providedHash.toString("hex")} AND revoked_at IS NULL LIMIT 1`;
    return rows.length > 0;
  } catch {
    return false;
  }
}
function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
