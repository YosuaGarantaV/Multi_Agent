"use client";
// Star (pantauan → prioritas agen) + Pin (tampil di dashboard). State disinkron lintas
// komponen via event 'watchchange' (mirip tema) → bintang konsisten di semua daftar.
import { useEffect, useState } from "react";
import { postJSON } from "@/lib/api";

export function useWatch() {
  const [state, setState] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const load = () =>
      fetch("/api/watch-state").then((r) => r.json()).then(setState).catch(() => {});
    load();
    const h = () => load();
    window.addEventListener("watchchange", h);
    return () => window.removeEventListener("watchchange", h);
  }, []);
  const isWatched = (t: string) => t in state;
  const isPinned = (t: string) => !!state[t];
  const toggleStar = async (t: string) => {
    await postJSON(`/api/watch/${t}`);
    window.dispatchEvent(new Event("watchchange"));
  };
  const togglePin = async (t: string) => {
    await postJSON(`/api/pin/${t}`);
    window.dispatchEvent(new Event("watchchange"));
  };
  return { state, isWatched, isPinned, toggleStar, togglePin };
}

/** Bintang: kuning-terisi = dipantau (prioritas agen); garis = belum. */
export function StarButton({ ticker, watched, onToggle, size = 16 }: {
  ticker: string; watched: boolean; onToggle: (t: string) => void; size?: number;
}) {
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(ticker); }}
      title={watched ? `${ticker} dipantau (prioritas agen) — klik untuk lepas` : `Bintangi ${ticker} → jadi prioritas analisis agen`}
      aria-label={watched ? "Lepas pantauan" : "Pantau saham"}
      className="shrink-0 cursor-pointer leading-none"
    >
      <svg width={size} height={size} viewBox="0 0 24 24"
        fill={watched ? "var(--color-accent)" : "none"}
        stroke={watched ? "var(--color-accent)" : "var(--color-muted)"} strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" className="hover:opacity-80">
        <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.9 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" />
      </svg>
    </button>
  );
}

/** Pin: hijau-terisi = disematkan ke dashboard. */
export function PinButton({ ticker, pinned, onToggle, size = 15 }: {
  ticker: string; pinned: boolean; onToggle: (t: string) => void; size?: number;
}) {
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(ticker); }}
      title={pinned ? "Disematkan ke dashboard — klik untuk lepas" : "Sematkan ke dashboard"}
      aria-label={pinned ? "Lepas sematan" : "Sematkan"}
      className="shrink-0 cursor-pointer leading-none"
    >
      <svg width={size} height={size} viewBox="0 0 24 24"
        fill={pinned ? "var(--color-up)" : "none"}
        stroke={pinned ? "var(--color-up)" : "var(--color-muted)"} strokeWidth="1.6"
        strokeLinecap="round" strokeLinejoin="round" className="hover:opacity-80">
        <path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3-1-6z" />
      </svg>
    </button>
  );
}
