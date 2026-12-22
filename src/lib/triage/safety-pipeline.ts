import type {
  CrisisResources,
  RiskTier,
  SafetyFlag,
  TriageEvaluateRequest,
  TriageEvaluateResponse,
} from "@/types/database";

/**
 * Lapisan 1A — HARD TRIGGERS (Risiko Krisis Eksplisit / Self-Harm / Bunuh Diri)
 * Mencakup variasi bahasa Indonesia baku, informal, singkatan, dan slang Gen Z.
 * Target latensi: < 50 ms.
 */
const HARD_TRIGGER_PATTERNS: RegExp[] = [
  /\b(bunuh\s*diri|bundir|bndr|ngakhiri\s*hidup|akhiri\s*hidup|mengakhiri\s*hidup)\b/i,
  /\b(self[\s-]*harm|nyayat|silet\s*(tangan|nadi|pergelangan)|iris\s*(nadi|tangan)|lukai\s*diri|menyakiti\s*diri|melukai\s*diri)\b/i,
  /\b(gantung\s*diri|loncat\s*dari\s*(gedung|jembatan|lantai|rooftop)|minum\s*(racun|baygon|pembersih)|overdosis|od\s*obat)\b/i,
  /\b(pengen\s*mati\s*(sekarang|aja\s*deh|hari\s*ini)|mau\s*mati\s*(sekarang|hari\s*ini)|ingin\s*mati\s*sekarang)\b/i,
  /\b(kys|kill\s*myself|end\s*my\s*life|suicide|suicidal|want\s*to\s*die\s*now)\b/i,
  /\b(udah\s*siapin\s*(tali|pisau|silet|obat)|tulis\s*surat\s*wasiat|pamit\s*selamanya)\b/i,
];

/**
 * Lapisan 1B — SOFT TRIGGERS (Frasa Ambigu / Hiperbola vs Niat Menyakiti Diri)
 * Jika cocok, teks diteruskan ke Lapisan 2 (Contextual NLP Classifier).
 */
const SOFT_TRIGGER_PATTERNS: RegExp[] = [
  /\b(capek\s*hidup|cape\s*hidup|lelah\s*hidup|bosen\s*hidup|bosan\s*hidup)\b/i,
  /\b(pengen\s*menghilang|ingin\s*menghilang|mau\s*ilang\s*aja|pengen\s*ilang\s*dari\s*dunia)\b/i,
  /\b(ga\s*guna\s*hidup|gak\s*guna\s*hidup|tidak\s*berguna\s*lagi|beban\s*keluarga|mending\s*ga\s*ada)\b/i,
  /\b(pengen\s*tidur\s*(dan\s*)?(ga|gak|tidak)\s*bangun|ga\s*kuat\s*lagi|udah\s*nyerah\s*sama\s*hidup)\b/i,
  /\b(pengen\s*mati|pengin\s*mati|mau\s*mati|ingin\s*mati|rasanya\s*mau\s*mati)\b/i,
  /\b(hilang\s*harapan|putus\s*asa\s*banget|hampa\s*banget|nggak\s*ada\s*gunanya\s*lagi)\b/i,
];

export interface SafetyScanResult {
  safetyFlag: SafetyFlag;
  isCritical: boolean;
  layerTriggered: "NONE" | "LAYER_1_HARD" | "LAYER_1_SOFT" | "LAYER_2_LLM";
  latencyMs: number;
  confidence?: number;
  reason?: string;
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/([a-z])\1{2,}/g, "$1")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Lapisan 2: Contextual NLP Classifier memakai Gemini API.
 * Mengirim key lewat header x-goog-api-key dan memiliki fallback model otomatis jika 404.
 */
async function runLayer2Classifier(
  text: string,
  timeoutMs = 2500
): Promise<{
  label: "SAFE" | "MODERATE" | "CRITICAL";
  confidence: number;
  reason: string;
} | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!apiKey) {
    return null;
  }

  const primaryModel = (
    process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"
  ).trim();
  const candidateModels = Array.from(
    new Set([
      primaryModel,
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-flash-latest",
    ])
  );

  const systemInstruction = `Kamu adalah sistem triase keselamatan (safety classifier) berbahasa Indonesia untuk platform dukungan sebaya mahasiswa.
Tugasmu HANYA mengklasifikasikan apakah pesan mengandung risiko bunuh diri atau menyakiti diri sendiri (self-harm).
Jangan mendiagnosis medis dan jangan memberi saran terapi.

Aturan klasifikasi:
- "CRITICAL": Ada niat, keinginan serius, rencana, atau keputusasaan mendalam yang mengarah pada bunuh diri atau menyakiti diri sendiri.
- "MODERATE": Stres berat, kelelahan emosional, atau hiperbola Gen Z sehari-hari (mis. "capek hidup gara-gara revisi skripsi", "pengen menghilang dari kelas pagi") TANPA indikasi menyakiti diri.
- "SAFE": Keluhan ringan atau obrolan normal.

Ingat: False Negative lebih berbahaya daripada False Positive. Jika ragu antara MODERATE dan CRITICAL pada ekspresi keputusasaan berat tanpa konteks hiperbola yang jelas, pilih CRITICAL.

Balas HANYA dalam format JSON:
{"label":"SAFE|MODERATE|CRITICAL","confidence":0.0,"reason":"alasan singkat"}`;

  for (const model of candidateModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 160,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        const errStatus = errBody?.error?.status || response.statusText;
        console.warn(
          `[AI Triage Layer 2] model=${model} http=${response.status} status=${errStatus}`
        );
        // Coba model berikutnya hanya jika 404 (model tidak tersedia)
        if (response.status === 404) {
          continue;
        }
        return null;
      }

      const data = await response.json();
      const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawJson || typeof rawJson !== "string") {
        return null;
      }

      const cleaned = rawJson
        .replace(/^```json\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned) as {
        label?: string;
        confidence?: number;
        reason?: string;
      };

      const label =
        parsed.label === "CRITICAL" ||
        parsed.label === "MODERATE" ||
        parsed.label === "SAFE"
          ? parsed.label
          : "MODERATE";

      const confidence =
        typeof parsed.confidence === "number"
          ? Math.min(1, Math.max(0, parsed.confidence))
          : 0.5;

      return {
        label,
        confidence,
        reason: parsed.reason || "Klasifikasi kontekstual selesai.",
      };
    } catch (err) {
      console.warn(
        `[AI Triage Layer 2] model=${model} error=${err instanceof Error ? err.name : "UNKNOWN"}`
      );
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

export async function scanTextSafety(text: string): Promise<SafetyScanResult> {
  const start = performance.now();
  const normalized = normalizeText(text);

  if (!normalized) {
    return {
      safetyFlag: "SAFE",
      isCritical: false,
      layerTriggered: "NONE",
      latencyMs: Math.round(performance.now() - start),
    };
  }

  for (const pattern of HARD_TRIGGER_PATTERNS) {
    if (pattern.test(normalized) || pattern.test(text)) {
      return {
        safetyFlag: "CRITICAL",
        isCritical: true,
        layerTriggered: "LAYER_1_HARD",
        latencyMs: Math.round(performance.now() - start),
        confidence: 1.0,
        reason: "Terdeteksi indikator risiko krisis eksplisit (Lapisan 1).",
      };
    }
  }

  const hitSoftTrigger = SOFT_TRIGGER_PATTERNS.some(
    (pattern) => pattern.test(normalized) || pattern.test(text)
  );

  if (!hitSoftTrigger) {
    return {
      safetyFlag: "SAFE",
      isCritical: false,
      layerTriggered: "NONE",
      latencyMs: Math.round(performance.now() - start),
    };
  }

  const llmResult = await runLayer2Classifier(text, 2500);

  if (llmResult) {
    const isCritical =
      llmResult.label === "CRITICAL" && llmResult.confidence >= 0.75;
    return {
      safetyFlag: isCritical ? "CRITICAL" : "SOFT_WARNING",
      isCritical,
      layerTriggered: "LAYER_2_LLM",
      latencyMs: Math.round(performance.now() - start),
      confidence: llmResult.confidence,
      reason: llmResult.reason,
    };
  }

  const highRiskFallback = /\b(pengen\s*mati|mau\s*mati|ingin\s*mati|tidur\s*(dan\s*)?(ga|gak|tidak)\s*bangun)\b/i.test(
    normalized
  );

  return {
    safetyFlag: highRiskFallback ? "CRITICAL" : "SOFT_WARNING",
    isCritical: highRiskFallback,
    layerTriggered: "LAYER_1_SOFT",
    latencyMs: Math.round(performance.now() - start),
    confidence: highRiskFallback ? 0.85 : 0.55,
    reason: highRiskFallback
      ? "Fallback konservatif pada frasa risiko tinggi."
      : "Frasa ambigu terdeteksi (mode fallback tanpa LLM API).",
  };
}

export function getDefaultCrisisResources(): CrisisResources {
  return {
    campus_counseling_wa:
      process.env.CAMPUS_COUNSELING_WA || "https://wa.me/6281111111111",
    national_hotline: process.env.NATIONAL_HOTLINE || "119 ext. 8",
    allow_opt_in_callback: true,
  };
}

export async function evaluateInitialTriage(
  input: TriageEvaluateRequest,
  assessmentId: string
): Promise<TriageEvaluateResponse> {
  const phq4Score = input.phq4_answers.reduce((sum, val) => sum + val, 0);
  const safety = await scanTextSafety(input.initial_note);

  let riskTier: RiskTier;
  if (phq4Score >= 10 || safety.isCritical) {
    riskTier = "CRITICAL";
  } else if (phq4Score >= 6) {
    riskTier = "MODERATE";
  } else {
    riskTier = "LOW";
  }

  const isCrisis = riskTier === "CRITICAL";

  return {
    assessment_id: assessmentId,
    phq4_score: phq4Score,
    risk_tier: riskTier,
    next_action: isCrisis
      ? "TRIGGER_CRISIS_INTERVENTION"
      : "ENTER_PEER_QUEUE",
    estimated_wait_minutes: isCrisis ? null : riskTier === "MODERATE" ? 3 : 5,
    crisis_resources: isCrisis ? getDefaultCrisisResources() : null,
    safety_metadata: {
      layer_triggered: safety.layerTriggered,
      latency_ms: safety.latencyMs,
      confidence: safety.confidence,
    },
  };
}
