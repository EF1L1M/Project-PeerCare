"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { UserRole } from "@/types/database";
import { cn } from "@/lib/utils";

const FACULTIES = [
  { code: "PSIKOLOGI", label: "Fakultas Psikologi" },
  { code: "KESMAS", label: "Fakultas Kesehatan Masyarakat" },
  { code: "TEKNIK", label: "Fakultas Teknik" },
  { code: "FEB", label: "Fakultas Ekonomika & Bisnis" },
  { code: "FISIP", label: "FISIP" },
  { code: "LAINNYA", label: "Fakultas Lainnya" },
];

const DEMO_ROLES: {
  role: UserRole;
  title: string;
  desc: string;
  redirect: string;
}[] = [
  {
    role: "SEEKER",
    title: "Mahasiswa",
    desc: "Masuk dengan alias acak untuk cek singkat & ruang cerita anonim.",
    redirect: "/",
  },
  {
    role: "PEER",
    title: "Konselor Sebaya",
    desc: "Buka ruang obrolan pendamping lengkap dengan catatan PFA.",
    redirect: "/chat",
  },
  {
    role: "SUPERVISOR",
    title: "Psikolog Kampus",
    desc: "Tinjau permintaan kontak darurat & pantau beban konselor sebaya.",
    redirect: "/supervisor",
  },
  {
    role: "ADMIN",
    title: "Admin Kemahasiswaan",
    desc: "Lihat tren kesejahteraan kampus agregat (k-anonymity ≥ 10).",
    redirect: "/dashboard",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"campus" | "demo">("campus");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accessCode, setAccessCode] = useState("PILOT-P2MW-2026");
  const [facultyCode, setFacultyCode] = useState("PSIKOLOGI");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdProfile, setCreatedProfile] = useState<{
    alias_name: string;
    role: UserRole;
    anon_id: string;
  } | null>(null);

  async function handleCampusVerify(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/verify-institution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim() || undefined,
          password: password || undefined,
          access_code: accessCode.trim() || undefined,
          faculty_code: facultyCode,
          role: "SEEKER",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Verifikasi belum berhasil.");
        return;
      }

      setCreatedProfile({
        alias_name: data.alias_name,
        role: data.role,
        anon_id: data.anon_id,
      });
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickDemo(role: UserRole, redirect: string) {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-institution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          demo_mode: true,
          role,
          faculty_code: facultyCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengganti peran.");
        return;
      }
      router.push(redirect);
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-12 sm:px-8">
      <div className="rounded-3xl border border-[#e5ddd0] bg-[#fffdf9] p-7 sm:p-10">
        <p className="text-xs font-medium tracking-widest uppercase text-[#b86b4b]">
          Akses Sivitas Kampus
        </p>
        <h1 className="font-editorial mt-2 text-3xl text-[#1c2420]">
          Masuk dengan identitas terpisah.
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#5d6660]">
          Email kampusmu hanya dipakai untuk memastikan layanan ini khusus bagi
          mahasiswa. Setelah masuk, kamu langsung mendapatkan alias anonim.
        </p>

        {/* Tab Minimalis */}
        <div className="mt-6 flex gap-6 border-b border-[#ebe4d8]">
          <button
            type="button"
            onClick={() => setTab("campus")}
            className={cn(
              "relative pb-2.5 text-xs transition-colors",
              tab === "campus"
                ? "font-semibold text-[#1f4e46]"
                : "text-[#6f7771] hover:text-[#1c2420]"
            )}
          >
            Email Kampus / Token
            {tab === "campus" && (
              <span className="absolute right-0 -bottom-[1px] left-0 h-[2px] bg-[#1f4e46]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("demo")}
            className={cn(
              "relative pb-2.5 text-xs transition-colors",
              tab === "demo"
                ? "font-semibold text-[#1f4e46]"
                : "text-[#6f7771] hover:text-[#1c2420]"
            )}
          >
            Simulasi Peran (Demo)
            {tab === "demo" && (
              <span className="absolute right-0 -bottom-[1px] left-0 h-[2px] bg-[#1f4e46]" />
            )}
          </button>
        </div>

        {createdProfile ? (
          <div className="mt-7 space-y-5">
            <div className="rounded-2xl border border-[#dce4df] bg-[#f4f7f5] p-5">
              <div className="text-xs text-[#5d6660]">Alias anonim barumu</div>
              <div className="font-editorial mt-1 text-2xl text-[#1f4e46]">
                {createdProfile.alias_name}
              </div>
              <p className="mt-1 text-xs text-[#646e68]">
                Nama asli &amp; emailmu tidak pernah ditampilkan di ruang
                obrolan.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => router.push("/")}
                className="inline-flex items-center gap-2 rounded-full bg-[#1f4e46] px-6 py-3 text-xs font-medium text-[#faf7f2] hover:bg-[#173c36]"
              >
                <span>Lanjut ke cek singkat</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => router.push("/chat")}
                className="rounded-full border border-[#d8cfc1] px-5 py-3 text-xs font-medium text-[#3c4640] hover:border-[#1c2420]"
              >
                Buka ruang obrolan
              </button>
            </div>
          </div>
        ) : tab === "campus" ? (
          <form onSubmit={handleCampusVerify} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#3c4640]">
                Email institusi (.ac.id)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@kampus.ac.id"
                className="mt-1.5 w-full rounded-xl border border-[#e2d9cb] bg-[#faf7f2]/60 px-4 py-2.5 text-sm text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-white"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#3c4640]">
                  Kata sandi{" "}
                  <span className="font-normal text-[#8a938d]">(opsional)</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="mt-1.5 w-full rounded-xl border border-[#e2d9cb] bg-[#faf7f2]/60 px-4 py-2.5 text-sm text-[#1c2420] placeholder:text-[#969e98] outline-none focus:border-[#1f4e46] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#3c4640]">
                  Kode akses fakultas
                </label>
                <input
                  type="text"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="PILOT-P2MW-2026"
                  className="mt-1.5 w-full rounded-xl border border-[#e2d9cb] bg-[#faf7f2]/60 px-4 py-2.5 text-sm text-[#1c2420] outline-none focus:border-[#1f4e46] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3c4640]">
                Fakultas{" "}
                <span className="font-normal text-[#8a938d]">
                  (untuk statistik agregat ≥ 10 orang)
                </span>
              </label>
              <select
                value={facultyCode}
                onChange={(e) => setFacultyCode(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#e2d9cb] bg-[#faf7f2]/60 px-4 py-2.5 text-sm text-[#1c2420] outline-none focus:border-[#1f4e46] focus:bg-white"
              >
                {FACULTIES.map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {errorMsg && <p className="text-xs text-[#b86b4b]">{errorMsg}</p>}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-full bg-[#1f4e46] px-6 py-3.5 text-sm font-medium text-[#faf7f2] transition hover:bg-[#173c36] disabled:opacity-60"
            >
              {loading
                ? "Menyiapkan profil anonim..."
                : "Verifikasi & buat alias anonim"}
            </button>
          </form>
        ) : (
          <div className="mt-5 divide-y divide-[#ebe4d8]">
            {DEMO_ROLES.map((item) => (
              <button
                key={item.role}
                type="button"
                disabled={loading}
                onClick={() => handleQuickDemo(item.role, item.redirect)}
                className="group flex w-full items-center justify-between gap-4 py-4 text-left transition hover:text-[#1f4e46]"
              >
                <div>
                  <div className="text-sm font-semibold text-[#1c2420] group-hover:text-[#1f4e46]">
                    {item.title}
                  </div>
                  <p className="mt-0.5 text-xs text-[#646e68]">{item.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#9ea6a0] transition group-hover:translate-x-0.5 group-hover:text-[#1f4e46]" />
              </button>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
