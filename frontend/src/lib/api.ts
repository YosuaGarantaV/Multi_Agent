"use client";
// Akses API FastAPI (same-origin) + polling ringan. Tipe longgar sesuai payload nyata.
import { useEffect, useState } from "react";

export interface Prediction {
  id: number;
  ts: string;
  ticker: string;
  direction: "UP" | "DOWN" | "FLAT";
  probability: number;
  horizon_days: number;
  entry_price?: number | null;
  target_price?: number | null;
  expected_pct?: number | null;
  reasoning?: string | null;
  factors_json?: string | null;
  status: "open" | "resolved" | "superseded";
  outcome?: "win" | "loss" | null;
  actual_pct?: number | null;
  style?: string | null;         // scalp | swing | invest (auto)
  expires_at?: string | null;    // tanggal kadaluarsa (hari bursa, holiday-aware)
}

export interface WatchRow {
  ticker: string;
  price: number;
  change_pct: number;
  rsi?: number | null;
  prediction?: Prediction | null;
  by_horizon?: Record<string, Prediction>;
}

export interface FocusRow {
  ticker: string;
  style: "scalp" | "swing" | "invest";
  horizon: number;
  price?: number | null;
  change_pct?: number | null;
  prediction?: Prediction | null;
  position?: { qty: number; avg_price: number } | null;
}

export function factorsOf(p?: Prediction | null): {
  key_factors?: string[];
  term?: string;
  style?: string;
  critique?: string;
} {
  try {
    return JSON.parse(p?.factors_json ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export async function getJSON<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

export const postJSON = (url: string) => fetch(url, { method: "POST" });

/** Fetch + poll setiap `ms` (0 = sekali saja). Gagal fetch dibiarkan diam (data lama bertahan).
 * Respons non-OK (mis. 403 utk endpoint yang tak boleh diakses TAMU) di-SKIP — jangan telan
 * body {error:...} sbg data (dulu bikin komponen yang mengharap array `.map()` → crash "This
 * page couldn't load"). Section yang diblok tetap kosong (undefined), UI tak pernah pecah. */
export function useApi<T>(url: string | null, ms = 15000): T | undefined {
  const [data, setData] = useState<T>();
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const load = () =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d) => { if (alive) setData(d); })
        .catch(() => {});
    load();
    if (ms > 0) {
      const iv = setInterval(load, ms);
      return () => { alive = false; clearInterval(iv); };
    }
    return () => { alive = false; };
  }, [url, ms]);
  return data;
}
