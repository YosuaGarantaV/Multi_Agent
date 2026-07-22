// Warna untuk Chart.js (canvas tak bisa baca kelas Tailwind). Kini TEMA-SADAR: baca var
// mentah CSS (--bg/--accent/…) yang diganti oleh toggle tema. Fallback hex = tema gelap
// (dipakai saat SSR/first-paint sebelum CSS var terbaca). Sinkron dgn globals.css.
const FALLBACK = {
  bg: "#0e1213", panel: "#161b1d", elevated: "#20272a", line: "#242c2f",
  edge: "#3b4649", txt: "#eae7de", muted: "#97a6a4", up: "#45c08e",
  down: "#e4685a", accent: "#d9a441", amber: "#e3b34c",
} as const;

type Key = keyof typeof FALLBACK;

/** Baca nilai var tema saat ini (mis. cssVar("accent")). Aman di server → fallback. */
export function cssVar(name: Key): string {
  if (typeof window === "undefined") return FALLBACK[name];
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  return v || FALLBACK[name];
}

/** Snapshot semua warna tema aktif — dipanggil chart tiap render. */
export function themeColors() {
  return Object.fromEntries(
    (Object.keys(FALLBACK) as Key[]).map((k) => [k, cssVar(k)]),
  ) as Record<Key, string>;
}

// Kompat mundur: T.* dipakai beberapa halaman utk warna seri chart. Getter → tema-sadar.
export const T = new Proxy({} as Record<Key, string>, {
  get: (_t, prop: string) => cssVar(prop as Key),
});
