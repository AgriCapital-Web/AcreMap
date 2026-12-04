/**
 * Restrict outbound CRM webhooks to HTTPS Supabase Edge Functions.
 * This prevents an administrator-controlled URL from turning the webhook
 * sender into an SSRF proxy for private or cloud-metadata endpoints.
 */
export function parseCrmWebhookUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("L'URL du webhook CRM n'est pas valide.");
  }

  const hostname = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !hostname.endsWith(".supabase.co") ||
    !url.pathname.startsWith("/functions/v1/") ||
    url.hash
  ) {
    throw new Error(
      "Le webhook CRM doit être une Edge Function Supabase en HTTPS."
    );
  }

  return url;
}
