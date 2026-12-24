import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "PeerCare — Ruang Cerita Aman Kampus",
  description:
    "Ruang dukungan sebaya anonim untuk mahasiswa, lengkap dengan skrining singkat dan jalur bantuan profesional.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('peercare_theme');if(t==='night'){document.documentElement.dataset.theme='night';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[#faf7f2] text-[#1c2420] flex flex-col font-sans selection:bg-[#1f4e46]/15 selection:text-[#1c2420]">
        <Navbar />
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-[#e5ddd0] bg-[#faf7f2]">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-[#6f7771] sm:px-8">
            <p>
              PeerCare · Dukungan sebaya non-medis untuk sivitas kampus. Bukan
              pengganti layanan gawat darurat.
            </p>
            <p className="text-[11px]">
              Darurat 24 jam:{" "}
              <a
                href="tel:119"
                className="font-medium text-[#1f4e46] underline decoration-[#1f4e46]/30 underline-offset-4 hover:decoration-[#1f4e46]"
              >
                119 ext. 8
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
