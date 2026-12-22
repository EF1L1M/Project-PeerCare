import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getDefaultCrisisResources,
  scanTextSafety,
} from "@/lib/triage/safety-pipeline";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/auth/session";
import { getDemoStore } from "@/lib/demo-store";

const chatSendSchema = z.object({
  session_id: z.string().uuid(),
  sender_role: z.enum(["SEEKER", "PEER"]),
  content: z.string().trim().min(1).max(2000),
});

/**
 * GET /api/chat/send?session_id=...
 * Mengambil riwayat pesan sementara untuk satu sesi aktif.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId =
    searchParams.get("session_id") || "22222222-2222-2222-2222-222222222222";

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data: session } = await admin
        .from("chat_sessions")
        .select("id, status, started_at, ended_at, purge_at")
        .eq("id", sessionId)
        .single();

      const { data: messages } = await admin
        .from("chat_messages")
        .select("id, session_id, sender_role, content, safety_flag, created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true });

      if (session) {
        return NextResponse.json({
          mode: "supabase",
          session,
          messages: messages || [],
        });
      }
    }
  }

  const store = getDemoStore();
  const session =
    store.sessions.get(sessionId) ||
    store.sessions.get("22222222-2222-2222-2222-222222222222")!;
  const messages = store.messages.get(session.id) || [];

  return NextResponse.json({
    mode: "demo",
    session,
    messages,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = chatSendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Payload pesan tidak valid.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { session_id, sender_role, content } = parsed.data;

    // Jalankan Safety Pipeline Hibrida untuk setiap pesan dari SEEKER
    const safety =
      sender_role === "SEEKER"
        ? await scanTextSafety(content)
        : {
            safetyFlag: "SAFE" as const,
            isCritical: false,
            layerTriggered: "NONE" as const,
            latencyMs: 0,
          };

    const nowIso = new Date().toISOString();
    const purgeAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const admin = isSupabaseConfigured() ? createSupabaseAdminClient() : null;

    // Jika CRITICAL: blokir penerusan ke Peer Counselor dan picu CRISIS_INTERVENTION
    if (safety.isCritical) {
      if (admin) {
        await admin
          .from("chat_sessions")
          .update({
            status: "ESCALATED",
            ended_at: nowIso,
            purge_at: purgeAt,
          })
          .eq("id", session_id);

        await admin.from("crisis_escalations").insert({
          session_id,
          institution_id: "11111111-1111-1111-1111-111111111111",
          trigger_source: "AI_TRIAGE",
          status: "OPEN",
        });
      } else {
        const store = getDemoStore();
        const sess = store.sessions.get(session_id);
        if (sess) {
          sess.status = "ESCALATED";
          sess.ended_at = nowIso;
          sess.purge_at = purgeAt;
        }
        store.escalations.unshift({
          id: crypto.randomUUID(),
          session_id,
          institution_id: "11111111-1111-1111-1111-111111111111",
          trigger_source: "AI_TRIAGE",
          opt_in_contact: null,
          status: "OPEN",
          created_at: nowIso,
          seeker_alias: sess?.seeker_alias || "KucingSenja42",
        });
      }

      return NextResponse.json(
        {
          event: "CRISIS_INTERVENTION",
          blocked: true,
          risk_level: "CRITICAL",
          safety_flag: safety.safetyFlag,
          layer_triggered: safety.layerTriggered,
          latency_ms: safety.latencyMs,
          crisis_resources: getDefaultCrisisResources(),
        },
        { status: 200 }
      );
    }

    // Jika aman/moderate: simpan ke chat_messages melalui service_role (bypass RLS insert lock)
    if (admin) {
      const { data, error } = await admin
        .from("chat_messages")
        .insert({
          session_id,
          sender_role,
          content,
          safety_flag: safety.safetyFlag,
        })
        .select("id, session_id, sender_role, content, safety_flag, created_at")
        .single();

      if (error) {
        console.error("[/api/chat/send] Supabase insert error:", error.message);
        return NextResponse.json(
          { error: "Gagal menyimpan pesan ke ruang obrolan." },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          event: "MESSAGE_SENT",
          blocked: false,
          message: data,
          safety_flag: safety.safetyFlag,
          layer_triggered: safety.layerTriggered,
          latency_ms: safety.latencyMs,
        },
        { status: 201 }
      );
    }

    // Mode demo lokal jika Supabase belum disambungkan
    const store = getDemoStore();
    const demoMsg = {
      id: crypto.randomUUID(),
      session_id,
      sender_role,
      content,
      safety_flag: safety.safetyFlag,
      created_at: nowIso,
    };
    const list = store.messages.get(session_id) || [];
    list.push(demoMsg);
    store.messages.set(session_id, list);

    return NextResponse.json(
      {
        event: "MESSAGE_SENT_DEMO",
        blocked: false,
        message: demoMsg,
        safety_flag: safety.safetyFlag,
        layer_triggered: safety.layerTriggered,
        latency_ms: safety.latencyMs,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[/api/chat/send] Unexpected error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses pesan." },
      { status: 500 }
    );
  }
}
