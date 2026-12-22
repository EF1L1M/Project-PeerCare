import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAnonHash, generatePseudoAlias } from "@/lib/crypto";
import {
  DEFAULT_PILOT_INSTITUTION_ID,
  DEMO_SESSION_COOKIE,
  isSupabaseConfigured,
  type ActiveUserContext,
} from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_ACCESS_CODES = new Set(["PILOT-P2MW-2026", "FKM-2026", "PSI-2026"]);

const verifySchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").optional(),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").optional(),
  access_code: z.string().trim().max(50).optional(),
  faculty_code: z.string().trim().min(2).max(50).default("PSIKOLOGI"),
  role: z.enum(["SEEKER", "PEER", "SUPERVISOR", "ADMIN"]).default("SEEKER"),
  demo_mode: z.boolean().optional(),
});

function isCampusEmail(email: string): { valid: boolean; domain: string } {
  const parts = email.toLowerCase().split("@");
  const domain = parts[1] || "";
  const valid = domain.endsWith(".ac.id") || domain.endsWith(".edu");
  return { valid, domain };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data verifikasi institusi tidak valid.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, password, access_code, faculty_code, role, demo_mode } =
      parsed.data;

    // Validasi domain kampus (.ac.id / .edu) ATAU kode akses fakultas
    let emailDomain = "kampus.ac.id";
    if (!demo_mode) {
      const hasValidCode = Boolean(
        access_code && ALLOWED_ACCESS_CODES.has(access_code.toUpperCase())
      );

      if (email) {
        const check = isCampusEmail(email);
        emailDomain = check.domain || "kampus.ac.id";
        if (!check.valid && !hasValidCode) {
          return NextResponse.json(
            {
              error:
                "Gunakan email institusi (.ac.id / .edu) atau masukkan kode akses fakultas yang valid (contoh: PILOT-P2MW-2026).",
            },
            { status: 403 }
          );
        }
      } else if (!hasValidCode) {
        return NextResponse.json(
          {
            error:
              "Wajib mengisi email kampus (.ac.id) atau kode akses institusi.",
          },
          { status: 400 }
        );
      }
    }

    // Jalur Produksi: Supabase Auth + pemisahan users_identity & anon_profiles
    if (isSupabaseConfigured() && !demo_mode && email && password) {
      const supabase = await createSupabaseServerClient();
      const admin = createSupabaseAdminClient();

      if (admin) {
        // Coba sign-in dulu; jika belum terdaftar, lakukan sign-up
        let authUserId: string | null = null;
        const signInRes = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInRes.data.user) {
          authUserId = signInRes.data.user.id;
        } else {
          const signUpRes = await supabase.auth.signUp({ email, password });
          if (signUpRes.error || !signUpRes.data.user) {
            return NextResponse.json(
              {
                error:
                  signUpRes.error?.message ||
                  "Gagal memverifikasi akun di Supabase Auth.",
              },
              { status: 400 }
            );
          }
          authUserId = signUpRes.data.user.id;
        }

        // Cek apakah sudah punya users_identity + anon_profiles
        const { data: existingIdentity } = await admin
          .from("users_identity")
          .select("institution_id, email_domain, faculty_code, role, anon_hash")
          .eq("id", authUserId)
          .single();

        let aliasName = generatePseudoAlias();
        let anonId = crypto.randomUUID();
        let effectiveRole = role;
        let institutionId = DEFAULT_PILOT_INSTITUTION_ID;

        if (existingIdentity) {
          effectiveRole = existingIdentity.role;
          institutionId = existingIdentity.institution_id;
          const { data: existingAnon } = await admin
            .from("anon_profiles")
            .select("anon_id, alias_name")
            .eq("anon_hash", existingIdentity.anon_hash)
            .single();

          if (existingAnon) {
            anonId = existingAnon.anon_id;
            aliasName = existingAnon.alias_name;
          }
        } else {
          // Cari institusi berdasarkan domain, fallback ke default pilot
          const { data: inst } = await admin
            .from("institutions")
            .select("id")
            .eq("email_domain", emailDomain)
            .single();

          if (inst?.id) {
            institutionId = inst.id;
          }

          const anonHash = generateAnonHash(authUserId);
          await admin.from("users_identity").insert({
            id: authUserId,
            institution_id: institutionId,
            email_domain: emailDomain,
            faculty_code,
            role: effectiveRole,
            anon_hash: anonHash,
            consent_accepted_at: new Date().toISOString(),
          });

          const { data: createdAnon } = await admin
            .from("anon_profiles")
            .insert({
              anon_hash: anonHash,
              alias_name: aliasName,
              institution_id: institutionId,
              faculty_code,
              is_available: effectiveRole === "PEER",
            })
            .select("anon_id, alias_name")
            .single();

          if (createdAnon) {
            anonId = createdAnon.anon_id;
            aliasName = createdAnon.alias_name;
          }
        }

        return NextResponse.json({
          mode: "supabase",
          anon_id: anonId,
          alias_name: aliasName,
          role: effectiveRole,
          faculty_code,
          email_domain: emailDomain,
        });
      }
    }

    // Jalur Demo / Prototype Lokal (tanpa memerlukan Supabase Auth aktif)
    const demoUserId = crypto.randomUUID();
    const anonId = crypto.randomUUID();
    const aliasName =
      role === "PEER"
        ? `Konselor${generatePseudoAlias()}`
        : role === "SUPERVISOR"
          ? "PsikologKampus01"
          : role === "ADMIN"
            ? "AdminKemahasiswaan"
            : generatePseudoAlias();

    const sessionPayload: ActiveUserContext = {
      mode: "demo",
      user_id: demoUserId,
      anon_id: anonId,
      alias_name: aliasName,
      role,
      institution_id: DEFAULT_PILOT_INSTITUTION_ID,
      email_domain: emailDomain,
      faculty_code,
      is_available: role === "PEER",
    };

    const encoded = Buffer.from(JSON.stringify(sessionPayload), "utf-8").toString(
      "base64url"
    );

    const response = NextResponse.json(sessionPayload, { status: 200 });
    response.cookies.set(DEMO_SESSION_COOKIE, encoded, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 jam
    });

    return response;
  } catch (error) {
    console.error("[/api/auth/verify-institution] error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memverifikasi institusi." },
      { status: 500 }
    );
  }
}
