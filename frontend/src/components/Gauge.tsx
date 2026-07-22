"use client";
// Cincin keyakinan — satu-satunya tempat visual "besar" di dashboard (hierarki: hero
// dapat perlakuan khusus, sisanya pakai ConfidenceBar biasa supaya tidak berisik).
export default function Gauge({
  pct, dir, size = 104, label,
}: { pct: number; dir?: string | null; size?: number; label?: string }) {
  const stroke = 9;
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const offset = c * (1 - clamped / 100);
  const color = dir === "UP" ? "var(--color-up)" : dir === "DOWN" ? "var(--color-down)" : "var(--color-muted)";
  return (
    <div style={{ width: size, height: size, position: "relative", flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-elevated)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono font-semibold" style={{ fontSize: size * 0.24 }}>{clamped.toFixed(0)}%</span>
        {label && <span className="text-[9px] text-muted mt-0.5">{label}</span>}
      </div>
    </div>
  );
}
