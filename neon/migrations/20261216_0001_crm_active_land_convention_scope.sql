-- Keep historical CRM imports for audit, but hide records outside an active land convention.
BEGIN;
UPDATE public.parcelles
SET archived_at = COALESCE(archived_at, now()),
    updated_at = now()
WHERE source_system = 'crm'
  AND NOT (
    NULLIF(source_payload->>'proprietaire_id', '') IS NOT NULL
    AND NULLIF(source_payload->>'convention_id', '') IS NOT NULL
    AND source_payload->>'convention_status' = 'active'
  );
CREATE INDEX IF NOT EXISTS idx_parcelles_crm_active_convention
  ON public.parcelles (source_system, archived_at, source_updated_at DESC);
INSERT INTO public.acremap_schema_migrations(version, applied_by)
VALUES ('20261216_crm_active_land_convention_scope', 'github_migration')
ON CONFLICT (version) DO NOTHING;
COMMIT;
