"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { ThemeToggle } from "@/components/theme";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/prediksi", label: "Prediksi" },
  { href: "/portofolio", label: "Portofolio" },
  { href: "/sistem", label: "Sistem" },
  { href: "/panduan", label: "Panduan" },
];

export default function Nav() {
  const path = usePathname();
  const ov = useApi<{ market_phase: string; mode: string }>("/api/overview", 30000);
  const [clock, setClock] = useState("");
  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString("id-ID", {
        timeZone: "Asia/Jakarta", hour12: false,
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      }) + " WIB");
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, []);

  return (
    <header className="sticky top-0 z-30 backdrop-blur bg-bg/85 border-b border-line">
      <div className="max-w-[1500px] mx-auto px-4 py-3 flex items-center gap-3 flex-wrap">
        <Link href="/" prefetch={false} className="flex items-center gap-2.5">
          <svg className="w-7 h-7 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8M21 7v5M21 7h-5" />
          </svg>
          <div>
            <h1 className="font-semibold leading-tight tracking-tight">
              Saham IDX <span className="text-accent">Prediction</span>
            </h1>
            <p className="text-[10px] text-muted -mt-0.5 font-mono">prediksi otomatis · uang palsu</p>
          </div>
        </Link>
        <nav className="flex items-center gap-1 text-xs font-medium ml-2">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              prefetch={false}
              className={`px-2.5 py-1 rounded-md transition-colors duration-150 ${
                path === l.href ? "text-accent bg-accent/12" : "text-muted hover:text-txt hover:bg-elevated"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 ml-auto text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded-md bg-elevated border border-edge text-accent">{clock || "—"}</span>
          <span className="px-2.5 py-1 rounded-md bg-elevated border border-edge"
            title="open = bursa sedang berjalan; closed/weekend = harga beku sampai sesi berikutnya">
            pasar: {ov?.market_phase ?? "—"}
          </span>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
