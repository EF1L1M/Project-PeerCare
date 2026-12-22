import { SupervisorPanel } from "@/components/supervisor-panel";

export default function SupervisorPage() {
  return (
    <div className="flex-1 bg-[#f7f6f3]">
      <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
        <div className="mb-8 border-b border-[#e6e4df] pb-6">
          <p className="text-[11px] font-semibold tracking-widest uppercase text-[#6f7771]">
            Supervisi Klinis
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1c2420]">
            Tindak Lanjut Eskalasi &amp; Beban Konselor
          </h1>
          <p className="mt-1 text-sm text-[#5d6660]">
            Daftar permintaan kontak sukarela (opt-in) dari mahasiswa serta
            pantauan kapasitas konselor sebaya yang sedang aktif.
          </p>
        </div>

        <SupervisorPanel />
      </main>
    </div>
  );
}
