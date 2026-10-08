#!/usr/bin/env python3
"""
JEE Images — Browser-powered downloader server
==============================================
Ye sandbox me chalta hai. User iska public URL kholta hai, uska BROWSER
ExamGOAL CDN se images download karke yahan POST kar deta hai.

Endpoints:
  GET  /                     -> downloader HTML page
  GET  /fflate.js            -> client-side zip library (fflate bundle)
  GET  /worklist             -> JSON: year-wise kaam (manifest.csv se banta hai)
  GET  /list                 -> ab tak kya receive ho chuka hai
  GET  /ping                 -> health
  POST /upload?name=<fname>  -> (X-Token header) file save -> /tmp/received/
"""
import csv
import json
import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs, unquote

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8901
TOKEN = sys.argv[2] if len(sys.argv) > 2 else "changeme"
DEST = "/tmp/received"
MANIFEST = "/home/user/School-Connect-4/exports/jee-images/manifest.csv"
FFLATE = "/tmp/fflate.iife.js"
os.makedirs(DEST, exist_ok=True)

lock = threading.Lock()

CLAIMS = {}  # year -> timestamp (multi-tab protection)

# ---- worklist banao (ek baar, startup par) ----
WORKLIST = []
if os.path.exists(MANIFEST):
    years = {}
    with open(MANIFEST, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            y = row["year"]
            years.setdefault(y, []).append({"f": row["file"], "u": row["url"]})
    WORKLIST = [{"year": int(y), "files": files} for y, files in
                sorted(years.items(), key=lambda kv: int(kv[0]))]


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log(self, code, extra=""):
        print(f"[{self.log_date_time_string()}] {self.command} {self.path[:60]} -> {code} {extra}", flush=True)

    def _send(self, code, body, ctype="application/json"):
        if isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _file(self, path, ctype):
        try:
            with open(path, "rb") as fh:
                body = fh.read()
            self._send(200, body, ctype)
            self.log(200, f"({len(body)}b)")
        except OSError:
            self._send(404, {"ok": False, "error": "not found"})
            self.log(404)

    def do_GET(self):
        p = urlparse(self.path).path
        if p == "/" or p == "/index.html":
            self._file(os.path.join(os.path.dirname(os.path.abspath(__file__)), "downloader.html"),
                       "text/html; charset=utf-8")
        elif p == "/fflate.js":
            self._file(FFLATE, "application/javascript")
        elif p == "/worklist":
            self._send(200, json.dumps(WORKLIST).encode())
            self.log(200, f"years={len(WORKLIST)}")
        elif p == "/list":
            with lock:
                files = sorted(os.listdir(DEST))
                sizes = {f: os.path.getsize(os.path.join(DEST, f)) for f in files}
            self._send(200, json.dumps({"files": sizes}).encode())
            self.log(200, f"files={len(files)}")
        elif p == "/claim":
            # ek saal ek hi tab download kare (multi-tab safety), TTL 15 min
            q = parse_qs(urlparse(self.path).query)
            year = (q.get("year") or [""])[0]
            now = time.time()
            with lock:
                last = CLAIMS.get(year, 0)
                if now - last > 900:
                    CLAIMS[year] = now
                    ok = True
                else:
                    ok = False
            self._send(200, json.dumps({"ok": ok}))
            self.log(200, f"year={year} claim={'yes' if ok else 'no'}")
        elif p == "/ping":
            self._send(200, json.dumps({"ok": True}))
        else:
            self._send(404, {"ok": False})
            self.log(404)

    def do_POST(self):
        p = urlparse(self.path).path
        if p == "/heartbeat":
            if self.headers.get("X-Token") != TOKEN:
                self._send(403, {"ok": False})
                self.log(403)
                return
            length = int(self.headers.get("Content-Length") or 0)
            try:
                import json as _json
                body = _json.loads(self.rfile.read(length) or b"{}")
                print(f"[HB] {body}", flush=True)
                self._send(200, json.dumps({"ok": True}))
                self.log(200, "hb")
            except Exception as e:  # noqa: BLE001
                self._send(400, json.dumps({"ok": False, "error": str(e)}))
            return
        if not self.path.startswith("/upload"):
            self._send(404, {"ok": False})
            self.log(404)
            return
        if self.headers.get("X-Token") != TOKEN:
            self._send(403, {"ok": False, "error": "bad token"})
            self.log(403)
            return
        name = (parse_qs(urlparse(self.path).query).get("name") or ["unnamed"])[0]
        name = unquote(os.path.basename(name))
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            self._send(400, json.dumps({"ok": False, "error": "empty"}))
            self.log(400)
            return
        dest = os.path.join(DEST, name)
        tmp = dest + ".part"
        received = 0
        try:
            with open(tmp, "wb") as fh:
                remaining = length
                while remaining > 0:
                    chunk = self.rfile.read(min(1024 * 1024, remaining))
                    if not chunk:
                        break
                    fh.write(chunk)
                    remaining -= len(chunk)
                    received += len(chunk)
            if received != length:
                os.unlink(tmp)
                self._send(400, json.dumps({"ok": False, "error": f"short {received}/{length}"}))
                self.log(400, name)
                return
            os.replace(tmp, dest)
            self._send(200, {"ok": True, "name": name, "bytes": received})
            self.log(200, f"{name} {received}")
        except Exception as e:  # noqa: BLE001
            try:
                os.unlink(tmp)
            except OSError:
                pass
            self._send(500, {"ok": False, "error": str(e)})
            self.log(500, str(e))

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"[app] listening 0.0.0.0:{PORT} | years={len(WORKLIST)} | dest={DEST}", flush=True)
    server.serve_forever()
