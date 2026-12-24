"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, RotateCcw } from "lucide-react";
import {
  DEFAULT_TRUSTED_MESSAGE,
  EMPTY_SAFETY_PLAN,
  buildWhatsAppLink,
  clearPersonalSafetyPlan,
  hasSafetyPlanContent,
  loadPersonalSafetyPlan,
  savePersonalSafetyPlan,
  type PersonalSafetyPlan,
} from "@/lib/safety-plan";
import { cn } from "@/lib/utils";

type SelfHelpTab = "pause" | "plan" | "release" | "grounding" | "micro";

const QUIET_REMINDERS = [
  "Hari ini kamu tidak perlu membuktikan apa pun kepada siapa pun — cukup melewati jam ini saja sudah cukup.",
  "Merasa tidak berguna bukan berarti kamu benar-benar tidak berharga. Kadang itu cuma suara pikiran yang sedang sangat kelelahan.",
  "Kamu boleh merasa marah, kecewa, atau hampa. Tidak semua hari harus berakhir dengan rasa bersyukur.",
  "Kalau semua terasa terlalu bising, kamu boleh menaruh layar ini sebentar, minum seteguk air, dan tidak memikirkan apa-apa dulu.",
  "Satu hari yang berat bukan bukti bahwa kamu gagal. Itu tanda bahwa kamu sedang membawa beban yang memang berat.",
] as const;

const RELEASE_PROMPTS = [
  "Yang paling bikin aku muak hari ini adalah...",
  "Aku capek terus-terusan merasa...",
  "Hal yang nggak berani kubilang ke siapa-siapa...",
] as const;

const GROUNDING_STEPS = [
  {
    count: 5,
    sense: "Lihat",
    prompt: "Kalau sanggup, lihat 5 hal apa saja di sekitarmu sekarang.",
    hint: "Tidak perlu istimewa — cukup sudut meja, tembok, lampu, bayangan, atau warna bajumu sendiri.",
  },
  {
    count: 4,
    sense: "Sentuh",
    prompt: "Rasakan 4 hal yang sedang bersentuhan dengan tubuhmu.",
    hint: "Misalnya kain baju, sandaran kursi, dinginnya permukaan meja, atau pijakan lantai di kakimu.",
  },
  {
    count: 3,
    sense: "Dengar",
    prompt: "Perhatikan 3 suara kecil di dekat maupun jauh.",
    hint: "Boleh suara kipas, kendaraan di luar, hujan, atau bunyi napasmu sendiri.",
  },
  {
    count: 2,
    sense: "Cium",
    prompt: "Kenali 2 aroma di sekitarmu — atau bayangkan 2 bau yang familier.",
    hint: "Misalnya sabun, kopi, buku lama, atau udara setelah hujan.",
  },
  {
    count: 1,
    sense: "Hembuskan",
    prompt: "Lepaskan bahumu perlahan dan hembuskan 1 napas panjang.",
    hint: "Tidak apa-apa kalau pikiran belum sepenuhnya tenang. Kamu tetap sudah memberi jeda untuk dirimu.",
  },
] as const;

const MICRO_ACTIONS = [
  "Rebahan 10 menit tanpa menyalahkan diri sendiri",
  "Minum dua teguk air putih pelan-pelan",
  "Basuh wajah dengan air dingin sebentar",
  "Buka jendela atau keluar kamar 2 menit untuk menghirup udara",
  "Kirim satu pesan singkat ke orang yang bikin kamu nyaman",
  "Buka satu hal kecil selama 5 menit saja — lalu boleh berhenti",
];

export function SelfHelpToolkit() {
  const [activeTab, setActiveTab] = useState<SelfHelpTab>("pause");

  // 0. Mode tanpa tuntutan ("Cukup Ada di Sini")
  const [reminderIdx, setReminderIdx] = useState(0);

  // 1. Expressive Writing (Luapkan & Lepaskan — 100% lokal di browser)
  const [dumpText, setDumpText] = useState("");
  const [fadingOut, setFadingOut] = useState(false);
  const [releasedOnce, setReleasedOnce] = useState(false);

  // 2. Grounding 5-4-3-2-1
  const [groundingIdx, setGroundingIdx] = useState(0);
  const [groundingDone, setGroundingDone] = useState(false);

  // 3. 1 Hal Kecil (opsional, tanpa tekanan)
  const [selectedAction, setSelectedAction] = useState<string | null>(null);
  const [customAction, setCustomAction] = useState("");
  const [committedAction, setCommittedAction] = useState<string | null>(null);

  // 4. Rencana Aman Pribadi (100% lokal di localStorage perangkat pengguna)
  const [safetyPlan, setSafetyPlan] =
    useState<PersonalSafetyPlan>(EMPTY_SAFETY_PLAN);
  const [editingPlan, setEditingPlan] = useState(true);
  const [contact1Name, setContact1Name] = useState("");
  const [contact1Phone, setContact1Phone] = useState("");
  const [contact1Msg, setContact1Msg] = useState(DEFAULT_TRUSTED_MESSAGE);
  const [contact2Name, setContact2Name] = useState("");
  const [contact2Phone, setContact2Phone] = useState("");
  const [copingDraft, setCopingDraft] = useState("");
  const [letterDraft, setLetterDraft] = useState("");
  const [planSavedToast, setPlanSavedToast] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    if (
      mode === "pause" ||
      mode === "plan" ||
      mode === "release" ||
      mode === "grounding" ||
      mode === "micro"
    ) {
      setActiveTab(mode);
    }

    const loaded = loadPersonalSafetyPlan();
    setSafetyPlan(loaded);
    if (hasSafetyPlanContent(loaded)) {
      setEditingPlan(false);
      setContact1Name(loaded.contacts[0]?.name || "");
      setContact1Phone(loaded.contacts[0]?.phone || "");
      setContact1Msg(
        loaded.contacts[0]?.prefillMessage || DEFAULT_TRUSTED_MESSAGE
      );
      setContact2Name(loaded.contacts[1]?.name || "");
      setContact2Phone(loaded.contacts[1]?.phone || "");
      setCopingDraft(loaded.copingNotes);
      setLetterDraft(loaded.letterToSelf);
    }
  }, []);

  function handleSaveSafetyPlan(e: React.FormEvent) {
    e.preventDefault();
    const contacts = [];
    if (contact1Name.trim() || contact1Phone.trim()) {
      contacts.push({
        name: contact1Name.trim() || "Orang terdekat",
        phone: contact1Phone.trim(),
        prefillMessage: contact1Msg.trim() || DEFAULT_TRUSTED_MESSAGE,
      });
    }
    if (contact2Name.trim() || contact2Phone.trim()) {
      contacts.push({
        name: contact2Name.trim() || "Orang terdekat 2",
        phone: contact2Phone.trim(),
        prefillMessage: contact1Msg.trim() || DEFAULT_TRUSTED_MESSAGE,
      });
    }

    const nextPlan: PersonalSafetyPlan = {
      contacts,
      copingNotes: copingDraft.trim(),
      letterToSelf: letterDraft.trim(),
      updatedAt: new Date().toISOString(),
    };

    savePersonalSafetyPlan(nextPlan);
    setSafetyPlan(nextPlan);
    setEditingPlan(false);
    setPlanSavedToast(true);
    setTimeout(() => setPlanSavedToast(false), 3500);
  }

  function handleClearSafetyPlan() {
    clearPersonalSafetyPlan();
    setSafetyPlan(EMPTY_SAFETY_PLAN);
    setContact1Name("");
    setContact1Phone("");
    setContact1Msg(DEFAULT_TRUSTED_MESSAGE);
    setContact2Name("");
    setContact2Phone("");
    setCopingDraft("");
    setLetterDraft("");
    setEditingPlan(true);
  }

  function handleReleaseText() {
    if (!dumpText.trim()) return;
    setFadingOut(true);
    setTimeout(() => {
      setDumpText("");
      setFadingOut(false);
      setReleasedOnce(true);
    }, 650);
  }

  function handleCommitAction(e: React.FormEvent) {
    e.preventDefault();
    const chosen = customAction.trim() || selectedAction;
    if (!chosen) return;
    setCommittedAction(chosen);
  }

  const currentGrounding = GROUNDING_STEPS[groundingIdx];

  return (
    <div className="space-y-8">
      {/* Tab Navigasi Tipis */}
      <div className="flex flex-wrap gap-6 border-b border-[#e5ddd0]">
        {[
          { id: "pause" as const, label: "Cukup Ada di Sini" },
          { id: "plan" as const, label: "Rencana Amanku" },
          { id: "release" as const, label: "Luapkan & Lepaskan" },
          { id: "grounding" as const, label: "Kembali ke Sekitar" },
          { id: "micro" as const, label: "1 Hal Kecil" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "relative pb-3 text-sm transition-colors",
              activeTab === tab.id
                ? "font-semibold text-[#1f4e46]"
                : "text-[#646e68] hover:text-[#1c2420]"
            )}
          >
            {tab.label}
            {activeTab === tab.id && (
              <span className="absolute right-0 -bottom-[1px] left-0 h-[2px] bg-[#1f4e46]" />
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: Cukup Ada di Sini (Mode Tanpa Tuntutan) */}
      {activeTab === "pause" && (
        <div className="space-y-8 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
          <div className="flex flex-col items-center gap-6 py-4 text-center">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <span className="breath-circle absolute inset-0 rounded-full bg-[#1f4e46]/10" />
              <span className="h-3 w-3 rounded-full bg-[#b86b4b]/80" />
            </div>

            <div className="max-w-xl space-y-3">
              <p className="text-xs font-medium text-[#7a827d]">
                Ruang tanpa target · tidak ada yang harus kamu selesaikan
              </p>
              <h2 className="font-editorial text-2xl leading-relaxed text-[#1c2420] sm:text-3xl">
                &ldquo;{QUIET_REMINDERS[reminderIdx]}&rdquo;
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() =>
                  setReminderIdx((prev) => (prev + 1) % QUIET_REMINDERS.length)
                }
                className="rounded-full border border-[#d8cfc1] px-5 py-2.5 text-xs font-medium text-[#3c4640] transition hover:border-[#1c2420]"
              >
                Baca pengingat lain
              </button>
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-2.5 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
              >
                <span>Kalau mau ditemani bercerita</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <p className="border-t border-[#ebe4d8] pt-5 text-center text-xs leading-relaxed text-[#6f7771]">
            Kalau rasanya sedang terlalu berat dan mulai muncul pikiran untuk
            menyakiti diri sendiri, tolong jangan ditahan sendiri — kamu bisa
            menghubungi{" "}
            <a
              href="tel:119"
              className="font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4"
            >
              119 ext. 8
            </a>{" "}
            (gratis, 24 jam) atau orang terdekat yang kamu percaya.
          </p>
        </div>
      )}

      {/* TAB 2: Rencana Aman Pribadi (100% lokal di perangkat) */}
      {activeTab === "plan" && (
        <div className="space-y-6 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
          {!editingPlan && hasSafetyPlanContent(safetyPlan) ? (
            <div className="space-y-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#1f4e46]">
                    Hanya tersimpan di perangkatmu · tidak pernah ke server
                  </p>
                  <h2 className="font-editorial mt-1.5 text-2xl text-[#1c2420] sm:text-3xl">
                    Catatan dari dirimu sendiri untuk saat-saat berat.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPlan(true)}
                  className="rounded-full border border-[#d8cfc1] px-4 py-1.5 text-xs font-medium text-[#4a534d] transition hover:border-[#1c2420] hover:text-[#1c2420]"
                >
                  Ubah catatan
                </button>
              </div>

              {planSavedToast && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1f4e46]">
                  <Check className="h-3.5 w-3.5" />
                  Tersimpan di perangkat ini.
                </p>
              )}

              {safetyPlan.letterToSelf && (
                <div className="rounded-2xl border border-[#ebe4d8] bg-[#faf7f2] p-5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#b86b4b]">
                    Pengingat dari dirimu sendiri
                  </p>
                  <p className="font-editorial mt-2 whitespace-pre-line text-xl leading-relaxed text-[#1c2420]">
                    &ldquo;{safetyPlan.letterToSelf}&rdquo;
                  </p>
                </div>
              )}

              {safetyPlan.contacts.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#5d6660]">
                    Hubungi orang yang kamu percaya (pesan sudah disiapkan,
                    tinggal kirim):
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {safetyPlan.contacts.map((contact, idx) => (
                      <div
                        key={`${contact.name}-${idx}`}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[#e5ddd0] bg-[#faf7f2]/70 p-4"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#1c2420]">
                            {contact.name}
                          </div>
                          {contact.phone && (
                            <div className="mt-0.5 text-xs tabular-nums text-[#6f7771]">
                              {contact.phone}
                            </div>
                          )}
                        </div>
                        {contact.phone && (
                          <div className="flex flex-wrap gap-2">
                            <a
                              href={buildWhatsAppLink(
                                contact.phone,
                                contact.prefillMessage
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#1f4e46] px-4 py-2 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
                            >
                              <span>WhatsApp</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                            <a
                              href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#d8cfc1] px-4 py-2 text-xs font-medium text-[#3c4640] transition hover:border-[#1c2420]"
                            >
                              <span>Telepon</span>
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {safetyPlan.copingNotes && (
                <div className="space-y-1.5 border-t border-[#ebe4d8] pt-5">
                  <p className="text-xs font-medium text-[#5d6660]">
                    Hal kecil yang pernah membantumu melewati malam berat:
                  </p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#2d3631]">
                    {safetyPlan.copingNotes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ebe4d8] pt-5 text-xs">
                <span className="text-[#7a827d]">
                  Kontak terdekatmu juga akan otomatis muncul di layar darurat
                  jika sewaktu-waktu dibutuhkan.
                </span>
                <button
                  type="button"
                  onClick={handleClearSafetyPlan}
                  className="text-[#8a7568] underline decoration-[#d6c7bc] underline-offset-4 hover:text-[#b86b4b]"
                >
                  Hapus dari perangkat ini
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveSafetyPlan} className="space-y-6">
              <div>
                <p className="text-xs font-medium text-[#1f4e46]">
                  100% lokal di browser ini · tidak pernah dikirim ke server
                </p>
                <h2 className="font-editorial mt-1.5 text-2xl text-[#1c2420] sm:text-3xl">
                  Siapkan pegangan pribadi dari dirimu sendiri.
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#5d6660]">
                  Saat sedang kalut, sering kali kita lupa harus menghubungi
                  siapa atau harus mengetik apa. Isi bagian mana saja yang kamu
                  mau — tidak harus semuanya.
                </p>
              </div>

              {/* Kontak 1 */}
              <div className="space-y-3 rounded-2xl border border-[#ebe4d8] bg-[#faf7f2]/70 p-4 sm:p-5">
                <div className="text-xs font-semibold text-[#1c2420]">
                  1. Orang terdekat yang boleh dihubungi tanpa banyak penjelasan
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={contact1Name}
                    onChange={(e) => setContact1Name(e.target.value)}
                    placeholder="Nama panggilan (mis. Raka, Kakak, Ibu)"
                    className="rounded-xl border border-[#e2d9cb] bg-[#fffdf9] px-3.5 py-2.5 text-xs text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46]"
                  />
                  <input
                    type="tel"
                    value={contact1Phone}
                    onChange={(e) => setContact1Phone(e.target.value)}
                    placeholder="Nomor WhatsApp / HP (mis. 0812...)"
                    className="rounded-xl border border-[#e2d9cb] bg-[#fffdf9] px-3.5 py-2.5 text-xs text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6f7771]">
                    Pesan siap kirim (biar kamu tidak perlu merangkai kata saat
                    berat):
                  </label>
                  <input
                    type="text"
                    value={contact1Msg}
                    onChange={(e) => setContact1Msg(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e2d9cb] bg-[#fffdf9] px-3.5 py-2 text-xs text-[#1c2420] outline-none focus:border-[#1f4e46]"
                  />
                </div>
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <input
                    type="text"
                    value={contact2Name}
                    onChange={(e) => setContact2Name(e.target.value)}
                    placeholder="Kontak cadangan (opsional)"
                    className="rounded-xl border border-[#e2d9cb] bg-[#fffdf9] px-3.5 py-2 text-xs text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46]"
                  />
                  <input
                    type="tel"
                    value={contact2Phone}
                    onChange={(e) => setContact2Phone(e.target.value)}
                    placeholder="Nomor kontak cadangan (opsional)"
                    className="rounded-xl border border-[#e2d9cb] bg-[#fffdf9] px-3.5 py-2 text-xs text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46]"
                  />
                </div>
              </div>

              {/* Hal kecil yang pernah membantu */}
              <div>
                <label className="block text-xs font-medium text-[#1c2420]">
                  2. Hal kecil yang pernah membantumu melewati malam berat{" "}
                  <span className="font-normal text-[#7e8781]">(opsional)</span>
                </label>
                <textarea
                  rows={3}
                  value={copingDraft}
                  onChange={(e) => setCopingDraft(e.target.value)}
                  placeholder="Misalnya: mandi air hangat, matikan notifikasi grup, dengar suara hujan, atau duduk dekat jendela..."
                  className="mt-1.5 w-full resize-none rounded-2xl border border-[#e2d9cb] bg-[#faf7f2]/70 p-4 text-xs leading-relaxed text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-[#fffdf9]"
                />
              </div>

              {/* Pengingat untuk diri sendiri */}
              <div>
                <label className="block text-xs font-medium text-[#1c2420]">
                  3. Satu kalimat jujur untuk dirimu sendiri saat pikiran gelap
                  datang{" "}
                  <span className="font-normal text-[#7e8781]">(opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={letterDraft}
                  onChange={(e) => setLetterDraft(e.target.value)}
                  placeholder="Misalnya: Perasaan ini bukan permanen, dan kamu sudah pernah melewati malam seperti ini sebelumnya."
                  className="mt-1.5 w-full resize-none rounded-2xl border border-[#e2d9cb] bg-[#faf7f2]/70 p-4 text-xs leading-relaxed text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-[#fffdf9]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="rounded-full bg-[#1f4e46] px-7 py-3 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
                >
                  Simpan di perangkat ini
                </button>
                {hasSafetyPlanContent(safetyPlan) && (
                  <button
                    type="button"
                    onClick={() => setEditingPlan(false)}
                    className="px-3 py-2 text-xs font-medium text-[#646e68] hover:text-[#1c2420]"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: Luapkan & Lepaskan (100% lokal di browser) */}
      {activeTab === "release" && (
        <div className="space-y-6 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
          <div>
            <p className="text-xs font-medium text-[#1f4e46]">
              Privat di perangkatmu · tidak pernah dikirim ke server
            </p>
            <h2 className="font-editorial mt-1.5 text-2xl text-[#1c2420] sm:text-3xl">
              Tumpahkan saja — boleh marah, kecewa, atau berantakan.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5d6660]">
              Tidak perlu sopan, tidak perlu terdengar positif. Semua yang kamu
              tulis di sini hanya ada di layarmu dan langsung hilang permanen
              saat kamu menekan tombol Lepaskan.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {RELEASE_PROMPTS.map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => {
                  setDumpText((prev) =>
                    prev.trim() ? `${prev}\n${starter} ` : `${starter} `
                  );
                  if (releasedOnce) setReleasedOnce(false);
                }}
                className="rounded-full border border-[#e2d9cb] bg-[#faf7f2] px-3.5 py-1.5 text-[11px] text-[#525c56] transition hover:border-[#1f4e46]/50 hover:text-[#1c2420]"
              >
                + {starter}
              </button>
            ))}
          </div>

          <textarea
            rows={6}
            value={dumpText}
            onChange={(e) => {
              setDumpText(e.target.value);
              if (releasedOnce) setReleasedOnce(false);
            }}
            placeholder="Tulis apa saja yang lagi bikin sesak, marah, sedih, atau kosong hari ini..."
            className={cn(
              "w-full resize-none rounded-2xl border border-[#e2d9cb] bg-[#faf7f2]/80 p-5 text-sm leading-relaxed text-[#1c2420] placeholder:text-[#969e98] outline-none transition-all duration-500 focus:border-[#1f4e46] focus:bg-white",
              fadingOut && "scale-[0.98] opacity-0 blur-[2px]"
            )}
          />

          <div className="flex flex-wrap items-center justify-between gap-4">
            {releasedOnce ? (
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#1f4e46]">
                <Check className="h-4 w-4" />
                Sudah terhapus bersih dari layar. Kalau masih mengganjal, boleh
                tulis lagi kapan saja.
              </span>
            ) : (
              <span className="text-[11px] text-[#7a827d]">
                Kamu tidak perlu mencari solusi di sini — cukup keluarkan dulu.
              </span>
            )}

            <button
              type="button"
              disabled={!dumpText.trim() || fadingOut}
              onClick={handleReleaseText}
              className="rounded-full bg-[#1f4e46] px-6 py-3 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:bg-[#dcd5c9] disabled:text-[#8f8a80]"
            >
              {fadingOut ? "Melepaskan..." : "Lepaskan & Hapus"}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Kembali ke Sekitar (Grounding 5-4-3-2-1 lembut tanpa kesan tugas) */}
      {activeTab === "grounding" && (
        <div className="rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
          {groundingDone ? (
            <div className="space-y-6 py-4">
              <h2 className="font-editorial text-3xl text-[#1c2420]">
                Pelan-pelan saja.
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-[#525c56]">
                Kalau pikiran masih terasa penuh atau berat setelah ini, itu
                juga tidak apa-apa — latihan singkat memang bukan sihir. Kamu
                tetap sudah memberi sedikit ruang bagi dirimu sendiri hari ini.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setGroundingIdx(0);
                    setGroundingDone(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-[#d8cfc1] px-5 py-2.5 text-xs font-medium text-[#3c4640] hover:border-[#1c2420]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ulangi pelan-pelan
                </button>
                <Link
                  href="/chat"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-2.5 text-xs font-medium text-[#faf7f2] hover:bg-[#173c36]"
                >
                  <span>Ingin bercerita dengan seseorang?</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-7">
              <div className="flex items-center justify-between text-xs text-[#6f7771]">
                <span>Kalau pikiran sedang berputar terlalu cepat</span>
                <div className="flex items-center gap-1.5">
                  {GROUNDING_STEPS.map((_, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "h-1.5 rounded-full transition-all",
                        idx === groundingIdx
                          ? "w-5 bg-[#1f4e46]"
                          : idx < groundingIdx
                            ? "w-1.5 bg-[#1f4e46]/45"
                            : "w-1.5 bg-[#e2d9cb]"
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-baseline gap-4">
                <span className="font-editorial text-6xl leading-none text-[#1f4e46]">
                  {currentGrounding.count}
                </span>
                <div>
                  <div className="text-xs font-semibold tracking-widest uppercase text-[#b86b4b]">
                    {currentGrounding.sense}
                  </div>
                  <h2 className="font-editorial mt-1 text-2xl leading-snug text-[#1c2420]">
                    {currentGrounding.prompt}
                  </h2>
                </div>
              </div>

              <p className="rounded-2xl bg-[#faf7f2] px-5 py-4 text-xs leading-relaxed text-[#5d6660]">
                {currentGrounding.hint}
              </p>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={groundingIdx === 0}
                  onClick={() =>
                    setGroundingIdx((prev) => Math.max(0, prev - 1))
                  }
                  className="text-xs font-medium text-[#646e68] hover:text-[#1c2420] disabled:opacity-30"
                >
                  ← Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (groundingIdx < GROUNDING_STEPS.length - 1) {
                      setGroundingIdx((prev) => prev + 1);
                    } else {
                      setGroundingDone(true);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-3 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36]"
                >
                  <span>
                    {groundingIdx < GROUNDING_STEPS.length - 1
                      ? "Lanjut pelan"
                      : "Cukup dulu"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: 1 Hal Kecil (Opsional, tanpa rasa bersalah) */}
      {activeTab === "micro" && (
        <div className="space-y-6 rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
          {committedAction ? (
            <div className="space-y-5 py-3">
              <p className="text-xs font-medium text-[#1f4e46]">
                Kalau sanggup dicoba sebentar
              </p>
              <h2 className="font-editorial text-2xl leading-snug text-[#1c2420] sm:text-3xl">
                &ldquo;{committedAction}&rdquo;
              </h2>
              <p className="max-w-lg text-sm leading-relaxed text-[#525c56]">
                Cukup ini saja dulu — tidak ada target selesai. Kalau nanti
                ternyata belum sanggup juga, kamu tetap tidak gagal.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCommittedAction(null);
                    setCustomAction("");
                  }}
                  className="rounded-full border border-[#d8cfc1] px-5 py-2.5 text-xs font-medium text-[#3c4640] hover:border-[#1c2420]"
                >
                  Ganti pilihan
                </button>
                <Link
                  href="/chat"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-2.5 text-xs font-medium text-[#faf7f2] hover:bg-[#173c36]"
                >
                  <span>Tetap butuh teman cerita?</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCommitAction} className="space-y-6">
              <div>
                <h2 className="font-editorial text-2xl text-[#1c2420] sm:text-3xl">
                  Kalau lagi punya sedikit tenaga, mau coba satu hal paling
                  ringan?
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5d6660]">
                  Kalau hari ini belum sanggup melakukan satu pun di bawah ini,
                  itu sepenuhnya wajar — kamu boleh kembali ke tab{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("pause")}
                    className="font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4"
                  >
                    Cukup Ada di Sini
                  </button>
                  .
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {MICRO_ACTIONS.map((act) => {
                  const active = selectedAction === act && !customAction.trim();
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => {
                        setSelectedAction(act);
                        setCustomAction("");
                      }}
                      className={cn(
                        "rounded-2xl border px-4 py-3.5 text-left text-xs leading-relaxed transition",
                        active
                          ? "border-[#1f4e46] bg-[#1f4e46]/8 font-medium text-[#1c2420]"
                          : "border-[#e5ddd0] bg-[#faf7f2]/60 text-[#454f49] hover:border-[#1f4e46]/50"
                      )}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4a534d]">
                  Atau tulis satu hal ringan versimu sendiri:
                </label>
                <input
                  type="text"
                  value={customAction}
                  onChange={(e) => setCustomAction(e.target.value)}
                  placeholder="Misalnya: duduk di dekat jendela 3 menit saja"
                  className="mt-1.5 w-full rounded-xl border border-[#e2d9cb] bg-[#faf7f2]/60 px-4 py-2.5 text-sm text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={!selectedAction && !customAction.trim()}
                className="rounded-full bg-[#1f4e46] px-7 py-3 text-xs font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:bg-[#dcd5c9] disabled:text-[#8f8a80]"
              >
                Simpan pengingat ini
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
