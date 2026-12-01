import { createClient } from '@supabase/supabase-js';
import { readAuthConfig } from './config';

const { config } = readAuthConfig({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  VITE_ALLOWED_USER_ID: import.meta.env.VITE_ALLOWED_USER_ID,
});

export const client = config ? createClient(config.url, config.publicKey, {
  auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
}) : null;
export const allowedId = config?.allowedId;
