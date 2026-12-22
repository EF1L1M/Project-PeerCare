import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateInitialTriage } from "@/lib/triage/safety-pipeline";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { STRESSOR_OPTIONS, type StressorTag } from "@/types/database";

const VALID_STRESSORS = STRESSOR_OPTIONS.map((item) => item.id) as [
  StressorTag,
  ...StressorTag[],
];

const triageRequestSchema = z.object({
  phq4_answers: z.tuple([
    z.number().int().min(0).max(3),
    z.number().int().min(0).max(3),
    z.number().int().min(0).max(3),
    z.number().int().min(0).max(3),
  ]),
  stressor_tags: z.array(z.enum(VALID_STRESSORS)).min(1).max(2),
  initial_note: z.string().trim().max(300).default(""),
  // Opsional saat sudah terhubung auth Supabase
  anon_id: z.string().uuid().optional(),
  institution_id: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = triageRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data skrining tidak valid.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { phq4_answers, stressor_tags, initial_note, anon_id, institution_id } =
      parsed.data;

    const assessmentId = crypto.randomUUID();
    const result = await evaluateInitialTriage(
      { phq4_answers, stressor_tags, initial_note },
      assessmentId
    );

    // Simpan ke Supabase jika env sudah dikonfigurasi & anon_id tersedia.
    // PENTING: initial_note TIDAK disimpan mentah ke triage_assessments (sesuai NFR UU PDP).
    const admin = createSupabaseAdminClient();
    if (admin && anon_id && institution_id) {
      const { error } = await admin.from("triage_assessments").insert({
        id: result.assessment_id,
        anon_id,
        institution_id,
        phq4_score: result.phq4_score,
        stressor_tags,
        initial_risk_tier: result.risk_tier,
      });

      if (error) {
        console.error("[/api/triage/evaluate] Supabase insert error:", error.message);
      }
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("[/api/triage/evaluate] Unexpected error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengevaluasi skrining." },
      { status: 500 }
    );
  }
}
