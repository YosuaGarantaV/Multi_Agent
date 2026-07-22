"use client";
// DETAIL SAHAM — /saham?t=KODE. Semua kedalaman satu saham di sini:
// kesimpulan polos, grafik, fundamental, riwayat, debat AI UTUH, berita emiten.
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApi, postJSON, factorsOf, Prediction, FocusRow, WatchRow } from "@/lib/api";
import { fmtNum, sign, upDownCls, wibDateTime, dirInfo, fmtDate, STYLE_LABEL } from "@/lib/format";
import { Panel, DirBadge, StyleBadge, Empty } from "@/components/ui";
import LineChart, { Series } from "@/components/LineChart";
import Transcript from "@/components/Transcript";
import { useWatch, StarButton, PinButton } from "@/components/watch";
import { T } from "@/lib/theme";

interface History {
  ticker: string;
  prices: { ts: string; close: number }[];
  prediction?: Prediction | null;
  predictions?: Prediction[];
  fundamentals?: Record<string, number | string | null> | null;
  msci_weight?: number;
}
interface Conversation { ticker?: string; ts?: string; summary?: string; analyst?: string; trader?: string }
interface NewsItem { ts: string; title: string; url: string; source?: string; sentiment: string; impact?: number }

const FUNDA_ROWS: [string, string, (v: number) => string][] = [
  ["per", "PER (harga/laba, makin kecil makin murah)", (v) => v.toFixed(1)],
  ["forward_pe", "PER proyeksi ke depan", (v) => v.toFixed(1)],
  ["pbv", "PBV (harga/nilai buku)", (v) => v.toFixed(2)],
  ["roe", "ROE (laba vs modal)", (v) => `${v}%`],
  ["div_yield", "Dividen per tahun", (v) => `${v}%`],
  ["profit_margin", "Margin laba", (v) => `${v}%`],
  ["earnings_growth", "Pertumbuhan laba", (v) => `${v}%`],
  ["revenue_growth", "Pertumbuhan pendapatan", (v) => `${v}%`],
  ["debt_equity", "Rasio utang/modal", (v) => v.toFixed(1)],
  ["beta", "Beta (kepekaan vs pasar)", (v) => v.toFixed(2)],
  ["mcap", "Nilai perusahaan", (v) => `Rp${(v / 1e12).toFixed(1)} T`],
  ["target_price", "Target konsensus analis", (v) => fmtNum(v)],
];

function Verdict({ t, p }: { t: string; p?: Prediction | null }) {
  if (!p) {
    return (
      <p className="text-sm text-txt/90">
        Belum ada prediksi aktif untuk {t}. Tekan <b>Analisis ulang</b> di kanan atas untuk
        memintanya sekarang (±20–60 detik).
      </p>
    );
  }
  const i = dirInfo(p.direction);
  return (
    <p className="text-sm text-txt/90">
      Kesimpulan mesin saat ini: {t} diprediksi{" "}
      <b className={p.direction === "UP" ? "text-up" : p.direction === "DOWN" ? "text-down" : "text-muted"}>
        {i.label}{p.direction === "FLAT" ? " (tidak ke mana-mana)" : ""}
      </b>{" "}
      dalam {p.horizon_days} hari bursa, keyakinan {p.probability.toFixed(0)}% — target harga {fmtNum(p.target_price)}
      {p.style && <> · gaya <b>{STYLE_LABEL[p.style] ?? p.style}</b></>}
      {p.expires_at && <> · berlaku s/d <b>{fmtDate(p.expires_at)}</b> (hari bursa)</>}.{" "}
      <span className="text-muted">Alasan lengkap ada di bawah grafik.</span>
    </p>
  );
}

function Detail() {
  const params = useSearchParams();
  const t = (params.get("t") ?? "").toUpperCase();
  const hist = useApi<History>(t ? `/api/history/${t}` : null, 30000);
  const conv = useApi<Conversation>(t ? `/api/conversation/${t}` : null, 60000);
  const news = useApi<NewsItem[]>(t ? `/api/news-ticker/${t}` : null, 60000);
  const focus = useApi<FocusRow[]>("/api/focus", 0);
  const watch = useApi<WatchRow[]>("/api/watchlist", 30000);
  const star = useWatch();
  const [busy, setBusy] = useState("");

  const focusRow = focus?.find((f) => f.ticker === t);
  const watchRow = watch?.find((w) => w.ticker === t);
  const p = hist?.prediction;
  const f = hist?.fundamentals ?? null;
  const lastFactors = factorsOf(p);

  const chart = useMemo(() => {
    const prices = hist?.prices ?? [];
    const labels = prices.map((x) => x.ts.slice(0, 10));
    const closes: (number | null)[] = prices.map((x) => x.close);
    const fc: (number | null)[] = new Array(closes.length).fill(null);
    if (p?.target_price && closes.length) {
      fc[closes.length - 1] = closes[closes.length - 1];
      const h = Math.max(1, p.horizon_days ?? 3);
      for (let k = 1; k <= h; k++) { labels.push(`+${k} hari`); closes.push(null); fc.push(null); }
      fc[fc.length - 1] = p.target_price;
    }
    const series: Series[] = [
      { label: "harga", data: closes, color: T.accent },
      { label: "perkiraan mesin", data: fc, color: T.amber, dashed: true },
    ];
    return { labels, series };
  }, [hist, p]);

  const analyze = async (h: string) => {
    setBusy(h);
    await postJSON(`/api/run/${t}?horizon=${h}`);
    setTimeout(() => setBusy(""), 25000);
  };

  if (!t) {
    return (
      <Panel title="Detail saham" desc="butuh kode saham">
        <Empty>Buka lewat klik saham di <Link href="/" className="text-accent hover:underline">Dashboard</Link>, atau tambahkan ?t=KODE di alamat.</Empty>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      {/* header + kesimpulan */}
      <section className="rounded-xl bg-panel border border-line p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <StarButton ticker={t} watched={star.isWatched(t)} onToggle={star.toggleStar} size={22} />
            <h2 className="text-3xl font-semibold font-mono">{t}</h2>
            {star.isWatched(t) && <PinButton ticker={t} pinned={star.isPinned(t)} onToggle={star.togglePin} size={18} />}
          </div>
          <div>
            <p className="text-2xl font-mono">{fmtNum(watchRow?.price)}</p>
            <p className={`text-xs font-mono ${upDownCls(watchRow?.change_pct)}`}>{sign(watchRow?.change_pct)}% hari ini</p>
          </div>
          <div className="flex gap-2 flex-wrap text-[11px] font-mono">
            {star.isWatched(t) && <span className="px-2 py-0.5 rounded border bg-accent/15 text-accent border-accent/40">dipantau · prioritas agen</span>}
            {p?.style && <StyleBadge style={p.style} horizon={undefined} />}
            {focusRow && !p?.style && <StyleBadge style={focusRow.style} horizon={focusRow.horizon} />}
            {focusRow?.position && (
              <span className="px-2 py-0.5 rounded border bg-up/15 text-up border-up/40">
                posisi {(focusRow.position.qty / 100).toFixed(0)} lot
              </span>
            )}
          </div>
          <div className="ml-auto flex gap-2 text-xs"
            title="Minta mesin menganalisis ulang saham ini sekarang, untuk jendela 1 / 3 / 5 hari bursa">
            {["1", "3", "5"].map((h) => (
              <button key={h} onClick={() => analyze(h)} disabled={busy !== ""}
                className="px-3 py-1.5 rounded-md bg-elevated border border-edge hover:border-accent/50 cursor-pointer font-mono disabled:opacity-50">
                {busy === h ? "menganalisis…" : `Analisis ulang ${h} hari`}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 border-t border-line pt-3">
          <Verdict t={t} p={p} />
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
        <div className="xl:col-span-2 space-y-4">
          <Panel title="Grafik Harga (120 hari)" desc="garis emas = harga nyata; garis putus-putus = jalur ke target prediksi">
            {hist?.prices?.length ? (
              <LineChart labels={chart.labels} series={chart.series} height={330} />
            ) : (
              <Empty>memuat grafik…</Empty>
            )}
          </Panel>

          <Panel title="Alasan Prediksi Terakhir — LENGKAP" desc="tidak dipotong; ini yang dipakai mesin mengambil keputusan">
            {p ? (
              <div className="text-xs leading-relaxed whitespace-pre-wrap text-txt/90">
                {p.reasoning || "(tidak ada catatan alasan)"}
                {lastFactors.key_factors && lastFactors.key_factors.length > 0 && (
                  <>
                    {"\n\nFaktor kunci:\n"}
                    {lastFactors.key_factors.map((k) => `• ${k}`).join("\n")}
                  </>
                )}
                {lastFactors.critique && `\n\nKritik Trader atas Analis:\n${lastFactors.critique}`}
              </div>
            ) : (
              <Empty>belum ada prediksi — minta lewat tombol Analisis ulang.</Empty>
            )}
          </Panel>

          <Panel title="Debat AI Lengkap" desc="seluruh percakapan agen per ronde — Analis mengusulkan, Dewan & Sentimen menimbang, Trader/CTO memutuskan, Risk Agent menyaring">
            {conv?.ticker ? (
              <div className="space-y-3">
                <p className="text-[11px] font-mono text-muted">
                  {wibDateTime(conv.ts)} WIB · <span className="text-accent">{conv.summary}</span>
                </p>
                {/* conv.analyst = transkrip UTUH ber-marker → di-parse jadi gelembung per pembicara */}
                <Transcript text={conv.analyst} />
                {conv.trader && (
                  <div className="rounded-lg bg-elevated/40 border border-trader/30 p-3">
                    <p className="text-[11px] font-semibold text-trader mb-1">Keputusan akhir Trader/CTO</p>
                    <p className="text-[12px] leading-relaxed whitespace-pre-wrap text-txt/90">{conv.trader}</p>
                  </div>
                )}
              </div>
            ) : (
              <Empty>belum ada debat untuk saham ini — muncul setelah mesin menganalisisnya dengan AI. Tekan <b>Analisis ulang</b> di atas untuk memicunya.</Empty>
            )}
          </Panel>

          <Panel pad={false} title="Riwayat Prediksi" desc="semua prediksi saham ini beserta hasil nyatanya — benar dan salah ditampilkan jujur">
            <div className="overflow-auto max-h-[420px]">
              <table className="w-full text-xs font-mono">
                <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium">Dibuat</th>
                    <th className="text-center px-2 py-2 font-medium">Arah</th>
                    <th className="text-right px-2 py-2 font-medium">Keyakinan</th>
                    <th className="text-right px-2 py-2 font-medium">Jendela</th>
                    <th className="text-right px-2 py-2 font-medium">Masuk</th>
                    <th className="text-right px-2 py-2 font-medium">Target</th>
                    <th className="text-right px-2 py-2 font-medium">Hasil nyata</th>
                    <th className="text-center px-4 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(hist?.predictions ?? []).map((r) => (
                    <tr key={r.id} className="border-b border-line/50 hover:bg-elevated/30">
                      <td className="px-4 py-1.5 text-muted">{wibDateTime(r.ts)}</td>
                      <td className="px-2 py-1.5 text-center"><DirBadge d={r.direction} /></td>
                      <td className="px-2 py-1.5 text-right">{Math.round(r.probability)}%</td>
                      <td className="px-2 py-1.5 text-right text-muted">{r.horizon_days} hari</td>
                      <td className="px-2 py-1.5 text-right">{fmtNum(r.entry_price)}</td>
                      <td className="px-2 py-1.5 text-right">{fmtNum(r.target_price)}</td>
                      <td className={`px-2 py-1.5 text-right ${upDownCls(r.actual_pct)}`}>
                        {r.actual_pct != null ? sign(r.actual_pct) + "%" : "—"}
                      </td>
                      <td className="px-4 py-1.5 text-center">
                        {r.status === "resolved"
                          ? r.outcome === "win"
                            ? <span className="text-up">✓ benar</span>
                            : <span className="text-down">✗ salah</span>
                          : <span className="text-muted">berjalan</span>}
                      </td>
                    </tr>
                  ))}
                  {hist && (hist.predictions ?? []).length === 0 && (
                    <tr><td colSpan={8} className="px-4 py-5 text-center text-muted">belum ada prediksi untuk saham ini</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Fundamental Perusahaan" desc="kesehatan bisnis di balik saham — pembanding valuasi & kelayakan investasi">
            {f ? (
              <>
                <p className="text-[11px] text-muted font-mono mb-2">
                  {[f.sector, f.industry].filter(Boolean).join(" / ") || "—"}
                </p>
                <table className="w-full text-sm font-mono">
                  <tbody>
                    {FUNDA_ROWS.map(([k, label, fmt]) => {
                      const v = f[k];
                      if (v == null || v === "") return null;
                      return (
                        <tr key={k} className="border-b border-line/40">
                          <td className="py-1.5 text-muted text-xs pr-2">{label}</td>
                          <td className="py-1.5 text-right">{typeof v === "number" ? fmt(v) : String(v)}</td>
                        </tr>
                      );
                    })}
                    {f.rec_key != null && (
                      <tr className="border-b border-line/40">
                        <td className="py-1.5 text-muted text-xs pr-2">Rekomendasi analis (konsensus)</td>
                        <td className="py-1.5 text-right">{String(f.rec_key)}</td>
                      </tr>
                    )}
                    {(hist?.msci_weight ?? 0) > 0 && (
                      <tr>
                        <td className="py-1.5 text-muted text-xs pr-2">Bobot MSCI Indonesia</td>
                        <td className="py-1.5 text-right text-accent">{hist?.msci_weight}%</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </>
            ) : (
              <Empty>Fundamental belum di-fetch — terisi otomatis saat mesin menganalisis saham ini dengan AI.</Empty>
            )}
          </Panel>

          <Panel title="Prediksi Aktif per Jendela" desc="satu saham bisa punya prediksi harian dan mingguan sekaligus">
            {watchRow?.by_horizon && Object.keys(watchRow.by_horizon).length > 0 ? (
              <div className="text-xs font-mono space-y-2">
                {Object.entries(watchRow.by_horizon)
                  .sort(([a], [b]) => Number(a) - Number(b))
                  .map(([k, pr]) => (
                    <div key={k} className="flex items-center gap-2 flex-wrap">
                      <span className="w-14 text-muted">{k === "1" ? "besok" : `${k} hari`}</span>
                      <DirBadge d={pr.direction} />
                      <span>{Math.round(pr.probability)}%</span>
                      <span className="text-muted">target {fmtNum(pr.target_price)} ({sign(pr.expected_pct)}%)</span>
                    </div>
                  ))}
              </div>
            ) : (
              <Empty>tidak ada prediksi yang sedang berjalan.</Empty>
            )}
          </Panel>

          <Panel pad={false} title="Berita Emiten (7 hari)" desc="berita yang menyebut saham ini — bahan bacaan mesin">
            <div className="max-h-[430px] overflow-y-auto divide-y divide-line/60">
              {(news ?? []).map((n, i) => (
                <a key={i} href={n.url} target="_blank" rel="noopener" className="block px-4 py-2 hover:bg-elevated/40">
                  <p className="text-[12px] leading-snug">{n.title}</p>
                  <p className="text-[10px] text-muted font-mono mt-0.5">
                    {wibDateTime(n.ts)} · {n.source ?? ""} ·{" "}
                    <span className={n.sentiment === "positive" ? "text-up" : n.sentiment === "negative" ? "text-down" : "text-muted"}>
                      {n.sentiment === "positive" ? "positif" : n.sentiment === "negative" ? "negatif" : "netral"}
                    </span>
                  </p>
                </a>
              ))}
              {news && news.length === 0 && <div className="px-4"><Empty>tidak ada berita emiten 7 hari terakhir — untuk saham kecil ini normal.</Empty></div>}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default function SahamPage() {
  return (
    <Suspense fallback={<p className="text-xs text-muted">memuat…</p>}>
      <Detail />
    </Suspense>
  );
}
