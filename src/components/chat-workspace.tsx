"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Check } from "lucide-react";
import { PfaGuidePanel } from "@/components/pfa-guide-panel";
import { CrisisInterventionCard } from "@/components/crisis-intervention-card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  CrisisResources,
  SafetyFlag,
  SenderRole,
  TriggerSource,
} from "@/types/database";
import { cn } from "@/lib/utils";

interface ChatMessageItem {
  id: string;
  session_id: string;
  sender_role: SenderRole;
  content: string;
  safety_flag: SafetyFlag;
  created_at: string;
}

interface ChatSessionMeta {
  id: string;
  seeker_alias?: string;
  peer_alias?: string;
  phq4_score?: number;
  risk_tier?: "LOW" | "MODERATE" | "CRITICAL";
  stressor_tags?: string[];
  status: string;
}

const RELIEF_SCALE = [
  { score: 1, label: "Masih berat" },
  { score: 2, label: "Belum berubah" },
  { score: 3, label: "Sedikit tenang" },
  { score: 4, label: "Lebih lega" },
  { score: 5, label: "Jauh lebih lega" },
] as const;

const CLOSURE_MICRO_STEPS = [
  "Rebahan sebentar tanpa menyalahkan diri sendiri",
  "Minum air & istirahat dari layar",
  "Diam sebentar di Ruang Jeda",
];

type SupportBoundary = "listen_only" | "reflect" | "unsure";

const SUPPORT_BOUNDARIES: Array<{
  id: SupportBoundary;
  label: string;
  peerHint: string;
}> = [
  {
    id: "listen_only",
    label: "Cukup dengarkan, jangan beri nasihat dulu",
    peerHint:
      "Mahasiswa memilih untuk didengarkan dulu tanpa diberi solusi atau nasihat.",
  },
  {
    id: "reflect",
    label: "Bantu aku mengurai pikiran pelan-pelan",
    peerHint:
      "Mahasiswa terbuka untuk pertanyaan terbuka yang lembut guna membantu mengurai pikiran.",
  },
  {
    id: "unsure",
    label: "Aku bingung mau mulai dari mana",
    peerHint:
      "Mahasiswa sedang bingung memulai cerita — mulai dengan sapaan hangat & tanpa tekanan.",
  },
];

const CONVERSATION_STARTERS = [
  "Aku cuma pengen didengar, tolong jangan kasih nasihat dulu.",
  "Hari ini aku merasa tidak berguna dan capek banget.",
  "Aku nggak tahu harus mulai cerita dari mana, tapi rasanya berat.",
  "Aku lagi kesal dan sesak, cuma butuh tempat meluapkan.",
] as const;

export function ChatWorkspace({
  initialSessionId,
  initialRole = "SEEKER",
}: {
  initialSessionId: string;
  initialRole?: "SEEKER" | "PEER";
}) {
  const [activeViewRole, setActiveViewRole] = useState<"SEEKER" | "PEER">(
    initialRole
  );
  const [sessionMeta, setSessionMeta] = useState<ChatSessionMeta>({
    id: initialSessionId,
    seeker_alias: "KucingSenja42",
    peer_alias: "KonselorPinguinTeduh18",
    phq4_score: 7,
    risk_tier: "MODERATE",
    stressor_tags: ["skripsi", "akademik"],
    status: "ACTIVE",
  });
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [escalating, setEscalating] = useState(false);

  const [remainingSeconds, setRemainingSeconds] = useState(45 * 60);
  const [extendedOnce, setExtendedOnce] = useState(false);
  const [supportBoundary, setSupportBoundary] =
    useState<SupportBoundary>("listen_only");
  const [arrivedFromMood, setArrivedFromMood] = useState(false);

  // State Penutup Sesi (Emotional Closure & Survei Pascasesi)
  const [closedSession, setClosedSession] = useState(false);
  const [closingStepNote, setClosingStepNote] = useState("");
  const [reliefScore, setReliefScore] = useState<number | null>(null);
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [savingFeedback, setSavingFeedback] = useState(false);

  const [crisisState, setCrisisState] = useState<{
    active: boolean;
    triggerSource: TriggerSource;
    resources: CrisisResources | null;
    debugInfo: string;
  }>({
    active: false,
    triggerSource: "AI_TRIAGE",
    resources: null,
    debugInfo: "",
  });

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mood = params.get("mood");
    if (mood) {
      setArrivedFromMood(true);
      if (mood === "unsure" || mood === "numb" || mood === "tired") {
        setSupportBoundary("unsure");
      } else {
        setSupportBoundary("listen_only");
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadSession() {
      try {
        const res = await fetch(
          `/api/chat/send?session_id=${encodeURIComponent(initialSessionId)}`
        );
        const data = await res.json();
        if (!cancelled && res.ok) {
          if (data.session) {
            setSessionMeta((prev) => ({ ...prev, ...data.session }));
            if (data.session.status === "ESCALATED") {
              setCrisisState({
                active: true,
                triggerSource: "AI_TRIAGE",
                resources: null,
                debugInfo: "Sesi dialihkan ke bantuan darurat.",
              });
            } else if (data.session.status === "CLOSED") {
              setClosedSession(true);
            }
          }
          if (Array.isArray(data.messages)) {
            setMessages(data.messages);
          }
        }
      } catch {
        // Biarkan state default
      }
    }
    loadSession();
    return () => {
      cancelled = true;
    };
  }, [initialSessionId]);

  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (
      !supabaseUrl ||
      !supabaseAnon ||
      supabaseUrl.includes("YOUR_PROJECT_REF")
    ) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`room:${sessionMeta.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `session_id=eq.${sessionMeta.id}`,
        },
        (payload) => {
          const incoming = payload.new as ChatMessageItem;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "chat_sessions",
          filter: `id=eq.${sessionMeta.id}`,
        },
        (payload) => {
          const updated = payload.new as { status?: string };
          if (updated.status === "ESCALATED") {
            setSessionMeta((prev) => ({ ...prev, status: "ESCALATED" }));
            setCrisisState((prev) => ({
              ...prev,
              active: true,
              triggerSource: "PEER_MANUAL",
              debugInfo: "Sesi dialihkan secara real-time.",
            }));
          } else if (updated.status === "CLOSED") {
            setSessionMeta((prev) => ({ ...prev, status: "CLOSED" }));
            setClosedSession(true);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionMeta.id]);

  useEffect(() => {
    if (crisisState.active || closedSession || sessionMeta.status !== "ACTIVE") {
      return;
    }
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [crisisState.active, closedSession, sessionMeta.status]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const secs = String(remainingSeconds % 60).padStart(2, "0");

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending || crisisState.active || closedSession) return;

    setSending(true);
    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionMeta.id,
          sender_role: activeViewRole,
          content: text,
        }),
      });

      const data = await res.json();
      setDraft("");

      if (data.event === "CRISIS_INTERVENTION" || data.blocked) {
        setSessionMeta((prev) => ({ ...prev, status: "ESCALATED" }));
        setCrisisState({
          active: true,
          triggerSource: "AI_TRIAGE",
          resources: data.crisis_resources || null,
          debugInfo: `Layer: ${data.layer_triggered} (${data.latency_ms} ms) — diblokir sebelum diteruskan ke konselor sebaya.`,
        });
        return;
      }

      if (data.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id)
            ? prev
            : [...prev, data.message]
        );
      }
    } finally {
      setSending(false);
    }
  }

  async function handleManualEscalate() {
    setEscalating(true);
    try {
      const res = await fetch(`/api/sessions/${sessionMeta.id}/escalate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger_source: "PEER_MANUAL" }),
      });
      const data = await res.json();
      if (res.ok) {
        setSessionMeta((prev) => ({ ...prev, status: "ESCALATED" }));
        setCrisisState({
          active: true,
          triggerSource: "PEER_MANUAL",
          resources: data.crisis_resources || null,
          debugInfo: "Dialihkan oleh konselor sebaya (PEER_MANUAL).",
        });
      }
    } finally {
      setEscalating(false);
    }
  }

  async function handleEndSession() {
    setSessionMeta((prev) => ({ ...prev, status: "CLOSED" }));
    setClosedSession(true);
    try {
      await fetch(`/api/sessions/${sessionMeta.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
    } catch {
      // Tetap tampilkan layar penutup dengan tenang
    }
  }

  async function handleSaveFeedback(score: number) {
    setReliefScore(score);
    setSavingFeedback(true);
    try {
      await fetch(`/api/sessions/${sessionMeta.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relief_score: score }),
      });
      setFeedbackSaved(true);
    } finally {
      setSavingFeedback(false);
    }
  }

  const counterpartName =
    activeViewRole === "SEEKER"
      ? sessionMeta.peer_alias || "Teman Sebaya"
      : sessionMeta.seeker_alias || "Mahasiswa Anonim";

  return (
    <div className="space-y-5">
      {/* Baris kontrol atas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#e2d9cb] bg-[#f2ece2]/70 p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveViewRole("SEEKER")}
            className={cn(
              "rounded-full px-4 py-1.5 font-medium transition",
              activeViewRole === "SEEKER"
                ? "bg-[#fffdf9] text-[#1c2420] shadow-2xs"
                : "text-[#646e68] hover:text-[#1c2420]"
            )}
          >
            Tampilan Mahasiswa
          </button>
          <button
            type="button"
            onClick={() => setActiveViewRole("PEER")}
            className={cn(
              "rounded-full px-4 py-1.5 font-medium transition",
              activeViewRole === "PEER"
                ? "bg-[#fffdf9] text-[#1c2420] shadow-2xs"
                : "text-[#646e68] hover:text-[#1c2420]"
            )}
          >
            Tampilan Konselor
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#646e68]">
          {activeViewRole === "PEER" || remainingSeconds <= 10 * 60 ? (
            <span className="tabular-nums">
              {activeViewRole === "PEER" ? "Sisa sesi " : "Sisa sekitar "}
              <strong className="text-[#1c2420]">
                {activeViewRole === "PEER"
                  ? `${mins}:${secs}`
                  : `${Math.max(1, Math.ceil(remainingSeconds / 60))} mnt`}
              </strong>
              {!extendedOnce && !crisisState.active && !closedSession && (
                <button
                  type="button"
                  onClick={() => {
                    setRemainingSeconds((prev) => prev + 15 * 60);
                    setExtendedOnce(true);
                  }}
                  className="ml-2 text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4 hover:decoration-[#1f4e46]"
                >
                  +15 mnt
                </button>
              )}
            </span>
          ) : (
            <span>Pelan-pelan saja, tidak perlu buru-buru</span>
          )}
          <span className="hidden sm:inline text-[#d2c8b8]">·</span>
          <span className="hidden sm:inline">Terhapus otomatis 24 jam</span>
        </div>
      </div>

      {/* Area Chat (+ Panel PFA saat Tampilan Konselor) */}
      <div
        className={cn(
          "grid items-start gap-6",
          activeViewRole === "PEER" ? "lg:grid-cols-12" : "lg:grid-cols-1"
        )}
      >
        <section
          className={cn(
            "flex flex-col overflow-hidden rounded-3xl border border-[#e5ddd0] bg-[#fffdf9]",
            activeViewRole === "PEER"
              ? "lg:col-span-7"
              : "mx-auto w-full max-w-2xl"
          )}
        >
          {/* Header Lawan Bicara */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebe4d8] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1f4e46]/10 font-editorial text-sm font-semibold text-[#1f4e46]">
                {counterpartName.slice(0, 1)}
              </div>
              <div>
                <div className="text-sm font-semibold text-[#1c2420]">
                  {counterpartName}
                </div>
                <div className="text-[11px] text-[#6f7771]">
                  {activeViewRole === "SEEKER"
                    ? "Teman sebaya terlatih · Anonim"
                    : `Cek awal ${sessionMeta.phq4_score ?? 7}/12 · ${(sessionMeta.stressor_tags || []).join(", ")}`}
                </div>
              </div>
            </div>

            {!crisisState.active && !closedSession && (
              <div className="flex items-center gap-4">
                {activeViewRole === "SEEKER" && (
                  <button
                    type="button"
                    onClick={() =>
                      setCrisisState({
                        active: true,
                        triggerSource: "SEEKER_SELF",
                        resources: null,
                        debugInfo:
                          "Dipicu mandiri oleh mahasiswa (SEEKER_SELF).",
                      })
                    }
                    className="text-xs font-medium text-[#b86b4b] underline decoration-[#b86b4b]/35 underline-offset-4 hover:decoration-[#b86b4b]"
                  >
                    Bantuan darurat
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleEndSession}
                  className="rounded-full border border-[#dcd3c4] px-3.5 py-1.5 text-xs font-medium text-[#4a534d] transition hover:border-[#1c2420] hover:text-[#1c2420]"
                >
                  Akhiri sesi
                </button>
              </div>
            )}
          </div>

          {crisisState.active ? (
            <div className="p-5 sm:p-6">
              <CrisisInterventionCard
                sessionId={sessionMeta.id}
                triggerSource={crisisState.triggerSource}
                crisisResources={crisisState.resources}
                debugInfo={crisisState.debugInfo}
                resetLabel="Reset sesi demo"
                onReset={() => {
                  setCrisisState({
                    active: false,
                    triggerSource: "AI_TRIAGE",
                    resources: null,
                    debugInfo: "",
                  });
                  setSessionMeta((prev) => ({ ...prev, status: "ACTIVE" }));
                }}
              />
            </div>
          ) : closedSession ? (
            /* FITUR 3: Layar Penutup Sesi (Emotional Closure & Survei Pascasesi) */
            <div className="space-y-7 p-7 sm:p-9">
              <div>
                <p className="text-xs font-medium tracking-widest uppercase text-[#1f4e46]">
                  Sesi Selesai
                </p>
                <h2 className="font-editorial mt-2 text-2xl leading-snug text-[#1c2420] sm:text-3xl">
                  Terima kasih sudah meluangkan waktu untuk dirimu sendiri hari
                  ini.
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#5d6660]">
                  Riwayat percakapan ini sudah dijadwalkan untuk dihapus
                  permanen dalam maksimal 24 jam.
                </p>
              </div>

              {/* 1. Refleksi Langkah Kecil (Privat di perangkat pengguna) */}
              <div className="space-y-2.5 border-t border-[#ebe4d8] pt-6">
                <label className="block text-sm font-medium text-[#1c2420]">
                  Kalau ada satu hal ringan untuk dirimu setelah ini{" "}
                  <span className="font-normal text-[#7e8781]">
                    (boleh dikosongkan)
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {CLOSURE_MICRO_STEPS.map((stepText) => (
                    <button
                      key={stepText}
                      type="button"
                      onClick={() => setClosingStepNote(stepText)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-xs transition",
                        closingStepNote === stepText
                          ? "border-[#1f4e46] bg-[#1f4e46]/8 font-medium text-[#1c2420]"
                          : "border-[#e2d9cb] bg-[#faf7f2] text-[#525c56] hover:border-[#1f4e46]/50"
                      )}
                    >
                      {stepText}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={closingStepNote}
                  onChange={(e) => setClosingStepNote(e.target.value)}
                  placeholder="Atau tidak perlu menulis apa-apa — cukup istirahat dulu..."
                  className="mt-1 w-full rounded-xl border border-[#e2d9cb] bg-[#faf7f2]/60 px-4 py-2.5 text-xs text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-white"
                />
              </div>

              {/* 2. Survei Kepuasan Pascasesi 1 Klik (Tersimpan Anonim ke Supabase) */}
              <div className="space-y-3 border-t border-[#ebe4d8] pt-6">
                <div className="text-sm font-medium text-[#1c2420]">
                  Sejujurnya, bagaimana rasanya setelah obrolan ini?
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {RELIEF_SCALE.map((item) => {
                    const active = reliefScore === item.score;
                    return (
                      <button
                        key={item.score}
                        type="button"
                        disabled={savingFeedback}
                        onClick={() => handleSaveFeedback(item.score)}
                        className={cn(
                          "rounded-2xl border px-2 py-3 text-center transition",
                          active
                            ? "border-[#1f4e46] bg-[#1f4e46] text-[#faf7f2]"
                            : "border-[#e2d9cb] bg-[#faf7f2]/70 text-[#454f49] hover:border-[#1f4e46]/60"
                        )}
                      >
                        <div className="text-base font-semibold tabular-nums">
                          {item.score}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-tight opacity-85">
                          {item.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {feedbackSaved && reliefScore !== null && (
                  <div className="rounded-2xl bg-[#faf7f2] px-4 py-3.5 text-xs leading-relaxed text-[#4b554f]">
                    {reliefScore <= 2 ? (
                      <p>
                        Terima kasih sudah jujur. Tidak apa-apa kalau rasanya
                        masih berat setelah satu obrolan — satu sesi memang
                        tidak selalu cukup. Kamu boleh beristirahat di Ruang
                        Jeda tanpa tuntutan apa pun, atau menghubungi{" "}
                        <a
                          href="tel:119"
                          className="font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4"
                        >
                          119 ext. 8
                        </a>{" "}
                        jika butuh dukungan profesional sekarang.
                      </p>
                    ) : (
                      <p className="inline-flex items-center gap-1.5 font-medium text-[#1f4e46]">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        Terima kasih sudah berbagi. Semoga sisa harimu terasa
                        sedikit lebih ringan.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-[#ebe4d8] pt-5">
                <Link
                  href="/tenang?mode=pause"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-3 text-xs font-medium text-[#faf7f2] hover:bg-[#173c36]"
                >
                  <span>Istirahat di Ruang Jeda</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setClosedSession(false);
                    setFeedbackSaved(false);
                    setReliefScore(null);
                    setSessionMeta((prev) => ({ ...prev, status: "ACTIVE" }));
                  }}
                  className="rounded-full border border-[#d8cfc1] px-5 py-3 text-xs font-medium text-[#4a534d] hover:border-[#1c2420]"
                >
                  Buka ulang sesi demo
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Bar Preferensi Emosional (Mahasiswa pilih batasan; Konselor melihat kebutuhannya) */}
              <div className="border-b border-[#ebe4d8] bg-[#faf7f2]/70 px-6 py-3">
                {activeViewRole === "SEEKER" ? (
                  <div className="space-y-2">
                    <div className="text-[11px] font-medium text-[#646e68]">
                      Butuh ditemani seperti apa sekarang?
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SUPPORT_BOUNDARIES.map((b) => {
                        const active = supportBoundary === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSupportBoundary(b.id)}
                            className={cn(
                              "rounded-full border px-3 py-1 text-[11px] transition",
                              active
                                ? "border-[#1f4e46] bg-[#1f4e46]/10 font-medium text-[#1f4e46]"
                                : "border-[#e2d9cb] bg-[#fffdf9] text-[#5d6660] hover:border-[#1f4e46]/50"
                            )}
                          >
                            {b.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#4b554f]">
                    <span className="font-semibold text-[#1f4e46]">
                      Preferensi mahasiswa:{" "}
                    </span>
                    {
                      SUPPORT_BOUNDARIES.find((b) => b.id === supportBoundary)
                        ?.peerHint
                    }
                  </p>
                )}
              </div>

              <div className="flex h-[420px] flex-col gap-4 overflow-y-auto px-6 py-6">
                {messages.length === 0 && activeViewRole === "SEEKER" && (
                  <div className="my-auto space-y-2 text-center">
                    <p className="font-editorial text-xl text-[#1c2420]">
                      Tidak perlu mulai dari cerita yang rapi.
                    </p>
                    <p className="mx-auto max-w-sm text-xs leading-relaxed text-[#646e68]">
                      {arrivedFromMood
                        ? "Kamu tidak harus menjelaskan ulang dari nol — tulis sepatah kata saja, atau pakai salah satu pembuka di bawah."
                        : "Kalau bingung harus mulai dari mana, kamu boleh pilih salah satu kalimat pembuka di bawah atau cukup sapa dulu."}
                    </p>
                  </div>
                )}

                {messages.map((msg) => {
                  if (msg.sender_role === "SYSTEM") {
                    return (
                      <p
                        key={msg.id}
                        className="mx-auto max-w-md py-1 text-center text-[11px] leading-relaxed text-[#7c857f]"
                      >
                        {msg.content}
                      </p>
                    );
                  }

                  const isMine = msg.sender_role === activeViewRole;
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex flex-col gap-1",
                        isMine ? "items-end" : "items-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                          isMine
                            ? "rounded-br-sm bg-[#1f4e46] text-[#faf7f2]"
                            : "rounded-bl-sm bg-[#f2ece2] text-[#1c2420]"
                        )}
                      >
                        {msg.content}
                      </div>
                      {msg.safety_flag === "SOFT_WARNING" &&
                        activeViewRole === "PEER" && (
                          <p className="mt-0.5 text-[11px] font-medium text-[#b86b4b]">
                            Catatan pendamping: terdeteksi ungkapan kelelahan
                            berat — dengarkan lebih dekat &amp; siapkan jalur
                            bantuan darurat bila perlu.
                          </p>
                        )}
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSendMessage}
                className="space-y-2.5 border-t border-[#ebe4d8] bg-[#faf7f2]/60 px-4 py-3.5"
              >
                {activeViewRole === "SEEKER" &&
                  !messages.some((m) => m.sender_role === "SEEKER") && (
                    <div className="flex flex-wrap gap-1.5 px-1">
                      {CONVERSATION_STARTERS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          onClick={() => setDraft(starter)}
                          className="rounded-full border border-[#e2d9cb] bg-[#fffdf9] px-3 py-1 text-[11px] text-[#525c56] transition hover:border-[#1f4e46]/60 hover:text-[#1c2420]"
                        >
                          &ldquo;{starter}&rdquo;
                        </button>
                      ))}
                    </div>
                  )}

                <div className="flex items-center gap-2 rounded-full border border-[#dfd6c7] bg-[#fffdf9] py-1.5 pr-1.5 pl-4 focus-within:border-[#1f4e46]">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      activeViewRole === "SEEKER"
                        ? "Tulis apa adanya, tidak perlu rapi..."
                        : "Tulis balasan empatik atau pilih dari panduan OARS..."
                    }
                    className="flex-1 bg-transparent text-sm text-[#1c2420] placeholder:text-[#969e98] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Kirim pesan"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1f4e46] text-[#faf7f2] transition hover:bg-[#173c36] disabled:bg-[#d8d0c3]"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>

        {activeViewRole === "PEER" && (
          <div className="lg:col-span-5">
            <PfaGuidePanel
              onInsertTemplate={(tpl) => setDraft(tpl)}
              onManualEscalate={handleManualEscalate}
              escalating={escalating}
              disabled={crisisState.active || closedSession}
            />
          </div>
        )}
      </div>
    </div>
  );
}
