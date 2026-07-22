"""Sistem 'naik level' agen — kalibrasi data-driven yang ANTI-OVERFIT.

Tujuan: bikin agen makin akurat TANPA overfit ke kebetulan/noise. Caranya:
  - Shrinkage: win-rate sampel kecil ditarik ke base-rate 50% (Bayesian smoothing),
    jadi pola dgn sedikit data tidak dianggap "hebat" hanya karena beruntung.
  - Sample gating: angka pola hanya ditampilkan kalau jumlah sampel cukup.
  - Validasi out-of-sample dari backtest (bukan cuma in-sample).
  - Brier score: ukur seberapa jujur kalibrasi probabilitasnya.

Output `calibration_guidance()` diinject ke prompt agen agar mereka menyesuaikan
tingkat keyakinan ke realisasi historis — bukan menebak overconfident.
"""
from __future__ import annotations

from app import backtest, repo

SHRINK_K = 12     # kekuatan tarikan ke base-rate (makin besar = makin konservatif)
MIN_SAMPLES = 20  # minimum sampel agar pola dianggap informatif


def _shrunk_winrate(wins: int, n: int, base: float = 0.5) -> float:
    """Win-rate dengan smoothing Bayesian ke base-rate (hindari overfit sampel kecil)."""
    return round((wins + SHRINK_K * base) / (n + SHRINK_K) * 100, 1)


def calibrated_probability(direction: str, raw_prob: float) -> float:
    """Geser keyakinan FORMULA → realisasi historis NYATA (self-adjusting, anti-overfit).

    Bukan sekadar angka probabilitas karangan: makin banyak outcome terkumpul, makin
    condong ke win-rate yang BENAR-BENAR terjadi untuk arah itu. Aman saat data minim
    (shrinkage ke base-rate + blend bertahap) → tak meledak/anjlok karena sampel kecil.
    """
    if direction == "FLAT":
        return round(raw_prob, 1)
    res = [r for r in repo.resolved_predictions(500) if r["direction"] == direction]
    n = len(res)
    if n < 8:
        # Data arah ini minim → JANGAN percaya formula mentah (lubang nyata 2026-07-17:
        # DB baru 2 hari, UP resolved n=6 → klaim heuristik 74% lolos TANPA kalibrasi
        # → tembus re-gate BUY>=60 → 6x BUY JELI; realisasi arah gabungan cuma 24%).
        # Fallback: pakai gabungan UP+DOWN sbg prior (perilaku arah berkorelasi di rezim
        # sama); dua-duanya minim (<8) → baru pakai formula apa adanya (sistem benar2 baru).
        res = [r for r in repo.resolved_predictions(500) if r["direction"] in ("UP", "DOWN")]
        n = len(res)
        if n < 8:
            return round(raw_prob, 1)
    wins = sum(1 for r in res if r["outcome"] == "win")
    realized = _shrunk_winrate(wins, n)         # win-rate historis (sudah di-smoothing)
    # NEXT_UPDATES item-2 (PASS 2026-06-29: UP 26/101=26% lolos bar n>=40 & wr<40%):
    # shrink lebih cepat (60→30 outcome utk 100% percaya realisasi) + lantai turun 35→30 supaya
    # arah TERBUKTI lemah (UP) tercermin jujur, bukan ditahan artifisial di 35%.
    w = min(1.0, n / 30.0)                       # 30 outcome → 100% percaya realisasi (dulu 60)
    return round(max(30.0, min(85.0, raw_prob * (1 - w) + realized * w)), 1)


def _brier(recs: list[dict]) -> float:
    if not recs:
        return 0.0
    s = sum((r["probability"] / 100 - (1 if r["outcome"] == "win" else 0)) ** 2
            for r in recs)
    return round(s / len(recs), 3)


def agent_skill() -> dict:
    """Metrik skill agregat + level. Menggabungkan hasil LIVE & backtest OOS.

    LEVEL & win-rate = keterampilan ARAH pada TARUHAN NYATA (UP/DOWN, horizon>=2). Dua hal
    DIKELUARKAN dari level (tetap dievaluasi & tampil di statistik lain, hanya tak menghukum
    SKILL-ARAH):
      - FLAT = "tak ada sinyal", bukan taruhan berarah (loophole 2026-07-13: FLAT @15.9%
        menyeret level ke Lv.2 artifisial; sudah tak dibuat sejak 2026-07-07).
      - Companion horizon=1 = FORECAST TAMPILAN "naik/turun besok", TIDAK memicu trade & paling
        bising (audit 2026-07-15: 1h menang 29.0% vs bet multi-hari 50.9%; 7% sampel ini
        menyeret agregat 50.9%→49.3% = melintasi ambang 'di bawah acak' secara artifisial).
        Sama kelas dgn bug FLAT: metrik headline dicemari item non-taruhan."""
    allres = repo.resolved_predictions(500)
    res = [r for r in allres
           if r["direction"] in ("UP", "DOWN") and (r.get("horizon_days") or 3) >= 2]
    n = len(res)
    wins = sum(1 for r in res if r["outcome"] == "win")
    raw = round(wins / n * 100, 1) if n else 0.0
    calibrated = _shrunk_winrate(wins, n)
    brier = _brier(res)

    bt = backtest.load_result()
    oos = bt.get("oos_win_rate", 0.0)

    level, label = _level(n, calibrated, oos, bt.get("overfit_gap"))
    return {
        "resolved": n, "raw_win_rate": raw, "calibrated_win_rate": calibrated,
        "brier": brier, "backtest_oos": oos,
        # transparansi: berapa yg TAK dihitung ke level (FLAT + companion 1-hari)
        "excluded": len(allres) - n,
        "flat_excluded": len(allres) - n,   # alias lama (kompat frontend/report)
        "backtest_verdict": bt.get("verdict", "(backtest belum dijalankan)"),
        "level": level, "level_label": label,
    }


def _level(n: int, cal: float, oos: float, gap) -> tuple[int, str]:
    if n < 30 and not oos:
        return 1, "Pemula (data belum cukup untuk dinilai)"
    # Tanpa track record live yang cukup, andalkan backtest OOS (jujur, bukan default 50).
    metric = (oos or 50.0) if n < 30 else max(cal, oos or cal)
    if gap is not None and gap > 12:
        return 2, "Hati-hati (tanda overfit: out-of-sample lemah)"
    if metric < 50:
        return 2, "Lemah (di bawah acak)"
    if metric < 53:
        return 3, "Dasar"
    if metric < 57:
        return 4, "Menengah"
    if metric < 62:
        return 5, "Mahir"
    return 6, "Ahli (konsisten di atas acak)"


def performance_digest(days: int = 14) -> str:
    """Digest performa N hari terakhir — bekal BELAJAR minggu agent (AGENT_MODE): agen membaca
    rekam jejak pipeline 2 minggu (win-rate per arah, kesalahan berulang) sebelum memutuskan.
    Ringkas (~15 baris); '' bila belum ada data (aman di DB kosong)."""
    from datetime import datetime, timedelta, timezone
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    conn = repo.get_conn()
    rows = conn.execute(
        "SELECT direction, probability, outcome, actual_pct FROM predictions "
        "WHERE status='resolved' AND resolved_at>=?", (cutoff,)).fetchall()
    if not rows:
        return ""
    lines: list[str] = []
    n = len(rows)
    wins = sum(1 for r in rows if r["outcome"] == "win")
    lines.append(f"Total {days} hari: {wins}/{n} benar ({100*wins/n:.0f}%).")
    for d in ("UP", "DOWN", "FLAT"):
        sub = [r for r in rows if r["direction"] == d]
        if len(sub) >= 5:
            w = sum(1 for r in sub if r["outcome"] == "win")
            lines.append(f"Arah {d}: {w}/{len(sub)} benar ({100*w/len(sub):.0f}%).")
    hc = [r for r in rows if (r["probability"] or 0) >= 65 and r["outcome"] == "loss"]
    if hc:
        lines.append(f"Miss keyakinan tinggi (>=65%): {len(hc)}x — kalibrasikan turun.")
    # Kategori kesalahan berulang dari post-mortem (lessons loss-highconf)
    lrows = conn.execute("SELECT lesson FROM lessons WHERE kind='loss-highconf' AND ts>=?",
                         (cutoff,)).fetchall()
    cats = {"SIDEWAYS": 0, "REVERSAL": 0, "berita": 0}
    for r in lrows:
        for k in cats:
            if k in (r["lesson"] or ""):
                cats[k] += 1
    top = [f"{k.lower()} {v}x" for k, v in
           sorted(cats.items(), key=lambda kv: kv[1], reverse=True) if v][:2]
    if top:
        lines.append(f"Pola miss terbanyak: {', '.join(top)}.")
    return (f"REKAM JEJAK ENGINE {days} HARI TERAKHIR (belajar dari ini — jangan ulangi "
            f"kesalahan yang sama):\n- " + "\n- ".join(lines))


def calibration_guidance() -> str:
    """Teks kalibrasi untuk diinject ke prompt agen (membatasi overconfidence)."""
    res = repo.resolved_predictions(500)
    lines: list[str] = []

    if len(res) >= MIN_SAMPLES:
        for d in ("UP", "DOWN"):
            sub = [r for r in res if r["direction"] == d]
            if len(sub) >= MIN_SAMPLES:
                w = sum(1 for r in sub if r["outcome"] == "win")
                lines.append(f"Sinyal {d}: realisasi menang {_shrunk_winrate(w, len(sub))}% "
                             f"(n={len(sub)}, sudah di-smoothing).")
        # Kalibrasi per bucket keyakinan
        for lo, hi in [(70, 101), (60, 70)]:
            b = [r for r in res if lo <= r["probability"] < hi]
            if len(b) >= MIN_SAMPLES:
                w = sum(1 for r in b if r["outcome"] == "win")
                real = _shrunk_winrate(w, len(b))
                lines.append(f"Saat keyakinan {lo}-{min(hi,100)}%, realisasi sebenarnya ~{real}% "
                             f"→ {'JANGAN overconfident' if real < lo else 'kalibrasi ok'}.")
        # Per horizon: jendela mana yang TERBUKTI bekerja (live). Audit 2026-07-08:
        # 3h 51.8% vs 5h 30.9% — pilih horizon dari data, bukan kebiasaan.
        hz = []
        for h in (1, 3, 5, 7):
            sub = [r for r in res if r["horizon_days"] == h]
            if len(sub) >= MIN_SAMPLES:
                w = sum(1 for r in sub if r["outcome"] == "win")
                hz.append(f"{h}h={_shrunk_winrate(w, len(sub))}% (n={len(sub)})")
        if hz:
            lines.append("Realisasi per horizon: " + ", ".join(hz) +
                         " → pakai horizon terbaik kecuali ada katalis bertanggal.")

    bt = backtest.load_result()
    if bt.get("total"):
        lines.append(f"Backtest out-of-sample: {bt.get('oos_win_rate')}% "
                     f"(Brier {bt.get('brier')}). {bt.get('verdict','')}")
        for c in bt.get("calibration", []):
            if c["n"] >= MIN_SAMPLES:
                lines.append(f"  • klaim ~{int(c['claimed'])}% → realisasi {c['realized']}% "
                             f"(n={c['n']})")

    if not lines:
        return ("Belum ada cukup data historis untuk kalibrasi. Bersikap konservatif: "
                "jangan beri keyakinan >65% tanpa konfirmasi kuat.")
    return ("KALIBRASI HISTORIS (sesuaikan keyakinanmu ke angka nyata ini, hindari "
            "overconfident & overfit):\n- " + "\n- ".join(lines))
