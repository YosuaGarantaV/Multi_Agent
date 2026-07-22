"use client";
// DASHBOARD — full rombak (2026-07-12): dua tingkat kedalaman, bukan satu halaman datar.
// "Sederhana" (default, pengguna baru) = 1 sinyal besar + 3 angka + daftar ringkas + langkah
// berikutnya, ~4 bagian. "Lengkap" (operator) = tampilan padat lama, di balik satu tombol,
// pilihan disimpan. Prinsip: sinyal dulu, angka kemudian; tiap panel menjelaskan dirinya.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApi, factorsOf, WatchRow, Prediction } from "@/lib/api";
import { fmtNum, fmtRp, sign, upDownCls, wibDateTime, wibTime, dirInfo, fmtDate } from "@/lib/format";
import { Panel, StatCard, DirBadge, StyleBadge, ConfidenceBar, Expand, Empty } from "@/components/ui";
import { useWatch, StarButton, PinButton } from "@/components/watch";
import Gauge from "@/components/Gauge";
import LineChart, { Series } from "@/components/LineChart";
import { T } from "@/lib/theme";
import { WalletIcon, TargetIcon, ActivityIcon, BookIcon, ListIcon, ArrowRightIcon } from "@/components/Icon";

// portfolio/start_cash OPSIONAL: mode TAMU menerima overview tanpa angka rekening
// (di-scrub server-side di app/guest.py) → semua akses wajib null-safe.
interface Overview {
  portfolio?: { total: number; cash: number; equity: number; pnl: number; pnl_pct: number };
  stats: { win_rate: number; wins: number; losses: number; resolved: number };
  market_phase: string;
  macro: { name: string; symbol: string; price: number; change_pct: number }[];
  flow?: { label?: string; flow_score?: number; breadth_up?: number; advancers?: number; decliners?: number; top_inflow?: string } | null;
  start_cash?: number;
}

interface NewsItem { ts: string; title: string; url: string; source?: string; sentiment: string; impact?: number; tickers?: string; scope?: string }
interface EventItem { days_ahead: number; name: string; note: string; impact: string }
interface IpoItem { ts: string; title: string; url: string; codes?: string[]; status?: string; official?: boolean; source?: string }
interface Health { freshness: { source: string; age_h: number | null; threshold_h: number; stale: boolean }[]; cooldowns: Record<string, number> }

type Mode = "simple" | "lengkap";

// ---------- header: sapaan + saklar tampilan ----------
function greetingFromWIB(): string {
  const h = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()),
  );
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 19) return "Selamat sore";
  return "Selamat malam";
}

function Header({ mode, onMode, activeCount }: { mode: Mode; onMode: (m: Mode) => void; activeCount: number }) {
  const [greet, setGreet] = useState("Halo");
  useEffect(() => setGreet(greetingFromWIB()), []);
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div>
        <h1 className="text-xl font-semibold">{greet}.</h1>
        <p className="text-sm text-muted mt-0.5">
          {activeCount > 0 ? `${activeCount} sinyal sedang berjalan hari ini.` : "Belum ada sinyal kuat saat ini — mesin terus memantau."}
        </p>
      </div>
      <div className="flex rounded-lg border border-edge overflow-hidden text-xs font-medium" role="group" aria-label="Tingkat detail dashboard">
        <button onClick={() => onMode("simple")}
          className={`px-3 py-1.5 cursor-pointer ${mode === "simple" ? "bg-accent/20 text-accent" : "bg-elevated text-muted hover:text-txt"}`}
          title="Tampilan ringkas untuk pengguna baru">
          Sederhana
        </button>
        <button onClick={() => onMode("lengkap")}
          className={`px-3 py-1.5 cursor-pointer border-l border-edge ${mode === "lengkap" ? "bg-accent/20 text-accent" : "bg-elevated text-muted hover:text-txt"}`}
          title="Semua data & tabel — untuk yang sudah terbiasa">
          Lengkap
        </button>
      </div>
    </div>
  );
}

function FirstTimeTip() {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!localStorage.getItem("onboard-v1")), []);
  if (!show) return null;
  return (
    <div className="flex items-center gap-2 text-xs bg-accent/10 border border-accent/30 rounded-lg px-3 py-2 flex-wrap">
      <span className="text-txt/90">Baru di sini? Aplikasi ini bekerja sendiri — kamu cukup membaca.</span>
      <Link href="/panduan" className="text-accent hover:underline font-medium">Cara pakai dalam 30 detik →</Link>
      <button
        onClick={() => { localStorage.setItem("onboard-v1", "1"); setShow(false); }}
        className="ml-auto text-muted hover:text-txt cursor-pointer text-sm leading-none"
        aria-label="Tutup"
      >
        ×
      </button>
    </div>
  );
}

// ---------- suasana pasar: satu kalimat KENAPA sinyal condong ke satu arah ----------
// Menjawab kebingungan pengguna baru "kok semua turun?" — beri konteks pasar + sikap mesin.
function MarketMood({ ov, signals }: { ov?: Overview; signals: WatchRow[] }) {
  const ihsg = ov?.macro?.find((m) => m.name === "IHSG");
  const breadth = ov?.flow?.breadth_up;
  if (!ihsg && breadth == null) return null;

  const nDown = signals.filter((s) => s.prediction?.direction === "DOWN").length;
  const nUp = signals.filter((s) => s.prediction?.direction === "UP").length;
  const chg = ihsg?.change_pct ?? 0;

  let mood: string, cls: string;
  if ((breadth != null && breadth >= 55) || chg > 0.4) {
    mood = "cenderung menguat"; cls = "text-up";
  } else if ((breadth != null && breadth < 45) || chg < -0.4) {
    mood = "cenderung melemah"; cls = "text-down";
  } else {
    mood = "bergerak datar / campuran"; cls = "text-amber";
  }

  const bits: string[] = [];
  if (ihsg) bits.push(`IHSG ${sign(chg)}%`);
  if (breadth != null) bits.push(`${breadth}% saham naik`);
  const stance =
    nDown > nUp * 1.5 ? "Karena itu mesin lebih sering menyarankan hati-hati (turun) hari ini."
    : nUp > nDown * 1.5 ? "Mesin melihat lebih banyak peluang naik hari ini."
    : "Sinyal mesin campuran, tidak berat ke satu sisi.";

  return (
    <section className="rounded-xl bg-panel border border-line px-4 py-2.5 text-sm">
      <span className="text-muted">Suasana pasar hari ini: </span>
      <span className={`font-semibold ${cls}`}>{mood}</span>
      {bits.length > 0 && <span className="text-muted"> ({bits.join(", ")})</span>}
      <span className="text-txt/80">. {stance}</span>
    </section>
  );
}

// ---------- hero: SATU sinyal terkuat, besar ----------
function Hero({ top, loading }: { top?: WatchRow; loading: boolean }) {
  if (loading) {
    return <section className="rounded-xl bg-panel border border-line p-5"><p className="text-xs text-muted">memuat sinyal terkuat…</p></section>;
  }
  if (!top || !top.prediction) {
    return (
      <Panel title="Sinyal Terkuat Hari Ini" desc="prediksi dengan keyakinan tertinggi yang sedang berjalan">
        <Empty>
          Belum ada sinyal kuat saat ini. Mesin memindai ulang setiap ±12 menit saat bursa buka —
          coba lagi sebentar lagi, atau lihat daftar saham di bawah.
        </Empty>
      </Panel>
    );
  }
  const p = top.prediction as Prediction;
  const f = factorsOf(p);
  const i = dirInfo(p.direction);
  return (
    <section className="rounded-xl bg-panel border border-accent/30 p-5">
      <p className="text-[11px] text-muted mb-3">Sinyal Terkuat Hari Ini — prediksi dengan keyakinan tertinggi yang sedang berjalan</p>
      <div className="flex items-center gap-5 flex-wrap">
        <Gauge pct={p.probability} dir={p.direction} label="keyakinan" />
        <div className="flex-1 min-w-[220px]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-2xl font-mono font-semibold ${p.direction === "UP" ? "text-up" : p.direction === "DOWN" ? "text-down" : "text-muted"}`}>
              {i.arrow} {top.ticker}
            </span>
            <span className="font-mono text-sm text-muted" title="harga per lembar saham">Rp{fmtNum(top.price)}</span>
          </div>
          <p className="text-sm mt-1.5 text-txt/90">
            Diprediksi <b>{i.label.toLowerCase()}</b> ±{Math.abs(p.expected_pct ?? 0).toFixed(1)}% dalam {p.horizon_days} hari bursa.
          </p>
          <div className="mt-2">
            <Expand summary="Kenapa mesin berpikir begitu? (alasan lengkap)">
              {p.reasoning || "(tidak ada catatan alasan)"}
              {f.key_factors && f.key_factors.length > 0 && (
                <>{"\n\nFaktor kunci:\n"}{f.key_factors.map((k) => `• ${k}`).join("\n")}</>
              )}
            </Expand>
          </div>
          <Link href={`/saham?t=${top.ticker}`} className="mt-3 inline-flex items-center gap-1 text-xs text-accent hover:underline">
            Lihat grafik, fundamental & debat AI <ArrowRightIcon size={12} />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ---------- 3 angka inti (dipakai kedua mode) ----------
function QuickStats({ ov }: { ov?: Overview }) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {/* Mode TAMU: server men-scrub portfolio → kartu jadi "khusus pemilik" (bukan crash). */}
      <StatCard
        icon={<WalletIcon size={15} className="text-accent" />}
        label="Modal uang palsu" href={ov?.portfolio ? "/portofolio" : undefined}
        title="Klik untuk rincian posisi, transaksi, dan untung-rugi harian"
        value={ov?.portfolio ? fmtRp(ov.portfolio.total) : "—"}
        sub={ov?.portfolio
          ? <span className={upDownCls(ov.portfolio.pnl)}>{sign(ov.portfolio.pnl_pct)}% ({fmtRp(ov.portfolio.pnl)})</span>
          : <span className="text-muted">khusus pemilik akun</span>}
      />
      <StatCard
        icon={<TargetIcon size={15} className="text-accent" />}
        label="Ketepatan prediksi" href="/prediksi"
        title="Dari semua prediksi yang sudah jatuh tempo, berapa persen arah yang benar"
        value={ov ? `${ov.stats.win_rate}%` : "—"}
        sub={ov ? `${ov.stats.wins} benar / ${ov.stats.losses} salah` : "—"}
      />
      <StatCard
        icon={<ActivityIcon size={15} className="text-accent" />}
        label="Fase pasar"
        title="open = bursa sedang berjalan; di luar itu harga beku sampai sesi berikutnya"
        value={ov?.market_phase ?? "—"}
        sub="Senin-Jumat 09:00-16:00 WIB"
      />
    </section>
  );
}

// ---------- mode Sederhana: daftar ringkas (ber-pencarian) + langkah berikutnya ----------
// excludeTicker = saham yang SUDAH tampil besar di Hero → jangan diulang di daftar (anti-tumpuk).
type WatchApi = ReturnType<typeof useWatch>;
function SimpleStockList({ rows, onShowAll, excludeTicker, watch }: {
  rows?: WatchRow[]; onShowAll: () => void; excludeTicker?: string; watch: WatchApi;
}) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const all = rows ?? [];
    if (q.trim()) {
      const needle = q.trim().toUpperCase();
      return all.filter((r) => r.ticker.includes(needle)).slice(0, 20);   // saat mencari, tampilkan apa adanya
    }
    return all
      .filter((r) => r.prediction && r.ticker !== excludeTicker)  // buang yg sudah di Hero
      .sort((a, b) => (b.prediction!.probability ?? 0) - (a.prediction!.probability ?? 0))
      .slice(0, 9);
  }, [rows, q, excludeTicker]);

  return (
    <Panel
      title="Saham yang Kamu Pantau"
      desc="cari kode saham (termasuk yang baru IPO) atau klik untuk detail lengkap"
      actions={
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari kode… (mis. RANS)"
          className="bg-elevated border border-edge rounded-md px-3 py-1.5 text-xs font-mono uppercase w-44 focus:outline-none focus:border-accent"
        />
      }
    >
      {!rows ? (
        <Empty>memuat…</Empty>
      ) : list.length === 0 ? (
        q.trim() ? (
          <Empty>
            Tidak ada saham dengan kode &quot;{q.trim().toUpperCase()}&quot; di antara {rows.length} saham yang
            dipantau saat ini. Kalau ini saham yang baru saja IPO, mesin mendeteksi & menambahkannya otomatis
            dari berita — coba lagi dalam beberapa menit.
          </Empty>
        ) : (
          <Empty>Belum ada saham dengan prediksi aktif saat ini.</Empty>
        )
      ) : (
        <>
          <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))" }}>
            {list.map((r) => {
              const p = r.prediction;
              const i = p ? dirInfo(p.direction) : null;
              return (
                <Link key={r.ticker} href={`/saham?t=${r.ticker}`} prefetch={false}
                  className="flex items-center gap-2.5 rounded-lg bg-elevated/40 border border-line px-3 py-2.5 hover:border-accent/40 transition-colors duration-150">
                  <StarButton ticker={r.ticker} watched={watch.isWatched(r.ticker)} onToggle={watch.toggleStar} />
                  <span className={`text-lg leading-none ${p ? (p.direction === "UP" ? "text-up" : p.direction === "DOWN" ? "text-down" : "text-muted") : "text-muted"}`}>
                    {i ? i.arrow : "•"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-sm">{r.ticker}</span>
                      <span className="font-mono text-xs text-muted" title="harga per lembar">Rp{fmtNum(r.price)}</span>
                    </div>
                    <p className="text-[11px] text-muted truncate">
                      {p ? `${i!.label.toLowerCase()} · keyakinan ${p.probability.toFixed(0)}% · ${p.horizon_days} hari` : "belum ada prediksi — baru dipantau"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
          {!q.trim() && (
            <button onClick={onShowAll} className="mt-3 text-xs text-accent hover:underline cursor-pointer">
              Lihat semua {rows.length} saham & tabel lengkap →
            </button>
          )}
        </>
      )}
    </Panel>
  );
}

function NextSteps() {
  const items: { href: string; icon: typeof BookIcon; title: string; desc: string }[] = [
    { href: "/panduan", icon: BookIcon, title: "Panduan", desc: "Belum paham istilahnya? Baca cara pakai dalam 30 detik." },
    { href: "/prediksi", icon: ListIcon, title: "Semua Prediksi", desc: "Lihat mana yang terbukti benar dan salah, jujur." },
    { href: "/portofolio", icon: WalletIcon, title: "Portofolio", desc: "Hasil trading uang palsu mesin sejauh ini." },
  ];
  return (
    <section className="grid sm:grid-cols-3 gap-3">
      {items.map(({ href, icon: Icon, title, desc }) => (
        <Link key={href} href={href} className="rounded-xl bg-panel border border-line p-4 hover:border-accent/40 transition-colors duration-150">
          <Icon size={20} className="text-accent" />
          <p className="font-semibold text-sm mt-2">{title}</p>
          <p className="text-xs text-muted mt-1 leading-relaxed">{desc}</p>
        </Link>
      ))}
    </section>
  );
}

// ---------- mode Lengkap: sinyal lain, fokus, pasar, tabel, berita, agenda, kesehatan ----------
function SignalCard({ row }: { row: WatchRow }) {
  const p = row.prediction as Prediction;
  const f = factorsOf(p);
  const i = dirInfo(p.direction);
  return (
    <div className="rounded-lg bg-elevated/40 border border-line p-3 hover:border-accent/40 transition-colors duration-150">
      <div className="flex items-center gap-2">
        <DirBadge d={p.direction} size="lg" />
        <Link href={`/saham?t=${row.ticker}`} className="font-mono font-semibold hover:text-accent">{row.ticker}</Link>
        <span className="ml-auto font-mono text-xs text-muted" title="harga per lembar">Rp{fmtNum(row.price)}</span>
      </div>
      <p className="mt-1.5 text-sm">
        {i.label.toLowerCase()} ±{Math.abs(p.expected_pct ?? 0).toFixed(1)}% dalam {p.horizon_days} hari bursa
      </p>
      <div className="mt-1.5"><ConfidenceBar p={p.probability} dir={p.direction} /></div>
      <div className="mt-2">
        <Expand summary="Kenapa mesin berpikir begitu? (alasan lengkap)">
          {p.reasoning || "(tidak ada catatan alasan)"}
          {f.key_factors && f.key_factors.length > 0 && (
            <>{"\n\nFaktor kunci:\n"}{f.key_factors.map((k) => `• ${k}`).join("\n")}</>
          )}
        </Expand>
      </div>
      <Link href={`/saham?t=${row.ticker}`} className="mt-2 inline-block text-[11px] text-accent hover:underline">
        Grafik, fundamental & debat AI →
      </Link>
    </div>
  );
}

function Signals({ top, loading }: { top: WatchRow[]; loading: boolean }) {
  return (
    <Panel title="Sinyal Lainnya" desc="prediksi kuat lain yang sedang berjalan, selain sinyal utama di atas">
      {loading ? (
        <Empty>memuat…</Empty>
      ) : top.length === 0 ? (
        <Empty>Tidak ada sinyal tambahan saat ini.</Empty>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          {top.map((r) => <SignalCard key={r.ticker} row={r} />)}
        </div>
      )}
    </Panel>
  );
}

interface Watched {
  ticker: string; pinned: boolean; style: string;
  price?: number | null; change_pct?: number | null; prediction?: Prediction | null;
  plan?: { entry: number; cut_loss: number; take_profit: number } | null;
}

// Satu alasan pendek kenapa layak beli: faktor kunci pertama, fallback potongan reasoning.
function buyReason(p?: Prediction | null): string | null {
  if (!p) return null;
  const f = factorsOf(p);
  const r = f.key_factors?.[0] ?? p.reasoning?.split(/[.\n]/)[0] ?? null;
  return r ? (r.length > 90 ? r.slice(0, 87) + "…" : r) : null;
}

// ⭐ PANTAUAN SAYA — saham yang kamu bintangi (prioritas agen). Gaya di-klasifikasi OTOMATIS
// (scalp/swing/invest). Pin → tampil menonjol. Sumber: DB (dinamis, tanpa restart).
function WatchedPanel({ watch }: { watch: WatchApi }) {
  const rows = useApi<Watched[]>("/api/watched", 20000);
  // refetch saat state bintang/pin berubah
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const h = () => setTick((x) => x + 1);
    window.addEventListener("watchchange", h);
    return () => window.removeEventListener("watchchange", h);
  }, []);
  const live = useApi<Watched[]>(`/api/watched?t=${tick}`, 0);
  const data = live ?? rows;
  return (
    <Panel title="⭐ Pantauan Saya"
      desc="saham yang kamu bintangi jadi PRIORITAS analisis agen — gaya (scalping/swing/investasi) ditentukan otomatis oleh mesin; pin untuk tandai favorit">
      {!data ? (
        <Empty>memuat…</Empty>
      ) : data.length === 0 ? (
        <Empty>
          Belum ada saham dipantau. Tekan bintang <span className="text-accent">☆</span> di saham mana pun
          (daftar di bawah, tabel, atau halaman detail) → saham itu jadi <b>prioritas analisis agen</b>{" "}
          dan mesin otomatis menilai cocoknya untuk scalping atau investasi.
        </Empty>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {data.map((f) => (
            <div key={f.ticker}
              className={`rounded-lg bg-elevated/40 border p-3 ${f.pinned ? "border-accent/50" : "border-line"}`}>
              <div className="flex items-center gap-2">
                <StarButton ticker={f.ticker} watched onToggle={watch.toggleStar} />
                <Link href={`/saham?t=${f.ticker}`} className="font-mono font-semibold hover:text-accent">{f.ticker}</Link>
                <StyleBadge style={f.style} horizon={undefined} />
                <span className="ml-auto flex items-center gap-2">
                  <span className="font-mono text-sm">
                    Rp{fmtNum(f.price)} <span className={upDownCls(f.change_pct)}>{sign(f.change_pct)}%</span>
                  </span>
                  <PinButton ticker={f.ticker} pinned={f.pinned} onToggle={watch.togglePin} />
                </span>
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-muted flex items-center gap-2 flex-wrap">
                {f.prediction ? (
                  <>
                    <DirBadge d={f.prediction.direction} />
                    <span>{f.prediction.probability.toFixed(0)}% /{f.prediction.horizon_days}h</span>
                    {f.prediction.expires_at && <span title="kadaluarsa (hari bursa)">exp {fmtDate(f.prediction.expires_at)}</span>}
                  </>
                ) : (
                  <span>belum ada prediksi — tunggu siklus prioritas berikutnya</span>
                )}
              </div>
              {f.plan && (
                <div className="mt-2 rounded-md bg-up/10 border border-up/30 px-2.5 py-1.5 text-[11px]">
                  <div className="font-mono flex items-center gap-3 flex-wrap">
                    <span className="text-up font-semibold">BELI ≤ {fmtNum(f.plan.entry)}</span>
                    <span className="text-up">TP {fmtNum(f.plan.take_profit)} ({sign((f.plan.take_profit / f.plan.entry - 1) * 100)}%)</span>
                    <span className="text-down">CL {fmtNum(f.plan.cut_loss)} ({sign((f.plan.cut_loss / f.plan.entry - 1) * 100)}%)</span>
                  </div>
                  {buyReason(f.prediction) && (
                    <p className="text-muted mt-1 leading-snug font-sans">Kenapa: {buyReason(f.prediction)}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

// ---------- IHSG live: bar 1-menit sesi bursa terakhir, poll tiap menit ----------
interface IhsgIntraday { points: { ts: string; price: number }[]; prev_close: number | null; market_open: boolean }

function IhsgLive() {
  const d = useApi<IhsgIntraday>("/api/ihsg-intraday", 60000);
  const pts = d?.points ?? [];
  const last = pts.length ? pts[pts.length - 1].price : null;
  const chg = d?.prev_close && last ? (last / d.prev_close - 1) * 100 : null;
  const color = (chg ?? 0) < 0 ? T.down : T.up;
  const series: Series[] = [{ label: "IHSG", data: pts.map((p) => p.price), color, fill: true }];
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          IHSG Live
          {d?.market_open && <span className="w-2 h-2 rounded-full bg-up animate-pulse" title="bursa buka — grafik bergerak" />}
        </span>
      }
      actions={
        last != null ? (
          <span className="font-mono text-sm">
            {fmtNum(last)} {chg != null && <span className={upDownCls(chg)}>{sign(chg)}%</span>}
          </span>
        ) : undefined
      }
    >
      {pts.length ? (
        <LineChart labels={pts.map((p) => wibTime(p.ts).slice(0, 5))} series={series} height={210} minimal />
      ) : (
        <Empty>{d ? "belum ada data intraday IHSG — coba lagi sebentar lagi." : "memuat grafik IHSG…"}</Empty>
      )}
    </Panel>
  );
}

function MarketStrip({ ov }: { ov?: Overview }) {
  const f = ov?.flow;
  const macro = ov?.macro ?? [];
  const ihsg = macro.find((m) => m.name === "IHSG");
  const rest = macro.filter((m) => m.name !== "IHSG");
  return (
    <Panel title="Kondisi Pasar" desc="arus dana investor asing + pasar dunia — konteks yang memengaruhi arah IHSG saat bursa buka">
      {f?.label && (
        <p className="text-xs font-mono mb-2">
          <span className="text-txt font-semibold">Arus asing:</span>{" "}
          <span className={(f.flow_score ?? 0) > 0.2 ? "text-up" : (f.flow_score ?? 0) < -0.2 ? "text-down" : "text-amber"}>{f.label}</span>
          {" · "}{f.breadth_up}% saham naik ({f.advancers}▲/{f.decliners}▼)
          {f.top_inflow && <> · dana masuk: <span className="text-up">{f.top_inflow}</span></>}
        </p>
      )}
      <div className="overflow-x-auto">
        <div className="flex items-center gap-4 text-xs font-mono whitespace-nowrap text-muted pb-1">
          {ihsg && (
            <span className="px-2 py-0.5 rounded bg-accent/15 border border-accent/40 text-accent font-semibold">
              IHSG {fmtNum(ihsg.price)} <span className={upDownCls(ihsg.change_pct)}>{sign(ihsg.change_pct)}%</span>
            </span>
          )}
          {rest.map((m) => (
            <span key={m.symbol}>
              <span className="text-txt">{m.name}</span> {fmtNum(m.price)}{" "}
              <span className={upDownCls(m.change_pct)}>{sign(m.change_pct)}%</span>
            </span>
          ))}
        </div>
      </div>
    </Panel>
  );
}

// Status kadaluarsa prediksi untuk tabel. Keluhan: prediksi lama tampil sama dgn yg berjalan,
// "kapan kadaluarsa tidak jelas". status + expires_at sudah ada di data, tinggal dipakai.
function expiryInfo(p?: Prediction | null): { stale: boolean; note: string } {
  if (!p) return { stale: false, note: "" };
  if (p.status === "resolved") return { stale: true, note: "selesai" };
  if (p.status === "superseded") return { stale: true, note: "diganti" };
  const exp = p.expires_at
    ? new Date((p.expires_at.length <= 10 ? p.expires_at + "T23:59:59" : p.expires_at) + "+07:00").getTime()
    : null;
  if (exp != null && Date.now() > exp) return { stale: true, note: "kadaluarsa" };
  return { stale: false, note: "" };
}

function Watchlist({ rows }: { rows?: WatchRow[] }) {
  const [q, setQ] = useState("");
  const [hv, setHv] = useState("");
  const view = useMemo(() => {
    const base = q ? (rows ?? []).filter((r) => r.ticker.includes(q.toUpperCase())) : rows ?? [];
    return base.slice(0, 400);
  }, [rows, q]);
  const HV = [
    { v: "", l: "terbaru" }, { v: "1", l: "besok" }, { v: "3", l: "3 hari" }, { v: "5", l: "5 hari" }, { v: "10", l: "10 hari" },
  ];
  return (
    <Panel
      pad={false}
      title="Semua Saham Terpantau"
      desc="klik saham untuk halaman detailnya — di sana ada grafik, alasan, dan tombol minta analisis"
      actions={
        <div className="flex items-center gap-2 px-4 py-3">
          <span className="flex rounded-md border border-edge overflow-hidden font-mono text-[11px]" title="Tampilkan prediksi untuk jendela waktu berapa hari">
            {HV.map((h, idx) => (
              <button key={h.v} onClick={() => setHv(h.v)}
                className={`px-2 py-1 cursor-pointer ${idx > 0 ? "border-l border-edge" : ""} ${hv === h.v ? "bg-accent/20 text-accent" : "bg-elevated text-muted hover:text-txt"}`}>
                {h.l}
              </button>
            ))}
          </span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kode…"
            className="bg-elevated border border-edge rounded-md px-3 py-1.5 text-xs font-mono uppercase w-28 focus:outline-none focus:border-accent" />
        </div>
      }
    >
      <div className="overflow-auto max-h-[520px]">
        <table className="w-full text-sm">
          <thead className="text-muted text-xs border-b border-line sticky top-0 bg-panel z-10">
            <tr>
              <th className="text-left font-medium px-4 py-2">Saham</th>
              <th className="text-right font-medium px-3 py-2">Harga</th>
              <th className="text-right font-medium px-3 py-2" title="Perubahan harga hari ini">%Hari</th>
              <th className="text-center font-medium px-3 py-2" title="Arah yang diprediksi mesin">Prediksi</th>
              <th className="text-right font-medium px-3 py-2" title="Seberapa sering prediksi seperti ini benar (rekam jejak nyata)">Keyakinan</th>
              <th className="text-right font-medium px-3 py-2" title="Jendela waktu (hari bursa) + tanggal kadaluarsa; baris redup = sudah kadaluarsa/selesai">Jendela</th>
              <th className="text-right font-medium px-3 py-2" title="Harga yang diperkirakan tercapai">Target</th>
              <th className="text-right font-medium px-4 py-2">Dibuat</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {view.map((r) => {
              const p = hv ? r.by_horizon?.[hv] ?? null : r.prediction ?? null;
              const e = expiryInfo(p);
              return (
                <tr key={r.ticker} className={`border-b border-line/50 hover:bg-elevated/40 ${e.stale ? "opacity-50" : ""}`}>
                  <td className="px-4 py-2">
                    <Link href={`/saham?t=${r.ticker}`} prefetch={false} className="font-semibold hover:text-accent">{r.ticker} <span className="text-muted text-[11px]">↗</span></Link>
                  </td>
                  <td className="px-3 py-2 text-right">{fmtNum(r.price)}</td>
                  <td className={`px-3 py-2 text-right ${upDownCls(r.change_pct)}`}>{sign(r.change_pct)}%</td>
                  <td className="px-3 py-2 text-center">{p ? <DirBadge d={p.direction} /> : <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2 text-right">{p ? p.probability.toFixed(0) + "%" : "—"}</td>
                  <td className="px-3 py-2 text-right text-muted text-[11px] whitespace-nowrap">
                    {p ? (
                      <>
                        {p.horizon_days}h{p.expires_at && <> · s/d {fmtDate(p.expires_at)}</>}
                        {e.note && <span className="ml-1 text-amber">{e.note}</span>}
                      </>
                    ) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right">{p?.target_price ? fmtNum(p.target_price) : "—"}</td>
                  <td className="px-4 py-2 text-right text-muted text-[11px]">{p ? wibDateTime(p.ts) : "—"}</td>
                </tr>
              );
            })}
            {view.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-center text-muted text-xs">{rows ? `tak ada saham cocok "${q}"` : "memuat…"}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function News() {
  const [scope, setScope] = useState("");
  const items = useApi<NewsItem[]>(`/api/news?scope=${scope}`, 30000);
  return (
    <Panel
      pad={false}
      title="Berita & Sentimen"
      desc="berita 24 jam terakhir yang dibaca mesin — warna titik = nada berita bagi pasar"
      actions={
        <div className="flex gap-1 text-[11px] font-mono px-4 py-3">
          {[["", "Semua"], ["local", "Lokal"], ["global", "Global"]].map(([v, l]) => (
            <button key={v} onClick={() => setScope(v)}
              className={`px-2 py-0.5 rounded cursor-pointer ${scope === v ? "bg-accent/20 text-accent" : "text-muted hover:bg-elevated"}`}>
              {l}
            </button>
          ))}
        </div>
      }
    >
      <div className="max-h-[560px] overflow-y-auto divide-y divide-line/60">
        {(items ?? []).map((n, i) => (
          <a key={i} href={n.url} target="_blank" rel="noopener" className="block px-4 py-2 hover:bg-elevated/40">
            <div className="flex items-start gap-2">
              <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${n.sentiment === "positive" ? "bg-up" : n.sentiment === "negative" ? "bg-down" : "bg-muted"}`} />
              <div className="min-w-0">
                <p className="text-[12px] leading-snug">{n.title}</p>
                <p className="text-[10px] text-muted font-mono mt-0.5">
                  {wibTime(n.ts)} · {n.source ?? ""}
                  {n.tickers && <> · <span className="text-accent">{n.tickers}</span></>}
                </p>
              </div>
            </div>
          </a>
        ))}
        {items?.length === 0 && <div className="px-4"><Empty>belum ada berita.</Empty></div>}
      </div>
    </Panel>
  );
}

function Agenda() {
  const events = useApi<EventItem[]>("/api/events", 60000);
  const ipos = useApi<IpoItem[]>("/api/ipos", 60000);
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Panel title="Agenda Penggerak Pasar" desc="peristiwa terjadwal yang biasanya menggerakkan harga — H-n = berapa hari lagi">
        <div className="max-h-[190px] overflow-y-auto text-xs space-y-1.5">
          {(events ?? []).slice(0, 12).map((e, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${e.impact === "tinggi" ? "bg-down" : e.impact === "sedang" ? "bg-amber" : "bg-muted"}`} />
              <div>
                <span className="font-mono text-[10px] text-accent">H-{e.days_ahead}</span>{" "}
                <span className="text-txt">{e.name}</span>{" "}
                <span className="text-muted text-[11px]">— {e.note}</span>
              </div>
            </div>
          ))}
          {events?.length === 0 && <Empty>tidak ada agenda terjadwal.</Empty>}
        </div>
      </Panel>
      <Panel title="IPO Mendatang" desc="saham baru yang akan melantai di bursa — dipanen otomatis dari berita & e-IPO resmi">
        <div className="max-h-[190px] overflow-y-auto text-xs space-y-1.5">
          {(ipos ?? []).slice(0, 12).map((ipo, i) => (
            <div key={i} className="flex items-start gap-2">
              {ipo.codes && ipo.codes.length > 0 && (
                <span className="font-mono text-[10px] px-1 rounded bg-accent/20 text-accent shrink-0">{ipo.codes.join(" ")}</span>
              )}
              <a href={ipo.url} target="_blank" rel="noopener" className="text-txt hover:text-accent leading-snug min-w-0">
                {ipo.title}
                {ipo.official && <span className="text-up text-[10px]"> ✓ resmi</span>}
              </a>
            </div>
          ))}
          {ipos?.length === 0 && <Empty>belum ada IPO terdeteksi.</Empty>}
        </div>
      </Panel>
    </div>
  );
}

function HealthStrip() {
  const d = useApi<Health>("/api/health", 30000);
  if (!d) return null;
  const cds = Object.keys(d.cooldowns ?? {});
  return (
    <section className="rounded-xl bg-panel border border-line px-4 py-2 flex items-center gap-4 flex-wrap text-[11px] font-mono">
      <Link href="/sistem" className="text-muted font-semibold hover:text-accent" title="Detail lengkap di halaman Sistem">Kesehatan sistem:</Link>
      {(d.freshness ?? []).map((f) => (
        <span key={f.source} className="flex items-center gap-1" title={`${f.source}: umur data ${f.age_h ?? "?"} jam (ambang ${f.threshold_h} jam)`}>
          <span className={`w-1.5 h-1.5 rounded-full ${f.stale ? "bg-down" : "bg-up"}`} />
          {f.source}
        </span>
      ))}
      <span className="ml-auto text-muted">{cds.length ? `provider cooldown: ${cds.join(", ")}` : "semua provider AI hidup"}</span>
    </section>
  );
}

// ================= halaman =================
export default function Dashboard() {
  const ov = useApi<Overview>("/api/overview", 15000);
  const watch = useApi<WatchRow[]>("/api/watchlist", 15000);
  const star = useWatch();
  const [mode, setMode] = useState<Mode>("simple");
  useEffect(() => {
    if (localStorage.getItem("dash-mode") === "lengkap") setMode("lengkap");
  }, []);
  const setModeSaved = (m: Mode) => { setMode(m); localStorage.setItem("dash-mode", m); };

  const activeSignals = useMemo(
    () =>
      (watch ?? [])
        .filter((r) => r.prediction && r.prediction.status === "open" && r.prediction.direction !== "FLAT")
        .sort((a, b) => (b.prediction!.probability ?? 0) - (a.prediction!.probability ?? 0)),
    [watch],
  );

  return (
    <div className="space-y-4">
      <Header mode={mode} onMode={setModeSaved} activeCount={activeSignals.length} />
      <FirstTimeTip />
      <MarketMood ov={ov} signals={activeSignals} />
      <IhsgLive />
      <Hero top={activeSignals[0]} loading={!watch} />
      <QuickStats ov={ov} />
      <WatchedPanel watch={star} />
      {mode === "simple" ? (
        <>
          <SimpleStockList rows={watch} onShowAll={() => setModeSaved("lengkap")} excludeTicker={activeSignals[0]?.ticker} watch={star} />
          <NextSteps />
        </>
      ) : (
        <>
          <Signals top={activeSignals.slice(1, 6)} loading={!watch} />
          <MarketStrip ov={ov} />
          <section className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
            <div className="xl:col-span-2"><Watchlist rows={watch} /></div>
            <News />
          </section>
          <Agenda />
          <HealthStrip />
        </>
      )}
    </div>
  );
}
