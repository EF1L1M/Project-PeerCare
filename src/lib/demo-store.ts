import type {
  SafetyFlag,
  SenderRole,
  SessionStatus,
  TriggerSource,
} from "@/types/database";

export interface DemoChatMessage {
  id: string;
  session_id: string;
  sender_role: SenderRole;
  content: string;
  safety_flag: SafetyFlag;
  created_at: string;
}

export interface DemoEscalationTicket {
  id: string;
  session_id: string | null;
  institution_id: string;
  trigger_source: TriggerSource;
  opt_in_contact: string | null;
  status: "OPEN" | "HANDLED";
  created_at: string;
  seeker_alias?: string;
}

export interface DemoChatSession {
  id: string;
  seeker_alias: string;
  peer_alias: string;
  phq4_score: number;
  risk_tier: "LOW" | "MODERATE" | "CRITICAL";
  stressor_tags: string[];
  status: SessionStatus;
  started_at: string;
  ended_at: string | null;
  purge_at: string | null;
}

interface DemoStoreState {
  sessions: Map<string, DemoChatSession>;
  messages: Map<string, DemoChatMessage[]>;
  escalations: DemoEscalationTicket[];
}

const globalForDemo = globalThis as unknown as {
  __peercareDemoStore?: DemoStoreState;
};

function createInitialStore(): DemoStoreState {
  const defaultSessionId = "22222222-2222-2222-2222-222222222222";
  const nowIso = new Date().toISOString();

  const sessions = new Map<string, DemoChatSession>([
    [
      defaultSessionId,
      {
        id: defaultSessionId,
        seeker_alias: "KucingSenja42",
        peer_alias: "KonselorPinguinTeduh18",
        phq4_score: 7,
        risk_tier: "MODERATE",
        stressor_tags: ["skripsi", "akademik"],
        status: "ACTIVE",
        started_at: nowIso,
        ended_at: null,
        purge_at: null,
      },
    ],
  ]);

  const messages = new Map<string, DemoChatMessage[]>([
    [
      defaultSessionId,
      [
        {
          id: "msg-welcome-1",
          session_id: defaultSessionId,
          sender_role: "SYSTEM",
          content:
            "Sesi dukungan sebaya dimulai. Identitas kedua pihak bersifat pseudo-anonim dan riwayat obrolan akan dihapus otomatis maksimal 24 jam setelah sesi berakhir.",
          safety_flag: "SAFE",
          created_at: nowIso,
        },
        {
          id: "msg-peer-1",
          session_id: defaultSessionId,
          sender_role: "PEER",
          content:
            "Halo KucingSenja42, terima kasih sudah berani bercerita di sini. Aku siap mendengarkan tanpa menghakimi. Bagian mana dari revisi atau kuliah yang paling terasa berat minggu ini?",
          safety_flag: "SAFE",
          created_at: nowIso,
        },
      ],
    ],
  ]);

  const escalations: DemoEscalationTicket[] = [
    {
      id: "esc-demo-001",
      session_id: null,
      institution_id: "11111111-1111-1111-1111-111111111111",
      trigger_source: "AI_TRIAGE",
      opt_in_contact: "0812-3456-7890 (WhatsApp)",
      status: "OPEN",
      created_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
      seeker_alias: "KunangEmbun71",
    },
    {
      id: "esc-demo-002",
      session_id: null,
      institution_id: "11111111-1111-1111-1111-111111111111",
      trigger_source: "PEER_MANUAL",
      opt_in_contact: "0857-9988-1122 (Telepon/WA)",
      status: "HANDLED",
      created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      seeker_alias: "RusaPagi19",
    },
  ];

  return { sessions, messages, escalations };
}

export function getDemoStore(): DemoStoreState {
  if (!globalForDemo.__peercareDemoStore) {
    globalForDemo.__peercareDemoStore = createInitialStore();
  }
  return globalForDemo.__peercareDemoStore;
}
