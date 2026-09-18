#!/usr/bin/env bash
# Usage: ./scripts/check-vercel-ai.sh https://your-app.vercel.app
# Reads ONLY the public AI status endpoint — no keys are sent anywhere.
set -euo pipefail
BASE="${1:?pass the deployed URL, e.g. https://school-connect.vercel.app}"
echo "== $BASE/api/ai/status =="
curl -sS --max-time 25 "$BASE/api/ai/status" \
  | python3 -m json.tool \
  | grep -E '"configured"|"activeProvider"|"name"|"model"|"vision"|"timeoutMs"|"configuredButExcluded"|"lastSuccessProvider"|"lastError"|"order"' -A1 || true
echo
echo "== live chat probe (expect reply.source != 'fallback') =="
curl -sS --max-time 60 -X POST "$BASE/api/ai/chat" -H 'Content-Type: application/json' \
  -d '{"message":"Solve for f(3): f(x + 1/f(x)) = f(x) - f(x), 3 is in the domain and range of f. Answer in one line.","context":{"role":"student","targetExam":"JEE Main"}}' \
  | python3 -c 'import sys,json; d=json.load(sys.stdin); print("source:", d.get("source")); print("reply:", (d.get("reply") or d.get("message") or "")[:400])'
echo
echo "If source == 'fallback' -> Vercel logs me '[ai:chat] <provider> failed' line dhoondo."
