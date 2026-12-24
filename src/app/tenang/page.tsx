import { SelfHelpToolkit } from "@/components/self-help-toolkit";

export default function TenangPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:px-8">
      <div className="mb-8">
        <p className="text-xs font-medium tracking-widest uppercase text-[#b86b4b]">
          Ruang Jeda
        </p>
        <h1 className="font-editorial mt-2 text-3xl text-[#1c2420] sm:text-4xl">
          Di sini kamu tidak harus langsung merasa baik-baik saja.
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#525c56]">
          Pilih ruang yang paling cocok dengan tenagamu saat ini — boleh cuma
          diam sebentar, meluapkan kesal tanpa disensor, atau bergerak
          pelan-pelan. Semuanya hanya hidup di layarmu.
        </p>
      </div>

      <SelfHelpToolkit />
    </main>
  );
}
