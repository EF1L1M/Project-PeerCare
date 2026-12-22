"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CrisisInterventionCard } from "@/components/crisis-intervention-card";
import {
  STRESSOR_OPTIONS,
  type StressorTag,
  type TriageEvaluateResponse,
} from "@/types/database";
import { cn } from "@/lib/utils";

const PHQ4_QUESTIONS = [
  "Merasa gugup, cemas, atau tegang",
  "Sulit menghentikan atau mengendalikan rasa khawatir",
  "Kurang bersemangat atau kehilangan minat melakukan sesuatu",
  "Merasa sedih, murung, atau putus asa",
] as const;

const LIKERT_OPTIONS = [
  { value: 0, label: "Tidak pernah" },
  { value: 1, label: "Beberapa hari" },
  { value: 2, label: "Lebih dari separuh waktu" },
  { value: 3, label: "Hampir setiap hari" },
] as const;

type FlowStep = "welcome" | "consent" | "phq" | "context" | "result";

export function TriageDemo() {
  const router = useRouter();
  const [step, setStep] = useState<FlowStep>("welcome");
  const [consentChecked, setConsentChecked] = useState(false);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<[number, number, number, number]>([
    0, 0, 0, 0,
  ]);
  const [selectedStressors, setSelectedStressors] = useState<StressorTag[]>([
    "akademik",
  ]);
  const [initialNote, setInitialNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<TriageEvaluateResponse | null>(null);

  function selectAnswerAndAdvance(value: number) {
    setAnswers((prev) => {
      const next = [...prev] as [number, number, number, number];
      next[questionIndex] = value;
      return next;
    });

    if (questionIndex < PHQ4_QUESTIONS.length - 1) {
      setQuestionIndex((prev) => prev + 1);
    } else {
      setStep("context");
    }
  }

  function toggleStressor(tag: StressorTag) {
    setSelectedStressors((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((item) => item !== tag);
      }
      if (prev.length >= 2) {
        return [prev[1], tag];
      }
      return [...prev, tag];
    });
  }

  async function handleEvaluate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedStressors.length === 0) {
      setErrorMsg("Pilih minimal satu topik yang sedang terasa berat.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/triage/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phq4_answers: answers,
          stressor_tags: selectedStressors,
          initial_note: initialNote,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Belum bisa memproses cek singkat ini.");
        return;
      }

      setResult(data as TriageEvaluateResponse);
      setStep("result");
    } catch {
      setErrorMsg("Koneksi terputus sebentar. Coba tekan sekali lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEnterQueue() {
    if (!result) return;
    setMatching(true);
    try {
      const res = await fetch("/api/sessions/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessment_id: result.assessment_id,
          phq4_score: result.phq4_score,
          risk_tier: result.risk_tier,
          stressor_tags: selectedStressors,
        }),
      });
      const data = await res.json();
      if (res.ok && data.session_id) {
        router.push(`/chat?session=${encodeURIComponent(data.session_id)}`);
      }
    } finally {
      setMatching(false);
    }
  }

  function handleRestart() {
    setQuestionIndex(0);
    setResult(null);
    setErrorMsg(null);
    setStep("phq");
  }

  // 1. Layar Sambutan Hangat (Warm Editorial — 1 fokus utama)
  if (step === "welcome") {
    return (
      <div className="space-y-10">
        <div className="space-y-5">
          <p className="text-xs font-medium tracking-widest uppercase text-[#b86b4b]">
            Ruang Cerita Kampus
          </p>
          <h1 className="font-editorial text-4xl leading-[1.15] text-[#1c2420] sm:text-5xl">
            Lagi banyak pikiran hari ini?
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-[#525c56]">
            Ceritakan pelan-pelan bersama teman sebaya terlatih di kampusmu.
            Namamu tidak pernah tampil di ruang obrolan, dan percakapan terhapus
            otomatis setelah sesi berakhir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setStep("consent")}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#1f4e46] px-7 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
          >
            <span>Mulai cek singkat</span>
            <span className="text-xs opacity-75">· 1 menit</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <Link
            href="/chat"
            className="px-2 py-2 text-sm font-medium text-[#4a534d] underline decoration-[#cfc5b5] underline-offset-4 transition hover:text-[#1c2420] hover:decoration-[#1c2420]"
          >
            Buka ruang obrolan
          </Link>
        </div>

        {/* 3 Janji Privasi dalam tipografi murni (tanpa kotak ikon AI) */}
        <div className="grid gap-6 border-t border-[#e5ddd0] pt-8 sm:grid-cols-3">
          <div>
            <div className="text-xs font-semibold text-[#1c2420]">
              Identitas terpisah
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#646e68]">
              Email kampus hanya untuk verifikasi; obrolan memakai alias acak.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1c2420]">
              Terhapus dalam 24 jam
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#646e68]">
              Isi chat tidak disimpan jangka panjang maupun dibuka ke admin.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1c2420]">
              Jalur bantuan darurat
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#646e68]">
              Jika bebanmu terasa terlalu berat, kami arahkan langsung ke
              psikolog.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Informed Consent (Hangat, jelas, tidak terasa seperti syarat hukum kaku)
  if (step === "consent") {
    return (
      <div className="space-y-7 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
        <div>
          <button
            type="button"
            onClick={() => setStep("welcome")}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646e68] hover:text-[#1c2420]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali
          </button>
          <h2 className="font-editorial mt-4 text-2xl text-[#1c2420] sm:text-3xl">
            Sebelum kita mulai, ada tiga hal yang perlu kamu tahu.
          </h2>
        </div>

        <ol className="space-y-4 border-y border-[#ebe4d8] py-6 text-sm leading-relaxed text-[#4b554f]">
          <li className="flex gap-3.5">
            <span className="font-editorial text-base text-[#b86b4b]">01</span>
            <span>
              Ini adalah ruang <strong>dukungan teman sebaya non-medis</strong>,
              bukan pengganti psikoterapi klinis atau layanan gawat darurat.
            </span>
          </li>
          <li className="flex gap-3.5">
            <span className="font-editorial text-base text-[#b86b4b]">02</span>
            <span>
              Kamu akan tampil dengan <strong>alias anonim</strong>. Seluruh
              pesan obrolan dihapus permanen maksimal 24 jam setelah sesi
              selesai.
            </span>
          </li>
          <li className="flex gap-3.5">
            <span className="font-editorial text-base text-[#b86b4b]">03</span>
            <span>
              Demi keselamatanmu, sistem membantu mengenali tanda kondisi krisis
              agar kamu segera terhubung dengan psikolog atau <em>hotline</em>{" "}
              profesional.
            </span>
          </li>
        </ol>

        <label className="flex cursor-pointer items-start gap-3 text-sm text-[#2d3631]">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-[#cfc5b5] accent-[#1f4e46]"
          />
          <span>
            Saya mengerti bahwa ini adalah dukungan sebaya non-medis dan siap
            melanjutkan ke 4 pertanyaan singkat.
          </span>
        </label>

        <button
          type="button"
          disabled={!consentChecked}
          onClick={() => {
            setQuestionIndex(0);
            setStep("phq");
          }}
          className={cn(
            "w-full rounded-full px-6 py-3.5 text-sm font-medium transition",
            consentChecked
              ? "bg-[#1f4e46] text-[#faf7f2] hover:bg-[#173c36]"
              : "cursor-not-allowed bg-[#e8e1d6] text-[#9b968d]"
          )}
        >
          Saya paham, lanjutkan
        </button>
      </div>
    );
  }

  // 3. PHQ-4 Progressive Stepper (1 pertanyaan per layar — tenang & tidak melelahkan)
  if (step === "phq") {
    const progressPercent = ((questionIndex + 1) / 5) * 100;

    return (
      <div className="space-y-7 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
        <div>
          <div className="flex items-center justify-between text-xs text-[#6f7771]">
            <button
              type="button"
              onClick={() => {
                if (questionIndex === 0) setStep("consent");
                else setQuestionIndex((prev) => prev - 1);
              }}
              className="inline-flex items-center gap-1.5 font-medium hover:text-[#1c2420]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Sebelumnya
            </button>
            <span className="tabular-nums">
              {questionIndex + 1} dari 5
            </span>
          </div>

          <div className="mt-3 h-[2px] w-full overflow-hidden rounded-full bg-[#ebe4d8]">
            <div
              className="h-full bg-[#1f4e46] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#8a7d6d]">
            Dalam 2 minggu terakhir, seberapa sering kamu...
          </p>
          <h2 className="font-editorial mt-2.5 text-2xl leading-snug text-[#1c2420] sm:text-3xl">
            {PHQ4_QUESTIONS[questionIndex]}?
          </h2>
        </div>

        <div className="space-y-2.5">
          {LIKERT_OPTIONS.map((opt) => {
            const selected = answers[questionIndex] === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => selectAnswerAndAdvance(opt.value)}
                className={cn(
                  "flex w-full items-center justify-between rounded-2xl border px-5 py-4 text-left text-sm transition",
                  selected
                    ? "border-[#1f4e46] bg-[#1f4e46]/6 font-medium text-[#1c2420]"
                    : "border-[#e5ddd0] bg-[#faf7f2]/50 text-[#3c4640] hover:border-[#1f4e46]/50 hover:bg-[#faf7f2]"
                )}
              >
                <span>{opt.label}</span>
                <ArrowRight className="h-4 w-4 text-[#9ea6a0]" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 4. Langkah Terakhir: Pemicu Stres & Cerita Singkat
  if (step === "context") {
    return (
      <form
        onSubmit={handleEvaluate}
        className="space-y-7 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10"
      >
        <div>
          <div className="flex items-center justify-between text-xs text-[#6f7771]">
            <button
              type="button"
              onClick={() => {
                setQuestionIndex(3);
                setStep("phq");
              }}
              className="inline-flex items-center gap-1.5 font-medium hover:text-[#1c2420]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Sebelumnya
            </button>
            <span>Langkah terakhir · 5 dari 5</span>
          </div>
          <div className="mt-3 h-[2px] w-full overflow-hidden rounded-full bg-[#ebe4d8]">
            <div className="h-full w-full bg-[#1f4e46]" />
          </div>
        </div>

        <div>
          <h2 className="font-editorial text-2xl text-[#1c2420] sm:text-3xl">
            Apa yang paling menyita pikiranmu belakangan ini?
          </h2>
          <p className="mt-1.5 text-xs text-[#646e68]">
            Pilih 1 atau 2 hal yang paling dekat dengan situasimu.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {STRESSOR_OPTIONS.map((item) => {
              const active = selectedStressors.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleStressor(item.id)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-xs font-medium transition",
                    active
                      ? "border-[#1f4e46] bg-[#1f4e46] text-[#faf7f2]"
                      : "border-[#dcd3c4] bg-[#faf7f2] text-[#454f49] hover:border-[#1f4e46]/60"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label
              htmlFor="initial_note"
              className="text-sm font-medium text-[#1c2420]"
            >
              Mau menuliskan sedikit ceritamu?{" "}
              <span className="font-normal text-[#7e8781]">(opsional)</span>
            </label>
            <span className="text-[11px] tabular-nums text-[#8a938d]">
              {initialNote.length}/300
            </span>
          </div>
          <textarea
            id="initial_note"
            rows={4}
            maxLength={300}
            value={initialNote}
            onChange={(e) => setInitialNote(e.target.value)}
            placeholder="Misalnya: dua minggu ini susah tidur karena revisi skripsi dan takut mengecewakan orang tua..."
            className="mt-2.5 w-full resize-none rounded-2xl border border-[#e2d9cb] bg-[#faf7f2]/70 p-4 text-sm leading-relaxed text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-[#fffdf9]"
          />
          <p className="mt-1.5 text-[11px] text-[#7a827d]">
            Catatan ini tidak pernah disimpan ke statistik kampus — hanya
            membantu kami memastikan kamu diarahkan ke pendampingan yang aman.
          </p>
        </div>

        {errorMsg && <p className="text-xs text-[#b86b4b]">{errorMsg}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[#1f4e46] px-6 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:opacity-60"
        >
          {loading ? "Menyiapkan ruang untukmu..." : "Lihat ruang yang cocok"}
        </button>
      </form>
    );
  }

  // 5. Hasil Triase
  if (step === "result" && result) {
    if (result.risk_tier === "CRITICAL") {
      return (
        <CrisisInterventionCard
          triggerSource="AI_TRIAGE"
          crisisResources={result.crisis_resources}
          debugInfo={`PHQ-4: ${result.phq4_score}/12 · Layer: ${result.safety_metadata?.layer_triggered} (${result.safety_metadata?.latency_ms} ms)`}
          onReset={handleRestart}
          resetLabel="Ulangi cek singkat"
        />
      );
    }

    const isModerate = result.risk_tier === "MODERATE";

    return (
      <div className="space-y-7 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
        <div>
          <p className="text-xs font-medium text-[#1f4e46]">
            {isModerate
              ? "Prioritas konselor sebaya senior"
              : "Ruang cerita sebaya tersedia"}
          </p>
          <h2 className="font-editorial mt-2 text-2xl leading-snug text-[#1c2420] sm:text-3xl">
            Terima kasih sudah mau berhenti sejenak dan mengecek perasaanmu.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#525c56]">
            {isModerate
              ? "Beban yang kamu rasakan tampak cukup menguras energi. Kami siapkan jalur antrean prioritas agar kamu segera bisa bercerita dengan konselor sebaya senior secara anonim."
              : "Kamu bisa langsung mengobrol santai dengan teman sebaya terlatih secara anonim. Tidak perlu menunggu masalah jadi terlalu berat untuk bercerita."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-8 border-y border-[#ebe4d8] py-5 text-sm">
          <div>
            <div className="text-xs text-[#7a827d]">Perkiraan waktu tunggu</div>
            <div className="mt-0.5 font-semibold text-[#1c2420]">
              Sekitar {result.estimated_wait_minutes} menit
            </div>
          </div>
          <div>
            <div className="text-xs text-[#7a827d]">Privasi sesi</div>
            <div className="mt-0.5 font-semibold text-[#1c2420]">
              Anonim · 45 menit
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={matching}
            onClick={handleEnterQueue}
            className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-7 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:opacity-60"
          >
            <span>
              {matching ? "Menghubungkan..." : "Mulai bercerita sekarang"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {!isModerate && (
            <Link
              href="/tenang"
              className="rounded-full border border-[#d8cfc1] px-5 py-3 text-xs font-medium text-[#3c4640] transition hover:border-[#1c2420]"
            >
              Coba ruang bantu-diri
            </Link>
          )}

          <button
            type="button"
            onClick={handleRestart}
            className="rounded-full px-4 py-3 text-xs font-medium text-[#5d6660] hover:text-[#1c2420]"
          >
            Ulangi cek singkat
          </button>
        </div>

        <details className="border-t border-[#ebe4d8] pt-4 text-xs text-[#7a827d]">
          <summary className="cursor-pointer hover:text-[#1c2420]">
            Detail teknis triase (untuk demo juri)
          </summary>
          <p className="mt-1.5 font-mono text-[11px] text-[#5d6660]">
            PHQ-4: {result.phq4_score}/12 · Tier: {result.risk_tier} · Pipeline:{" "}
            {result.safety_metadata?.layer_triggered} (
            {result.safety_metadata?.latency_ms} ms)
          </p>
        </details>
      </div>
    );
  }

  return null;
}
