"""Cek gate volume + falling-knife di score_signals & cap likuiditas di decide()."""
import json
from app.agents.heuristic import score_signals, score_to_view


def _f(**kw):
    base = dict(rsi14=50, consec_down=0, consec_up=0, cum_change_3d=0, above_sma20=True,
                vol_vs_avg=1.0, macd_hist=0.0, bollinger_pct_b=0.5)
    base.update(kw)
    return base


def test_falling_knife_caught():
    # SUPA-type: cum3 -11.5, RSI 25, di bawah SMA, volume kering → harus KNIFE (bukan rebound bullish)
    s, fac = score_signals(_f(cum_change_3d=-11.5, rsi14=25, above_sma20=False,
                              vol_vs_avg=0.2, macd_hist=-0.5, consec_down=4))
    assert any("falling knife" in f for f in fac), fac
    d, *_ = score_to_view(s)
    assert d != "UP", f"falling knife tak boleh UP, dapat {d} (score {s})"


def test_volume_confirms_rebound():
    # oversold SAMA, beda volume → versi volume-kering harus skor LEBIH RENDAH (rebound lemah)
    hi, _ = score_signals(_f(consec_down=3, cum_change_3d=-6, rsi14=28, above_sma20=False,
                             vol_vs_avg=1.5, macd_hist=0.5))
    lo, _ = score_signals(_f(consec_down=3, cum_change_3d=-6, rsi14=28, above_sma20=False,
                             vol_vs_avg=0.2, macd_hist=0.5))
    assert lo < hi, f"volume tipis harus menekan skor rebound: lo={lo} hi={hi}"


def test_healthy_uptrend_unaffected():
    # uptrend sehat + volume cukup → tetap bullish (gate tak merusak sinyal bagus)
    s, _ = score_signals(_f(above_sma20=True, vol_vs_avg=1.5, macd_hist=0.6, rsi14=55))
    assert s > 0, s


def _isolate():
    """Patch dependensi decide() agar uji deterministik (tanpa DB)."""
    from app.agents import heuristic as H
    from app.data import premarket
    from app.agents import skill
    H._news_sentiment = lambda t: 0
    premarket.global_brief = lambda: {"score": 0.0}
    skill.calibrated_probability = lambda d, p: p   # identity → uji logika, bukan kalibrasi
    return H


def _down_feats():
    return _f(cum_change_3d=-12, macd_hist=-1.0, rsi14=75, above_sma20=False, vol_vs_avg=1.0)


def test_illiquid_confidence_cap():
    # saham illikuid (turnover < Rp1 M) tak boleh diklaim keyakinan tinggi (Aturan 71)
    H = _isolate()
    import app.model as M
    M.predict_proba = lambda f: 0.20               # model SEPAKAT DOWN (agar tak FLAT krn konflik)
    quote = {"ticker": "TEST", "price": 100.0, "volume": 1000.0,  # turnover Rp100rb (illikuid)
             "features_json": json.dumps(_down_feats())}
    d = H.decide("TEST", quote, position=None, cash=1e7)
    assert d["direction"] == "DOWN", d["direction"]
    assert d["probability"] <= 65.0, f"illikuid harus di-cap <=65, dapat {d['probability']}"


def test_model_conflict_to_flat():
    # teknikal DOWN kuat TAPI model bilang UP → KONFLIK → FLAT (arah tak andal)
    H = _isolate()
    import app.model as M
    M.predict_proba = lambda f: 0.80               # model UP, lawan score DOWN
    quote = {"ticker": "TEST", "price": 5000.0, "volume": 1_000_000.0,  # likuid (turnover 5M)
             "features_json": json.dumps(_down_feats())}
    d = H.decide("TEST", quote, position=None, cash=1e7)
    assert d["direction"] == "FLAT", f"konflik harus FLAT, dapat {d['direction']}"


def test_model_agree_kept():
    # teknikal DOWN + model DOWN → arah dipertahankan (tak FLAT)
    H = _isolate()
    import app.model as M
    M.predict_proba = lambda f: 0.20
    quote = {"ticker": "TEST", "price": 5000.0, "volume": 1_000_000.0,
             "features_json": json.dumps(_down_feats())}
    d = H.decide("TEST", quote, position=None, cash=1e7)
    assert d["direction"] == "DOWN", f"sepakat harus DOWN, dapat {d['direction']}"


def test_risk_on_dampens_weak_down():
    # RISK-ON kuat (lean +2.5): DOWN keyakinan <66 = indikator lag di pembalikan -> FLAT (Aturan 79);
    # DOWN keyakinan tinggi (>=66) tetap DOWN (tesis kuat tak dibungkam).
    H = _isolate()
    from app.data import premarket
    from app.agents import skill
    import app.model as M
    premarket.global_brief = lambda: {"score": 2.5}
    M.predict_proba = lambda f: 0.20                       # model sepakat DOWN
    quote = {"ticker": "TEST", "price": 1000.0, "volume": 5_000_000.0,
             "features_json": json.dumps(_down_feats())}
    skill.calibrated_probability = lambda d, p: 60.0       # keyakinan lemah
    d = H.decide("TEST", quote, position=None, cash=1e7)
    assert d["direction"] == "FLAT", d
    assert any("Aturan 79" in f for f in d["key_factors"]), d["key_factors"]
    skill.calibrated_probability = lambda d, p: 70.0       # keyakinan kuat
    d2 = H.decide("TEST", quote, position=None, cash=1e7)
    assert d2["direction"] == "DOWN", d2["direction"]


def test_priced_in_news_discount():
    # berita negatif SETELAH jatuh dalam (mengekor) = bobot 1/2; saat memimpin = penuh.
    ekor, fac = score_signals(_f(cum_change_3d=-9, above_sma20=False, rsi14=40), news=-3)
    pimpin, _ = score_signals(_f(cum_change_3d=-3, above_sma20=False, rsi14=40), news=-3)
    assert ekor > pimpin, f"berita mengekor harus didiskon: ekor={ekor} pimpin={pimpin}"
    assert any("mengekor" in f for f in fac), fac


if __name__ == "__main__":
    test_falling_knife_caught()
    test_volume_confirms_rebound()
    test_healthy_uptrend_unaffected()
    test_illiquid_confidence_cap()
    test_model_conflict_to_flat()
    test_model_agree_kept()
    test_priced_in_news_discount()
    test_risk_on_dampens_weak_down()
    print("OK test_heuristic: knife, volume, uptrend, illikuid-cap, konflik->FLAT, agree->arah, "
          "berita-mengekor didiskon, risk-on redam DOWN lemah.")
