"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface PfaGuidePanelProps {
  onInsertTemplate: (text: string) => void;
  onManualEscalate: () => void;
  escalating: boolean;
  disabled?: boolean;
}

const PFA_STEPS = {
  look: {
    label: "Amati",
    points: [
      "Perhatikan skor cek awal dan topik pemicu stres di bagian atas tanpa menanyakan nama asli.",
      "Cermati tanda bahaya akut: keinginan menyakiti diri, rasa putus asa ekstrem, atau ancaman keselamatan.",
      "Jika muncul keraguan soal keselamatan, prioritaskan pengalihan ke bantuan darurat.",
    ],
  },
  listen: {
    label: "Dengarkan",
    points: [
      "Tahan dorongan memberi nasihat cepat (righting reflex) — validasi perasaan dulu sebelum menanggapi.",
      "Pantulkan emosi yang tersirat agar mahasiswa merasa benar-benar dipahami.",
      "Biarkan ia mengatur tempo ceritanya sendiri tanpa diburu-buru.",
    ],
  },
  link: {
    label: "Hubungkan",
    points: [
      "Bantu ia menemukan satu langkah kecil yang realistis untuk hari ini (istirahat, makan, menghubungi teman dekat).",
      "Tawarkan ruang bantu-diri (/tenang) atau layanan konseling kampus bila ia membutuhkan dukungan lanjutan.",
      "Tutup sesi dengan rangkuman hangat sebelum menekan tombol Akhiri Sesi.",
    ],
  },
} as const;

type OarsCategory = "reflect" | "open" | "affirm" | "summarize";

const OARS_TEMPLATES: Record<
  OarsCategory,
  { label: string; hint: string; phrases: string[] }
> = {
  reflect: {
    label: "Refleksi",
    hint: "Memantulkan & memvalidasi emosi (Linehan Validation)",
    phrases: [
      "Kedengarannya minggu ini benar-benar menguras tenagamu, dan wajar banget kalau kamu merasa selelah itu.",
      "Kalau aku tangkap, yang paling berat bukan cuma tugasnya, tapi juga rasa takut mengecewakan orang lain, ya?",
      "Terima kasih sudah jujur soal perasaan ini. Rasanya pasti sesak memendam semuanya sendirian.",
    ],
  },
  open: {
    label: "Terbuka",
    hint: "Pertanyaan terbuka tanpa mengarahkan",
    phrases: [
      "Dari semua yang terjadi minggu ini, bagian mana yang paling terasa berat buatmu sekarang?",
      "Biasanya, apa yang sedikit membantu kamu bernapas lebih lega waktu pikiran lagi penuh seperti ini?",
      "Kalau kamu boleh mengurangi satu beban dulu hari ini, hal apa yang paling ingin kamu taruh sebentar?",
    ],
  },
  affirm: {
    label: "Afirmasi",
    hint: "Mengakui usaha & ketangguhan mahasiswa",
    phrases: [
      "Butuh keberanian besar lho untuk mau berhenti sejenak dan mencari ruang cerita seperti malam ini.",
      "Meskipun rasanya berat, fakta bahwa kamu masih bertahan sampai titik ini menunjukkan kamu sedang berusaha sangat keras.",
      "Kamu tidak harus sempurna untuk tetap layak didengarkan dan istirahat.",
    ],
  },
  summarize: {
    label: "Rangkuman",
    hint: "Menyatukan cerita & menutup sesi dengan tenang",
    phrases: [
      "Jadi hari ini kamu sedang menghadapi tekanan yang cukup berat, dan kamu sudah memutuskan untuk mulai dari satu langkah kecil dulu, ya.",
      "Sebelum kita tutup sesi, terima kasih sudah berbagi di sini. Ingat, kamu boleh kembali lagi kapan pun butuh teman cerita.",
    ],
  },
};

export function PfaGuidePanel({
  onInsertTemplate,
  onManualEscalate,
  escalating,
  disabled = false,
}: PfaGuidePanelProps) {
  const [activeTab, setActiveTab] = useState<keyof typeof PFA_STEPS>("listen");
  const [oarsTab, setOarsTab] = useState<OarsCategory>("reflect");
  const [confirmEscalate, setConfirmEscalate] = useState(false);

  const currentStep = PFA_STEPS[activeTab];
  const currentOars = OARS_TEMPLATES[oarsTab];

  return (
    <aside className="rounded-3xl border border-[#e6e4df] bg-white p-6 text-[#1c2420]">
      <div className="flex items-baseline justify-between border-b border-[#eceae4] pb-3.5">
        <h2 className="text-sm font-semibold tracking-tight">
          Catatan Pendamping (PFA &amp; OARS)
        </h2>
        <span className="text-[11px] text-[#7a827d]">Look · Listen · Link</span>
      </div>

      {/* Tab PFA WHO */}
      <div className="mt-4 flex gap-5 border-b border-[#eceae4]">
        {(Object.keys(PFA_STEPS) as Array<keyof typeof PFA_STEPS>).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={cn(
              "relative pb-2.5 text-xs transition-colors",
              activeTab === key
                ? "font-semibold text-[#1f4e46]"
                : "text-[#6f7771] hover:text-[#1c2420]"
            )}
          >
            {PFA_STEPS[key].label}
            {activeTab === key && (
              <span className="absolute right-0 -bottom-[1px] left-0 h-[2px] bg-[#1f4e46]" />
            )}
          </button>
        ))}
      </div>

      <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#4b554f]">
        {currentStep.points.map((point) => (
          <li key={point} className="flex items-start gap-2.5">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#1f4e46]" />
            <span>{point}</span>
          </li>
        ))}
      </ul>

      {/* Kerangka OARS (Motivational Interviewing) */}
      <div className="mt-6 border-t border-[#eceae4] pt-5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-xs font-semibold text-[#1c2420]">
            Respon OARS (klik untuk salin)
          </div>
          <span className="text-[10px] tracking-wide uppercase text-[#8a918c]">
            Motivational Interviewing
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(Object.keys(OARS_TEMPLATES) as OarsCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setOarsTab(cat)}
              className={cn(
                "rounded-full border px-3 py-1 text-[11px] font-medium transition",
                oarsTab === cat
                  ? "border-[#1f4e46] bg-[#1f4e46] text-[#faf7f2]"
                  : "border-[#e2dfd8] bg-[#f7f6f3] text-[#5d6660] hover:border-[#1f4e46]/50"
              )}
            >
              {OARS_TEMPLATES[cat].label}
            </button>
          ))}
        </div>

        <p className="mt-2 text-[11px] text-[#7a827d]">{currentOars.hint}</p>

        <div className="mt-2.5 divide-y divide-[#f0eee9] border-y border-[#f0eee9]">
          {currentOars.phrases.map((tpl) => (
            <button
              key={tpl}
              type="button"
              disabled={disabled}
              onClick={() => onInsertTemplate(tpl)}
              className="block w-full py-2.5 text-left text-xs leading-relaxed text-[#444e48] transition hover:text-[#1f4e46] disabled:opacity-40"
            >
              &ldquo;{tpl}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {/* Batasan Etika Ringkas */}
      <div className="mt-5 space-y-1.5 text-[11px] leading-relaxed text-[#5d6660]">
        <p>
          <strong className="text-[#1f4e46]">Lakukan:</strong> validasi dulu,
          dengarkan empatik, jaga kerahasiaan.
        </p>
        <p>
          <strong className="text-[#b86b4b]">Hindari:</strong> mendiagnosis,
          menghakimi, menceramahi, atau meminta nama asli.
        </p>
      </div>

      {/* Eskalasi Manual */}
      <div className="mt-6 border-t border-[#eceae4] pt-5">
        {!confirmEscalate ? (
          <button
            type="button"
            disabled={disabled || escalating}
            onClick={() => setConfirmEscalate(true)}
            className="w-full rounded-full border border-[#d6b3a3] bg-[#fbf4f0] px-4 py-2.5 text-xs font-medium text-[#964f33] transition hover:bg-[#f6e8e0] disabled:opacity-50"
          >
            Hubungkan ke Bantuan Darurat
          </button>
        ) : (
          <div className="space-y-3 rounded-2xl border border-[#e3c6b8] bg-[#fbf4f0] p-4">
            <p className="text-xs leading-relaxed text-[#6b3925]">
              Sesi sebaya akan dijeda secara lembut dan mahasiswa langsung
              melihat panduan napas, hotline 119, serta opsi dihubungi psikolog
              kampus.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={escalating}
                onClick={() => {
                  setConfirmEscalate(false);
                  onManualEscalate();
                }}
                className="flex-1 rounded-full bg-[#b86b4b] px-3 py-2 text-xs font-medium text-white hover:bg-[#9f593c]"
              >
                {escalating ? "Mengalihkan..." : "Ya, alihkan sekarang"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmEscalate(false)}
                className="rounded-full border border-[#d6b3a3] bg-white px-3.5 py-2 text-xs font-medium text-[#6b3925]"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
