export function readAuthConfig(env: Record<string, string | undefined>) {
  const url = env.VITE_SUPABASE_URL?.trim() ?? '';
  const publicKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  const allowedId = env.VITE_ALLOWED_USER_ID?.trim().toLowerCase() ?? '';

  const fields = [
    ['VITE_SUPABASE_URL', url, /^https:\/\/[a-z0-9.-]+$/i],
    ['VITE_SUPABASE_PUBLISHABLE_KEY', publicKey, /^sb_publishable_[A-Za-z0-9_-]+$/],
    ['VITE_ALLOWED_USER_ID', allowedId, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/],
  ] as const;

  const missing = fields.filter(([, value]) => !value).map(([name]) => name);
  const invalid = fields.filter(([, value, pattern]) => value && !pattern.test(value)).map(([name]) => name);
  const config = missing.length || invalid.length ? null : { url, publicKey, allowedId };
  return { config, missing, invalid };
}
