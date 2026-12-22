import { createClient } from "@supabase/supabase-js";

/**
 * Supabase Admin Client (Service Role — bypass RLS).
 * HANYA boleh dipakai di sisi server (Route Handler) untuk operasi sensitif:
 * 1. Membuat anon_profiles & users_identity saat onboarding.
 * 2. INSERT chat_messages setelah lolos Safety Pipeline (/api/chat/send).
 * 3. Mencatat crisis_escalations & matching antrean.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
