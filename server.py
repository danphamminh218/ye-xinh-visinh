#!/usr/bin/env python3
"""
YÊ XINH — Production-Ready Intelligent Quiz & Antibiotic Mastery Server
New Year 2027 (Đinh Mùi) × Little Goat × Cute Microbiology
Features: Multi-threaded HTTP/1.1, Gzip compression, Security headers, /healthz,
          Safe upload serving, Cloud PORT/HOST auto-detection.
"""
import gzip
import json
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from backend.api import handle_api
from backend.config import FRONTEND_DIR, MAX_UPLOAD_BYTES, UPLOADS_DIR
from backend.seed_all import seed_all

# Cloud platforms (Render, Railway, Fly.io, Cloud Run) inject PORT; bind 0.0.0.0 there, 127.0.0.1 locally
_DEFAULT_HOST = "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1"
HOST = os.environ.get("HOST", _DEFAULT_HOST)
PORT = int(os.environ.get("PORT", "8765"))

COMPRESSIBLE_PREFIXES = (
    "application/json",
    "text/html",
    "text/css",
    "application/javascript",
    "text/javascript",
    "image/svg+xml",
    "application/manifest+json",
)

# Register modern web MIME types explicitly (important on minimal Linux containers!)
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/manifest+json", ".json")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("image/webp", ".webp")


class YeXinhHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "YeXinh/2027"
    sys_version = ""

    def log_message(self, fmt, *args):
        sys.stdout.write(f"[YÊ XINH] {self.address_string()} - {fmt % args}\n")
        sys.stdout.flush()

    def _supports_gzip(self) -> bool:
        ae = self.headers.get("Accept-Encoding") or ""
        return "gzip" in ae.lower()

    def _send_bytes(self, status: int, body: bytes, content_type: str, cache_control: str = None, extra_headers=None, send_body: bool = True):
        use_gzip = (
            send_body
            and len(body) >= 512
            and self._supports_gzip()
            and any(content_type.startswith(p) for p in COMPRESSIBLE_PREFIXES)
        )
        out = gzip.compress(body, compresslevel=5) if use_gzip else body

        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(out)))
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")

        # Security headers
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

        if cache_control:
            self.send_header("Cache-Control", cache_control)
        else:
            self.send_header("Cache-Control", "no-store" if content_type.startswith("application/json") else "public, max-age=300")

        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        if send_body:
            self.wfile.write(out)

    def _handle(self, method: str):
        parsed = urlparse(self.path)
        req_path = unquote(parsed.path)
        is_head = (method == "HEAD")

        # 0. Cloud health check endpoint
        if req_path in ("/healthz", "/health"):
            payload = json.dumps({"ok": True, "status": "healthy", "service": "ye-xinh-2027"}).encode("utf-8")
            self._send_bytes(200, payload, "application/json; charset=utf-8", cache_control="no-store", send_body=not is_head)
            return

        # 1. API routes
        if req_path.startswith("/api/"):
            clen = int(self.headers.get("Content-Length") or 0)
            max_body = int(MAX_UPLOAD_BYTES * 1.5)  # Allow base64 overhead on 15MB uploads
            if clen > max_body:
                err = json.dumps({"ok": False, "error": "Dữ liệu gửi lên vượt quá giới hạn cho phép (15 MB)."}, ensure_ascii=False).encode("utf-8")
                self._send_bytes(413, err, "application/json; charset=utf-8", cache_control="no-store")
                return
            body = self.rfile.read(clen) if clen > 0 else b""
            hdrs = {k: v for k, v in self.headers.items()}
            hdrs.setdefault("X-Client-IP", self.client_address[0] if self.client_address else "local")
            status, payload, ctype = handle_api("GET" if is_head else method, self.path, hdrs, body)
            if isinstance(payload, bytes):
                extra = {}
                if req_path.startswith("/api/admin/backup/"):
                    fname = os.path.basename(req_path)
                    extra["Content-Disposition"] = f'attachment; filename="{fname}"'
                self._send_bytes(status, payload, ctype, cache_control="no-store", extra_headers=extra, send_body=not is_head)
            else:
                encoded = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                self._send_bytes(status, encoded, "application/json; charset=utf-8", cache_control="no-store", send_body=not is_head)
            return

        # 2. Uploaded static files (safe serving — never inline HTML/SVG execution!)
        if req_path.startswith("/uploads/"):
            rel = os.path.normpath(req_path[len("/uploads/"):]).lstrip("/")
            fpath = os.path.join(UPLOADS_DIR, rel)
            if os.path.isfile(fpath) and os.path.abspath(fpath).startswith(os.path.abspath(UPLOADS_DIR)):
                ctype = mimetypes.guess_type(fpath)[0] or "application/octet-stream"
                extra = {}
                if not ctype.startswith("image/") or ctype == "image/svg+xml":
                    extra["Content-Disposition"] = f'attachment; filename="{os.path.basename(fpath)}"'
                with open(fpath, "rb") as f:
                    self._send_bytes(200, f.read(), ctype, cache_control="private, max-age=3600", extra_headers=extra, send_body=not is_head)
                return
            self._send_bytes(404, b"Not Found", "text/plain; charset=utf-8", send_body=not is_head)
            return

        # 3. Frontend SPA & static assets
        if req_path == "/favicon.ico":
            fpath = os.path.join(FRONTEND_DIR, "assets", "icon-192.png")
            if os.path.isfile(fpath):
                with open(fpath, "rb") as f:
                    self._send_bytes(200, f.read(), "image/png", cache_control="public, max-age=604800", send_body=not is_head)
                return

        rel = "index.html" if req_path in ("/", "") else req_path.lstrip("/")
        fpath = os.path.normpath(os.path.join(FRONTEND_DIR, rel))
        if not os.path.isfile(fpath) or not os.path.abspath(fpath).startswith(os.path.abspath(FRONTEND_DIR)):
            # SPA fallback to index.html for client-side routes
            fpath = os.path.join(FRONTEND_DIR, "index.html")

        ctype = mimetypes.guess_type(fpath)[0] or "application/octet-stream"
        if fpath.endswith("manifest.json"):
            ctype = "application/manifest+json; charset=utf-8"
        elif ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"

        # Long cache for static images/icons, short cache for HTML/JS/CSS
        if req_path.startswith("/assets/"):
            cache_ctrl = "public, max-age=604800"
        elif fpath.endswith("index.html"):
            cache_ctrl = "no-cache"
        else:
            cache_ctrl = "public, max-age=300"

        with open(fpath, "rb") as f:
            self._send_bytes(200, f.read(), ctype, cache_control=cache_ctrl, send_body=not is_head)

    def do_HEAD(self):
        self._handle("HEAD")

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_PUT(self):
        self._handle("PUT")

    def do_DELETE(self):
        self._handle("DELETE")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()


def main():
    seed_all(verbose=True)
    ThreadingHTTPServer.allow_reuse_address = True
    server = ThreadingHTTPServer((HOST, PORT), YeXinhHandler)
    print(f"\n🐐✨ YÊ XINH (New Year 2027 × Little Goat × Cute Microbiology) đang chạy tại: http://{HOST}:{PORT}\n", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nĐang tắt máy chủ YÊ XINH...", flush=True)
        server.server_close()


if __name__ == "__main__":
    main()
