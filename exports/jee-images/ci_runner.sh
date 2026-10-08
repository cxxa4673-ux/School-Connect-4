#!/usr/bin/env bash
# ============================================================================
# JEE Main PYQ images — CI runner (ExamGOAL CDN -> data/jee-images-bulk branch)
# ----------------------------------------------------------------------------
# SIRF GITHUB RELEASE TAG `jee-images-*` PAR CHALTA HAI
# (npm-publish.yml build job: npm test -> pretest hook -> ye script).
# Local `npm test` par GITHUB_REF set nahi hota -> instant exit 0.
#
# Progress tracking: `data/jee-images-status` branch par STATUS markers
# push karta hai (STARTED / DOWNLOAD_DONE / PUSHED / PUSH_FAILED) — warna
# logs bahar se padhne ke liye available nahi hain.
# ============================================================================
set -euo pipefail

case "${GITHUB_REF:-}" in
  refs/tags/jee-images-*) ;;
  *) exit 0 ;;
esac

echo "[jee-images] release run: $GITHUB_REF  (repo: $GITHUB_REPOSITORY)"

SERVER="${GITHUB_SERVER_URL:-https://github.com}"
REPO_URL="${SERVER}/${GITHUB_REPOSITORY}.git"

copy_auth() {  # $1 = target repo dir (actions/checkout ka extraheader copy karo)
  while IFS=' ' read -r key value; do
    [ -n "$key" ] && git -C "$1" config "$key" "$value"
  done < <(git -C "$GITHUB_WORKSPACE" config --get-regexp '^http\..*\.extraheader$' || true)
}

push_marker() {  # $1 = status line
  local m=/tmp/jee-marker
  rm -rf "$m"
  git clone -q "$GITHUB_WORKSPACE" "$m" 2>/dev/null
  git -C "$m" remote set-url origin "$REPO_URL"
  copy_auth "$m"
  git -C "$m" config user.name "school-connect-ci"
  git -C "$m" config user.email "ci@users.noreply.github.com"
  git -C "$m" checkout -q --orphan marker
  git -C "$m" rm -rq --ignore-unmatched -- . >/dev/null 2>&1 || true
  printf '%s\n%s\n' "$1" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$m/STATUS"
  git -C "$m" add -A
  git -C "$m" commit -qm "status: $1"
  git -C "$m" push -qf origin HEAD:refs/heads/data/jee-images-status >/dev/null 2>&1 \
    || echo "[jee-images] WARN: status marker push failed"
}

push_marker "STARTED $GITHUB_REF"

# ---- phase 1: download ----
BUILD=/tmp/jee-build
python3 exports/jee-images/ci_download.py \
  --manifest exports/jee-images/manifest.csv \
  --out "$BUILD" \
  --workers 24

ZIPS_MB=$(du -sm "$BUILD/zips" | cut -f1)
push_marker "DOWNLOAD_DONE zips=${ZIPS_MB}MB"

# ---- phase 2: per-year zips -> data branch ----
PUB=/tmp/jee-pub
rm -rf "$PUB"
git clone -q "$GITHUB_WORKSPACE" "$PUB"
git -C "$PUB" remote set-url origin "$REPO_URL"
copy_auth "$PUB"
git -C "$PUB" config user.name "school-connect-ci"
git -C "$PUB" config user.email "ci@users.noreply.github.com"
git -C "$PUB" checkout -q --orphan data-jee-images
git -C "$PUB" rm -rq --ignore-unmatched -- . >/dev/null 2>&1 || true
cp -r "$BUILD/zips" "$PUB/"
cp "$BUILD/SUMMARY.json" "$PUB/"
git -C "$PUB" add -A
git -C "$PUB" commit -qm "JEE Main PYQ images — per-year zips (ExamGOAL CDN, 2002-2025)"
if git -C "$PUB" push -qf origin HEAD:refs/heads/data/jee-images-bulk; then
  push_marker "PUSHED data/jee-images-bulk zips=${ZIPS_MB}MB"
  echo "[jee-images] DONE — pushed to data/jee-images-bulk"
else
  push_marker "PUSH_FAILED (GITHUB_TOKEN write permission?)"
  echo "[jee-images] PUSH FAILED"
  exit 1
fi
