// Format angka/waktu + label arah — dipakai semua halaman.

export const fmtRp = (n?: number | null) =>
  "Rp" + Math.round(n ?? 0).toLocaleString("id-ID");

export const fmtNum = (n?: number | null) =>
  n == null ? "—" : Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 });

export const sign = (n?: number | null) =>
  (Number(n ?? 0) > 0 ? "+" : "") + Number(n ?? 0).toFixed(2);

export const upDownCls = (n?: number | null) =>
  (n ?? 0) > 0 ? "text-up" : (n ?? 0) < 0 ? "text-down" : "text-muted";

// Timestamp DB = UTC ISO. Tampilkan SELALU dalam WIB.
const WIB: Intl.DateTimeFormatOptions = { timeZone: "Asia/Jakarta", hour12: false };

export const wibTime = (ts?: string | null) => {
  const d = ts ? new Date(ts) : null;
  if (!d || isNaN(d.getTime())) return (ts ?? "").slice(11, 19);
  return d.toLocaleTimeString("id-ID", { ...WIB, hour: "2-digit", minute: "2-digit", second: "2-digit" });
};

export const wibDateTime = (ts?: string | null) => {
  const d = ts ? new Date(ts) : null;
  if (!d || isNaN(d.getTime())) return (ts ?? "").slice(0, 16).replace("T", " ");
  return d.toLocaleString("id-ID", { ...WIB, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

// Arah internal tetap UP/DOWN/FLAT (kontrak API) — label UI berbahasa manusia.
export type Direction = "UP" | "DOWN" | "FLAT";
export const DIR = {
  UP: { label: "NAIK", arrow: "▲", cls: "bg-up/15 text-up border-up/40", bar: "bg-up" },
  DOWN: { label: "TURUN", arrow: "▼", cls: "bg-down/15 text-down border-down/40", bar: "bg-down" },
  FLAT: { label: "DATAR", arrow: "■", cls: "bg-elevated text-muted border-edge", bar: "bg-muted" },
} as const;

export const dirInfo = (d?: string | null) => DIR[(d as Direction) ?? "FLAT"] ?? DIR.FLAT;

export const STYLE_CLS: Record<string, string> = {
  scalp: "bg-down/15 text-down border-down/40",
  swing: "bg-trader/15 text-trader border-trader/40",
  invest: "bg-accent/15 text-accent border-accent/40",
};

export const STYLE_LABEL: Record<string, string> = {
  scalp: "Scalping (harian)",
  swing: "Swing (mingguan)",
  invest: "Investasi (≤10 hari)",
};

// Tanggal saja (YYYY-MM-DD → "13 Jul"). Untuk kadaluarsa prediksi.
export const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? iso + "T00:00:00" : iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
};
