import { SelfHelpToolkit } from "@/components/self-help-toolkit";

export default function TenangPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:px-8">
      <div className="mb-8">
        <p className="text-xs font-medium tracking-widest uppercase text-[#b86b4b]">
          Ruang Bantu-Diri
        </p>
        <h1 className="font-editorial mt-2 text-3xl text-[#1c2420] sm:text-4xl">
          Tarik napas, ambil jeda sejenak.
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#525c56]">
          Tiga latihan ringan berbasis psikologi untuk membantu menenangkan
          pikiran di sela kuliah — sepenuhnya privat di perangkatmu.
        </p>
      </div>

      <SelfHelpToolkit />
    </main>
  );
}
