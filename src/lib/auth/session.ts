import { cookies } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export const DEMO_SESSION_COOKIE = "peercare_demo_session";
export const DEFAULT_PILOT_INSTITUTION_ID =
  "11111111-1111-1111-1111-111111111111";

export interface ActiveUserContext {
  mode: "supabase" | "demo";
  user_id: string;
  anon_id: string;
  alias_name: string;
  role: UserRole;
  institution_id: string;
  email_domain: string;
  faculty_code: string;
  is_available?: boolean;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("YOUR_PROJECT_REF")
  );
}

/**
 * Mengambil konteks pengguna aktif (hanya mengekspos profil anonim & peran, bukan email asli).
 * Mendukung Supabase Auth (produksi) dan cookie demo (uji lokal/demo P2MW).
 */
export async function getActiveUserContext(): Promise<ActiveUserContext | null> {
  // 1. Cek Supabase Auth jika env sudah diisi
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const admin = createSupabaseAdminClient();
        if (admin) {
          const { data: identity } = await admin
            .from("users_identity")
            .select("institution_id, email_domain, faculty_code, role, anon_hash")
            .eq("id", user.id)
            .single();

          if (identity) {
            const { data: anon } = await admin
              .from("anon_profiles")
              .select("anon_id, alias_name, is_available")
              .eq("anon_hash", identity.anon_hash)
              .single();

            if (anon) {
              return {
                mode: "supabase",
                user_id: user.id,
                anon_id: anon.anon_id,
                alias_name: anon.alias_name,
                role: identity.role as UserRole,
                institution_id: identity.institution_id,
                email_domain: identity.email_domain,
                faculty_code: identity.faculty_code || "UMUM",
                is_available: anon.is_available,
              };
            }
          }
        }
      }
    } catch {
      // Lanjut fallback ke demo cookie jika ada
    }
  }

  // 2. Fallback ke cookie demo lokal
  const cookieStore = await cookies();
  const raw = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf-8");
    const parsed = JSON.parse(decoded) as ActiveUserContext;
    if (parsed && parsed.anon_id && parsed.role) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
