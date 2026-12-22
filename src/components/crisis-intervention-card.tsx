"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import type { CrisisResources, TriggerSource } from "@/types/database";

interface CrisisInterventionCardProps {
  sessionId?: string | null;
  triggerSource: TriggerSource;
  crisisResources?: CrisisResources | null;
  debugInfo?: string;
  onReset?: () => void;
  resetLabel?: string;
}

export function CrisisInterventionCard({
  sessionId = null,
  triggerSource,
  crisisResources,
  debugInfo,
  onReset,
  resetLabel = "Kembali ke awal",
}: CrisisInterventionCardProps) {
  const [groundingSeconds, setGroundingSeconds] = useState(30);
  const [groundingActive, setGroundingActive] = useState(true);
  const [optInContact, setOptInContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [optInSubmitted, setOptInSubmitted] = useState(false);
  const [optInError, setOptInError] = useState<string | null>(null);

  useEffect(() => {
    if (!groundingActive || groundingSeconds <= 0) return;
    const timer = setInterval(() => {
      setGroundingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [groundingActive, groundingSeconds]);

  const cycleSec = (30 - groundingSeconds) % 14;
  const breathLabel =
    groundingSeconds === 0
      ? "Ambil jeda sejenak"
      : cycleSec < 4
        ? "Tarik napas pelan"
        : cycleSec < 8
          ? "Tahan dengan lembut"
          : "Hembuskan perlahan";

  const breathSub =
    groundingSeconds === 0
      ? "Rasakan bahumu sedikit lebih rileks."
      : cycleSec < 4
        ? "Lewat hidung, 4 hitungan..."
        : cycleSec < 8
          ? "Biarkan pundakmu turun..."
          : "Lewat mulut, 6 hitungan...";

  async function handleOptInSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOptInError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/crisis/opt-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          trigger_source: triggerSource,
          opt_in_contact: optInContact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOptInError(data.error || "Gagal menyimpan nomor kontak.");
        return;
      }
      setOptInSubmitted(true);
    } catch {
      setOptInError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8 rounded-3xl border border-[#dce4df] bg-[#f4f7f5] p-6 sm:p-10">
      <div className="max-w-xl">
        <p className="text-xs font-medium tracking-wide text-[#1f4e46]">
          Jeda Sejenak
        </p>
        <h2 className="font-editorial mt-2 text-2xl leading-snug text-[#1c2420] sm:text-3xl">
          Pelan-pelan dulu, ya. Kamu tidak harus melewati ini sendirian.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#4f5a54]">
          Apa yang sedang kamu rasakan terdengar sangat berat. Demi
          keselamatanmu, obrolan sebaya kami jeda dulu supaya kamu bisa langsung
          terhubung dengan pendamping profesional yang lebih siap membantu.
        </p>
      </div>

      {/* Lingkaran Napas Organik (30 detik) */}
      <div className="flex flex-col items-center rounded-2xl border border-[#dce4df] bg-[#fffdf9] px-6 py-8 text-center">
        <div className="relative flex h-36 w-36 items-center justify-center">
          <span
            className={
              groundingSeconds > 0
                ? "animate-breathe absolute inset-0 rounded-full bg-[#1f4e46]/10"
                : "absolute inset-0 rounded-full bg-[#1f4e46]/8"
            }
          />
          <span
            className={
              groundingSeconds > 0
                ? "animate-breathe absolute inset-4 rounded-full bg-[#1f4e46]/15"
                : "absolute inset-4 rounded-full bg-[#1f4e46]/12"
            }
          />
          <div className="relative flex h-20 w-20 flex-col items-center justify-center rounded-full bg-[#1f4e46] text-[#faf7f2]">
            <span className="text-lg font-medium tabular-nums">
              {groundingSeconds}d
            </span>
          </div>
        </div>

        <p className="font-editorial mt-5 text-xl text-[#1c2420]">
          {breathLabel}
        </p>
        <p className="mt-1 text-xs text-[#5d6660]">{breathSub}</p>

        {groundingSeconds === 0 && (
          <button
            type="button"
            onClick={() => {
              setGroundingSeconds(30);
              setGroundingActive(true);
            }}
            className="mt-4 text-xs font-medium text-[#1f4e46] underline decoration-[#1f4e46]/35 underline-offset-4 hover:decoration-[#1f4e46]"
          >
            Ulangi napas 30 detik
          </button>
        )}
      </div>

      {/* Akses Bantuan Langsung */}
      <div className="grid gap-3 sm:grid-cols-2">
        <a
          href={
            crisisResources?.campus_counseling_wa ||
            "https://wa.me/6281111111111"
          }
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-full bg-[#1f4e46] px-6 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
        >
          <span>Chat Konseling Kampus</span>
          <ArrowUpRight className="h-4 w-4 opacity-80" />
        </a>
        <a
          href="tel:119"
          className="flex items-center justify-between rounded-full border border-[#1f4e46] bg-[#fffdf9] px-6 py-3.5 text-sm font-medium text-[#1f4e46] transition hover:bg-[#1f4e46]/5"
        >
          <span>
            Telepon {crisisResources?.national_hotline || "119 ext. 8"}
          </span>
          <ArrowUpRight className="h-4 w-4 opacity-80" />
        </a>
      </div>

      {/* Opt-in Sukarela */}
      <div className="border-t border-[#dce4df] pt-6">
        <h3 className="text-sm font-semibold text-[#1c2420]">
          Mau psikolog kampus menghubungimu duluan?
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[#5d6660]">
          Sepenuhnya sukarela. Kontakmu hanya dibaca oleh psikolog kampus agar
          bisa menyapamu secara pribadi dan rahasia.
        </p>

        {optInSubmitted ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#1f4e46]/10 px-4 py-2 text-xs font-medium text-[#1f4e46]">
            <Check className="h-4 w-4" />
            Sudah tercatat. Psikolog kampus akan segera menghubungimu.
          </div>
        ) : (
          <form
            onSubmit={handleOptInSubmit}
            className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          >
            <input
              type="tel"
              value={optInContact}
              onChange={(e) => setOptInContact(e.target.value)}
              placeholder="Nomor WhatsApp atau telepon (mis. 0812...)"
              className="flex-1 rounded-full border border-[#cfd9d3] bg-[#fffdf9] px-4 py-2.5 text-sm text-[#1c2420] placeholder:text-[#8b948e] outline-none focus:border-[#1f4e46]"
            />
            <button
              type="submit"
              disabled={submitting || optInContact.trim().length < 8}
              className="rounded-full bg-[#1c2420] px-5 py-2.5 text-xs font-medium text-[#faf7f2] transition hover:bg-[#2f3b35] disabled:cursor-not-allowed disabled:bg-[#cfd5d1]"
            >
              {submitting ? "Mengirim..." : "Minta Dihubungi"}
            </button>
          </form>
        )}

        {optInError && (
          <p className="mt-2 text-xs text-[#b86b4b]">{optInError}</p>
        )}
      </div>

      {(debugInfo || onReset) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dce4df] pt-4 text-xs text-[#6f7771]">
          {debugInfo ? (
            <details className="cursor-pointer">
              <summary className="hover:text-[#1c2420]">
                Detail teknis triase (demo juri)
              </summary>
              <p className="mt-1 font-mono text-[11px] text-[#5d6660]">
                {debugInfo}
              </p>
            </details>
          ) : (
            <span />
          )}

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4 hover:decoration-[#1f4e46]"
            >
              {resetLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
