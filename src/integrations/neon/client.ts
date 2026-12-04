import { createClient } from "@neon/neon-js/supabase";
import { createClient as createBetterAuthClient, type VanillaBetterAuthClient } from "@neon/neon-js";

const authUrl =
  (import.meta.env.VITE_NEON_AUTH_URL_DEV as string | undefined) ??
  (import.meta.env.VITE_NEON_AUTH_URL as string | undefined);
const dataApiUrl =
  (import.meta.env.VITE_NEON_DATA_API_URL_DEV as string | undefined) ??
  (import.meta.env.VITE_NEON_DATA_API_URL as string | undefined);

if (!authUrl || !dataApiUrl) {
  throw new Error("Neon Auth/Data API configuration is missing.");
}

// Supabase-compatible auth adapter preserves existing AcreMap session calls.
export const supabase = createClient({
  auth: { url: authUrl },
  dataApi: { url: dataApiUrl },
});

// Better Auth client remains available for native Neon Auth operations.
const neonClient = createBetterAuthClient({
  auth: { url: authUrl },
  dataApi: { url: dataApiUrl },
});

// Neon Auth's vanilla adapter includes the admin plugin at runtime; preserve
// the SDK's full plugin type so admin-only server functions remain type-safe.
export const neonAuth = Object.assign(neonClient, {
  auth: neonClient.auth as VanillaBetterAuthClient,
});
