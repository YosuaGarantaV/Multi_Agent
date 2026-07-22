"use client";
// Toggle tema terang/gelap + hook agar chart (canvas) menggambar ulang saat tema berganti.
import { useEffect, useState } from "react";

type Theme = "dark" | "light";

function apply(t: Theme) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("theme", t); } catch {}
  window.dispatchEvent(new CustomEvent("themechange"));  // chart mendengarkan → redraw
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect(() => {
    const t = (document.documentElement.dataset.theme as Theme) || "dark";
    setTheme(t);
  }, []);
  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    apply(next);
  };
  return (
    <button
      onClick={toggle}
      title={theme === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
      aria-label="Ganti tema"
      className="px-2 py-1 rounded-md bg-elevated border border-edge text-muted hover:text-accent hover:border-accent/50 transition-colors duration-150 cursor-pointer"
    >
      {theme === "dark" ? (
        // ikon matahari (klik → terang)
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
        </svg>
      ) : (
        // ikon bulan (klik → gelap)
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
      )}
    </button>
  );
}

/** Naik tiap kali tema berganti — dipakai chart sbg dependency agar redraw dgn warna baru. */
export function useThemeVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV((x) => x + 1);
    window.addEventListener("themechange", bump);
    return () => window.removeEventListener("themechange", bump);
  }, []);
  return v;
}
