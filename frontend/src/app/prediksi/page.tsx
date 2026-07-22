"use client";
// PREDIKSI — semua prediksi + kejujuran metrik: mana benar, mana salah, faktor apa yang
// bekerja. Tiap baris bisa dibuka untuk alasan LENGKAP.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApi, postJSON, factorsOf, Prediction, WatchRow } from "@/lib/api";
import { fmtNum, fmtRp, sign, upDownCls, wibDateTime, fmtDate } from "@/lib/format";
import { Panel, StatCard, DirBadge, Empty } from "@/components/ui";
import Transcript from "@/components/Transcript";
import { useWatch } from "@/components/watch";

interface Overview {
  stats: { win_rate: number; wins: number; losses: number; resolved: number };
  macro: { name: string; symbol: string; price: number; change_pct: number }[];
}
type PriceMap = Map<string, { price: number; change_pct: number }>;
interface Alpha { direction: string; n: number; raw_win_rate: number; alpha_win_rate: number; avg_excess: number }
interface Factor { factor: string; n: number; win: number; win_rate: number }
interface Skill { level: number; level_label: string; calibrated_win_rate: number; resolved: number; backtest_oos: number; brier: number }
interface Backtest { verdict?: string; calibration?: { range: string; claimed: number; realized: number; n: number }[] }
interface Ledger { date: string; equity: number; pnl_day: number; trades: number; predictions: number; resolved: number; win_rate: number | null }
interface Conv { ticker: string; ts: string; summary: string; analyst: string; trader: string }

// ---------- feed debat agen terbaru (browse semua analisis di satu tempat) ----------
function RecentDebates() {
  const convs = useApi<Conv[]>("/api/conversations", 30000);
  const [open, setOpen] = useState<number | null>(0);   // buka yang terbaru secara default
  return (
    <Panel pad={false} title="Debat Agen Terbaru"
      desc="percakapan AI lengkap dari analisis terakhir — klik untuk membuka seluruh debat per ronde">
      <div className="divide-y divide-line/60 max-h-[520px] overflow-y-auto">
        {(convs ?? []).map((c, i) => (
          <div key={i}>
            <button onClick={() => setOpen(open === i ? null : i)}
              className="w-full text-left px-4 py-2.5 hover:bg-elevated/40 flex items-center gap-2 cursor-pointer">
              <span className="text-accent text-xs">{open === i ? "▾" : "▸"}</span>
              <Link href={`/saham?t=${c.ticker}`} onClick={(e) => e.stopPropagation()}
                className="font-mono font-semibold text-sm hover:text-accent">{c.ticker}</Link>
              <span className="text-[11px] text-muted flex-1 truncate">{c.summary}</span>
              <span className="text-[10px] text-muted font-mono shrink-0">{wibDateTime(c.ts)}</span>
            </button>
            {open === i && (
              <div className="px-4 pb-3 pt-1 bg-elevated/20">
                <Transcript text={c.analyst} />
                {c.trader && (
                  <div className="mt-2.5 rounded-lg bg-elevated/40 border border-trader/30 p-3">
                    <p className="text-[11px] font-semibold text-trader mb-1">Keputusan akhir Trader/CTO</p>
                    <p className="text-[12px] leading-relaxed whitespace-pre-wrap text-txt/90">{c.trader}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {convs?.length === 0 && <div className="px-4 py-4"><Empty>belum ada debat agen tercatat.</Empty></div>}
      </div>
    </Panel>
  );
}

const FILTER_BTN = (on: boolean) =>
  `px-2.5 py-1 rounded-md cursor-pointer text-[11px] font-mono ${on ? "bg-accent/20 text-accent" : "bg-elevated text-muted hover:text-txt"}`;

function Row({ r, live }: { r: Prediction; live?: PriceMap }) {
  const [open, setOpen] = useState(false);
  const fx = factorsOf(r);
  const q = live?.get(r.ticker);
  // Progres real-time sejak harga masuk — untuk prediksi yg MASIH BERJALAN (resolved
  // sudah punya actual_pct final dari server, jangan dihitung ulang di client).
  const livePct = r.status === "open" && q && r.entry_price ? (q.price / r.entry_price - 1) * 100 : null;
  // Harga NYATA di kolom Hasil nyata: resolved → harga saat prediksi ditutup (turunan dari
  // entry × (1+actual%)); open → harga live sekarang. Beri user angka Rupiah, bukan cuma %.
  const resolvedPrice =
    r.actual_pct != null && r.entry_price ? r.entry_price * (1 + r.actual_pct / 100) : null;
  const realPrice = resolvedPrice ?? (livePct != null ? q!.price : null);
  return (
    <>
      <tr onClick={() => setOpen(!open)}
        className="border-b border-line/50 hover:bg-elevated/40 cursor-pointer"
        title="Klik untuk alasan lengkap">
        <td className="px-4 py-1.5 text-muted whitespace-nowrap">{wibDateTime(r.ts)}</td>
        <td className="px-2 py-1.5">
          <Link href={`/saham?t=${r.ticker}`} onClick={(e) => e.stopPropagation()} className="font-semibold hover:text-accent">{r.ticker}</Link>
        </td>
        <td className="px-2 py-1.5 text-center"><DirBadge d={r.direction} /></td>
        <td className="px-2 py-1.5 text-right">{Math.round(r.probability)}%</td>
        <td className="px-2 py-1.5 text-right text-muted whitespace-nowrap">
          {r.horizon_days} hari
          {r.expires_at && <span className="block text-[10px] opacity-70" title="kadaluarsa (hari bursa, libur diabaikan)">exp {fmtDate(r.expires_at)}</span>}
        </td>
        <td className="px-2 py-1.5 text-center text-muted">{r.style ?? fx.style ?? fx.term ?? "—"}</td>
        <td className={`px-2 py-1.5 text-right ${upDownCls(r.expected_pct)}`}>{sign(r.expected_pct)}%</td>
        <td className="px-2 py-1.5 text-right" title="Harga pasar saat ini (real-time, dari kuota live yang sama dgn Dashboard)">
          {q ? <span className={upDownCls(q.change_pct)}>{fmtNum(q.price)}</span> : <span className="text-muted">—</span>}
        </td>
        <td className={`px-2 py-1.5 text-right ${upDownCls(r.actual_pct ?? livePct)}`}
          title={livePct != null ? "Harga & pergerakan real-time sejak harga masuk — belum final, prediksi masih berjalan" : "Harga & hasil saat prediksi ditutup"}>
          {realPrice != null ? (
            <span>
              Rp{fmtNum(realPrice)}{" "}
              <span className="text-[10px] opacity-80">
                ({r.actual_pct != null ? `${sign(r.actual_pct)}%` : `${sign(livePct)}% kini`})
              </span>
            </span>
          ) : "—"}
        </td>
        <td className="px-2 py-1.5 text-center">
          {r.status === "resolved"
            ? r.outcome === "win" ? <span className="text-up">✓ benar</span> : <span className="text-down">✗ salah</span>
            : <span className="text-muted">berjalan</span>}
        </td>
        <td className="px-4 py-1.5 text-center text-accent">{open ? "▾" : "▸"}</td>
      </tr>
      {open && (
        <tr className="border-b border-line/50 bg-elevated/20">
          <td colSpan={11} className="px-6 py-3">
            <p className="text-[11px] text-muted mb-1">Alasan lengkap prediksi ini:</p>
            <div className="text-xs leading-relaxed whitespace-pre-wrap text-txt/90 max-w-[100ch]">
              {r.reasoning || "(tidak ada catatan alasan)"}
              {fx.key_factors && fx.key_factors.length > 0 && (
                <>
                  {"\n\nFaktor kunci:\n"}
                  {fx.key_factors.map((k) => `• ${k}`).join("\n")}
                </>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function PrediksiPage() {
  const rows = useApi<Prediction[]>("/api/predictions?limit=300", 30000);
  const ov = useApi<Overview>("/api/overview", 30000);
  const star = useWatch();
  // Harga live: refresh tiap 15dtk (sama cadence dgn Dashboard) — sumber "harga sekarang" di tabel.
  const watch = useApi<WatchRow[]>("/api/watchlist", 15000);
  const alpha = useApi<Alpha[]>("/api/alpha", 60000);
  const factors = useApi<Factor[]>("/api/factors", 60000);
  const skill = useApi<Skill>("/api/skill", 60000);
  const bt = useApi<Backtest>("/api/backtest", 60000);
  const ledger = useApi<Ledger[]>("/api/ledger?days=14", 60000);

  const [fDir, setFDir] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fTicker, setFTicker] = useState("");
  const [busyBt, setBusyBt] = useState(false);

  const up = alpha?.find((a) => a.direction === "UP");
  const down = alpha?.find((a) => a.direction === "DOWN");
  const ihsg = ov?.macro?.find((m) => m.name === "IHSG");
  const priceMap: PriceMap = useMemo(
    () => new Map((watch ?? []).map((w) => [w.ticker, { price: w.price, change_pct: w.change_pct }])),
    [watch],
  );

  const view = useMemo(
    () =>
      (rows ?? []).filter((r) => {
        if (fDir && r.direction !== fDir) return false;
        if (fStatus === "open" && r.status !== "open") return false;
        if (fStatus === "win" && r.outcome !== "win") return false;
        if (fStatus === "loss" && r.outcome !== "loss") return false;
        if (fTicker && !r.ticker.includes(fTicker.toUpperCase())) return false;
        return true;
      }),
    [rows, fDir, fStatus, fTicker],
  );

  // Prediksi untuk saham PANTAUAN (star) — dipisah dari "semua". Cuma yang masih berjalan.
  const watchedRows = useMemo(
    () => (rows ?? []).filter((r) => star.isWatched(r.ticker) && r.status === "open"),
    [rows, star.state],  // eslint-disable-line react-hooks/exhaustive-deps
  );

  const runBacktest = async () => {
    setBusyBt(true);
    await postJSON("/api/run-backtest");
    setTimeout(() => setBusyBt(false), 5000);
  };

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Ketepatan keseluruhan"
          title="Dari semua prediksi jatuh tempo, berapa persen arah yang benar"
          value={ov ? `${ov.stats.win_rate}%` : "—"}
          sub={ov ? `${ov.stats.wins} benar / ${ov.stats.losses} salah · ${ov.stats.resolved} selesai` : "—"}
        />
        <StatCard
          label="Prediksi NAIK"
          title="Ketepatan mentah + versi relatif IHSG (apakah mengalahkan pasar, bukan cuma ikut arus)"
          value={up ? `${up.raw_win_rate}%` : "—"}
          valueCls="text-up"
          sub={up ? `n=${up.n} · vs pasar ${up.alpha_win_rate}%` : "butuh ≥5 selesai"}
        />
        <StatCard
          label="Prediksi TURUN"
          title="Ketepatan mentah + versi relatif IHSG"
          value={down ? `${down.raw_win_rate}%` : "—"}
          valueCls="text-down"
          sub={down ? `n=${down.n} · vs pasar ${down.alpha_win_rate}%` : "butuh ≥5 selesai"}
        />
        <StatCard
          label="Level mesin"
          title="Skill terkalibrasi dari 500 prediksi terakhir — jujur, bukan klaim"
          value={skill ? `Lv.${skill.level}` : "—"}
          sub={skill ? `${skill.level_label} · live ${skill.calibrated_win_rate}% (n=${skill.resolved})` : "—"}
        />
      </section>

      {ihsg && (
        <p className="text-xs font-mono text-muted -mb-1">
          IHSG (real-time): <span className="text-txt font-semibold">{fmtNum(ihsg.price)}</span>{" "}
          <span className={upDownCls(ihsg.change_pct)}>{sign(ihsg.change_pct)}%</span>{" "}
          <span className="text-muted/70">· diperbarui otomatis tiap 15 detik</span>
        </p>
      )}

      {/* SEPARATED: prediksi saham PANTAUAN (star) dulu — yang kamu ikuti */}
      <Panel pad={false} title="⭐ Prediksi Saham Pantauan"
        desc="prediksi yang masih berjalan untuk saham yang kamu bintangi (prioritas agen) — terpisah dari semua prediksi di bawah">
        {watchedRows.length === 0 ? (
          <div className="px-4"><Empty>Belum ada prediksi berjalan untuk saham pantauanmu. Bintangi saham (☆) di Dashboard/detail agar muncul di sini & jadi prioritas agen.</Empty></div>
        ) : (
          <div className="overflow-auto max-h-[360px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Dibuat</th>
                  <th className="text-left px-2 py-2 font-medium">Saham</th>
                  <th className="text-center px-2 py-2 font-medium">Arah</th>
                  <th className="text-right px-2 py-2 font-medium">Keyakinan</th>
                  <th className="text-right px-2 py-2 font-medium">Jendela</th>
                  <th className="text-center px-2 py-2 font-medium">Gaya</th>
                  <th className="text-right px-2 py-2 font-medium">Perkiraan</th>
                  <th className="text-right px-2 py-2 font-medium">Harga kini</th>
                  <th className="text-right px-2 py-2 font-medium">Progres</th>
                  <th className="text-center px-2 py-2 font-medium">Status</th>
                  <th className="text-center px-4 py-2 font-medium">Alasan</th>
                </tr>
              </thead>
              <tbody>{watchedRows.map((r) => <Row key={r.id} r={r} live={priceMap} />)}</tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        pad={false}
        title="Semua Prediksi"
        desc="harga sekarang = kuota real-time, sama dgn Dashboard — klik baris untuk alasan LENGKAP"
        actions={
          <div className="flex items-center gap-2 flex-wrap px-4 py-3">
            <span className="flex gap-1">
              {[["", "semua arah"], ["UP", "naik"], ["DOWN", "turun"], ["FLAT", "datar"]].map(([v, l]) => (
                <button key={v} onClick={() => setFDir(v)} className={FILTER_BTN(fDir === v)}>{l}</button>
              ))}
            </span>
            <span className="flex gap-1">
              {[["", "semua status"], ["open", "berjalan"], ["win", "benar"], ["loss", "salah"]].map(([v, l]) => (
                <button key={v} onClick={() => setFStatus(v)} className={FILTER_BTN(fStatus === v)}>{l}</button>
              ))}
            </span>
            <input
              value={fTicker}
              onChange={(e) => setFTicker(e.target.value)}
              placeholder="kode…"
              className="bg-elevated border border-edge rounded-md px-3 py-1 text-xs font-mono uppercase w-24 focus:outline-none focus:border-accent"
            />
          </div>
        }
      >
        <div className="overflow-auto max-h-[560px]">
          <table className="w-full text-xs font-mono">
            <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Dibuat (WIB)</th>
                <th className="text-left px-2 py-2 font-medium">Saham</th>
                <th className="text-center px-2 py-2 font-medium">Arah</th>
                <th className="text-right px-2 py-2 font-medium">Keyakinan</th>
                <th className="text-right px-2 py-2 font-medium">Jendela</th>
                <th className="text-center px-2 py-2 font-medium">Jangka·Gaya</th>
                <th className="text-right px-2 py-2 font-medium">Perkiraan</th>
                <th className="text-right px-2 py-2 font-medium" title="Harga pasar real-time">Harga Sekarang</th>
                <th className="text-right px-2 py-2 font-medium">Hasil nyata</th>
                <th className="text-center px-2 py-2 font-medium">Status</th>
                <th className="text-center px-4 py-2 font-medium">Alasan</th>
              </tr>
            </thead>
            <tbody>
              {view.map((r) => <Row key={r.id} r={r} live={priceMap} />)}
              {view.length === 0 && (
                <tr><td colSpan={11} className="px-4 py-6 text-center text-muted">
                  {rows ? "tidak ada prediksi cocok filter" : "memuat…"}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Panel pad={false} title="Faktor Mana yang Benar-benar Bekerja"
          desc="tiap faktor bernama diuji ke hasil nyata — hijau berarti membantu, merah berarti menyesatkan">
          <div className="overflow-auto max-h-[340px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-muted text-[11px] border-b border-line">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Faktor</th>
                  <th className="text-right px-2 py-2 font-medium">Terpakai</th>
                  <th className="text-right px-4 py-2 font-medium">Ketepatan</th>
                </tr>
              </thead>
              <tbody>
                {(factors ?? []).map((fa) => (
                  <tr key={fa.factor} className="border-b border-line/40">
                    <td className="px-4 py-1.5">{fa.factor}</td>
                    <td className="px-2 py-1.5 text-right text-muted">{fa.n}×</td>
                    <td className={`px-4 py-1.5 text-right ${fa.win_rate >= 55 ? "text-up" : fa.win_rate < 45 ? "text-down" : "text-muted"}`}>
                      {fa.win_rate}%
                    </td>
                  </tr>
                ))}
                {factors && factors.length === 0 && (
                  <tr><td colSpan={3} className="px-4 py-5 text-center text-muted">belum cukup data faktor</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel
            title="Skill Mesin & Uji Kejujuran (backtest)"
            desc="dites di data yang belum pernah dilihat mesin — anti mengarang kepintaran"
            actions={
              <button onClick={runBacktest} disabled={busyBt}
                className="px-2.5 py-1 rounded-md bg-elevated border border-edge hover:border-accent/50 cursor-pointer text-[11px] font-mono disabled:opacity-50">
                {busyBt ? "berjalan…" : "Jalankan ulang"}
              </button>
            }
          >
            {skill ? (
              <div className="text-sm font-mono">
                <p>
                  <span className={`text-xl font-semibold ${skill.level >= 5 ? "text-up" : skill.level >= 3 ? "text-accent" : "text-amber"}`}>Lv.{skill.level}</span>{" "}
                  <span className="text-txt">{skill.level_label}</span>
                </p>
                <p className="text-xs text-muted mt-1">
                  live terkalibrasi {skill.calibrated_win_rate}% (n={skill.resolved}) · backtest {skill.backtest_oos}% · Brier {skill.brier}
                </p>
                {bt?.verdict && <p className="text-[11px] text-muted mt-1 leading-snug">{bt.verdict}</p>}
              </div>
            ) : (
              <Empty>memuat…</Empty>
            )}
            {bt?.calibration && (
              <div className="mt-3 text-xs font-mono space-y-1">
                <p className="text-muted text-[11px]">Klaim keyakinan vs kenyataan (kejujuran angka keyakinan):</p>
                {bt.calibration.map((c) => (
                  <p key={c.range}>
                    klaim {c.range}% → nyatanya{" "}
                    <span className={c.realized >= c.claimed ? "text-up" : "text-down"}>{c.realized}%</span>{" "}
                    <span className="text-muted">(n={c.n})</span>
                  </p>
                ))}
              </div>
            )}
          </Panel>

          <Panel pad={false} title="Ringkasan Harian (14 hari)" desc="berapa prediksi dibuat & seberapa tepat, hari demi hari">
            <div className="overflow-auto max-h-[240px]">
              <table className="w-full text-xs font-mono">
                <thead className="text-muted text-[11px] border-b border-line">
                  <tr>
                    <th className="text-left px-4 py-1.5 font-medium">Tanggal</th>
                    <th className="text-right px-2 py-1.5 font-medium">Dibuat</th>
                    <th className="text-right px-2 py-1.5 font-medium">Ketepatan</th>
                    <th className="text-right px-4 py-1.5 font-medium">Untung/rugi</th>
                  </tr>
                </thead>
                <tbody>
                  {(ledger ?? []).slice().reverse().map((l) => (
                    <tr key={l.date} className="border-b border-line/40">
                      <td className="px-4 py-1.5 text-muted">{l.date}</td>
                      <td className="px-2 py-1.5 text-right">{l.predictions}</td>
                      <td className="px-2 py-1.5 text-right">{l.win_rate != null ? `${l.win_rate}%` : "—"}</td>
                      <td className={`px-4 py-1.5 text-right ${upDownCls(l.pnl_day)}`}>{fmtRp(l.pnl_day)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>

      <RecentDebates />
    </div>
  );
}
