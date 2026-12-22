import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_PILOT_INSTITUTION_ID,
  getActiveUserContext,
  isSupabaseConfigured,
} from "@/lib/auth/session";
import { generatePseudoAlias } from "@/lib/crypto";
import { getDemoStore } from "@/lib/demo-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const matchSchema = z.object({
  assessment_id: z.string().uuid().optional(),
  phq4_score: z.number().int().min(0).max(12).default(5),
  risk_tier: z.enum(["LOW", "MODERATE", "CRITICAL"]).default("MODERATE"),
  stressor_tags: z.array(z.string()).default(["akademik"]),
});

/**
 * POST /api/sessions/match
 * FR-06: Memasangkan Seeker dengan Peer Counselor ONLINE yang memiliki active_session_count paling sedikit (< 2).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = matchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload pencocokan antrean tidak valid." },
        { status: 400 }
      );
    }

    const { assessment_id, phq4_score, risk_tier, stressor_tags } = parsed.data;

    if (risk_tier === "CRITICAL") {
      return NextResponse.json(
        {
          error:
            "Tier 3 (CRITICAL) tidak diperbolehkan masuk antrean konselor sebaya.",
        },
        { status: 403 }
      );
    }

    const user = await getActiveUserContext();
    const institutionId = user?.institution_id || DEFAULT_PILOT_INSTITUTION_ID;

    // Jalur Supabase (Produksi)
    if (isSupabaseConfigured() && user?.mode === "supabase") {
      const admin = createSupabaseAdminClient();
      if (admin) {
        // Cari Peer Counselor ONLINE di institusi yang sama dengan sesi aktif < 2
        const { data: peers } = await admin
          .from("anon_profiles")
          .select("anon_id, alias_name, active_session_count")
          .eq("institution_id", institutionId)
          .eq("is_available", true)
          .lt("active_session_count", 2)
          .order("active_session_count", { ascending: true })
          .limit(1);

        const matchedPeer = peers?.[0] || null;
        const nowIso = new Date().toISOString();

        const { data: session, error } = await admin
          .from("chat_sessions")
          .insert({
            seeker_anon_id: user.anon_id,
            peer_anon_id: matchedPeer?.anon_id || null,
            assessment_id: assessment_id || null,
            status: matchedPeer ? "ACTIVE" : "WAITING",
            started_at: matchedPeer ? nowIso : null,
          })
          .select("id, status, started_at")
          .single();

        if (error || !session) {
          return NextResponse.json(
            { error: "Gagal membuat sesi obrolan di database." },
            { status: 500 }
          );
        }

        if (matchedPeer) {
          await admin
            .from("anon_profiles")
            .update({
              active_session_count: (matchedPeer.active_session_count || 0) + 1,
            })
            .eq("anon_id", matchedPeer.anon_id);
        }

        return NextResponse.json({
          mode: "supabase",
          session_id: session.id,
          status: session.status,
          seeker_alias: user.alias_name,
          peer_alias: matchedPeer?.alias_name || null,
          estimated_wait_minutes: matchedPeer ? 0 : 4,
        });
      }
    }

    // Jalur Demo Lokal (langsung pasangkan dengan konselor sebaya simulasi)
    const store = getDemoStore();
    const sessionId = crypto.randomUUID();
    const seekerAlias = user?.alias_name || generatePseudoAlias();
    const peerAlias = `Konselor${generatePseudoAlias()}`;
    const nowIso = new Date().toISOString();

    store.sessions.set(sessionId, {
      id: sessionId,
      seeker_alias: seekerAlias,
      peer_alias: peerAlias,
      phq4_score,
      risk_tier,
      stressor_tags,
      status: "ACTIVE",
      started_at: nowIso,
      ended_at: null,
      purge_at: null,
    });

    store.messages.set(sessionId, [
      {
        id: `sys-${sessionId.slice(0, 6)}`,
        session_id: sessionId,
        sender_role: "SYSTEM",
        content: `Terhubung dengan ${peerAlias}. Durasi sesi 45 menit dan pesan akan dihapus otomatis maksimal 24 jam setelah sesi ditutup.`,
        safety_flag: "SAFE",
        created_at: nowIso,
      },
      {
        id: `peer-${sessionId.slice(0, 6)}`,
        session_id: sessionId,
        sender_role: "PEER",
        content: `Halo ${seekerAlias}, senang kamu mau mampir ke ruang aman ini. Ceritakan pelan-pelan saja ya, apa yang sedang paling mengganjal hari ini?`,
        safety_flag: "SAFE",
        created_at: nowIso,
      },
    ]);

    return NextResponse.json({
      mode: "demo",
      session_id: sessionId,
      status: "ACTIVE",
      seeker_alias: seekerAlias,
      peer_alias: peerAlias,
      estimated_wait_minutes: 0,
    });
  } catch (error) {
    console.error("[/api/sessions/match] error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mencocokkan antrean." },
      { status: 500 }
    );
  }
}
