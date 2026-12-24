"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import {
  EMPTY_SAFETY_PLAN,
  buildWhatsAppLink,
  loadPersonalSafetyPlan,
  type PersonalSafetyPlan,
} from "@/lib/safety-plan";
import type { CrisisResources, TriggerSource } from "@/types/database";

const CAMPUS_WA_PREFILL =
  "Halo, saya mahasiswa dan sedang melewati momen yang sangat berat hari ini. Boleh saya dibantu terhubung dengan konselor atau psikolog kampus?";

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
  const [showCalmVisual, setShowCalmVisual] = useState(true);
  const [personalPlan, setPersonalPlan] =
    useState<PersonalSafetyPlan>(EMPTY_SAFETY_PLAN);
  const [optInContact, setOptInContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [optInSubmitted, setOptInSubmitted] = useState(false);
  const [optInError, setOptInError] = useState<string | null>(null);

  useEffect(() => {
    setPersonalPlan(loadPersonalSafetyPlan());
  }, []);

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

  const campusWaHref = buildWhatsAppLink(
    crisisResources?.campus_counseling_wa || "https://wa.me/6281111111111",
    CAMPUS_WA_PREFILL
  );

  const savedContacts = personalPlan.contacts.filter((c) => c.phone.trim());

  return (
    <div className="space-y-7 rounded-3xl border border-[#dce4df] bg-[#f4f7f5] p-6 sm:p-10">
      <div className="max-w-xl">
        <p className="text-xs font-medium tracking-wide text-[#1f4e46]">
          Kamu Tidak Sendirian
        </p>
        <h2 className="font-editorial mt-2 text-2xl leading-snug text-[#1c2420] sm:text-3xl">
          Pelan-pelan dulu, ya. Apa yang kamu rasakan sekarang terlalu berat
          untuk ditanggung sendiri.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#4f5a54]">
          Demi keselamatanmu, obrolan teman sebaya kami jeda sebentar agar kamu
          bisa langsung terhubung dengan bantuan profesional atau orang yang
          kamu percaya. Pesan awal sudah kami siapkan — kamu tidak harus
          merangkai kata dari nol.
        </p>
      </div>

      {/* Pengingat pribadi + kontak orang terdekat jika sudah disimpan di Rencana Amanku */}
      {(savedContacts.length > 0 || personalPlan.letterToSelf) && (
        <div className="space-y-4 rounded-2xl border border-[#dce4df] bg-[#fffdf9] p-5">
          {personalPlan.letterToSelf && (
            <div className="border-b border-[#ebe4d8] pb-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#b86b4b]">
                Catatan dari dirimu sendiri
              </p>
              <p className="font-editorial mt-1.5 text-lg leading-relaxed text-[#1c2420]">
                &ldquo;{personalPlan.letterToSelf}&rdquo;
              </p>
            </div>
          )}

          {savedContacts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#4f5a54]">
                Hubungi orang terdekatmu (pesan sudah siap kirim):
              </p>
              <div className="flex flex-wrap gap-2.5">
                {savedContacts.map((contact, idx) => (
                  <a
                    key={`${contact.name}-${idx}`}
                    href={buildWhatsAppLink(
                      contact.phone,
                      contact.prefillMessage
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-5 py-2.5 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
                  >
                    <span>Chat {contact.name}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Akses Bantuan Langsung (Pesan WhatsApp sudah disiapkan) */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-[#4f5a54]">
          Bantuan profesional gratis &amp; rahasia:
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href={campusWaHref}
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
      </div>

      {/* Ritme Napas Pelan (Opsional, tanpa hitung mundur & tanpa instruksi menahan napas) */}
      <div className="rounded-2xl border border-[#dce4df] bg-[#fffdf9] px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#5d6660]">
            Ritme jeda pelan (opsional — tidak perlu diikuti kalau terasa sesak)
          </p>
          <button
            type="button"
            onClick={() => setShowCalmVisual((prev) => !prev)}
            className="text-[11px] font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4 hover:decoration-[#1f4e46]"
          >
            {showCalmVisual ? "Sembunyikan animasi" : "Tampilkan ritme pelan"}
          </button>
        </div>

        {showCalmVisual && (
          <div className="flex flex-col items-center py-5 text-center">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <span className="breath-circle absolute inset-0 rounded-full bg-[#1f4e46]/12" />
              <span className="h-3 w-3 rounded-full bg-[#b86b4b]/80" />
            </div>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#5d6660]">
              Lepaskan bahumu sebentar. Kamu tidak harus melakukan apa-apa
              selain tetap ada di sini sampai bantuan merespons.
            </p>
          </div>
        )}
      </div>

      {/* Opt-in Sukarela */}
      <div className="border-t border-[#dce4df] pt-6">
        <h3 className="text-sm font-semibold text-[#1c2420]">
          Tidak sanggup memulai chat duluan? Minta psikolog kampus menyapamu.
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[#5d6660]">
          Sepenuhnya sukarela. Nomor ini hanya bisa dilihat psikolog kampus
          untuk menghubungimu secara pribadi dan rahasia.
        </p>

        {optInSubmitted ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#1f4e46]/10 px-4 py-2 text-xs font-medium text-[#1f4e46]">
            <Check className="h-4 w-4" />
            Sudah tercatat. Psikolog kampus akan segera menyapamu.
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

        {savedContacts.length === 0 && (
          <p className="mt-4 text-[11px] text-[#6f7771]">
            Nanti saat kondisimu lebih stabil, kamu juga bisa menyimpan kontak
            orang terdekatmu secara lokal di{" "}
            <Link
              href="/tenang?mode=plan"
              className="font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4"
            >
              Rencana Amanku
            </Link>
            .
          </p>
        )}
      </div>

      {(debugInfo || onReset) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dce4df] pt-4 text-xs text-[#6f7771]">
          {debugInfo ? (
            <details className="cursor-pointer">
              <summary className="hover:text-[#1c2420]">Info sistem</summary>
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
