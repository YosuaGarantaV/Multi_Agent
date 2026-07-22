"""Konfigurasi global untuk Saham IDX Prediction Engine."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
# DATA_DIR bisa dialihkan via env (real process env, sebelum load_dotenv) → INSTANCE TERISOLASI:
# sandbox $100k jalan di DB/dir sendiri, engine produksi di data/ tak tersentuh. Rollback =
# hapus foldernya. Default = data/ (produksi).
DATA_DIR = Path(os.getenv("DATA_DIR", "").strip() or (BASE_DIR / "data"))
LOG_DIR = DATA_DIR / "logs"
DB_PATH = DATA_DIR / "prediction.db"

DATA_DIR.mkdir(parents=True, exist_ok=True)
LOG_DIR.mkdir(parents=True, exist_ok=True)

load_dotenv(BASE_DIR / ".env")


def _env(key: str, default: str = "") -> str:
    return os.getenv(key, default).strip()


def _env_int(key: str, default: int) -> int:
    try:
        return int(float(_env(key, str(default))))
    except (TypeError, ValueError):
        return default


def _env_bool(key: str, default: bool) -> bool:
    return _env(key, str(default)).lower() in {"1", "true", "yes", "y", "on"}


# --- LLM / NVIDIA NIM ---
NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1"
NVIDIA_API_KEY_ANALYST = _env("NVIDIA_API_KEY_ANALYST")
NVIDIA_API_KEY_TRADER = _env("NVIDIA_API_KEY_TRADER")
# Z.ai / GLM (free tier ~1000 req/hari; model gratis: glm-4.5-flash / glm-4.7-flash)
GLM_BASE_URL = _env("GLM_BASE_URL", "https://api.z.ai/api/paas/v4")
GLM_API_KEY = _env("GLM_API_KEY")
# Google Gemini (endpoint OpenAI-compatible). Flash = cepat + pintar.
GEMINI_BASE_URL = _env("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai")
GEMINI_API_KEY = _env("GEMINI_API_KEY")
GEMINI_MODEL = _env("GEMINI_MODEL", "gemini-flash-latest")
# Mistral AI (endpoint OpenAI-compatible). Best model = mistral-large-latest.
MISTRAL_BASE_URL = _env("MISTRAL_BASE_URL", "https://api.mistral.ai/v1")
MISTRAL_API_KEY = _env("MISTRAL_API_KEY")
MISTRAL_MODEL = _env("MISTRAL_MODEL", "mistral-large-latest")
# GitHub Models (gratis via PAT GitHub; OpenAI-compatible). ~2s, JSON bersih, kuota LEGA
# (gpt-4.1-mini 1rb req/mnt + 1jt token/mnt) → andal saat free-tier lain 429.
GITHUB_BASE_URL = _env("GITHUB_BASE_URL", "https://models.github.ai/inference")
GITHUB_TOKEN = _env("GITHUB_MODELS_TOKEN")
GITHUB_CTO_MODEL = _env("GITHUB_CTO_MODEL", "openai/gpt-4.1-mini")    # CTO: pintar+JSON+cepat
GITHUB_FAST_MODEL = _env("GITHUB_FAST_MODEL", "openai/gpt-4o-mini")   # council/analis: kuota 2jt token/mnt
# Model lokal di Colab (vLLM, GPU L4) — endpoint OpenAI-compatible lewat tunnel cloudflared.
# Kosong = provider ini dilewati diam-diam (chain jatuh ke cloud seperti biasa; lihat colab_local_model.ipynb).
COLAB_BASE_URL = _env("COLAB_BASE_URL")
COLAB_API_KEY = _env("COLAB_API_KEY")
COLAB_MODEL = _env("COLAB_MODEL", "Qwen/Qwen2.5-7B-Instruct")
# Default: kedua agen pakai MiniMax-M3 (cepat & andal). nemotron-3-ultra
# Analis = deepseek-v4-flash (cepat + reasoning). Trader = minimax-m3.
ANALYST_MODEL = _env("ANALYST_MODEL", "deepseek-ai/deepseek-v4-flash")
TRADER_MODEL = _env("TRADER_MODEL", "minimaxai/minimax-m3")
USE_LLM = _env_bool("USE_LLM", True)

# Anthropic Claude via endpoint OpenAI-compatible (base_url .../v1). Permintaan user: "fable 5 for all".
# USE_FABLE5 default ON → fable-5 jadi PRIMARY di semua chain agen — TAPI hanya AKTIF kalau
# ANTHROPIC_API_KEY diisi. Tanpa key, chat_chain melewati provider ini diam-diam → perilaku
# persis seperti sekarang (chain free-tier lama). Jadi aman dinyalakan tanpa memutus apa pun.
# CATATAN JUJUR: fable-5 = LLM penalaran/sentimen; ia TIDAK memperbaiki kalibrasi 43% (itu dari
# skorer numerik model.py) dan menambah biaya API. Ortogonal terhadap win-rate.
ANTHROPIC_BASE_URL = _env("ANTHROPIC_BASE_URL", "https://api.anthropic.com/v1")
ANTHROPIC_API_KEY = _env("ANTHROPIC_API_KEY")
FABLE_MODEL = _env("FABLE_MODEL", "claude-fable-5")
USE_FABLE5 = _env_bool("USE_FABLE5", True)

# Backtest hanya di universe LIKUID (bisa ditradingkan), menyamakan populasi dgn tempat model
# dilatih & engine bertindak (audit 2026-07-21: overlap train-vs-backtest cuma 33%). Efek terukur:
# win 43,1%->45,4%, oos 42,7%->45,2% (h5) — LEBIH JUJUR (buang saham beku yg bukan sinyal), verdict
# tetap LEMAH (bukan klaim akurasi naik). Reversibel: BACKTEST_LIQUID_ONLY=false → perilaku lama.
BACKTEST_LIQUID_ONLY = _env_bool("BACKTEST_LIQUID_ONLY", True)

# --- DEWAN (council) multi-provider: minimax CTO + Cerebras/Groq/GLM ikut diskusi + fallback ---
# Semua OpenAI-compatible. Mengatasi minimax-m3 yang sering DEGRADED: kalau primary gagal,
# CTO turun ke provider andal berikutnya (tak langsung jatuh ke heuristik).
PROVIDER_BASE = {
    "nvidia": NVIDIA_BASE_URL,
    "github": GITHUB_BASE_URL,
    "glm": GLM_BASE_URL,
    "gemini": GEMINI_BASE_URL,
    "mistral": MISTRAL_BASE_URL,
    "groq": _env("GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
    "cerebras": _env("CEREBRAS_BASE_URL", "https://api.cerebras.ai/v1"),
    "openrouter": _env("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1"),
    "colab": COLAB_BASE_URL,
    "anthropic": ANTHROPIC_BASE_URL,
}
PROVIDER_KEY = {
    "nvidia": NVIDIA_API_KEY_TRADER,
    "github": GITHUB_TOKEN,
    "glm": GLM_API_KEY,
    "gemini": GEMINI_API_KEY,
    "mistral": MISTRAL_API_KEY,
    "groq": _env("GROQ_API_KEY"),
    "cerebras": _env("CEREBRAS_API_KEY"),
    "openrouter": _env("OPENROUTER_API_KEY"),
    "colab": COLAB_API_KEY,
    "anthropic": ANTHROPIC_API_KEY,
}
# --- PETA PERAN → PIN PRIMARY (anti role-collapse; bahan bab arsitektur tesis) ---
#   Analis            cerebras / gpt-oss-120b
#   Trader/CTO        github / gpt-4.1-mini
#   Dewan teknikal    groq / llama-3.3-70b
#   Dewan kontrarian  gemini / flash
#   Agen Sentimen     glm / glm-4.5-flash   (suara dewan-sentimen = reuse agen ini)
#   Evaluator         mistral (harian 1x)
#   Risk Agent        — (rule-based, 0 token)
# PRIMARY tiap peran DISTINCT → kondisi normal "banyak agen" bukan 1 model ganti topeng;
# tumpang-tindih hanya di fallback dalam (darurat). Uji: test_council.test_role_pins_distinct.
# CTO = pembuat keputusan akhir (JSON). minimax PRIMARY (preferensi user), fallback ke yg andal.
TRADER_CTO_CHAIN = [
    ("github", GITHUB_CTO_MODEL),                                    # fallback cloud: ~2s, JSON bersih, paling andal
    ("nvidia", _env("NVIDIA_MINIMAX", "minimaxai/minimax-m3")),     # minimax (sering >20s DEGRADED → sering timeout)
    ("groq", _env("GROQ_70B", "llama-3.3-70b-versatile")),           # fallback CEPAT+JSON bersih (~2s)
    ("mistral", MISTRAL_MODEL),                                      # best Mistral (kuat, lambat) — fallback dalam
    ("gemini", GEMINI_MODEL),                                        # cepat saat sehat
    ("cerebras", _env("CEREBRAS_GPTOSS", "gpt-oss-120b")),           # ultimate (=analis, last resort)
    ("openrouter", _env("OR_70B", "meta-llama/llama-3.3-70b-instruct:free")),
]
# ANALIS = penyusun tesis (teks). Rantai fallback: GLM primary (knowledge prompt tuned) →
# Cerebras → Groq. Kalau GLM 429/limit, analis TETAP jalan lewat provider lain (bukan mati).
ANALYST_CHAIN = [
    ("cerebras", _env("CEREBRAS_GPTOSS", "gpt-oss-120b")),  # fallback cloud: 120B, ~1.6s (dulu GLM ~30s)
    ("github", GITHUB_FAST_MODEL),                          # kuat + ~2s, kuota lega (tahan saat cerebras 429 TPM)
    ("glm", _env("GLM_FLASH", "glm-4.5-flash")),            # fallback ANDAL (kuota Z.ai terpisah → tahan saat cerebras 429 TPM)
    ("groq", _env("GROQ_70B", "llama-3.3-70b-versatile")),  # cepat (~2s), 70B (juga kena RPM saat burst)
    ("gemini", GEMINI_MODEL),                               # cepat saat sehat (free tier kadang 503/429)
    ("mistral", MISTRAL_MODEL),
]
# Anggota DEWAN (selain CTO) — kini BERPERAN BEDA (bukan N voter identik). Format:
# (peran, provider, model). Peran memberi tiap anggota LENSA berbeda → suara lebih independen
# dari analis (yang sudah mensintesis semua). JUMLAH anggota tetap 2 = token setara dgn dewan
# lama; yang berubah cuma system prompt per anggota (lihat council._ROLE_LENS).
# Peran dipilih paling ORTOGONAL thd analis: 'teknikal' (abaikan narasi, price-action murni) +
# 'kontrarian' (cari kenapa tesis salah). Provider tetap CEPAT (groq/gemini ~1s); mistral/glm/
# github SENGAJA keluar (lambat / rate-limit sekunder). Tambah 'fundamental'/'makro' bila nanti
# ada provider cepat lain — cukup tambah baris (peran wajib ada di _ROLE_LENS).
COUNCIL_MEMBERS = [
    ("teknikal", "groq", _env("GROQ_70B", "llama-3.3-70b-versatile")),
    ("kontrarian", "gemini", GEMINI_MODEL),
    # Suara sentimen = reuse cache agen sentimen (council memanggil sentiment.council_vote,
    # BUKAN vote LLM baru) → 0 token marginal; provider di sini cuma label pin.
    ("sentimen", "glm", _env("GLM_FLASH", "glm-4.5-flash")),
]
USE_COUNCIL = _env_bool("USE_COUNCIL", True)

# --- AGEN SENTIMEN (anggota inti MAS — "berbasis analisis sentimen") ---
# Dua lapis: lexicon (0 token, selalu) + LLM hanya saat berita emiten < SENT_FRESH_H jam
# dan kunci berita berubah (memo). Pin PRIMARY = glm (distinct dari analis/CTO/dewan lain).
SENTIMENT_AGENT = _env_bool("SENTIMENT_AGENT", True)
SENT_FRESH_H = _env_int("SENT_FRESH_H", 12)
SENTIMENT_CHAIN = [
    ("glm", _env("GLM_FLASH", "glm-4.5-flash")),
    ("groq", _env("GROQ_70B", "llama-3.3-70b-versatile")),
    ("github", GITHUB_FAST_MODEL),
]

# --- AGEN EVALUATOR (evaluasi otonom): 1 panggilan LLM/hari pasca-laporan ---
# Menyuling scoreboard faktor + lessons 7 hari + kalibrasi → maks AUTO_RULES_MAX aturan
# dinamis (lessons kind='auto-rule', batch harian menggantikan batch lama). ADVISORY only:
# limit angka keras (MAX_ALLOC, stop-loss, veto) tetap di kode. Pin PRIMARY = mistral (distinct).
AUTO_TUNE = _env_bool("AUTO_TUNE", True)
AUTO_RULES_MAX = _env_int("AUTO_RULES_MAX", 10)
EVALUATOR_CHAIN = [
    ("mistral", MISTRAL_MODEL),
    ("cerebras", _env("CEREBRAS_GPTOSS", "gpt-oss-120b")),
    ("github", GITHUB_FAST_MODEL),
]

# --- AGENT MODE: minggu multi-agent (A/B vs pipeline inject-all) ---
# Master switch. true = agen memutuskan sendiri: analis menarik data via tool on-demand,
# CTO memutuskan sendiri kapan konsultasi dewan (bukan trigger skrip `if ragu`). TRADE-OFF
# JUJUR: tiap tool-call = 1 round-trip → system prompt dikirim ulang → hemat token HANYA jika
# tool jarang dipanggil. Perbandingan minggu-depan: python compare_modes.py (win-rate + token
# per mode; prediksi di-tag factors.engine_mode, usage di-tag payload.mode).
AGENT_MODE = _env_bool("AGENT_MODE", True)   # default ON (kill-switch: AGENT_MODE=false di .env)
ANALYST_TOOLS = _env_bool("ANALYST_TOOLS", AGENT_MODE)  # override granular bila perlu
TRADER_TOOLS = _env_bool("TRADER_TOOLS", AGENT_MODE)
ENGINE_MODE = "agent" if AGENT_MODE else "pipeline"     # tag utk prediksi & usage log
ANALYST_TOOL_CHAIN = [
    ("cerebras", _env("CEREBRAS_GPTOSS", "gpt-oss-120b")),  # fallback cloud = sama dgn analis pipeline
    #   (diuji 2026-07-04: tool-call OK, ~0.08s) → beda hasil A/B = arsitektur, bukan model
    ("github", GITHUB_FAST_MODEL),                          # gpt-4o-mini: tool-call solid + kuota lega
    ("groq", _env("GROQ_70B", "llama-3.3-70b-versatile")),  # fallback cepat
    ("mistral", MISTRAL_MODEL),                             # fallback dalam
]
TOOL_MAX_ROUNDS = _env_int("TOOL_MAX_ROUNDS", 3)  # batas putaran tool (cegah loop tak berujung)
AGENT_SUGGEST_MAX = _env_int("AGENT_SUGGEST_MAX", 2)  # maks saran agen dianalisis per siklus (pagar token)
# Orkestrasi MAS penuh via StateGraph LangGraph (analis → sentimen → debat → risk gate).
# Node membungkus fungsi agen yang sama (bisa dirender: python -m app.agents.graph).
# Graf gagal → jalur manual _decide_for → heuristik (3 lapis, zero-risk sistem uang).
USE_LANGGRAPH = _env_bool("USE_LANGGRAPH", True)  # default ON; graf gagal → jalur manual → heuristik
# CTO agentic: primary = model SAMA dgn pipeline CTO (github gpt-4.1-mini) → tanpa konfound model.
TRADER_TOOL_CHAIN = [
    ("github", GITHUB_CTO_MODEL),
    ("groq", _env("GROQ_70B", "llama-3.3-70b-versatile")),
    ("mistral", MISTRAL_MODEL),
    ("cerebras", _env("CEREBRAS_GPTOSS", "gpt-oss-120b")),
]


def _fable_first(chain: list) -> list:
    """Prepend fable-5 sbagai PRIMARY (permintaan 'fable 5 for all'). Aktif hanya bila
    USE_FABLE5 & key ada; kalau tidak, chain tak berubah → fallback lama tetap jalan.
    Fungsi (bukan literal) agar 1 sumber kebenaran + gampang dibalik (USE_FABLE5=false)."""
    if USE_FABLE5 and ANTHROPIC_API_KEY:
        return [("anthropic", FABLE_MODEL)] + chain
    return chain


# Terapkan ke semua chain KEPUTUSAN (2-tuple). COUNCIL_MEMBERS (role,provider,model) SENGAJA
# tak disentuh: pin peran distinct-nya diuji test_council.test_role_pins_distinct; fable-5
# sudah memimpin analis+CTO+sentimen yang menyusun & memutus, jadi "for all" tercakup.
TRADER_CTO_CHAIN = _fable_first(TRADER_CTO_CHAIN)
ANALYST_CHAIN = _fable_first(ANALYST_CHAIN)
SENTIMENT_CHAIN = _fable_first(SENTIMENT_CHAIN)
EVALUATOR_CHAIN = _fable_first(EVALUATOR_CHAIN)
ANALYST_TOOL_CHAIN = _fable_first(ANALYST_TOOL_CHAIN)
TRADER_TOOL_CHAIN = _fable_first(TRADER_TOOL_CHAIN)

# --- Trading / engine ---
START_CASH = float(_env_int("START_CASH", 100_000_000))
# Biaya transaksi khas broker ritel IDX
FEE_BUY = 0.0015   # 0.15%
FEE_SELL = 0.0025  # 0.25% (sudah termasuk pajak jual)
MAX_POSITIONS = 8           # maksimum saham yang dipegang bersamaan
MAX_ALLOC_PER_TRADE = 0.15  # maksimum 15% modal per posisi
MIN_PRICE = float(_env_int("MIN_PRICE", 50))  # abaikan saham < ini (gocap/junk)
# LIKUIDITAS — saham yang nyaris tak diperdagangkan TIDAK BOLEH masuk analisis, training,
# maupun evaluasi. Audit 2026-07-20: 52% sampel historis ber-turnover < Rp1M/hari dan 11%
# ber-return ke depan PERSIS 0 (saham beku). Keduanya (a) mencemari label training model,
# (b) menciptakan "edge" palsu — desil-atas model tampak +1,95%/5hr, tapi itu datang dari
# 87 sampel ekor (BEEF +106%, BUKK +103%, BABY +96%) ber-turnover Rp0,07-2,59 juta/hari
# yang TAK BISA dibeli dalam ukuran berarti; buang ekor itu → -1,62%.
# Gate: FRAKSI SESI (bukan rata-rata turnover) — minimal MIN_LIQUID_FRAC dari sesi dalam
# LIQUID_WINDOW_DAYS terakhir harus ber-turnover (close x volume) >= MIN_TURNOVER. Pakai
# fraksi supaya 1 hari ramai (pom-pom/ARA) tak meloloskan saham yang sisa harinya beku.
# Konsekuensi yang DISENGAJA: listing baru butuh >= 5 sesi sebelum lolos, jadi IPO hari 1-4
# tak masuk scanner otomatis (analisis per-ticker eksplisit dari UI tetap jalan). Ini
# menabrak catatan stocks.py:91-93 yang dulu sengaja memasukkan IPO baru — diputuskan
# ulang 2026-07-20: saham tanpa riwayat likuiditas memang tak punya bukti bisa dieksekusi,
# dan jendela ARA/ARB-nya justru lotere yang audit ini tunjukkan sebagai sumber edge palsu.
MIN_TURNOVER = float(_env_int("MIN_TURNOVER", 1_000_000_000))  # Rp1 miliar/hari
LIQUID_WINDOW_DAYS = _env_int("LIQUID_WINDOW_DAYS", 30)
MIN_LIQUID_FRAC = float(os.getenv("MIN_LIQUID_FRAC", "") or 0.5)
# Exit: jaring pengaman statik (agen tetap boleh jual lebih awal). Backstop biar tak nyangkut.
STOP_LOSS_PCT = float(_env_int("STOP_LOSS_PCT", -10))     # auto-jual jika rugi <= ini
TAKE_PROFIT_PCT = float(_env_int("TAKE_PROFIT_PCT", 20))  # auto-jual jika untung >= ini
MAX_HOLD_DAYS = _env_int("MAX_HOLD_DAYS", 15)             # auto-jual jika dipegang > ini (risiko kelamaan)
# Anti-churn: setelah JUAL ticker, larang BELI lagi selama ini (cegah whipsaw bayar fee 2×).
REENTRY_COOLDOWN_HOURS = _env_int("REENTRY_COOLDOWN_HOURS", 6)
# Anti-churn sisi jual: posisi < ini jam TAK boleh dijual di zona P/L noise (-3%..+5%).
# Kasus BBRI 2026-07-08: beli lalu jual 1 jam kemudian -2.4%+fee = -Rp284rb. Stop/TP besar lolos.
MIN_HOLD_H = _env_int("MIN_HOLD_H", 18)  # ~1 hari bursa: cegah flip-jual intraday (forensik
# 2026-07-13: 85% posisi dijual <24 jam → fee Rp4.7jt biang rugi; naikkan 4→18 = jual diskresioner
# baru boleh sesi berikutnya. Stop-loss/take-profit (check_exits force=True) tetap jalan seketika.
# Edge minimum BUY vs biaya: fee round-trip ~0.4% → BUY ber-ekspektasi tipis kalah oleh fee.
# Forensik 2026-07-07 (87 round-trip): exp<2% = 21% win PnL -Rp1.36jt; exp>=2% = 39% win +Rp1.24jt.
MIN_EDGE_PCT = float(_env("MIN_EDGE_PCT", "2.0"))

# --- Universe ---
USE_FULL_UNIVERSE = _env_bool("USE_FULL_UNIVERSE", True)
UNIVERSE_FILE = DATA_DIR / "idx_universe.txt"  # daftar ticker (1 per baris) override

# --- FOKUS & GAYA TRADING ---
# FOCUS_TICKERS="BBCA:invest,BBRI:swing,ANTM:scalp" → saham prioritas: dianalisis LLM tiap
# siklus (di depan hasil scan) dengan MANDAT gaya. Gaya → horizon (hari bursa) + instruksi:
#   scalp  = 1 hari, momentum intraday, target kecil, keluar cepat
#   swing  = 5 hari, tren beberapa hari (default kalau gaya tak ditulis)
#   invest = 20 hari, bobot FUNDAMENTAL (valuasi/ROE/growth/dividen) di atas teknikal
FOCUS_STYLES = {"scalp": 1, "swing": 5, "invest": 10}  # invest maks 10 hari bursa (pasar ID tak terduga)
# Throttle re-analisis LLM per gaya (menit) — fokus ≠ bakar token tiap 12 menit.
FOCUS_REFRESH_MIN = {"scalp": 45, "swing": 180, "invest": 720}


def _parse_focus(raw: str) -> dict[str, str]:
    """'BBCA:invest, bbri, ANTM:scalp' → {'BBCA':'invest','BBRI':'swing','ANTM':'scalp'}.
    Gaya tak dikenal/kosong → 'swing'. Entri tak valid dilewati diam-diam."""
    out: dict[str, str] = {}
    for part in (raw or "").split(","):
        part = part.strip()
        if not part:
            continue
        ticker, _, style = part.partition(":")
        ticker = ticker.strip().upper()
        style = style.strip().lower() or "swing"
        if len(ticker) < 3 or not ticker.isalpha():
            continue
        out[ticker] = style if style in FOCUS_STYLES else "swing"
    return out


FOCUS = _parse_focus(_env("FOCUS_TICKERS"))

# --- Scheduler (menit) ---
PRICE_REFRESH_MIN = _env_int("PRICE_REFRESH_MIN", 5)
# Price-guard (app/data/price_guard.py): loop harga cepat TANPA LLM di thread terpisah.
# Target jarak antar sweep saat bursa buka (detik). 20s utk ~700 ticker Yahoo gratis =
# TARGET, bukan jaminan: saat throttle, backoff otomatis melebarkan interval lalu
# menyempit lagi. Bursa tutup (harga beku) → sweep jarang (PRICE_REFRESH_CLOSED_SEC).
PRICE_REFRESH_SEC = _env_int("PRICE_REFRESH_SEC", 20)
PRICE_REFRESH_CLOSED_SEC = _env_int("PRICE_REFRESH_CLOSED_SEC", 600)
# Ticker tanpa harga segar >= ini sweep beruntun dianggap BASI → log warn price-guard
# (harga last-known tetap disajikan, tidak pernah dikosongkan).
PRICE_STALE_SWEEPS = _env_int("PRICE_STALE_SWEEPS", 15)
HOT_REFRESH_MIN = _env_int("HOT_REFRESH_MIN", 2)   # hot-set (posisi/prediksi/big-cap) live cepat
UNIVERSE_REFRESH_MIN = _env_int("UNIVERSE_REFRESH_MIN", 30)
NEWS_REFRESH_MIN = _env_int("NEWS_REFRESH_MIN", 8)   # berita lebih segar (dulu 20) → prediksi lebih reaktif
# --- Panel "Berita & Sentimen" (TAMPILAN saja — tidak mengubah jendela analisis agen) ---
# Berita lebih tua dari NEWS_DISPLAY_HOURS TIDAK ditampilkan (dulu 72 jam → feed terasa basi).
# Volume nyata 2026-07-18: ~270 berita/24 jam (124 lokal + 108 global) → jendela 24 jam tetap
# padat, dan LIMIT-lah yang selama ini membatasi (60), bukan jendelanya.
NEWS_DISPLAY_HOURS = _env_int("NEWS_DISPLAY_HOURS", 24)
NEWS_DISPLAY_LIMIT = _env_int("NEWS_DISPLAY_LIMIT", 200)
# Filing IDX = sumber PRIMER tercepat (terbit sebelum media). Poll rapat saat buka = edge
# latensi legal (data publik, cuma lebih cepat baca). Deterministik/0-token → aman dirapatkan.
DISCLOSURE_REFRESH_MIN = _env_int("DISCLOSURE_REFRESH_MIN", 5)  # dulu 15; jam-tutup tetap di-gate 60mnt
AGENT_CYCLE_MIN = _env_int("AGENT_CYCLE_MIN", 12)
TICKERS_PER_CYCLE = _env_int("TICKERS_PER_CYCLE", 5)
BACKTEST_REFRESH_MIN = _env_int("BACKTEST_REFRESH_MIN", 360)  # backtest tiap 6 jam

# --- Scanner (cari yang terbaik) ---
# Tiap siklus: heuristik scan SEMUA saham (cepat), lalu LLM hanya analisis kandidat terbaik.
# 3 kandidat × debat (≤2 putaran) ≈ hemat kuota free-tier; naikkan jika kuota lega.
CANDIDATES_PER_CYCLE = _env_int("CANDIDATES_PER_CYCLE", 2)   # jumlah top utk deep-LLM (turun 3→2: hemat kuota harian)
DEBATE_ROUNDS = _env_int("DEBATE_ROUNDS", 2)                 # maks putaran debat Analyst<->Trader
# Rebuttal hanya bila ada yang dipertaruhkan (BUY/SELL atau keyakinan >=60) — disagreement
# low-stakes (HOLD lemah) tak layak ~3.8k token/putaran. Lihat trader.should_debate.
DEBATE_ONLY_ACTIONABLE = _env_bool("DEBATE_ONLY_ACTIONABLE", True)
SCAN_RECORD_TOP = _env_int("SCAN_RECORD_TOP", 25)           # top-K dicatat prediksinya
SCAN_WORKERS = 8
# Berapa kandidat di-deep-dive LLM SERENTAK. _decide_for read-only (aman paralel), commit
# tetap sekuensial. CATATAN 2026-06-29: =3 bikin BURST → cerebras "Tokens/min exceeded" & groq
# RPM → "semua provider gagal" jatuh ke heuristik. Turun ke 2 (burst separuh, kuota free-tier
# lebih aman). Tiap kandidat masih lebih cepat berkat cerebras-analis + CTO fast-fail.
# Audit percakapan 2026-07-07: dgn =2 pun 24% percakapan kehilangan CTO (badai 429 semua
# provider serentak → keputusan jatuh ke heuristik, tesis analis terbuang). Turun ke 1:
# kandidat dianalisis sekuensial — siklus lebih lambat tapi tiap keputusan utuh ber-CTO.
LLM_PARALLEL = _env_int("LLM_PARALLEL", 1)
# CTO gagal total → tunggu ini lalu ulang SEKALI sebelum menyerah ke heuristik
# (> CB_COOLDOWN 90s supaya breaker semua provider sudah pulih).
TRADER_RETRY_WAIT_S = _env_int("TRADER_RETRY_WAIT_S", 95)

# --- Rate limit LLM (free tier NVIDIA mudah kena 429) ---
LLM_MIN_INTERVAL = float(_env_int("LLM_MIN_INTERVAL_MS", 1800)) / 1000.0  # jarak antar call
LLM_MAX_RETRIES = _env_int("LLM_MAX_RETRIES", 2)
LLM_RETRY_BACKOFF = _env_int("LLM_RETRY_BACKOFF", 6)  # detik (×percobaan)

# --- Circuit breaker per-provider: provider kena rate-limit/timeout → di-skip sejenak,
#     berhenti menghantam yang sudah mati (biang 540 error 429/24j: chain & dewan retry
#     provider ke-limit tiap siklus). Provider pulih otomatis setelah cooldown lewat.
CB_COOLDOWN = _env_int("CB_COOLDOWN_S", 90)          # rate-limit/timeout biasa (kuota per-menit)
CB_COOLDOWN_MAX = _env_int("CB_COOLDOWN_MAX_S", 900)  # plafon backoff eksponensial per-menit (15 mnt)
CB_COOLDOWN_DAY = _env_int("CB_COOLDOWN_DAY_S", 7200)  # "per day/daily" limit → istirahat 2 jam

# --- Auth dashboard (login web, lihat app/auth.py) ---
# SESSION_SECRET menandatangani cookie sesi (Starlette SessionMiddleware). WAJIB diisi di
# produksi; kosong -> server pakai secret acak per-proses (sesi putus tiap restart).
SESSION_SECRET = _env("SESSION_SECRET")
AUTH_USER = _env("AUTH_USER", "yosua")
# Password login dari env — TIDAK di-hardcode. Kosong = login dimatikan (fail-closed:
# tak ada yang bisa masuk, bukan terbuka tanpa auth).
AUTH_PASSWORD = _env("AUTH_PASSWORD")

# --- Role GUEST (akses terbatas: hanya lihat 5 saham, kuota analis harian) ---
# Guest login pakai GUEST_USER/GUEST_PASSWORD. Password dari env (kosong = guest DIMATIKAN,
# fail-closed). Guest hanya boleh melihat GUEST_TICKERS (maks 5) dan menjalankan analis LLM
# maks GUEST_DAILY_ANALYST kali/hari. Enforcement server-side terpusat di app/guest.py.
GUEST_USER = _env("GUEST_USER", "guest")
GUEST_PASSWORD = _env("GUEST_PASSWORD")
GUEST_TICKERS = [t.strip().upper() for t in
                 _env("GUEST_TICKERS", "BBCA,BBRI,BMRI,TLKM,ASII").split(",") if t.strip()]
GUEST_DAILY_ANALYST = _env_int("GUEST_DAILY_ANALYST", 3)
# Rate-limit request guest (anti-DoS satu-sumber & bot): maks N request / jendela detik per IP.
# Bukan anti-DDoS terdistribusi (itu tugas Caddy/CDN) — ini menahan 1 IP membanjiri endpoint
# baca murah. Admin TIDAK kena. Default 40 req / 10 dtk = longgar utk pemakaian manusia normal.
GUEST_RATE_MAX = _env_int("GUEST_RATE_MAX", 40)
GUEST_RATE_WINDOW_S = _env_int("GUEST_RATE_WINDOW_S", 10)
# Cookie sesi Secure flag: ON di produksi (HTTPS). Set COOKIE_SECURE=0 hanya utk dev http lokal.
COOKIE_SECURE = _env_bool("COOKIE_SECURE", True)

# Mode LOKAL/MIRROR. RUN_ENGINE=0 mematikan scheduler LLM (lokal jadi penonton/cadangan,
# tidak membakar kuota; script engine tetap ada, hanya tidak dijalankan). Live: biarkan
# default (1). MIRROR_UPSTREAM di-set di lokal -> saat start, tarik snapshot DB dari server
# live dan simpan ke DB lokal (cadangan tahan-mati). Login pakai AUTH_USER/AUTH_PASSWORD.
RUN_ENGINE = _env_bool("RUN_ENGINE", True)
MIRROR_UPSTREAM = _env("MIRROR_UPSTREAM").rstrip("/")     # mis. https://your-server.example
MIRROR_ON_START = _env_bool("MIRROR_ON_START", bool(MIRROR_UPSTREAM))
# Rahasia PAIRING mirror: sama persis di server live & mirror lokal. /api/backup hanya
# melayani permintaan yang membawa secret ini (di atas login + TLS) -> cuma mesin yang
# di-pair yang bisa menarik seluruh DB. Server: kosong = /api/backup tertutup (fail-closed).
MIRROR_SECRET = _env("MIRROR_SECRET")
# Proxy opsional untuk situs ber-Cloudflare yang blokir IP DATACENTER (arus asing/disclosure
# IDX). Set ke URL residential-proxy atau scraping-API proxy-mode (http://user:pass@host:port)
# → VPS fetch sendiri tanpa dorong-dari-lokal. Kosong = fetch langsung + fallback push residensial.
IDX_PROXY = _env("IDX_PROXY")
# Interval sync INKREMENTAL mirror lokal (detik): tarik /api/mirror (payload kecil) berkala
# supaya DB lokal tetap segar tanpa mengunduh ulang seluruh DB. Lantai 15 dtk di-enforce di
# app/mirror_sync.py (jangan menghantam server live). Hanya jalan bila RUN_ENGINE=0.
MIRROR_INTERVAL = _env_int("MIRROR_INTERVAL", 60)

PORT = _env_int("PORT", 8800)
# Alamat bind server. Default 127.0.0.1 = HANYA bisa diakses dari komputer ini (localhost).
# Ini menutup paparan LAN: di WiFi publik, tanpa ini siapa pun di jaringan sama bisa membuka
# dashboard DAN memanggil endpoint POST yang membakar kuota LLM (biaya). Set HOST=0.0.0.0 di
# .env HANYA kalau memang sengaja mau diakses dari perangkat lain di jaringan tepercaya.
HOST = _env("HOST", "127.0.0.1")

# Zona waktu pasar (IDX = WIB / UTC+7)
MARKET_TZ = "Asia/Jakarta"
MARKET_OPEN = (9, 0)     # 09:00 WIB
MARKET_LUNCH = (12, 0)   # rehat siang
MARKET_RESUME = (13, 30)
MARKET_CLOSE = (15, 50)  # ~16:00 WIB

# --- Indeks pasar (akan diawali ^ / sesuai simbol yfinance) ---
# IHSG = Indeks Harga Saham Gabungan (Jakarta Composite Index)
INDICES = {
    "IHSG": "^JKSE",
}

# --- Watchlist saham IDX (akan ditambah .JK untuk yfinance) ---
# Daftar luas lintas sektor + IPO terbaru. Simbol tak valid otomatis dilewati
# (tidak akan crash) — sesuaikan/tambah sesukamu.
WATCHLIST = [
    # Perbankan
    "BBCA", "BBRI", "BMRI", "BBNI", "BRIS", "ARTO", "BBTN", "BTPS", "BNGA",
    "BBYB", "MEGA", "PNBN", "BJBR", "BJTM", "BANK", "AGRO", "BBKP", "NISP",
    # Telekomunikasi, menara & teknologi
    "TLKM", "EXCL", "ISAT", "GOTO", "EMTK", "BUKA", "MTEL", "TOWR", "TBIG",
    "DCII", "WIFI", "BELI", "MLPT", "MTDL", "DMMX",
    # Konsumer
    "UNVR", "ICBP", "INDF", "MYOR", "AMRT", "GGRM", "HMSP", "SIDO", "MAPI",
    "MAPA", "ACES", "ERAA", "RALS", "HRTA", "CMRY", "ULTJ", "KEJU", "WIIM",
    # Energi, batu bara & migas
    "ADRO", "PTBA", "ITMG", "INDY", "MEDC", "PGAS", "AKRA", "HRUM", "BUMI",
    "BYAN", "DSSA", "DOID", "PTRO", "RAJA", "ELSA", "ENRG", "ADMR",
    # Tambang logam & mineral
    "ANTM", "INCO", "TINS", "MDKA", "NCKL", "AMMN", "MBMA", "BRMS", "PSAB",
    # Otomotif, industri & semen
    "ASII", "UNTR", "SMGR", "INTP", "HEXA", "AUTO", "GJTL", "SMSM",
    # Properti & konstruksi
    "BSDE", "CTRA", "PWON", "SMRA", "PANI", "APLN", "DMAS", "KIJA", "ASRI",
    "LPKR", "WIKA", "PTPP", "ADHI", "JSMR", "WTON", "CBDK",
    # Kimia & energi baru
    "BRPT", "TPIA", "BREN", "CUAN", "ESSA", "AVIA",
    # Unggas & agribisnis
    "CPIN", "JPFA", "MAIN", "AALI", "LSIP", "SSMS", "DSNG", "TAPG",
    # Kesehatan
    "KLBF", "KAEF", "INAF", "SILO", "HEAL", "MIKA", "PRDA",
    # Media, ritel & holding
    "MNCN", "SCMA", "FILM", "PZZA", "MAPB", "SRTG", "BMTR", "PNLF", "RATU",
]

# --- Sinyal makro global (ticker yfinance) yang dipantau agen ---
# Dipakai untuk konteks: minyak naik -> energi/tambang, rupiah lemah -> importir, dst.
MACRO_SIGNALS = {
    "IHSG": "^JKSE",
    "WTI Crude Oil": "CL=F",
    "Brent Oil": "BZ=F",
    "Gold": "GC=F",
    "Copper": "HG=F",
    "Natural Gas": "NG=F",
    "USD/IDR": "IDR=X",
    "CNY/IDR": "CNYIDR=X",
    "JPY/IDR": "JPYIDR=X",
    "EUR/IDR": "EURIDR=X",
    "SGD/IDR": "SGDIDR=X",
    "Dollar Index (DXY)": "DX-Y.NYB",
    "US 10Y Yield": "^TNX",
    "VIX (Fear)": "^VIX",
    "Coal (proxy ITMG)": "ITMG.JK",
    "Nasdaq": "^IXIC",
    "S&P 500": "^GSPC",
    "Nikkei 225": "^N225",
    "Hang Seng": "^HSI",
    "Shanghai": "000001.SS",
    "Bitcoin": "BTC-USD",
}

# --- Sumber berita ---
# Lokal (RSS media keuangan Indonesia)
NEWS_FEEDS_LOCAL = [
    "https://www.cnbcindonesia.com/market/rss",
    "https://www.cnbcindonesia.com/news/rss",
    "https://www.cnbcindonesia.com/investment/rss",
    "https://investasi.kontan.co.id/rss",
    "https://insight.kontan.co.id/rss",
    "https://market.bisnis.com/rss",
    "https://finance.detik.com/rss",
    "https://www.idnfinancials.com/rss/news",
    "https://www.antaranews.com/rss/ekonomi",
    "https://www.antaranews.com/rss/terkini",
    "https://emitennews.com/rss",
    "https://www.idxchannel.com/rss",
    # +4 divalidasi 2026-07-02 (200 OK & berisi; filter _is_relevant buang off-topic):
    "https://www.cnnindonesia.com/ekonomi/rss",
    "https://katadata.co.id/rss",
    "https://ekbis.sindonews.com/rss",
    "https://wartaekonomi.co.id/rss",
]
# OSINT: Google News RSS per-topik (ekonomi/makro/komoditas) — "apa yang terjadi & mungkin terjadi"
NEWS_GOOGLE_TOPICS = [
    "suku bunga Bank Indonesia BI rate",
    "inflasi Indonesia BPS",
    "nilai tukar rupiah dollar AS",
    "harga minyak dunia brent",
    "harga batu bara acuan",
    "harga nikel dunia",
    "harga emas dunia",
    "harga CPO sawit",
    "tarif impor Amerika Serikat perang dagang",
    "The Fed suku bunga FOMC",
    "resesi ekonomi global",
    "MSCI Indonesia rebalancing asing",
    "investor asing jual beli saham IHSG",
    # --- IPO / pencatatan saham baru (biar emiten baru tak kelewat) ---
    "IPO BEI saham baru tercatat kode emiten",
    "pencatatan perdana saham melantai BEI",
    "calon emiten IPO penawaran umum perdana",
    "saham IPO mendatang minggu ini Bursa Efek Indonesia",
    "ekonomi China stimulus",
    "IHSG hari ini sentimen pasar",
    "Presiden Prabowo kebijakan ekonomi",
    "Prabowo pidato investasi APBN",
    "Prabowo gaji guru kopdes makan bergizi gratis MBG",
    "defisit APBN anggaran negara dampak pasar",
    "reshuffle kabinet Prabowo sentimen investor",
    # --- Global breaking / geopolitik (penggerak besar lewat harga komoditas & risiko) ---
    "Selat Hormuz Strait of Hormuz oil",
    "perang Timur Tengah Iran Israel konflik",
    "gangguan pasokan minyak global oil supply disruption",
    "OPEC produksi minyak harga",
    "krisis geopolitik global pasar saham",
    "sanksi embargo perdagangan global",
    "perang Rusia Ukraina dampak energi",
    "bencana besar gangguan ekonomi pemadaman",
    "harga minyak melonjak lonjakan",
    "resesi krisis keuangan global",
    # --- Kebijakan AS / Trump (penggerak pasar global) ---
    "kebijakan Presiden Trump tarif impor",
    "Trump perang dagang China tarif",
    "Trump tekanan Federal Reserve suku bunga",
    "Amerika Serikat sanksi kebijakan dagang dampak Asia",
    "kebijakan tarif AS dampak emerging market Indonesia",
]

# Global (RSS makro / ekonomi / komoditas — "apa yang terjadi & mungkin terjadi")
NEWS_FEEDS_GLOBAL = [
    "https://www.investing.com/rss/news_25.rss",      # commodities
    "https://www.investing.com/rss/news_1.rss",       # economy
    "https://www.investing.com/rss/news_95.rss",      # economic indicators
    "https://feeds.a.dj.com/rss/RSSMarketsMain.xml",  # WSJ markets
    "https://feeds.a.dj.com/rss/RSSWorldNews.xml",    # WSJ world
    "https://www.cnbc.com/id/100003114/device/rss/rss.html",  # CNBC markets
    "https://www.cnbc.com/id/20910258/device/rss/rss.html",   # CNBC economy
    "https://www.cnbc.com/id/100727362/device/rss/rss.html",  # CNBC world
    "http://feeds.marketwatch.com/marketwatch/topstories/",   # MarketWatch
    "https://www.federalreserve.gov/feeds/press_all.xml",     # The Fed press
]

# YouTube RSS (judul + deskripsi video = teks yang diparse pipeline berita yang sama).
# Menangkap pidato/kebijakan politik penggerak IHSG yang sering luput dari RSS teks.
# Channel_id divalidasi via tools/yt_news.py (resolve). scope=local → auto-naik ke global
# kalau market-wide (lihat news.MARKET_WIDE: prabowo/trump/gaji guru/kopdes/MBG/dst).
NEWS_YOUTUBE = [
    "https://www.youtube.com/feeds/videos.xml?channel_id=UC_m_NBgf7ieJBHzb6vvJC5A",  # Sekretariat Presiden (pidato Prabowo resmi)
    "https://www.youtube.com/feeds/videos.xml?channel_id=UCQA6NejSxQguRkD3L8eXHzA",  # IDX Channel (pasar modal)
    "https://www.youtube.com/feeds/videos.xml?channel_id=UCneA4BuveCEgJql1m7lwFag",  # KOMPAS TV
    "https://www.youtube.com/feeds/videos.xml?channel_id=UCzl0OrB3-ehunyotIQvK77A",  # Metro TV
]
