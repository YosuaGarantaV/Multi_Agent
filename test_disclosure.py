"""Cek filter & parse disclosure IDX (python test_disclosure.py) — tanpa jaringan."""
from app.data import disclosure


def test_impactful():
    # filing penggerak harga → True
    assert disclosure._is_impactful("Keterbukaan Informasi terkait Aksi Korporasi - Dividen Tunai")
    assert disclosure._is_impactful("Penjelasan atas Volatilitas Transaksi")   # UMA
    assert disclosure._is_impactful("Rencana Penggabungan Usaha")               # merger
    assert disclosure._is_impactful("Keterbukaan Informasi Rencana Transaksi Material")
    # noise administratif → False
    assert not disclosure._is_impactful("Penyampaian Bukti Iklan Hasil RUPS")
    assert not disclosure._is_impactful("Laporan Harian atas Nilai Aktiva Bersih")
    assert not disclosure._is_impactful("Laporan Hasil Public Expose - Tahunan")
    print("impactful filter ok")


def test_to_utc():
    # WIB 19:00 → UTC 12:00
    assert disclosure._to_utc_iso("2026-06-26T19:15:00").startswith("2026-06-26T12:15")
    # parse gagal → tak crash (fallback ke now, string ISO)
    assert "T" in disclosure._to_utc_iso("garbage")
    print("to_utc ok")


if __name__ == "__main__":
    test_impactful()
    test_to_utc()
    print("ALL OK")
