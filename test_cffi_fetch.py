"""Cek isolasi subprocess curl_cffi (app.data.cffi_fetch): crash/timeout anak → induk selamat
(return None), bukan ikut mati. Lihat memory saham-idx (crash native exit 1073807364)."""
import subprocess
from types import SimpleNamespace

from app.data import cffi_fetch


def test_success_returns_body():
    cffi_fetch.subprocess.run = lambda *a, **k: SimpleNamespace(returncode=0, stdout='{"data":[1,2]}')
    assert cffi_fetch.safe_get("http://x", {}) == '{"data":[1,2]}'


def test_native_crash_returns_none():
    # segfault anak = returncode negatif (mis. -11) atau kode besar Windows → induk TIDAK mati
    cffi_fetch.subprocess.run = lambda *a, **k: SimpleNamespace(returncode=-11, stdout="")
    assert cffi_fetch.safe_get("http://x", {}) is None
    cffi_fetch.subprocess.run = lambda *a, **k: SimpleNamespace(returncode=1073807364, stdout="")
    assert cffi_fetch.safe_get("http://x", {}) is None


def test_non200_returns_none():
    cffi_fetch.subprocess.run = lambda *a, **k: SimpleNamespace(returncode=2, stdout="")
    assert cffi_fetch.safe_get("http://x", {}) is None


def test_timeout_returns_none():
    def boom(*a, **k):
        raise subprocess.TimeoutExpired(cmd="x", timeout=1)
    cffi_fetch.subprocess.run = boom
    assert cffi_fetch.safe_get("http://x", {}) is None


if __name__ == "__main__":
    for fn in [test_success_returns_body, test_native_crash_returns_none,
               test_non200_returns_none, test_timeout_returns_none]:
        fn()
        print("OK", fn.__name__)
    print("OK test_cffi_fetch: crash/timeout/non-200 anak → induk selamat (None).")
