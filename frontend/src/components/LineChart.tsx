"use client";
// Pembungkus tipis Chart.js — satu-satunya tempat konfigurasi chart. Warna TEMA-SADAR:
// dibaca dari CSS var tiap render + redraw saat tema berganti (useThemeVersion).
import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";
import { themeColors } from "@/lib/theme";
import { useThemeVersion } from "@/components/theme";

export interface Series {
  label: string;
  data: (number | null)[];
  color: string;
  dashed?: boolean;
  fill?: boolean;
}

export default function LineChart({
  labels, series, height = 300, money = false, minimal = false,
}: {
  labels: string[]; series: Series[]; height?: number; money?: boolean;
  // minimal: tampilan intraday bersih — tanpa grid X, tick hemat, fill gradien memudar.
  minimal?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const themeV = useThemeVersion();

  useEffect(() => {
    if (!ref.current) return;
    const c = themeColors();
    chartRef.current?.destroy();
    chartRef.current = new Chart(ref.current, {
      type: "line",
      data: {
        labels,
        datasets: series.map((s) => ({
          label: s.label,
          data: s.data,
          borderColor: s.color,
          borderWidth: minimal ? 1.5 : 2,
          borderDash: s.dashed ? [6, 4] : undefined,
          pointRadius: 0,
          tension: minimal ? 0.3 : 0.25,
          spanGaps: s.dashed ?? false,
          fill: s.fill ?? false,
          backgroundColor: !s.fill ? undefined : minimal
            ? (c: { chart: Chart }) => {
                // gradien memudar ke transparan — bukan blok pekat sampai dasar chart
                const { ctx, chartArea } = c.chart;
                if (!chartArea) return `${s.color}22`;
                const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                g.addColorStop(0, `${s.color}59`);
                g.addColorStop(1, `${s.color}00`);
                return g;
              }
            : `${s.color}22`,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { intersect: false, mode: "index" },
        plugins: {
          legend: { display: false },
          tooltip: { backgroundColor: c.panel, borderColor: c.edge, borderWidth: 1, titleColor: c.txt, bodyColor: c.txt },
        },
        scales: {
          x: {
            grid: { color: c.line, display: !minimal },
            border: { display: !minimal },
            ticks: {
              color: c.muted, maxTicksLimit: minimal ? 6 : 9, maxRotation: 0,
              font: { family: "IBM Plex Mono", size: 10 },
            },
          },
          y: {
            grid: { color: c.line },
            border: { display: !minimal },
            ticks: {
              color: c.muted,
              maxTicksLimit: minimal ? 5 : undefined,
              font: { family: "IBM Plex Mono", size: 10 },
              callback: money ? (v) => `${(Number(v) / 1e6).toFixed(0)} jt` : undefined,
            },
          },
        },
      },
    });
    return () => { chartRef.current?.destroy(); chartRef.current = null; };
  }, [labels, series, money, minimal, themeV]);

  return (
    <div style={{ height, position: "relative" }}>
      <canvas ref={ref} />
    </div>
  );
}
