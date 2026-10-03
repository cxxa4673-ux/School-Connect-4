#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# npm run preview — preview server jo khud ko sambhalta hai (self-healing).
#
# KYUN ZAROORI HAI (aur `npm run dev` akela kyun kaafi nahi):
#
#   1. Is sandbox me `node_modules` sessions ke beech nahi bachta. Bare
#      `tsx server.ts` phir `sh: 1: tsx: not found` देकर marr jata hai aur
#      preview link toota hua dikhta hai.
#   2. Agar server kabhi crash kare (port clash, env issue, OOM) to preview
#      chup-chaap dead reh jata hai jab tak koi dekhe.
#
# Ye wrapper:
#   • deps sirf tab install karta hai jab wo genuinely missing/stale hon,
#   • dev server start karta hai,
#   • usko supervise karta hai — crash hone par khud wapas le aata hai,
#   • aur crash-loop se bachne ke liye 5 fast failures par saaf-saaf ruk jata hai.
#
# Output stdout par hi rehta hai, taaki platform ka preview log kaam ka rahe.
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

PORT="${PORT:-3000}"
HEALTH="http://127.0.0.1:${PORT}/api/health"
LOCK="node_modules/.package-lock.json"

say() { printf '[preview %s] %s\n' "$(date +%H:%M:%S)" "$*"; }

# ── Guard: pehle se koi instance chal raha hai? ──────────────────────────────
# (Double-start se port clash hota hai, jisse preview ulTa toot jata hai.)
if curl -sf -m 2 "$HEALTH" >/dev/null 2>&1; then
  say "port ${PORT} already serving this app — second copy start nahi kar raha."
  exit 0
fi

# ── Dependencies ────────────────────────────────────────────────────────────
# `tsx` dev server ka entry point hai; wo devDependencies se aata hai. Agar
# package-lock.json node_modules se naya hai, to tree stale hai — refresh karo.
ensure_deps() {
  if [ -x node_modules/.bin/tsx ] && { [ ! -f "$LOCK" ] || [ ! package-lock.json -nt "$LOCK" ]; }; then
    return 0
  fi
  say "dependencies missing/stale — npm install (typically 15-20s, session me ek hi baar)…"
  npm install --no-audit --no-fund || return 1
  [ -x node_modules/.bin/tsx ] || { say "npm install ke baad bhi tsx missing hai — abort."; return 1; }
  return 0
}

ensure_deps || { say "dependencies prepare nahi ho payin — abort."; exit 1; }

# ── Supervisor loop ─────────────────────────────────────────────────────────
fails=0
while :; do
  started=$(date +%s)
  say "npm run dev start kar raha hoon (port ${PORT})…"
  npm run dev
  code=$?
  ran=$(( $(date +%s) - started ))

  # Sirf turant marna crash-loop hai; der tak chalne ke baad marna normal
  # restart hai (naya dependency, manual kill, etc.).
  if [ "$ran" -lt 10 ]; then fails=$((fails + 1)); else fails=0; fi
  if [ "$fails" -ge 5 ]; then
    say "server ${fails}x 10s ke andar exit hua (last exit ${code}) — crash-loop rok raha hoon."
    exit "$code"
  fi

  say "server exit hua (code ${code}, ${ran}s chala) — 3s me restart…"
  # Marne wale process ko port chhodne me ek pal lagta hai.
  sleep 3
  ensure_deps || exit 1
done
