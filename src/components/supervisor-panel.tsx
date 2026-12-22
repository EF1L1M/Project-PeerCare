"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface EscalationTicket {
  id: string;
  session_id: string | null;
  trigger_source: "AI_TRIAGE" | "PEER_MANUAL" | "SEEKER_SELF";
  opt_in_contact: string | null;
  status: "OPEN" | "HANDLED";
  created_at: string;
  seeker_alias?: string;
}

const SOURCE_LABELS: Record<EscalationTicket["trigger_source"], string> = {
  AI_TRIAGE: "Triase Otomatis",
  PEER_MANUAL: "Eskalasi Konselor",
  SEEKER_SELF: "Permintaan Mandiri",
};

const PEER_WORKLOAD_MOCK = [
  { alias: "KonselorPinguinTeduh18", faculty: "Psikologi", active: 1, max: 2, online: true },
  { alias: "KonselorRubahEmbun09", faculty: "Psikologi", active: 2, max: 2, online: true },
  { alias: "KonselorRusaTenang31", faculty: "Kesmas", active: 0, max: 2, online: true },
  { alias: "KonselorKijangPagi54", faculty: "Kesmas", active: 0, max: 2, online: false },
];

export function SupervisorPanel() {
  const [tickets, setTickets] = useState<EscalationTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function loadTickets() {
    setLoading(true);
    try {
      const res = await fetch("/api/crisis/opt-in");
      const data = await res.json();
      if (res.ok && Array.isArray(data.tickets)) {
        setTickets(data.tickets);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTickets();
  }, []);

  async function toggleStatus(ticket: EscalationTicket) {
    const nextStatus = ticket.status === "OPEN" ? "HANDLED" : "OPEN";
    setUpdatingId(ticket.id);
    try {
      const res = await fetch("/api/crisis/opt-in", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ticket.id, status: nextStatus }),
      });
      if (res.ok) {
        setTickets((prev) =>
          prev.map((item) =>
            item.id === ticket.id ? { ...item, status: nextStatus } : item
          )
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  const openCount = tickets.filter((t) => t.status === "OPEN").length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* Daftar Tiket Eskalasi */}
      <section className="overflow-hidden rounded-2xl border border-[#e6e4df] bg-white lg:col-span-8">
        <div className="flex items-center justify-between border-b border-[#eceae4] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-[#1c2420]">
              Antrean Eskalasi
            </h2>
            <span className="text-xs tabular-nums text-[#6f7771]">
              {openCount} terbuka
            </span>
          </div>

          <button
            type="button"
            onClick={loadTickets}
            className="text-xs font-medium text-[#5d6660] hover:text-[#1c2420]"
          >
            Segarkan
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-[#6f7771]">
            Memuat tiket eskalasi...
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#1c2420]">
              Belum ada tiket eskalasi terbuka
            </p>
            <p className="mt-1 text-xs text-[#6f7771]">
              Permintaan kontak sukarela (opt-in) dari layar krisis akan muncul
              otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eceae4]">
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition",
                  ticket.status === "HANDLED" && "bg-[#fafaf8] opacity-75"
                )}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#1c2420]">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          ticket.status === "OPEN"
                            ? "bg-[#b86b4b]"
                            : "bg-[#1f4e46]"
                        )}
                      />
                      {ticket.status === "OPEN"
                        ? "Perlu tindak lanjut"
                        : "Sudah ditangani"}
                    </span>
                    <span className="text-[#d6d3cc]">·</span>
                    <span className="text-[#5d6660]">
                      {SOURCE_LABELS[ticket.trigger_source]}
                    </span>
                    {ticket.seeker_alias && (
                      <>
                        <span className="text-[#d6d3cc]">·</span>
                        <span className="text-[#6f7771]">
                          {ticket.seeker_alias}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="text-sm font-medium text-[#1c2420]">
                    {ticket.opt_in_contact
                      ? ticket.opt_in_contact
                      : "Tanpa kontak opt-in (laporan insiden anonim)"}
                  </div>

                  <div className="text-[11px] tabular-nums text-[#8a918c]">
                    {new Date(ticket.created_at).toLocaleString("id-ID")}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={updatingId === ticket.id}
                  onClick={() => toggleStatus(ticket)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-xs font-medium transition",
                    ticket.status === "OPEN"
                      ? "bg-[#1f4e46] text-[#faf7f2] hover:bg-[#173c36]"
                      : "border border-[#dad7d0] bg-white text-[#5d6660] hover:border-[#1c2420] hover:text-[#1c2420]"
                  )}
                >
                  {ticket.status === "OPEN"
                    ? "Tandai ditangani"
                    : "Buka kembali"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Beban Kerja Konselor Sebaya */}
      <aside className="overflow-hidden rounded-2xl border border-[#e6e4df] bg-white lg:col-span-4">
        <div className="border-b border-[#eceae4] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#1c2420]">
            Kapasitas Konselor Sebaya
          </h2>
          <p className="mt-0.5 text-[11px] text-[#6f7771]">
            Batas aman: maksimal 2 sesi paralel per konselor.
          </p>
        </div>

        <div className="divide-y divide-[#f0eee9]">
          {PEER_WORKLOAD_MOCK.map((peer) => (
            <div key={peer.alias} className="px-5 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1c2420]">
                  {peer.alias}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6f7771]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      peer.online ? "bg-[#1f4e46]" : "bg-[#c8c5be]"
                    )}
                  />
                  {peer.online ? "Aktif" : "Offline"}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-[#6f7771]">
                <span>{peer.faculty}</span>
                <span className="tabular-nums font-medium text-[#1c2420]">
                  {peer.active}/{peer.max} sesi
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#eceae4]">
                <div
                  className={cn(
                    "h-full rounded-full",
                    peer.active >= peer.max ? "bg-[#b86b4b]" : "bg-[#1f4e46]"
                  )}
                  style={{ width: `${(peer.active / peer.max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
