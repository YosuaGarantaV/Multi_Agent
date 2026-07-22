"""Viewer READ-ONLY: tampilkan dashboard LIVE dari server produksi tanpa menjalankan
engine lokal (tanpa scheduler, tanpa DB lokal, tanpa duplikasi prediksi).

Cara kerja: proxy tipis localhost -> server live. Login sekali (dapat cookie sesi),
lalu teruskan setiap GET dari browser ke server live memakai sesi itu. Request pengubah
state (POST/PUT/DELETE) ditolak 403 -> benar-benar read-only.

Jalankan:  python viewer.py      lalu buka http://localhost:8800
Password : dari env VIEWER_PASS, atau AUTH_PASSWORD di .env, atau ditanya sekali.
"""
from __future__ import annotations

import os
import sys
from getpass import getpass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import requests

UPSTREAM = os.getenv("VIEWER_UPSTREAM", "https://your-server.example").rstrip("/")
USER = os.getenv("VIEWER_USER", "yosua")
PORT = int(os.getenv("VIEWER_PORT", "8800"))

# Header yang HARUS dibuang saat meneruskan respons ke browser: requests sudah men-dekompresi
# body (content-encoding jadi salah), content-length dihitung ulang, sisanya hop-by-hop / TLS.
_DROP = {"content-encoding", "content-length", "transfer-encoding", "connection",
         "keep-alive", "set-cookie", "strict-transport-security"}

_session = requests.Session()


def _password() -> str:
    if os.getenv("VIEWER_PASS"):
        return os.environ["VIEWER_PASS"]
    try:  # baca AUTH_PASSWORD dari .env lokal kalau ada
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"),
                  encoding="utf-8") as f:
            for line in f:
                if line.startswith("AUTH_PASSWORD="):
                    return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return getpass(f"Password untuk {USER}@{UPSTREAM}: ")


def _login() -> None:
    """Login ke server live; simpan cookie sesi di _session. Keluar kalau gagal."""
    r = _session.post(f"{UPSTREAM}/login", data={"username": USER, "password": _password()},
                      allow_redirects=False, timeout=20)
    if r.status_code == 303:
        print(f"[viewer] login OK sebagai {USER}")
        return
    if r.status_code == 429:
        sys.exit("[viewer] terkunci sementara (terlalu banyak gagal). Coba lagi nanti.")
    sys.exit(f"[viewer] login GAGAL (HTTP {r.status_code}). Cek password/URL.")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _relay(self, method: str) -> None:
        if method not in ("GET", "HEAD"):     # read-only: tolak pengubah state
            self.send_error(403, "viewer read-only")
            return
        url = UPSTREAM + self.path
        try:
            up = _session.request(method, url, allow_redirects=False, timeout=30)
            loc = up.headers.get("location", "")
            # sesi kadaluarsa (401, atau redirect ke /login) -> login ulang sekali lalu retry
            if self.path != "/login" and (up.status_code == 401
                                          or (up.status_code == 303 and "/login" in loc)):
                _login()
                up = _session.request(method, url, allow_redirects=False, timeout=30)
        except requests.RequestException as e:
            self.send_error(502, f"upstream error: {e}")
            return
        body = up.content
        self.send_response(up.status_code)
        for k, v in up.headers.items():
            if k.lower() not in _DROP:
                self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if method == "GET":
            self.wfile.write(body)

    def do_GET(self):    self._relay("GET")
    def do_HEAD(self):   self._relay("HEAD")
    def do_POST(self):   self._relay("POST")
    def do_PUT(self):    self._relay("PUT")
    def do_DELETE(self): self._relay("DELETE")

    def log_message(self, *a):    # senyapkan log per-request bawaan
        pass


def main() -> None:
    _login()
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"[viewer] LIVE dari {UPSTREAM}  ->  http://localhost:{PORT}   (Ctrl+C untuk berhenti)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n[viewer] berhenti.")


if __name__ == "__main__":
    main()
