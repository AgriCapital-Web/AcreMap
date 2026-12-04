import { createClient } from "@neon/neon-js/supabase";
import { createClient as createBetterAuthClient } from "@neon/neon-js";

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
export const neonAuth = createBetterAuthClient({
  auth: { url: authUrl },
  dataApi: { url: dataApiUrl },
});
