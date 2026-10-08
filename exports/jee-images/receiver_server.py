#!/usr/bin/env python3
"""
Simple upload receiver for JEE image zips (GitHub Actions runner -> sandbox).
- POST /upload?name=<filename>   (header: X-Token: <TOKEN>, body = raw bytes)
- GET  /ping                     -> {"ok": true, "files": N, "bytes": M}
Files /tmp/received/ me save hoti hain (sandbox workspace se bahar, taaki
snapshot cap na chale).
"""
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8901
TOKEN = sys.argv[2] if len(sys.argv) > 2 else "changeme"
DEST = "/tmp/received"
os.makedirs(DEST, exist_ok=True)

lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log(self, code, extra=""):
        print(f"[{self.log_date_time_string()}] {self.command} {self.path} -> {code} {extra}", flush=True)

    def _send_json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "X-Token, Content-Type")
        self.send_header("Content-Length", "0")
        self.end_headers()
        self.log(204)

    def do_GET(self):
        if self.path.startswith("/ping"):
            with lock:
                files = os.listdir(DEST)
                total = sum(os.path.getsize(os.path.join(DEST, f)) for f in files)
            self._send_json(200, {"ok": True, "files": len(files), "bytes": total})
            self.log(200, f"files={len(files)}")
            return
        self._send_json(404, {"ok": False})
        self.log(404)

    def do_POST(self):
        if not self.path.startswith("/upload"):
            self._send_json(404, {"ok": False})
            self.log(404)
            return
        if self.headers.get("X-Token") != TOKEN:
            self._send_json(403, {"ok": False, "error": "bad token"})
            self.log(403)
            return
        # name query param
        from urllib.parse import urlparse, parse_qs, unquote
        name = (parse_qs(urlparse(self.path).query).get("name") or ["unnamed"])[0]
        name = unquote(os.path.basename(name))  # path traversal se bacho
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            self._send_json(400, {"ok": False, "error": "empty body"})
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
                self._send_json(400, {"ok": False, "error": f"short read {received}/{length}"})
                self.log(400, name)
                return
            os.replace(tmp, dest)
            self._send_json(200, {"ok": True, "name": name, "bytes": received})
            self.log(200, f"{name} {received}")
        except Exception as e:  # noqa: BLE001
            try:
                os.unlink(tmp)
            except OSError:
                pass
            self._send_json(500, {"ok": False, "error": str(e)})
            self.log(500, str(e))

    def log_message(self, *a):  # default logging off (humara apna hai)
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"[receiver] listening on 0.0.0.0:{PORT}, dest={DEST}", flush=True)
    server.serve_forever()
