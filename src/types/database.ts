export type UserRole = "SEEKER" | "PEER" | "SUPERVISOR" | "ADMIN";

export type RiskTier = "LOW" | "MODERATE" | "CRITICAL";

export type SafetyFlag = "SAFE" | "SOFT_WARNING" | "CRITICAL";

export type SessionStatus = "WAITING" | "ACTIVE" | "CLOSED" | "ESCALATED";

export type SenderRole = "SEEKER" | "PEER" | "SYSTEM";

export type TriggerSource = "AI_TRIAGE" | "PEER_MANUAL" | "SEEKER_SELF";

export const STRESSOR_OPTIONS = [
  { id: "akademik", label: "Akademik" },
  { id: "skripsi", label: "Skripsi" },
  { id: "relasi", label: "Relasi" },
  { id: "finansial", label: "Finansial" },
  { id: "keluarga", label: "Keluarga" },
  { id: "lainnya", label: "Lainnya" },
] as const;

export type StressorTag = (typeof STRESSOR_OPTIONS)[number]["id"];

export interface CrisisResources {
  campus_counseling_wa: string;
  national_hotline: string;
  allow_opt_in_callback: boolean;
}

export interface TriageEvaluateRequest {
  phq4_answers: [number, number, number, number];
  stressor_tags: StressorTag[];
  initial_note: string;
}

export interface TriageEvaluateResponse {
  assessment_id: string;
  phq4_score: number;
  risk_tier: RiskTier;
  next_action: "ENTER_PEER_QUEUE" | "TRIGGER_CRISIS_INTERVENTION";
  estimated_wait_minutes: number | null;
  crisis_resources: CrisisResources | null;
  safety_metadata?: {
    layer_triggered: "NONE" | "LAYER_1_HARD" | "LAYER_1_SOFT" | "LAYER_2_LLM";
    latency_ms: number;
    confidence?: number;
  };
}
