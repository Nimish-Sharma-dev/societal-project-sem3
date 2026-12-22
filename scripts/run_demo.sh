#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PYTHON_EXE="$REPO_ROOT/backend/.venv/bin/python"
if [[ ! -x "$PYTHON_EXE" ]]; then
  PYTHON_EXE="python3"
fi

PORT="${PORT:-8443}"
if [[ "${1:-}" == "--offline" ]]; then
  export LOCAL_FILES_ONLY=1
  export HF_HUB_OFFLINE=1
  export TRANSFORMERS_OFFLINE=1
fi

if [[ ! -f "$REPO_ROOT/certs/cert.pem" ]]; then
  "$PYTHON_EXE" "$REPO_ROOT/scripts/generate_cert.py"
fi

(cd "$REPO_ROOT/frontend" && npm run build)
export PORT HOST=0.0.0.0
echo "Starting Pepper's Ghost Physics Lab on https://localhost:$PORT"
cd "$REPO_ROOT/backend"
exec "$PYTHON_EXE" -m app.main
