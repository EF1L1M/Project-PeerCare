import type { RiskTier, StressorTag } from "@/types/database";

export interface SimulatedAssessmentRecord {
  anon_id: string;
  faculty_code: string;
  week_label: string;
  week_index: number;
  phq4_score: number;
  stressor_tags: StressorTag[];
  initial_risk_tier: RiskTier;
}

const WEEKS = [
  { idx: 0, label: "Mgg 1" },
  { idx: 1, label: "Mgg 2" },
  { idx: 2, label: "Mgg 3 (UTS)" },
  { idx: 3, label: "Mgg 4 (UTS)" },
  { idx: 4, label: "Mgg 5" },
  { idx: 5, label: "Mgg 6" },
  { idx: 6, label: "Mgg 7 (UAS)" },
  { idx: 7, label: "Mgg 8 (UAS)" },
];

// Distribusi 300 responden: sengaja menyertakan FARMASI (7 responden)
// untuk mendemonstrasikan aturan k-anonymity (< 10 disembunyikan) pada demo juri P2MW.
const FACULTY_QUOTAS: Array<{ code: string; count: number; baseStress: number }> =
  [
    { code: "TEKNIK", count: 86, baseStress: 6.4 },
    { code: "FEB", count: 74, baseStress: 5.8 },
    { code: "PSIKOLOGI", count: 68, baseStress: 5.1 },
    { code: "KESMAS", count: 45, baseStress: 5.5 },
    { code: "FISIP", count: 20, baseStress: 5.9 },
    { code: "FARMASI", count: 7, baseStress: 6.8 },
  ];

const STRESSORS: StressorTag[] = [
  "akademik",
  "skripsi",
  "finansial",
  "relasi",
  "keluarga",
  "lainnya",
];

// Generator pseudo-random deterministik agar grafik stabil setiap refresh
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSimulated300Dataset(): SimulatedAssessmentRecord[] {
  const rand = mulberry32(20260420);
  const records: SimulatedAssessmentRecord[] = [];
  let counter = 1;

  for (const fac of FACULTY_QUOTAS) {
    for (let i = 0; i < fac.count; i++) {
      const weekIdx = Math.floor(rand() * WEEKS.length);
      const isExamWeek = weekIdx === 2 || weekIdx === 3 || weekIdx >= 6;
      const examBoost = isExamWeek ? 1.8 : 0;

      const rawScore = Math.round(
        fac.baseStress + examBoost + (rand() - 0.5) * 6
      );
      const phq4 = Math.max(0, Math.min(12, rawScore));

      let tier: RiskTier = "LOW";
      if (phq4 >= 10) tier = "CRITICAL";
      else if (phq4 >= 6) tier = "MODERATE";

      // Pilih 1-2 pemicu stres (akademik & skripsi paling dominan di kampus)
      const primaryRoll = rand();
      const primary: StressorTag =
        primaryRoll < 0.34
          ? "akademik"
          : primaryRoll < 0.62
            ? "skripsi"
            : primaryRoll < 0.77
              ? "finansial"
              : primaryRoll < 0.89
                ? "relasi"
                : primaryRoll < 0.96
                  ? "keluarga"
                  : "lainnya";

      const tags: StressorTag[] = [primary];
      if (rand() < 0.45) {
        const secondary = STRESSORS[Math.floor(rand() * (STRESSORS.length - 1))];
        if (secondary !== primary) tags.push(secondary);
      }

      records.push({
        anon_id: `sim-anon-${String(counter).padStart(4, "0")}`,
        faculty_code: fac.code,
        week_label: WEEKS[weekIdx].label,
        week_index: weekIdx,
        phq4_score: phq4,
        stressor_tags: tags,
        initial_risk_tier: tier,
      });

      counter++;
    }
  }

  return records;
}

export interface PostSessionFeedbackBand {
  key: "relieved" | "neutral" | "needs_support";
  label: string;
  range: string;
  count: number;
  percentage: number;
}

export interface PostSessionFeedbackSummary {
  suppressed: boolean;
  total_responses: number;
  avg_relief_score: number | null;
  positive_rate: number | null;
  scope: "institution_wide";
  bands: PostSessionFeedbackBand[];
}

export function aggregatePostSessionFeedback(
  scores: number[],
  kThreshold = 10
): PostSessionFeedbackSummary {
  const valid = scores.filter((s) => Number.isFinite(s) && s >= 1 && s <= 5);
  const total = valid.length;

  if (total < kThreshold) {
    return {
      suppressed: true,
      total_responses: total,
      avg_relief_score: null,
      positive_rate: null,
      scope: "institution_wide",
      bands: [],
    };
  }

  const avg = Number(
    (valid.reduce((sum, s) => sum + s, 0) / total).toFixed(2)
  );
  const relievedCount = valid.filter((s) => s >= 4).length;
  const neutralCount = valid.filter((s) => s === 3).length;
  const needsSupportCount = valid.filter((s) => s <= 2).length;

  const positiveRate = Math.round((relievedCount / total) * 100);

  const rawBands: PostSessionFeedbackBand[] = [
    {
      key: "relieved",
      label: "Merasa lebih lega",
      range: "Skor 4–5",
      count: relievedCount,
      percentage: Math.round((relievedCount / total) * 100),
    },
    {
      key: "neutral",
      label: "Cukup stabil",
      range: "Skor 3",
      count: neutralCount,
      percentage: Math.round((neutralCount / total) * 100),
    },
    {
      key: "needs_support",
      label: "Masih butuh dukungan",
      range: "Skor 1–2",
      count: needsSupportCount,
      percentage: Math.round((needsSupportCount / total) * 100),
    },
  ];

  // Terapkan k-anonymity per kelompok skor juga agar tidak ada sub-kelompok < kThreshold yang terekspos
  const safeBands = rawBands.filter((b) => b.count >= kThreshold);

  return {
    suppressed: false,
    total_responses: total,
    avg_relief_score: avg,
    positive_rate: positiveRate,
    scope: "institution_wide",
    bands: safeBands,
  };
}

export function generateSimulatedFeedbackScores(): number[] {
  const scores: number[] = [];
  for (let i = 1; i <= 140; i++) {
    if (i <= 56) scores.push(5);
    else if (i <= 110) scores.push(4);
    else if (i <= 128) scores.push(3);
    else if (i <= 137) scores.push(2);
    else scores.push(1);
  }
  return scores;
}

export function aggregateCampusAnalytics(
  records: SimulatedAssessmentRecord[],
  facultyFilter: string | null,
  kThreshold = 10
) {
  const filtered =
    facultyFilter && facultyFilter !== "ALL"
      ? records.filter((r) => r.faculty_code === facultyFilter)
      : records;

  const uniqueUsers = new Set(filtered.map((r) => r.anon_id)).size;

  // FR-12: Jika total pengguna unik pada segmen filter < 10, sembunyikan seluruh grafik
  if (uniqueUsers < kThreshold) {
    return {
      k_anonymity_threshold: kThreshold,
      suppressed: true,
      suppression_reason: `Segmen fakultas ${facultyFilter} memiliki kurang dari ${kThreshold} responden unik. Sesuai aturan k-anonymity (FR-12), grafik disembunyikan untuk melindungi privasi kelompok.`,
      faculty_filter: facultyFilter || "ALL",
      summary: null,
      weekly_trends: [],
      stressor_distribution: [],
      feedback: null,
      hidden_categories_count: 1,
    };
  }

  const avgPhq4 = Number(
    (
      filtered.reduce((sum, r) => sum + r.phq4_score, 0) / filtered.length
    ).toFixed(2)
  );

  // Agregasi mingguan dengan filter k-anonymity per minggu jika > 10 (atau agregasi penuh)
  let hiddenBuckets = 0;
  const weeklyMap = new Map<
    number,
    {
      week_label: string;
      users: Set<string>;
      scoreSum: number;
      low: number;
      moderate: number;
      critical: number;
    }
  >();

  for (const w of WEEKS) {
    weeklyMap.set(w.idx, {
      week_label: w.label,
      users: new Set(),
      scoreSum: 0,
      low: 0,
      moderate: 0,
      critical: 0,
    });
  }

  for (const r of filtered) {
    const bucket = weeklyMap.get(r.week_index)!;
    bucket.users.add(r.anon_id);
    bucket.scoreSum += r.phq4_score;
    if (r.initial_risk_tier === "LOW") bucket.low++;
    else if (r.initial_risk_tier === "MODERATE") bucket.moderate++;
    else bucket.critical++;
  }

  const weekly_trends = Array.from(weeklyMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([, b]) => {
      const count = b.users.size;
      if (count < kThreshold && (!facultyFilter || facultyFilter === "ALL")) {
        hiddenBuckets++;
        return null;
      }
      if (count === 0) return null;
      return {
        week_label: b.week_label,
        unique_users: count,
        avg_phq4: Number((b.scoreSum / count).toFixed(2)),
        tier_low: b.low,
        tier_moderate: b.moderate,
        tier_critical: b.critical,
      };
    })
    .filter(Boolean);

  // Distribusi pemicu stres (hanya tampilkan kategori dengan >= 10 pengguna unik)
  const stressorUsers = new Map<StressorTag, Set<string>>();
  for (const r of filtered) {
    for (const tag of r.stressor_tags) {
      if (!stressorUsers.has(tag)) stressorUsers.set(tag, new Set());
      stressorUsers.get(tag)!.add(r.anon_id);
    }
  }

  const stressor_distribution = Array.from(stressorUsers.entries())
    .map(([stressor, users]) => {
      if (users.size < kThreshold) {
        hiddenBuckets++;
        return null;
      }
      return {
        stressor,
        unique_users: users.size,
        percentage: Math.round((users.size / uniqueUsers) * 100),
      };
    })
    .filter(Boolean)
    .sort((a, b) => (b?.unique_users || 0) - (a?.unique_users || 0));

  return {
    k_anonymity_threshold: kThreshold,
    suppressed: false,
    suppression_reason: null,
    faculty_filter: facultyFilter || "ALL",
    summary: {
      total_unique_users: uniqueUsers,
      avg_phq4: avgPhq4,
      session_completion_rate: 92.4,
      avg_wait_minutes: 3.6,
    },
    weekly_trends,
    stressor_distribution,
    feedback: aggregatePostSessionFeedback(
      generateSimulatedFeedbackScores(),
      kThreshold
    ),
    hidden_categories_count: hiddenBuckets,
  };
}
