import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_PILOT_INSTITUTION_ID,
  getActiveUserContext,
  isSupabaseConfigured,
} from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const optInSchema = z.object({
  session_id: z.string().uuid().nullable().optional(),
  trigger_source: z
    .enum(["AI_TRIAGE", "PEER_MANUAL", "SEEKER_SELF"])
    .default("AI_TRIAGE"),
  opt_in_contact: z
    .string()
    .trim()
    .min(8, "Masukkan nomor WhatsApp/telepon yang valid (minimal 8 digit).")
    .max(100),
});

const patchStatusSchema = z.object({
  id: z.string().min(3),
  status: z.enum(["OPEN", "HANDLED"]),
});

/**
 * POST /api/crisis/opt-in
 * Menyimpan kontak sukarela pengguna untuk dihubungi psikolog kampus (Supervisor).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = optInSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Nomor kontak tidak valid.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { session_id, trigger_source, opt_in_contact } = parsed.data;
    const user = await getActiveUserContext();
    const institutionId = user?.institution_id || DEFAULT_PILOT_INSTITUTION_ID;

    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      if (admin) {
        const { data, error } = await admin
          .from("crisis_escalations")
          .insert({
            session_id: session_id || null,
            institution_id: institutionId,
            trigger_source,
            opt_in_contact,
            status: "OPEN",
          })
          .select("id, status, created_at")
          .single();

        if (error) {
          return NextResponse.json(
            { error: "Gagal mencatat permintaan kontak psikolog." },
            { status: 500 }
          );
        }

        return NextResponse.json({
          ok: true,
          ticket: data,
        });
      }
    }

    // Mode Demo Lokal
    const store = getDemoStore();
    const ticket = {
      id: crypto.randomUUID(),
      session_id: session_id || null,
      institution_id: institutionId,
      trigger_source,
      opt_in_contact,
      status: "OPEN" as const,
      created_at: new Date().toISOString(),
      seeker_alias: user?.alias_name || "AnonimOptIn",
    };
    store.escalations.unshift(ticket);

    return NextResponse.json({ ok: true, ticket }, { status: 201 });
  } catch (error) {
    console.error("[/api/crisis/opt-in POST] error:", error);
    return NextResponse.json(
      { error: "Gagal memproses permintaan opt-in." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/crisis/opt-in
 * Mengambil daftar tiket eskalasi krisis untuk Panel Supervisor / Psikolog Kampus.
 */
export async function GET() {
  const user = await getActiveUserContext();
  const institutionId = user?.institution_id || DEFAULT_PILOT_INSTITUTION_ID;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data, error } = await admin
        .from("crisis_escalations")
        .select(
          "id, session_id, institution_id, trigger_source, opt_in_contact, status, created_at"
        )
        .eq("institution_id", institutionId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (!error && data) {
        return NextResponse.json({ mode: "supabase", tickets: data });
      }
    }
  }

  const store = getDemoStore();
  return NextResponse.json({
    mode: "demo",
    tickets: store.escalations,
  });
}

/**
 * PATCH /api/crisis/opt-in
 * Memperbarui status tiket eskalasi (OPEN <-> HANDLED) oleh Supervisor.
 */
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = patchStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status tiket tidak valid." },
        { status: 400 }
      );
    }

    const { id, status } = parsed.data;

    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      if (admin) {
        const { error } = await admin
          .from("crisis_escalations")
          .update({ status })
          .eq("id", id);

        if (!error) {
          return NextResponse.json({ ok: true, id, status });
        }
      }
    }

    const store = getDemoStore();
    const found = store.escalations.find((item) => item.id === id);
    if (found) {
      found.status = status;
    }

    return NextResponse.json({ ok: true, id, status });
  } catch (error) {
    console.error("[/api/crisis/opt-in PATCH] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status tiket." },
      { status: 500 }
    );
  }
}
