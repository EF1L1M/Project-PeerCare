import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_PILOT_INSTITUTION_ID,
  getActiveUserContext,
  isSupabaseConfigured,
} from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const closeSessionSchema = z.object({
  relief_score: z.number().int().min(1).max(5).optional(),
});

/**
 * POST /api/sessions/[id]/close
 * FR-09: Menutup sesi secara normal, menjadwalkan auto-purge 24 jam,
 * dan mencatat skor kepuasan pascasesi anonim (1-5) untuk validasi P2MW.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sessionId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = closeSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Skor umpan balik tidak valid (harus 1 sampai 5)." },
        { status: 400 }
      );
    }

    const { relief_score } = parsed.data;
    const user = await getActiveUserContext();
    const institutionId = user?.institution_id || DEFAULT_PILOT_INSTITUTION_ID;
    const now = new Date();
    const endedAt = now.toISOString();
    const purgeAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient();
      if (admin) {
        const { data: session } = await admin
          .from("chat_sessions")
          .update({
            status: "CLOSED",
            ended_at: endedAt,
            purge_at: purgeAt,
          })
          .eq("id", sessionId)
          .select("id, peer_anon_id")
          .single();

        if (session?.peer_anon_id) {
          const { data: peer } = await admin
            .from("anon_profiles")
            .select("active_session_count")
            .eq("anon_id", session.peer_anon_id)
            .single();

          if (peer) {
            await admin
              .from("anon_profiles")
              .update({
                active_session_count: Math.max(
                  0,
                  (peer.active_session_count || 1) - 1
                ),
              })
              .eq("anon_id", session.peer_anon_id);
          }
        }

        if (typeof relief_score === "number") {
          await admin.from("session_feedback").insert({
            session_id: session?.id || null,
            institution_id: institutionId,
            relief_score,
          });
        }

        return NextResponse.json({
          ok: true,
          mode: "supabase",
          session_id: sessionId,
          status: "CLOSED",
          purge_at: purgeAt,
          feedback_saved: typeof relief_score === "number",
        });
      }
    }

    // Fallback mode demo lokal
    const store = getDemoStore();
    const demoSession = store.sessions.get(sessionId);
    if (demoSession) {
      demoSession.status = "CLOSED";
      demoSession.ended_at = endedAt;
      demoSession.purge_at = purgeAt;
    }

    return NextResponse.json({
      ok: true,
      mode: "demo",
      session_id: sessionId,
      status: "CLOSED",
      purge_at: purgeAt,
      feedback_saved: typeof relief_score === "number",
    });
  } catch (error) {
    console.error("[/api/sessions/[id]/close] error:", error);
    return NextResponse.json(
      { error: "Gagal menutup sesi obrolan." },
      { status: 500 }
    );
  }
}
