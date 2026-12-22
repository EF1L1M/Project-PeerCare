"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface CampusAnalyticsResponse {
  source: string;
  k_anonymity_threshold: number;
  suppressed: boolean;
  suppression_reason: string | null;
  faculty_filter: string;
  hidden_categories_count: number;
  summary: {
    total_unique_users: number;
    avg_phq4: number;
    session_completion_rate: number;
    avg_wait_minutes: number;
  } | null;
  weekly_trends: Array<{
    week_label: string;
    unique_users: number;
    avg_phq4: number;
    tier_low: number;
    tier_moderate: number;
    tier_critical: number;
  }>;
  stressor_distribution: Array<{
    stressor: string;
    unique_users: number;
    percentage: number;
  }>;
  feedback?: {
    suppressed: boolean;
    total_responses: number;
    avg_relief_score: number | null;
    positive_rate: number | null;
    scope: "institution_wide";
    bands: Array<{
      key: "relieved" | "neutral" | "needs_support";
      label: string;
      range: string;
      count: number;
      percentage: number;
    }>;
  } | null;
}

const FACULTY_FILTERS = [
  { value: "ALL", label: "Semua Fakultas (300 responden)" },
  { value: "TEKNIK", label: "Fakultas Teknik" },
  { value: "FEB", label: "Fakultas Ekonomika & Bisnis" },
  { value: "PSIKOLOGI", label: "Fakultas Psikologi" },
  { value: "KESMAS", label: "Fakultas Kesehatan Masyarakat" },
  { value: "FISIP", label: "FISIP" },
  { value: "FARMASI", label: "Fakultas Farmasi (< 10 · uji k-anonymity)" },
];

export function EpidemiologyDashboard() {
  const [faculty, setFaculty] = useState("ALL");
  const [data, setData] = useState<CampusAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function fetchAnalytics() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/analytics/campus?faculty=${encodeURIComponent(faculty)}`
        );
        const json = (await res.json()) as CampusAnalyticsResponse;
        if (!cancelled && res.ok) {
          setData(json);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAnalytics();
    return () => {
      cancelled = true;
    };
  }, [faculty]);

  return (
    <div className="space-y-6">
      {/* Toolbar Minimalis */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label
            htmlFor="faculty-filter"
            className="text-xs font-medium text-[#5d6660]"
          >
            Segmen
          </label>
          <select
            id="faculty-filter"
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
            className="rounded-lg border border-[#dedcd6] bg-white px-3 py-1.5 text-xs font-medium text-[#1c2420] outline-none focus:border-[#1f4e46]"
          >
            {FACULTY_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#6f7771]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={
                data?.source === "supabase_live"
                  ? "h-2 w-2 rounded-full bg-[#1f4e46]"
                  : "h-2 w-2 rounded-full bg-[#a8a49c]"
              }
            />
            {data?.source === "supabase_live"
              ? "Supabase PostgreSQL (Live)"
              : "Data Simulasi"}
          </span>
          <span className="text-[#d6d3cc]">|</span>
          <span>Batas privasi ≥ 10 unik</span>
        </div>
      </div>

      {loading || !data ? (
        <div className="rounded-2xl border border-[#e6e4df] bg-white p-14 text-center text-sm text-[#6f7771]">
          Memuat data agregat...
        </div>
      ) : data.suppressed ? (
        <div className="rounded-2xl border border-[#e6e4df] bg-white px-8 py-12">
          <p className="text-xs font-semibold tracking-wider uppercase text-[#1f4e46]">
            Perlindungan Privasi Kelompok
          </p>
          <h2 className="mt-2 text-lg font-semibold text-[#1c2420]">
            Grafik disembunyikan untuk segmen ini
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#5d6660]">
            {data.suppression_reason}
          </p>
          <p className="mt-4 text-xs text-[#7a827d]">
            Admin institusi tidak memiliki akses ke identitas akun individu
            maupun isi percakapan.
          </p>
        </div>
      ) : (
        <>
          {/* Swiss KPI Strip (1 kontainer presisi dengan garis pemisah vertikal) */}
          <div className="grid divide-y divide-[#eceae4] rounded-2xl border border-[#e6e4df] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-5">
              <div className="text-xs text-[#6f7771]">Responden unik</div>
              <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1c2420]">
                {data.summary?.total_unique_users}
              </div>
              <div className="mt-1 text-[11px] text-[#1f4e46]">
                Lolos batas ≥ {data.k_anonymity_threshold}
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-[#6f7771]">Rata-rata PHQ-4</div>
              <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1c2420]">
                {data.summary?.avg_phq4}
                <span className="text-sm font-normal text-[#8e9590]"> / 12</span>
              </div>
              <div className="mt-1 text-[11px] text-[#6f7771]">
                Puncak stres pada periode ujian
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-[#6f7771]">Kelegaan pascasesi</div>
              {data.feedback && !data.feedback.suppressed ? (
                <>
                  <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1c2420]">
                    {data.feedback.avg_relief_score}
                    <span className="text-sm font-normal text-[#8e9590]">
                      {" "}
                      / 5
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#1f4e46]">
                    {data.feedback.positive_rate}% merasa lebih lega ·{" "}
                    {data.feedback.total_responses} respons
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#8e9590]">
                    —
                  </div>
                  <div className="mt-1 text-[11px] text-[#6f7771]">
                    Menunggu ≥ {data.k_anonymity_threshold} respons anonim
                  </div>
                </>
              )}
            </div>

            <div className="p-5">
              <div className="text-xs text-[#6f7771]">Penyelesaian sesi</div>
              <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1c2420]">
                {data.summary?.session_completion_rate}%
              </div>
              <div className="mt-1 text-[11px] text-[#6f7771]">
                Rata-rata tunggu {data.summary?.avg_wait_minutes} mnt
              </div>
            </div>
          </div>

          {/* 2 Grafik Bersih */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#e6e4df] bg-white p-6 lg:col-span-7">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1c2420]">
                  Tren Rata-rata Skor Stres Mingguan
                </h3>
                <span className="text-[11px] text-[#7a827d]">Skala 0–12</span>
              </div>
              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.weekly_trends}>
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke="#eceae4"
                    />
                    <XAxis
                      dataKey="week_label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#6f7771" }}
                    />
                    <YAxis
                      domain={[0, 12]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#6f7771" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e6e4df",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="avg_phq4"
                      name="Rata-rata PHQ-4"
                      stroke="#1f4e46"
                      strokeWidth={2.25}
                      dot={{ r: 3.5, fill: "#1f4e46", strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: "#b86b4b" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e6e4df] bg-white p-6 lg:col-span-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1c2420]">
                  Pemicu Stres Dominan
                </h3>
                <span className="text-[11px] text-[#7a827d]">
                  Responden unik
                </span>
              </div>
              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.stressor_distribution}
                    layout="vertical"
                    margin={{ left: 6, right: 16 }}
                  >
                    <CartesianGrid
                      strokeDasharray="2 4"
                      horizontal={false}
                      stroke="#eceae4"
                    />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#6f7771" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="stressor"
                      width={72}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#1c2420" }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e6e4df",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="unique_users"
                      name="Responden Unik"
                      fill="#5f8c83"
                      radius={[0, 4, 4, 0]}
                      barSize={18}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {data.hidden_categories_count > 0 && (
                <p className="mt-3 border-t border-[#f0eee9] pt-3 text-[11px] text-[#6f7771]">
                  {data.hidden_categories_count} kategori dengan &lt; 10
                  responden disembunyikan otomatis.
                </p>
              )}
            </div>
          </div>

          {/* Indeks Dampak Pascasesi (Validasi Outcome Anonim) */}
          {data.feedback && (
            <div className="rounded-2xl border border-[#e6e4df] bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#1c2420]">
                    Distribusi Kelegaan Pascasesi
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6f7771]">
                    Penilaian sukarela (1–5) tepat setelah mahasiswa mengakhiri
                    sesi obrolan.
                  </p>
                </div>
                <span className="text-[11px] text-[#7a827d]">
                  Agregat kampus · tanpa tautan identitas &amp; fakultas
                </span>
              </div>

              {data.feedback.suppressed ? (
                <p className="mt-4 text-xs text-[#6f7771]">
                  Distribusi disembunyikan hingga terkumpul minimal{" "}
                  {data.k_anonymity_threshold} respons anonim untuk menjaga
                  privasi.
                </p>
              ) : (
                <div className="mt-5 space-y-5">
                  {/* Segmented Swiss proportion bar */}
                  <div
                    className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#f0eee9]"
                    role="img"
                    aria-label="Proporsi kelegaan pascasesi mahasiswa"
                  >
                    {data.feedback.bands.map((band) => {
                      const barColor =
                        band.key === "relieved"
                          ? "bg-[#1f4e46]"
                          : band.key === "neutral"
                            ? "bg-[#97ada7]"
                            : "bg-[#b86b4b]";
                      return (
                        <div
                          key={band.key}
                          className={`${barColor} transition-all`}
                          style={{ width: `${band.percentage}%` }}
                          title={`${band.label} (${band.range}): ${band.percentage}% (${band.count} respons)`}
                        />
                      );
                    })}
                  </div>

                  {/* Tabular breakdown */}
                  <div className="grid divide-y divide-[#f0eee9] border-t border-[#f0eee9] pt-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    {data.feedback.bands.map((band, idx) => {
                      const dotColor =
                        band.key === "relieved"
                          ? "bg-[#1f4e46]"
                          : band.key === "neutral"
                            ? "bg-[#97ada7]"
                            : "bg-[#b86b4b]";
                      return (
                        <div
                          key={band.key}
                          className={
                            idx === 0
                              ? "pb-3 sm:pr-5 sm:pb-0"
                              : idx === 1
                                ? "py-3 sm:px-5 sm:py-0"
                                : "pt-3 sm:pl-5 sm:pt-0"
                          }
                        >
                          <div className="flex items-center gap-2 text-xs text-[#5d6660]">
                            <span
                              className={`h-2 w-2 rounded-full ${dotColor}`}
                            />
                            <span>{band.label}</span>
                            <span className="text-[11px] text-[#8e9590]">
                              ({band.range})
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="text-xl font-semibold tabular-nums text-[#1c2420]">
                              {band.percentage}%
                            </span>
                            <span className="text-xs tabular-nums text-[#7a827d]">
                              {band.count} respons
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
