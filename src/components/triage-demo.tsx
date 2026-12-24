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
  "Merasa gelisah, cemas, atau tegang terus-menerus",
  "Sulit berhenti mengkhawatirkan banyak hal di kepala",
  "Kehilangan tenaga atau minat melakukan hal-hal yang biasanya dijalani",
  "Merasa murung, berat, atau seperti kehilangan harapan",
] as const;

const LIKERT_OPTIONS = [
  { value: 0, label: "Tidak terasa belakangan ini" },
  { value: 1, label: "Muncul di beberapa hari" },
  { value: 2, label: "Cukup sering, lebih dari separuh waktu" },
  { value: 3, label: "Hampir setiap hari" },
] as const;

type MoodId =
  | "worthless"
  | "angry"
  | "numb"
  | "overwhelmed"
  | "tired"
  | "unsure";

const EMOTIONAL_CHECKINS: Array<{
  id: MoodId;
  label: string;
  response: string;
  gentleNote: string;
  tenangMode: "pause" | "release" | "grounding";
}> = [
  {
    id: "worthless",
    label: "Merasa tidak berguna / gagal",
    response:
      "Rasa merasa tidak berguna itu melelahkan sekali — apalagi saat kamu sebenarnya sudah berusaha bertahan sampai hari ini, tapi di kepala tetap terasa belum cukup.",
    gentleNote:
      "Kamu tidak harus membuktikan apa pun atau langsung merasa lebih baik di sini.",
    tenangMode: "pause",
  },
  {
    id: "angry",
    label: "Marah / muak / kesal",
    response:
      "Wajar kalau rasanya penuh sesak dan ingin meledak. Kamu tidak harus langsung tenang atau berpura-pura baik-baik saja sekarang.",
    gentleNote:
      "Rasa marahmu punya alasan untuk ada — di sini kamu boleh jujur tanpa diceramahi.",
    tenangMode: "release",
  },
  {
    id: "numb",
    label: "Kosong / mati rasa",
    response:
      "Kadang yang paling berat bukan sedihnya, tapi saat semuanya terasa hambar dan jauh. Kalau hari ini tenagamu cuma cukup untuk diam dan membaca layar ini, itu sudah cukup.",
    gentleNote:
      "Tidak ada latihan wajib atau target apa pun yang harus kamu selesaikan sekarang.",
    tenangMode: "pause",
  },
  {
    id: "overwhelmed",
    label: "Kewalahan / kepala penuh",
    response:
      "Saat terlalu banyak hal menumpuk sekaligus, wajar kalau kepala rasanya ingin berhenti bekerja sebentar.",
    gentleNote:
      "Kita tidak perlu membereskan semuanya hari ini — cukup ambil ruang sebentar dulu.",
    tenangMode: "grounding",
  },
  {
    id: "tired",
    label: "Capek menjelaskan ke orang lain",
    response:
      "Melelahkan ya, harus terus menjelaskan kenapa rasanya berat ke orang yang ujung-ujungnya cuma menyuruh sabar atau bersyukur.",
    gentleNote:
      "Di sini kamu boleh cerita sepotong-sepotong, atau tidak banyak kata dulu.",
    tenangMode: "pause",
  },
  {
    id: "unsure",
    label: "Nggak tahu persis, cuma berat",
    response:
      "Tidak apa-apa kalau belum bisa menamai perasaanmu sendiri. Rasa berat itu tetap nyata meskipun belum ada kata yang pas untuk menjelaskannya.",
    gentleNote:
      "Kamu boleh berhenti di sini sebentar, atau lanjut pelan-pelan kalau sudah siap.",
    tenangMode: "pause",
  },
];

type FlowStep = "welcome" | "consent" | "phq" | "context" | "result";

export function TriageDemo() {
  const router = useRouter();
  const [step, setStep] = useState<FlowStep>("welcome");
  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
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

  const activeMood = EMOTIONAL_CHECKINS.find((m) => m.id === selectedMood);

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
      setErrorMsg("Pilih minimal satu hal yang paling dekat dengan situasimu.");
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
        setErrorMsg(data.error || "Belum bisa memproses sekarang. Coba lagi.");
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
        const moodParam = selectedMood
          ? `&mood=${encodeURIComponent(selectedMood)}`
          : "";
        router.push(
          `/chat?session=${encodeURIComponent(data.session_id)}${moodParam}`
        );
      }
    } finally {
      setMatching(false);
    }
  }

  function handleRestart() {
    setQuestionIndex(0);
    setResult(null);
    setErrorMsg(null);
    setStep("welcome");
  }

  const chatHref = selectedMood
    ? `/chat?mood=${encodeURIComponent(selectedMood)}`
    : "/chat";
  const tenangHref = activeMood
    ? `/tenang?mode=${activeMood.tenangMode}`
    : "/tenang";

  // 1. Layar Sambutan Emosional — Dengar & akui perasaan dulu sebelum kuesioner
  if (step === "welcome") {
    return (
      <div className="space-y-9">
        <div className="space-y-4">
          <p className="text-xs font-medium tracking-widest uppercase text-[#b86b4b]">
            Ruang Cerita Kampus
          </p>
          <h1 className="font-editorial text-4xl leading-[1.16] text-[#1c2420] sm:text-5xl">
            Kamu tidak harus pura-pura baik-baik saja hari ini.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-[#525c56]">
            Entah lagi marah, kosong, lelah, atau merasa gagal — kamu boleh
            mampir di sini apa adanya. Namamu tidak pernah tampil, dan tidak ada
            tuntutan untuk langsung merasa kuat.
          </p>
        </div>

        {/* Emotional Check-in: 1 ketukan jujur tanpa terasa seperti tes */}
        <div className="space-y-4 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-6 sm:p-8">
          <div>
            <p className="text-sm font-medium text-[#1c2420]">
              Apa yang paling mendekati rasamu saat ini?
            </p>
            <p className="mt-1 text-xs text-[#6f7771]">
              Cukup pilih kalau mau — ini sepenuhnya privat di layarmu dan tidak
              dicatat ke mana pun.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {EMOTIONAL_CHECKINS.map((mood) => {
              const active = selectedMood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setSelectedMood(mood.id)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-xs font-medium transition",
                    active
                      ? "border-[#1f4e46] bg-[#1f4e46] text-[#faf7f2]"
                      : "border-[#dfd6c7] bg-[#faf7f2] text-[#3d4741] hover:border-[#1f4e46]/60 hover:bg-[#f4eee4]"
                  )}
                >
                  {mood.label}
                </button>
              );
            })}
          </div>

          {activeMood ? (
            <div className="space-y-5 border-t border-[#ebe4d8] pt-5">
              <div className="space-y-2">
                <p className="font-editorial text-xl leading-relaxed text-[#1c2420]">
                  {activeMood.response}
                </p>
                <p className="text-sm leading-relaxed text-[#5d6660]">
                  {activeMood.gentleNote}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep("consent")}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-3 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
                >
                  <span>Cerita dengan teman sebaya</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <Link
                  href={tenangHref}
                  className="rounded-full border border-[#d8cfc1] px-5 py-3 text-xs font-medium text-[#3c4640] transition hover:border-[#1c2420]"
                >
                  Aku butuh jeda tanpa banyak bicara
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 border-t border-[#ebe4d8] pt-5">
              <button
                type="button"
                onClick={() => setStep("consent")}
                className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-3 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
              >
                <span>Langsung cerita dengan teman sebaya</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <Link
                href="/tenang?mode=pause"
                className="text-xs font-medium text-[#4a534d] underline decoration-[#cfc5b5] underline-offset-4 transition hover:text-[#1c2420]"
              >
                Atau sekadar berhenti sejenak di Ruang Tenang
              </Link>
            </div>
          )}
        </div>

        {/* 3 Janji Privasi dalam tipografi murni */}
        <div className="grid gap-6 border-t border-[#e5ddd0] pt-7 sm:grid-cols-3">
          <div>
            <div className="text-xs font-semibold text-[#1c2420]">
              Anonim &amp; tidak menghakimi
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#646e68]">
              Identitas aslimu tidak pernah muncul di ruang obrolan maupun
              terbuka ke pihak kampus.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1c2420]">
              Tidak disimpan permanen
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#646e68]">
              Percakapan otomatis terhapus maksimal 24 jam setelah sesi selesai.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#1c2420]">
              Jalur bantuan profesional
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#646e68]">
              Kalau bebanmu terasa terlalu berat untuk ditahan sendiri, jalur ke
              psikolog &amp; 119 ext. 8 selalu tersedia.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Informed Consent (Jelas, jujur, tidak terasa seperti kontrak hukum)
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
            Sebelum kita menghubungkanmu, ada tiga hal jujur yang perlu kamu
            tahu.
          </h2>
        </div>

        <ol className="space-y-4 border-y border-[#ebe4d8] py-6 text-sm leading-relaxed text-[#4b554f]">
          <li className="flex gap-3.5">
            <span className="font-editorial text-base text-[#b86b4b]">01</span>
            <span>
              Teman sebaya di sini hadir untuk <strong>mendengarkan</strong>,
              bukan menggantikan psikolog, psikiater, atau layanan gawat darurat
              medis.
            </span>
          </li>
          <li className="flex gap-3.5">
            <span className="font-editorial text-base text-[#b86b4b]">02</span>
            <span>
              Kamu tampil dengan <strong>alias anonim</strong>, dan seluruh isi
              obrolan dihapus otomatis maksimal 24 jam setelah sesi selesai.
            </span>
          </li>
          <li className="flex gap-3.5">
            <span className="font-editorial text-base text-[#b86b4b]">03</span>
            <span>
              Kalau sistem mendeteksi kondisi darurat atau keinginan menyakiti
              diri, kami akan langsung membukakan akses bantuan profesional demi
              keselamatanmu.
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
            Saya mengerti batas dukungan sebaya ini dan ingin melanjutkan pelan-pelan.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!consentChecked}
            onClick={() => {
              setQuestionIndex(0);
              setStep("phq");
            }}
            className={cn(
              "flex-1 rounded-full px-6 py-3.5 text-sm font-medium transition",
              consentChecked
                ? "bg-[#1f4e46] text-[#faf7f2] hover:bg-[#173c36]"
                : "cursor-not-allowed bg-[#e8e1d6] text-[#9b968d]"
            )}
          >
            Lanjutkan
          </button>
          <Link
            href={chatHref}
            className="px-3 py-2 text-xs font-medium text-[#646e68] underline decoration-[#d6ccbc] underline-offset-4 hover:text-[#1c2420]"
          >
            Lewati &amp; langsung ke ruang obrolan
          </Link>
        </div>
      </div>
    );
  }

  // 3. PHQ-4 Progressive Stepper (Pelan, tanpa kesan ujian/nilai)
  if (step === "phq") {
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
            <div className="flex items-center gap-1.5" aria-label="Progres">
              {[0, 1, 2, 3, 4].map((dot) => (
                <span
                  key={dot}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    dot === questionIndex
                      ? "w-5 bg-[#1f4e46]"
                      : dot < questionIndex
                        ? "w-1.5 bg-[#1f4e46]/45"
                        : "w-1.5 bg-[#e2d9cb]"
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#8a7d6d]">
            Supaya kami bisa menempatkanmu di pendampingan yang paling aman —
            dalam 2 minggu terakhir, seberapa sering kamu...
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
          <div className="flex items-center gap-1.5" aria-label="Langkah terakhir">
            {[0, 1, 2, 3, 4].map((dot) => (
              <span
                key={dot}
                className={cn(
                  "h-1.5 rounded-full",
                  dot === 4 ? "w-5 bg-[#1f4e46]" : "w-1.5 bg-[#1f4e46]/45"
                )}
              />
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-editorial text-2xl text-[#1c2420] sm:text-3xl">
            Bagian mana yang paling banyak menyita energimu?
          </h2>
          <p className="mt-1.5 text-xs text-[#646e68]">
            Pilih 1 atau 2 yang paling dekat — tidak harus lengkap.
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
              Ada yang ingin kamu tumpahkan sedikit di sini?{" "}
              <span className="font-normal text-[#7e8781]">(boleh kosong)</span>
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
            placeholder="Tidak perlu rapi. Misalnya: capek banget minggu ini, rasanya semua yang kulakukan salah, atau cuma pengen ada yang dengerin..."
            className="mt-2.5 w-full resize-none rounded-2xl border border-[#e2d9cb] bg-[#faf7f2]/70 p-4 text-sm leading-relaxed text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-[#fffdf9]"
          />
          <p className="mt-1.5 text-[11px] text-[#7a827d]">
            Teks ini tidak disimpan ke statistik kampus — hanya memastikan kamu
            langsung diarahkan ke bantuan yang tepat kalau sedang dalam kondisi
            darurat.
          </p>
        </div>

        {errorMsg && <p className="text-xs text-[#b86b4b]">{errorMsg}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[#1f4e46] px-6 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:opacity-60"
        >
          {loading ? "Menyiapkan ruang untukmu..." : "Siapkan ruang ceritaku"}
        </button>
      </form>
    );
  }

  // 5. Hasil — Tanpa angka skor yang menginvalidasi, tetap hangat & jujur
  if (step === "result" && result) {
    if (result.risk_tier === "CRITICAL") {
      return (
        <CrisisInterventionCard
          triggerSource="AI_TRIAGE"
          crisisResources={result.crisis_resources}
          debugInfo={`PHQ-4: ${result.phq4_score}/12 · Layer: ${result.safety_metadata?.layer_triggered} (${result.safety_metadata?.latency_ms} ms)`}
          onReset={handleRestart}
          resetLabel="Kembali ke awal"
        />
      );
    }

    const isModerate = result.risk_tier === "MODERATE";

    return (
      <div className="space-y-7 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
        <div className="space-y-3">
          <p className="text-xs font-medium text-[#1f4e46]">
            {isModerate
              ? "Ruang prioritas dengan pendamping sebaya senior"
              : "Ruang cerita anonim siap untukmu"}
          </p>
          <h2 className="font-editorial text-2xl leading-snug text-[#1c2420] sm:text-3xl">
            Terima kasih sudah jujur tentang apa yang kamu bawa hari ini.
          </h2>
          <p className="text-sm leading-relaxed text-[#525c56]">
            {isModerate
              ? "Apa yang kamu rasakan terdengar sangat menguras tenaga. Kamu tidak harus menanggungnya sendirian — kami siapkan jalur prioritas agar kamu bisa segera bercerita dengan teman sebaya senior secara anonim."
              : "Sekecil atau sebesar apa pun rasanya di kepalamu sekarang, perasaanmu tetap layak didengar. Kamu bisa langsung bercerita dengan teman sebaya, atau mengambil jeda dulu tanpa tuntutan apa pun."}
          </p>
        </div>

        <div className="rounded-2xl bg-[#faf7f2] px-5 py-4 text-xs leading-relaxed text-[#525c56]">
          <span className="font-medium text-[#1c2420]">
            Kamu memegang kendali penuh:
          </span>{" "}
          kamu bebas memilih untuk sekadar didengarkan tanpa dinasihati, diam
          sejenak, atau berhenti kapan saja. Perkiraan terhubung sekitar{" "}
          <strong className="text-[#1c2420]">
            {result.estimated_wait_minutes} menit
          </strong>
          .
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={matching}
            onClick={handleEnterQueue}
            className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-7 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:opacity-60"
          >
            <span>
              {matching ? "Menghubungkan..." : "Masuk ke ruang obrolan"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <Link
            href={tenangHref}
            className="rounded-full border border-[#d8cfc1] px-5 py-3 text-xs font-medium text-[#3c4640] transition hover:border-[#1c2420]"
          >
            Ambil jeda dulu di Ruang Tenang
          </Link>

          <button
            type="button"
            onClick={handleRestart}
            className="rounded-full px-3 py-3 text-xs font-medium text-[#646e68] hover:text-[#1c2420]"
          >
            Kembali ke awal
          </button>
        </div>

        <details className="border-t border-[#ebe4d8] pt-4 text-[11px] text-[#8a928d]">
          <summary className="cursor-pointer hover:text-[#1c2420]">
            Info teknis sistem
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
