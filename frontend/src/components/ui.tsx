"use client";
// Kosakata komponen bersama — bentuk yang SAMA di semua halaman.
import Link from "next/link";
import { ReactNode } from "react";
import { dirInfo, STYLE_CLS } from "@/lib/format";

/** Panel standar: judul + keterangan polos satu baris (wajib — tiap panel menjelaskan dirinya). */
export function Panel({
  title, desc, actions, children, className = "", pad = true,
}: {
  title?: ReactNode; desc?: ReactNode; actions?: ReactNode; children: ReactNode;
  className?: string; pad?: boolean;
}) {
  return (
    <section className={`rounded-xl bg-panel border border-line ${className}`}>
      {title && (
        <div className={`flex items-start justify-between gap-3 flex-wrap ${pad ? "px-4 pt-4" : "px-4 py-3 border-b border-line"}`}>
          <div>
            <h2 className="font-semibold">{title}</h2>
            {desc && <p className="text-[11px] text-muted mt-0.5">{desc}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={pad ? "p-4 pt-3" : ""}>{children}</div>
    </section>
  );
}

/** Kartu angka ringkas dengan label polos + tooltip penjelasan. */
export function StatCard({
  label, value, sub, href, valueCls = "", title, icon,
}: {
  label: string; value: ReactNode; sub?: ReactNode; href?: string; valueCls?: string; title?: string; icon?: ReactNode;
}) {
  const body = (
    <>
      <p className="text-xs text-muted flex items-center gap-1.5">{icon}{label}{href && <span className="text-accent"> →</span>}</p>
      <p className={`text-2xl font-semibold font-mono mt-1 ${valueCls}`}>{value}</p>
      {sub && <p className="text-[11px] text-muted font-mono mt-0.5">{sub}</p>}
    </>
  );
  const cls = "rounded-xl bg-panel border border-line p-4 block";
  return href ? (
    <Link href={href} title={title} className={`${cls} hover:border-accent/50 transition-colors duration-150`}>{body}</Link>
  ) : (
    <div title={title} className={cls}>{body}</div>
  );
}

/** Badge arah: ▲ NAIK / ▼ TURUN / ■ DATAR — tidak pernah warna saja. */
export function DirBadge({ d, size = "sm" }: { d?: string | null; size?: "sm" | "lg" }) {
  const i = dirInfo(d);
  return (
    <span className={`inline-flex items-center gap-1 rounded border font-mono ${i.cls} ${size === "lg" ? "px-2 py-0.5 text-xs" : "px-1.5 py-px text-[11px]"}`}>
      {i.arrow} {i.label}
    </span>
  );
}

export function StyleBadge({ style, horizon }: { style: string; horizon?: number }) {
  return (
    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${STYLE_CLS[style] ?? "bg-elevated text-muted border-edge"}`}>
      {style}{horizon ? ` · ${horizon} hari` : ""}
    </span>
  );
}

/** Bar keyakinan 0-100 dengan angka — visual + angka, bukan warna saja. */
export function ConfidenceBar({ p, dir }: { p: number; dir?: string | null }) {
  return (
    <span className="inline-flex items-center gap-2" title={`Dari rekam jejak nyata mesin, prediksi seperti ini benar ±${p.toFixed(0)} dari 100 kali`}>
      <span className="h-1.5 w-16 rounded bg-elevated overflow-hidden inline-block">
        <span className={`block h-full ${dirInfo(dir).bar}`} style={{ width: `${Math.min(100, p)}%` }} />
      </span>
      <span className="font-mono text-xs">{p.toFixed(0)}%</span>
    </span>
  );
}

/** Expand/collapse native <details> — untuk alasan LENGKAP tanpa memenuhi layar. */
export function Expand({ summary, children, defaultOpen = false }: {
  summary: ReactNode; children: ReactNode; defaultOpen?: boolean;
}) {
  return (
    <details className="expand" open={defaultOpen}>
      <summary className="text-[11px] text-accent hover:underline select-none">
        <span className="chev">›</span> {summary}
      </summary>
      <div className="mt-2 text-xs leading-relaxed whitespace-pre-wrap text-txt/90 border-t border-line pt-2">
        {children}
      </div>
    </details>
  );
}

/** Empty state yang MENGAJARI, bukan "kosong". */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted leading-relaxed py-2">{children}</p>;
}
