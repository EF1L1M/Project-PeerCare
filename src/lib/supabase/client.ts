import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase Client untuk sisi Browser ("use client" components).
 * Dipakai untuk Auth di halaman login & subscribe Supabase Realtime di ruang chat.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY wajib diisi di .env.local"
    );
  }

  return createBrowserClient(url, anonKey);
}
