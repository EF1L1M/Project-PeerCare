import { EpidemiologyDashboard } from "@/components/epidemiology-dashboard";

export default function DashboardPage() {
  return (
    <div className="flex-1 bg-[#f7f6f3]">
      <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
        <div className="mb-8 border-b border-[#e6e4df] pb-6">
          <p className="text-[11px] font-semibold tracking-widest uppercase text-[#6f7771]">
            Ringkasan Kemahasiswaan · Anonim
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1c2420]">
            Epidemiologi Kesejahteraan Kampus
          </h1>
          <p className="mt-1 text-sm text-[#5d6660]">
            Tren distres mingguan dan pemicu stres dominan dengan perlindungan{" "}
            <span className="font-medium text-[#1c2420]">
              k-anonymity minimal 10 responden unik
            </span>
            .
          </p>
        </div>

        <EpidemiologyDashboard />
      </main>
    </div>
  );
}
