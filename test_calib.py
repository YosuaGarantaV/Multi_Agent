"""Cek kalibrasi probability ke data nyata (python test_calib.py)."""
from app.agents import skill


def _fake(direction, n, win_rate):
    wins = int(n * win_rate)
    return [{"direction": direction, "probability": 75,
             "outcome": "win" if i < wins else "loss"} for i in range(n)]


def test_calibration(monkeypatch=None):
    # < 8 sampel → pakai formula apa adanya
    skill.repo.resolved_predictions = lambda *_: _fake("UP", 3, 0.9)
    assert skill.calibrated_probability("UP", 80) == 80.0

    # banyak data & menang cuma 30% → keyakinan 80% ditarik TURUN mendekati realisasi
    skill.repo.resolved_predictions = lambda *_: _fake("UP", 80, 0.30)
    out = skill.calibrated_probability("UP", 80)
    assert out < 55, out  # tak boleh tetap overconfident 80%

    # FLAT → tetap apa adanya
    assert skill.calibrated_probability("FLAT", 50) == 50.0
    print("ok")


if __name__ == "__main__":
    test_calibration()
