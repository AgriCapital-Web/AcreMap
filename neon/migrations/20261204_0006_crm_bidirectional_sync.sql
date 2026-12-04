-- Bidirectional CRM parcel synchronization metadata.
BEGIN;
ALTER TABLE public.parcelles ADD COLUMN IF NOT EXISTS source_system text;
ALTER TABLE public.parcelles ADD COLUMN IF NOT EXISTS source_updated_at timestamptz;
ALTER TABLE public.parcelles ADD COLUMN IF NOT EXISTS source_payload jsonb;
CREATE INDEX IF NOT EXISTS idx_parcelles_source_updated_at ON public.parcelles(source_system, source_updated_at DESC);
INSERT INTO public.acremap_schema_migrations(version, applied_by)
VALUES ('20261204_crm_bidirectional_parcels', 'github_migration')
ON CONFLICT (version) DO NOTHING;
COMMIT;
