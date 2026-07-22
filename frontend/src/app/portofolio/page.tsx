"use client";
// PORTOFOLIO — hasil trading uang palsu: posisi, kurva modal, ledger, transaksi + alasannya.
import Link from "next/link";
import { useMemo } from "react";
import { useApi } from "@/lib/api";
import { fmtNum, fmtRp, sign, upDownCls, wibDateTime } from "@/lib/format";
import { Panel, StatCard, Empty } from "@/components/ui";
import LineChart from "@/components/LineChart";
import { T } from "@/lib/theme";

// Kunci rekening OPSIONAL: mode TAMU menerima /api/overview tanpa portfolio/curve/start_cash
// (di-scrub server-side, app/guest.py). Tipe optional memaksa akses null-safe di bawah.
interface Overview {
  portfolio?: { total: number; cash: number; equity: number; pnl: number; pnl_pct: number };
  curve?: { ts: string; total: number }[];
  start_cash?: number;
}
interface Position { ticker: string; qty: number; avg_price: number; price: number; pl_pct: number; value: number }
interface Trade { ts: string; ticker: string; side: string; qty: number; price: number; reason?: string | null }
interface Ledger { date: string; equity: number; pnl_day: number; trades: number; predictions: number; resolved: number; win_rate: number | null }

export default function PortofolioPage() {
  const ov = useApi<Overview>("/api/overview", 20000);
  const pos = useApi<Position[]>("/api/positions", 20000);
  const trades = useApi<Trade[]>("/api/trades", 20000);
  const ledger = useApi<Ledger[]>("/api/ledger?days=30", 60000);

  const chart = useMemo(() => {
    const curve = ov?.curve ?? [];
    return {
      labels: curve.map((c) => wibDateTime(c.ts)),
      series: [{ label: "total modal", data: curve.map((c) => c.total), color: T.accent, fill: true }],
    };
  }, [ov]);

  // Mode TAMU: server menyembunyikan angka rekening → tampilkan penjelasan, bukan deret "—".
  const pf = ov?.portfolio;
  if (ov && !pf) {
    return (
      <Panel title="Portofolio" desc="ringkasan modal, posisi, dan transaksi mesin">
        <div className="py-10 text-center space-y-2">
          <p className="text-sm font-semibold">Mode tamu — data portofolio disembunyikan</p>
          <p className="text-xs text-muted max-w-md mx-auto">
            Saldo, posisi, dan riwayat transaksi hanya untuk pemilik akun. Kamu tetap bisa
            melihat prediksi, sinyal pasar, dan performa mesin di halaman lain.
          </p>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total modal (uang palsu)"
          title="Kas + nilai semua posisi saat ini"
          value={pf ? fmtRp(pf.total) : "—"}
          sub={ov?.start_cash != null ? `modal awal ${fmtRp(ov.start_cash)}` : "—"}
        />
        <StatCard
          label="Untung / rugi"
          title="Selisih terhadap modal awal"
          value={pf ? fmtRp(pf.pnl) : "—"}
          valueCls={upDownCls(pf?.pnl)}
          sub={pf ? <span className={upDownCls(pf.pnl)}>{sign(pf.pnl_pct)}%</span> : "—"}
        />
        <StatCard
          label="Kas siap pakai"
          title="Uang yang belum dibelikan saham"
          value={pf ? fmtRp(pf.cash) : "—"}
          sub={pf ? `nilai posisi ${fmtRp(pf.equity)}` : "—"}
        />
        <StatCard
          label="Posisi terbuka"
          title="Saham yang sedang dipegang — disiplin: maks 8 posisi, 15% modal per posisi"
          value={pos ? pos.length : "—"}
          sub="maks 8 posisi · 15% modal / posisi"
        />
      </section>

      <Panel title="Perkembangan Modal" desc="naik-turunnya total modal uang palsu dari waktu ke waktu — mendatar saat bursa tutup itu normal">
        {ov?.curve?.length ? <LineChart labels={chart.labels} series={chart.series} height={260} money /> : <Empty>memuat…</Empty>}
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Panel pad={false} title="Posisi yang Dipegang" desc="saham yang sedang dimiliki mesin sekarang">
          <div className="overflow-auto max-h-[420px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Saham</th>
                  <th className="text-right px-2 py-2 font-medium">Lot</th>
                  <th className="text-right px-2 py-2 font-medium">Harga beli</th>
                  <th className="text-right px-2 py-2 font-medium">Harga kini</th>
                  <th className="text-right px-2 py-2 font-medium">Nilai</th>
                  <th className="text-right px-4 py-2 font-medium">Untung/rugi</th>
                </tr>
              </thead>
              <tbody>
                {(pos ?? []).map((p) => (
                  <tr key={p.ticker} className="border-b border-line/40 hover:bg-elevated/30">
                    <td className="px-4 py-2">
                      <Link href={`/saham?t=${p.ticker}`} className="font-semibold hover:text-accent">{p.ticker}</Link>
                    </td>
                    <td className="px-2 py-2 text-right">{(p.qty / 100).toFixed(0)}</td>
                    <td className="px-2 py-2 text-right">{fmtNum(p.avg_price)}</td>
                    <td className="px-2 py-2 text-right">{fmtNum(p.price)}</td>
                    <td className="px-2 py-2 text-right">{fmtRp(p.value)}</td>
                    <td className={`px-4 py-2 text-right ${upDownCls(p.pl_pct)}`}>{sign(p.pl_pct)}%</td>
                  </tr>
                ))}
                {pos && pos.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">
                    Tidak ada posisi — mesin sedang menahan kas (itu juga keputusan: tidak ada peluang yang layak dibeli).
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel pad={false} title="Ringkasan Harian (30 hari)" desc="modal akhir hari, untung-rugi harian, dan aktivitas mesin">
          <div className="overflow-auto max-h-[420px]">
            <table className="w-full text-xs font-mono">
              <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Tanggal</th>
                  <th className="text-right px-2 py-2 font-medium">Modal</th>
                  <th className="text-right px-2 py-2 font-medium">+/- hari</th>
                  <th className="text-right px-2 py-2 font-medium">Transaksi</th>
                  <th className="text-right px-4 py-2 font-medium">Ketepatan</th>
                </tr>
              </thead>
              <tbody>
                {(ledger ?? []).slice().reverse().map((l) => (
                  <tr key={l.date} className="border-b border-line/40">
                    <td className="px-4 py-1.5 text-muted">{l.date}</td>
                    <td className="px-2 py-1.5 text-right">{fmtRp(l.equity)}</td>
                    <td className={`px-2 py-1.5 text-right ${upDownCls(l.pnl_day)}`}>{fmtRp(l.pnl_day)}</td>
                    <td className="px-2 py-1.5 text-right text-muted">{l.trades}</td>
                    <td className="px-4 py-1.5 text-right">{l.win_rate != null ? `${l.win_rate}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Panel pad={false} title="Riwayat Beli-Jual" desc="setiap transaksi beserta ALASAN mesin melakukannya — bukan kotak hitam">
        <div className="overflow-auto max-h-[440px]">
          <table className="w-full text-xs font-mono">
            <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Waktu (WIB)</th>
                <th className="text-center px-2 py-2 font-medium">Aksi</th>
                <th className="text-left px-2 py-2 font-medium">Saham</th>
                <th className="text-right px-2 py-2 font-medium">Lot</th>
                <th className="text-right px-2 py-2 font-medium">Harga</th>
                <th className="text-right px-2 py-2 font-medium">Nilai</th>
                <th className="text-left px-4 py-2 font-medium">Alasan mesin</th>
              </tr>
            </thead>
            <tbody>
              {(trades ?? []).map((t, i) => (
                <tr key={i} className="border-b border-line/40 hover:bg-elevated/30">
                  <td className="px-4 py-1.5 text-muted whitespace-nowrap">{wibDateTime(t.ts)}</td>
                  <td className="px-2 py-1.5 text-center">
                    <span className={`font-semibold ${t.side === "BUY" ? "text-up" : "text-down"}`}>
                      {t.side === "BUY" ? "BELI" : "JUAL"}
                    </span>
                  </td>
                  <td className="px-2 py-1.5">
                    <Link href={`/saham?t=${t.ticker}`} className="font-semibold hover:text-accent">{t.ticker}</Link>
                  </td>
                  <td className="px-2 py-1.5 text-right">{(t.qty / 100).toFixed(0)}</td>
                  <td className="px-2 py-1.5 text-right">{fmtNum(t.price)}</td>
                  <td className="px-2 py-1.5 text-right">{fmtRp(t.qty * t.price)}</td>
                  <td className="px-4 py-1.5 text-txt/80 leading-snug min-w-[280px]">{t.reason || "—"}</td>
                </tr>
              ))}
              {trades && trades.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-muted">belum ada transaksi</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
