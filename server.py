#!/usr/bin/env python3
"""
Local HTTP & JSON API server for SAS Bahasa Lampung Kelas 7.
Serves static files and persists exam config & student submissions (with camera snapshots)
so multiple student devices on the same Wi-Fi/LAN can submit to the Teacher Dashboard.
"""
import hashlib
import http.server
import json
import os
import socketserver
import threading
import urllib.request

PROCTOR_PIN_HASH = "7ecd877ee832f0dd6af73c1b9066cf494b2e3aec33bdaeaee040f7570d5d5039"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)

SUBMISSIONS_FILE = os.path.join(DATA_DIR, "submissions.json")
CONFIG_FILE = os.path.join(DATA_DIR, "config.json")
LOCK = threading.Lock()

DEFAULT_CONFIG = {
    "accessCode": "SASLAMPUNG7",
    "durationMinutes": 90,
    "showScoreToStudent": True,
    "spreadsheetUrl": "https://script.google.com/macros/s/AKfycbxq9ZqqpW9A6xwsRVtn3IPJwV5iXpGMeHkO-L87ikAVnxJ8uZz4TfzyKecdaKUmv50L/exec",
}


def read_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def write_json(path, data):
    tmp_path = f"{path}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, path)


def forward_to_spreadsheet_async(spreadsheet_url, record):
    if not spreadsheet_url or not spreadsheet_url.startswith(("http://", "https://")):
        return

    payload = dict(record)
    payload["snapshots"] = [
        {"time": s.get("time"), "tag": s.get("tag")}
        for s in (record.get("snapshots") or [])
        if isinstance(s, dict)
    ]

    def _send():
        try:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            req = urllib.request.Request(
                spreadsheet_url,
                data=body,
                headers={"Content-Type": "text/plain;charset=utf-8"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                resp.read()
        except Exception:
            pass

    threading.Thread(target=_send, daemon=True).start()


class ExamRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def _send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        if self.path.split("?")[0] == "/api/config":
            with LOCK:
                cfg = read_json(CONFIG_FILE, DEFAULT_CONFIG.copy())
            return self._send_json(cfg)
        if self.path.split("?")[0] == "/api/submissions":
            with LOCK:
                subs = read_json(SUBMISSIONS_FILE, [])
            return self._send_json(subs)
        return super().do_GET()

    def do_POST(self):
        if self.path.split("?")[0] == "/api/verify-pin":
            try:
                data = self._read_body()
                pin = str(data.get("pin", "")).strip().upper().encode("utf-8")
                valid = hashlib.sha256(pin).hexdigest() == PROCTOR_PIN_HASH
                return self._send_json({"valid": valid})
            except Exception as exc:
                return self._send_json({"valid": False, "error": str(exc)}, status=400)

        if self.path.split("?")[0] == "/api/config":
            try:
                data = self._read_body()
                with LOCK:
                    cfg = read_json(CONFIG_FILE, DEFAULT_CONFIG.copy())
                    cfg.update({
                        "accessCode": str(data.get("accessCode", cfg["accessCode"])).strip().upper(),
                        "durationMinutes": int(data.get("durationMinutes", cfg["durationMinutes"])),
                        "showScoreToStudent": bool(data.get("showScoreToStudent", cfg["showScoreToStudent"])),
                        "spreadsheetUrl": str(data.get("spreadsheetUrl", cfg.get("spreadsheetUrl", ""))).strip(),
                    })
                    write_json(CONFIG_FILE, cfg)
                return self._send_json(cfg)
            except Exception as exc:
                return self._send_json({"error": str(exc)}, status=400)

        if self.path.split("?")[0] == "/api/submissions":
            try:
                record = self._read_body()
                with LOCK:
                    subs = read_json(SUBMISSIONS_FILE, [])
                    subs = [s for s in subs if s.get("id") != record.get("id")]
                    subs.insert(0, record)
                    write_json(SUBMISSIONS_FILE, subs)
                    cfg = read_json(CONFIG_FILE, DEFAULT_CONFIG.copy())
                    sheet_url = str(cfg.get("spreadsheetUrl", "")).strip()
                if sheet_url:
                    forward_to_spreadsheet_async(sheet_url, record)
                return self._send_json({"ok": True, "id": record.get("id")}, status=201)
            except Exception as exc:
                return self._send_json({"error": str(exc)}, status=400)

        return self._send_json({"error": "Not found"}, status=404)

    def do_DELETE(self):
        if self.path.split("?")[0] == "/api/submissions":
            with LOCK:
                write_json(SUBMISSIONS_FILE, [])
            return self._send_json({"ok": True})
        return self._send_json({"error": "Not found"}, status=404)


def run(port=8070):
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("0.0.0.0", port), ExamRequestHandler) as httpd:
        print(f"SAS Bahasa Lampung Kelas 7 berjalan di http://localhost:{port}")
        print(f"Panel Pengawas: http://localhost:{port}/pengawas.html")
        httpd.serve_forever()


if __name__ == "__main__":
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8070
    run(port)
