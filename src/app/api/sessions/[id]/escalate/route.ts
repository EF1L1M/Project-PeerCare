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
import { getDefaultCrisisResources } from "@/lib/triage/safety-pipeline";

const escalateSchema = z.object({
  trigger_source: z
    .enum(["AI_TRIAGE", "PEER_MANUAL", "SEEKER_SELF"])
    .default("PEER_MANUAL"),
});

/**
 * POST /api/sessions/[id]/escalate
 * FR-10: Mengubah status sesi -> ESCALATED, mengunci obrolan sebaya,
 * menjadwalkan auto-purge 24 jam, dan mencatat tiket krisis.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sessionId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = escalateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Sumber pemicu eskalasi tidak valid." },
        { status: 400 }
      );
    }

    const { trigger_source } = parsed.data;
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
            status: "ESCALATED",
            ended_at: endedAt,
            purge_at: purgeAt,
          })
          .eq("id", sessionId)
          .select("peer_anon_id")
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

        const { data: escalation } = await admin
          .from("crisis_escalations")
          .insert({
            session_id: sessionId,
            institution_id: institutionId,
            trigger_source,
            status: "OPEN",
          })
          .select("id")
          .single();

        return NextResponse.json({
          event: "CRISIS_INTERVENTION",
          session_id: sessionId,
          escalation_id: escalation?.id || null,
          status: "ESCALATED",
          purge_at: purgeAt,
          crisis_resources: getDefaultCrisisResources(),
        });
      }
    }

    // Mode Demo Lokal
    const store = getDemoStore();
    const demoSession = store.sessions.get(sessionId);
    if (demoSession) {
      demoSession.status = "ESCALATED";
      demoSession.ended_at = endedAt;
      demoSession.purge_at = purgeAt;
    }

    const escalationId = crypto.randomUUID();
    store.escalations.unshift({
      id: escalationId,
      session_id: sessionId,
      institution_id: institutionId,
      trigger_source,
      opt_in_contact: null,
      status: "OPEN",
      created_at: endedAt,
      seeker_alias: demoSession?.seeker_alias || user?.alias_name || "Anonim",
    });

    return NextResponse.json({
      event: "CRISIS_INTERVENTION",
      session_id: sessionId,
      escalation_id: escalationId,
      status: "ESCALATED",
      purge_at: purgeAt,
      crisis_resources: getDefaultCrisisResources(),
    });
  } catch (error) {
    console.error("[/api/sessions/[id]/escalate] error:", error);
    return NextResponse.json(
      { error: "Gagal memproses eskalasi krisis." },
      { status: 500 }
    );
  }
}
