#!/usr/bin/env bash
# ============================================================================
# JEE Main PYQ images — CI runner (ExamGOAL CDN -> data/jee-images-bulk branch)
# ----------------------------------------------------------------------------
# YE SCRIPT SIRF GITHUB RELEASE TAG `jee-images-*` PAR CHALTA HAI
# (npm-publish.yml build job ka `npm test` -> pretest hook isi ko chilata hai).
# Local `npm test` par GITHUB_REF set nahi hota -> instant exit 0.
# ============================================================================
set -euo pipefail

case "${GITHUB_REF:-}" in
  refs/tags/jee-images-*) ;;
  *) exit 0 ;;
esac

echo "[jee-images] release run: $GITHUB_REF  (repo: $GITHUB_REPOSITORY)"
BUILD=/tmp/jee-build
python3 exports/jee-images/ci_download.py \
  --manifest exports/jee-images/manifest.csv \
  --out "$BUILD" \
  --workers 16

# ---- per-year zips ko data branch pe push karo (workspace untouched) ----
PUB=/tmp/jee-pub
rm -rf "$PUB"
git clone -q "$GITHUB_WORKSPACE" "$PUB"
cd "$PUB"
git remote set-url origin "${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}.git"

# actions/checkout apne git config me auth extraheader chhodta hai — copy karo
while IFS=' ' read -r key value; do
  [ -n "$key" ] && git config "$key" "$value"
done < <(git -C "$GITHUB_WORKSPACE" config --get-regexp '^http\..*\.extraheader$' || true)

git config user.name "school-connect-ci"
git config user.email "ci@users.noreply.github.com"
git checkout -q --orphan data-jee-images
git rm -rq --ignore-unmatched -- . || true
cp -r "$BUILD/zips" .
cp "$BUILD/SUMMARY.json" .
git add -A
git commit -qm "JEE Main PYQ images — per-year zips (ExamGOAL CDN, 2002-2025)"
git push -qf origin HEAD:refs/heads/data/jee-images-bulk
echo "[jee-images] DONE — pushed to data/jee-images-bulk"
