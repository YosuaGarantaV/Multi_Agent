"use client";
// SISTEM — dapur mesin, untuk operator: kesegaran data, provider AI, token, log, pelajaran.
import Link from "next/link";
import { useApi } from "@/lib/api";
import { wibDateTime, wibTime } from "@/lib/format";
import { Panel, Empty } from "@/components/ui";

interface Health {
  freshness: { source: string; age_h: number | null; threshold_h: number; stale: boolean }[];
  cooldowns: Record<string, number>;
  memo?: { reused?: number; fresh?: number; reuse_rate?: number };
}
interface Usage {
  summary?: { total_tokens?: number; calls?: number; by_model?: { model: string; tokens: number; calls: number }[] };
  recent?: { ts: string; provider?: string; model?: string; prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; output?: string }[];
}
interface LogItem { ts: string; agent: string; level: string; ticker?: string | null; message: string }
interface Lesson { ts: string; kind: string; ticker?: string | null; lesson: string }

const tok = (n?: number | null) => (n == null ? "—" : Number(n).toLocaleString("id-ID"));

const KIND_BADGE: Record<string, string> = {
  win: "text-up", loss: "text-down", "loss-highconf": "text-down font-semibold",
};
const kindLabel = (k: string) =>
  k === "win" ? "✓ benar" : k === "loss" ? "✗ salah" : k === "loss-highconf" ? "✗✗ salah padahal sangat yakin" : k;

export default function SistemPage() {
  const health = useApi<Health>("/api/health", 20000);
  const usage = useApi<Usage>("/api/usage", 20000);
  const logs = useApi<LogItem[]>("/api/logs", 12000);
  const lessons = useApi<Lesson[]>("/api/lessons", 60000);
  const m = health?.memo ?? {};
  const cds = Object.entries(health?.cooldowns ?? {});

  return (
    <div className="space-y-4">
      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <Panel title="Kesegaran Sumber Data" desc="umur tiap data vs ambang wajarnya — merah berarti basi (biasanya karena bursa/engine sedang tutup)">
          {health ? (
            <div className="text-xs font-mono space-y-1.5">
              {health.freshness.map((f) => (
                <div key={f.source} className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${f.stale ? "bg-down" : "bg-up"}`} />
                  <span className="w-36 text-txt">{f.source}</span>
                  <span className={f.stale ? "text-down" : "text-muted"}>
                    umur {f.age_h == null ? "—" : f.age_h < 1 ? `${Math.round(f.age_h * 60)} menit` : `${f.age_h} jam`}
                  </span>
                  <span className="text-muted">· ambang {f.threshold_h} jam</span>
                  {f.stale && <span className="text-down font-semibold">BASI</span>}
                </div>
              ))}
            </div>
          ) : (
            <Empty>memuat…</Empty>
          )}
        </Panel>

        <Panel title="Provider AI & Efisiensi Token" desc="mesin memakai banyak penyedia AI gratis dengan rantai cadangan — cooldown = sedang kena batas kuota">
          <div className="text-xs font-mono space-y-1.5">
            {cds.length ? (
              cds.map(([k, v]) => (
                <p key={k}><span className="text-amber">{k}</span> cooldown {Math.round(v)} detik (batas kuota / timeout)</p>
              ))
            ) : (
              <p className="text-up">semua provider hidup — tidak ada cooldown</p>
            )}
            <p className="text-muted mt-2">
              Hemat token:{" "}
              {m.reused != null
                ? <>analisis dipakai ulang <span className="text-accent">{m.reused}</span>/{(m.reused ?? 0) + (m.fresh ?? 0)} kali ({m.reuse_rate}%) — tiap pemakaian ulang hemat ±6 ribu token</>
                : "belum ada data"}
            </p>
          </div>
        </Panel>
      </div>

      <Panel
        pad={false}
        title="Pemakaian Token AI"
        desc={`24 jam terakhir: ${tok(usage?.summary?.total_tokens)} token · ${tok(usage?.summary?.calls)} panggilan`}
        actions={
          <div className="text-[10px] font-mono text-muted flex gap-3 flex-wrap px-4 py-3">
            {(usage?.summary?.by_model ?? []).slice(0, 6).map((mm) => (
              <span key={mm.model}>{mm.model}: <span className="text-accent">{tok(mm.tokens)}</span> ({mm.calls}×)</span>
            ))}
          </div>
        }
      >
        <div className="overflow-auto max-h-[360px]">
          <table className="w-full text-xs font-mono">
            <thead className="text-muted text-[11px] border-b border-line sticky top-0 bg-panel z-10">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Waktu (WIB)</th>
                <th className="text-left px-2 py-2 font-medium">Provider / Model</th>
                <th className="text-right px-2 py-2 font-medium">Prompt</th>
                <th className="text-right px-2 py-2 font-medium">Output</th>
                <th className="text-right px-2 py-2 font-medium">Total</th>
                <th className="text-left px-4 py-2 font-medium">Cuplikan output</th>
              </tr>
            </thead>
            <tbody>
              {(usage?.recent ?? []).map((u, i) => (
                <tr key={i} className="border-b border-line/40 hover:bg-elevated/30">
                  <td className="px-4 py-1.5 text-muted">{wibTime(u.ts)}</td>
                  <td className="px-2 py-1.5"><span className="text-accent">{u.provider ?? "?"}</span>/{u.model ?? "?"}</td>
                  <td className="px-2 py-1.5 text-right text-muted">{tok(u.prompt_tokens)}</td>
                  <td className="px-2 py-1.5 text-right text-muted">{tok(u.completion_tokens)}</td>
                  <td className="px-2 py-1.5 text-right font-semibold">{tok(u.total_tokens)}</td>
                  <td className="px-4 py-1.5 text-txt/70 max-w-[380px] truncate" title={u.output ?? ""}>
                    {(u.output ?? "").replace(/\s+/g, " ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Panel pad={false} title="Log Aktivitas Mesin" desc="apa yang sedang dikerjakan, baris demi baris — ungu = Analis, hijau-teal = Trader">
          <div className="max-h-[520px] overflow-y-auto divide-y divide-line/60 text-xs">
            {(logs ?? []).map((l, i) => (
              <div key={i} className="px-4 py-1.5 flex gap-2">
                <span className="font-mono text-[10px] text-muted shrink-0">{wibTime(l.ts)}</span>
                <span className={`font-mono text-[10px] shrink-0 w-12 ${l.agent === "analyst" ? "text-analyst" : l.agent === "trader" ? "text-trader" : "text-muted"}`}>
                  {l.agent}
                </span>
                <span className={`text-[11px] leading-snug ${l.level === "error" ? "text-down" : l.level === "warn" ? "text-amber" : "text-txt"}`}>
                  {l.ticker && <b>{l.ticker} </b>}{l.message}
                </span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel pad={false} title="Pelajaran yang Dipetik Mesin" desc="tiap prediksi selesai jadi pelajaran — diinjeksikan lagi ke otak mesin untuk siklus berikutnya">
          <div className="max-h-[520px] overflow-y-auto divide-y divide-line/60 text-xs">
            {(lessons ?? []).map((l, i) => (
              <div key={i} className="px-4 py-2">
                <p className="text-[10px] font-mono text-muted">
                  {wibDateTime(l.ts)} · <span className={KIND_BADGE[l.kind] ?? "text-muted"}>{kindLabel(l.kind)}</span>
                  {l.ticker && <> · <Link href={`/saham?t=${l.ticker}`} className="text-accent hover:underline">{l.ticker}</Link></>}
                </p>
                <p className="text-[12px] leading-snug mt-0.5 text-txt/90">{l.lesson}</p>
              </div>
            ))}
            {lessons && lessons.length === 0 && <div className="px-4"><Empty>belum ada pelajaran tercatat.</Empty></div>}
          </div>
        </Panel>
      </div>

      <section className="rounded-xl bg-panel border border-line px-4 py-3 text-xs text-muted">
        Laporan harian lengkap (markdown, untuk tuning):{" "}
        <a href="/api/report" target="_blank" rel="noopener" className="text-accent hover:underline">buka /api/report</a>
        {" — "}juga tersimpan otomatis tiap hari pukul 16:00 WIB di data/logs/.
      </section>
    </div>
  );
}
