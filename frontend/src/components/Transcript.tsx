"use client";
// Parse transkrip debat agen (satu string ber-marker [ANALYST #1], [TRADER/CTO #1], [DEWAN],
// [AGEN SENTIMEN], [RISK AGENT], …) → gelembung chat per pembicara, terbaca & berwarna peran.
import { ReactNode } from "react";

interface Turn { speaker: string; role: RoleKey; body: string }
type RoleKey = "analyst" | "trader" | "dewan" | "sentimen" | "risk" | "other";

function roleOf(speaker: string): RoleKey {
  const s = speaker.toUpperCase();
  if (s.includes("ANALYST") || s.includes("ANALIS")) return "analyst";
  if (s.includes("TRADER") || s.includes("CTO")) return "trader";
  if (s.includes("DEWAN")) return "dewan";
  if (s.includes("SENTIMEN")) return "sentimen";
  if (s.includes("RISK")) return "risk";
  return "other";
}

const ROLE: Record<RoleKey, { label: string; dot: string; text: string; ring: string }> = {
  analyst:  { label: "Analis",   dot: "bg-analyst", text: "text-analyst", ring: "border-analyst/30" },
  trader:   { label: "Trader/CTO", dot: "bg-trader", text: "text-trader", ring: "border-trader/30" },
  dewan:    { label: "Dewan",    dot: "bg-amber",   text: "text-amber",   ring: "border-amber/30" },
  sentimen: { label: "Sentimen", dot: "bg-accent",  text: "text-accent",  ring: "border-accent/30" },
  risk:     { label: "Risk Agent", dot: "bg-down",  text: "text-down",    ring: "border-down/30" },
  other:    { label: "Catatan",  dot: "bg-muted",   text: "text-muted",   ring: "border-line" },
};

function parse(text: string): Turn[] {
  if (!text) return [];
  // pisah pada marker [ ... ] di awal segmen; simpan label + isi sampai marker berikutnya
  const re = /\[([^\]\n]{1,40})\]/g;
  const turns: Turn[] = [];
  let m: RegExpExecArray | null;
  let last: { speaker: string; start: number } | null = null;
  while ((m = re.exec(text)) !== null) {
    if (last) turns.push({ speaker: last.speaker, role: roleOf(last.speaker),
      body: text.slice(last.start, m.index).trim() });
    last = { speaker: m[1].trim(), start: re.lastIndex };
  }
  if (last) turns.push({ speaker: last.speaker, role: roleOf(last.speaker), body: text.slice(last.start).trim() });
  // teks sebelum marker pertama (jika ada) → catatan awal
  if (turns.length === 0 && text.trim()) return [{ speaker: "Catatan", role: "other", body: text.trim() }];
  return turns.filter((t) => t.body);
}

/** Baris ringkas #n dari label "ANALYST #2" → tampilkan ronde. */
function roundOf(speaker: string): string | null {
  const m = speaker.match(/#\s*(\d+)/);
  return m ? `ronde ${m[1]}` : null;
}

export default function Transcript({ text, empty }: { text?: string | null; empty?: ReactNode }) {
  const turns = parse(text ?? "");
  if (turns.length === 0) return <>{empty ?? <p className="text-xs text-muted">belum ada percakapan.</p>}</>;
  return (
    <div className="space-y-2.5">
      {turns.map((t, i) => {
        const r = ROLE[t.role];
        const rnd = roundOf(t.speaker);
        return (
          <div key={i} className={`rounded-lg bg-elevated/40 border ${r.ring} p-3`}>
            <div className="flex items-center gap-1.5 mb-1">
              <span className={`w-2 h-2 rounded-full ${r.dot}`} />
              <span className={`text-[11px] font-semibold ${r.text}`}>{r.label}</span>
              {rnd && <span className="text-[10px] text-muted font-mono">· {rnd}</span>}
            </div>
            <p className="text-[12px] leading-relaxed whitespace-pre-wrap text-txt/90">{t.body}</p>
          </div>
        );
      })}
    </div>
  );
}
