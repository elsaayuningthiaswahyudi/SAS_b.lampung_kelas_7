#!/bin/bash
cd "$(dirname "$0")" || exit 1

PORT=8070
if lsof -i :$PORT >/dev/null 2>&1; then
  PORT=8071
fi

echo "=================================================="
echo "  SAS Bahasa Lampung Kelas 7 (Anti-Curang)"
echo "  Server berjalan di http://localhost:$PORT"
echo "  Panel Pengawas  : http://localhost:$PORT/pengawas.html"
echo "  Tekan Ctrl+C atau tutup jendela ini untuk berhenti."
echo "=================================================="

(sleep 1.2 && open "http://localhost:$PORT/index.html") &
python3 server.py "$PORT"
