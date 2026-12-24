"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

interface NavUser {
  alias_name: string;
  role: UserRole;
}

const ROLE_LABELS: Record<UserRole, string> = {
  SEEKER: "Mahasiswa",
  PEER: "Konselor",
  SUPERVISOR: "Psikolog",
  ADMIN: "Admin Kampus",
};

const NAV_LINKS = [
  { href: "/", label: "Mulai Cerita" },
  { href: "/tenang", label: "Ruang Jeda" },
  { href: "/chat", label: "Ruang Obrolan" },
  { href: "/dashboard", label: "Epidemiologi" },
  { href: "/supervisor", label: "Supervisor" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(null);
  const [nightMode, setNightMode] = useState(false);

  const isInstitutional =
    pathname.startsWith("/dashboard") || pathname.startsWith("/supervisor");

  useEffect(() => {
    setNightMode(document.documentElement.dataset.theme === "night");
  }, []);

  function toggleNightMode() {
    const next = !nightMode;
    setNightMode(next);
    if (next) {
      document.documentElement.dataset.theme = "night";
      try {
        localStorage.setItem("peercare_theme", "night");
      } catch {
        // Abaikan
      }
    } else {
      delete document.documentElement.dataset.theme;
      try {
        localStorage.setItem("peercare_theme", "light");
      } catch {
        // Abaikan
      }
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && data.authenticated && data.user) {
          setUser({
            alias_name: data.user.alias_name,
            role: data.user.role,
          });
        } else if (!cancelled) {
          setUser(null);
        }
      } catch {
        // Abaikan
      }
    }
    loadMe();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b backdrop-blur-md transition-colors",
        isInstitutional
          ? "border-[#e6e4df] bg-white/90"
          : "border-[#e5ddd0]/80 bg-[#faf7f2]/90"
      )}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        {/* Custom Organic Emblem (bukan ikon stok) */}
        <Link href="/" className="group flex items-center gap-2.5">
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle cx="13" cy="16" r="9.5" fill="#1F4E46" fillOpacity="0.14" />
            <circle
              cx="19"
              cy="16"
              r="9.5"
              stroke="#1F4E46"
              strokeWidth="1.75"
            />
            <circle cx="16" cy="16" r="2.2" fill="#B86B4B" />
          </svg>
          <span className="font-editorial text-[19px] font-semibold tracking-tight text-[#1c2420]">
            PeerCare
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative py-1 text-[13px] transition-colors",
                  active
                    ? "font-semibold text-[#1c2420]"
                    : "text-[#5d6660] hover:text-[#1c2420]"
                )}
              >
                {item.label}
                {active && (
                  <span className="absolute right-0 -bottom-[15px] left-0 h-[2px] bg-[#1f4e46]" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={toggleNightMode}
            aria-label={
              nightMode ? "Kembali ke mode terang" : "Aktifkan mode malam teduh"
            }
            title={nightMode ? "Mode Terang" : "Mode Malam Teduh"}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd6c7] px-2.5 py-1.5 text-xs font-medium text-[#525c56] transition hover:border-[#1f4e46] hover:text-[#1c2420]"
          >
            {nightMode ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {nightMode ? "Terang" : "Teduh"}
            </span>
          </button>

          {user ? (
            <div className="flex items-center gap-3 text-xs">
              <div className="hidden text-right sm:block">
                <div className="font-medium text-[#1c2420]">
                  {user.alias_name}
                </div>
                <div className="text-[11px] text-[#6f7771]">
                  {ROLE_LABELS[user.role]}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-[#d8cfc1] px-3 py-1.5 text-xs font-medium text-[#4a534d] transition hover:border-[#1c2420] hover:text-[#1c2420]"
              >
                Keluar
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-[#1f4e46] px-4 py-1.5 text-xs font-medium text-[#1f4e46] transition hover:bg-[#1f4e46] hover:text-[#faf7f2]"
            >
              Masuk
            </Link>
          )}
        </div>
      </div>

      {/* Navigasi mobile ringkas */}
      <div className="flex items-center gap-4 overflow-x-auto border-t border-[#e5ddd0]/60 px-5 py-2 md:hidden">
        {NAV_LINKS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "shrink-0 text-xs transition-colors",
                active
                  ? "font-semibold text-[#1f4e46]"
                  : "text-[#5d6660]"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
