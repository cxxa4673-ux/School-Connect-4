#!/usr/bin/env bash
# Run on a GitHub runner after checking out the current branch head.
set -eu
BANK=${1:?bank required}
case "$BANK" in
  jee-advanced-pyq|bitsat-pyq|mht-cet-pyq|kcet-pyq|ap-eapcet-pyq|tg-eapcet-pyq|gujcet-pyq|comedk-pyq|viteee-pyq) ;;
  *) echo 'Invalid bank' >&2; exit 1 ;;
esac
path="data/question-banks/$BANK/$BANK.json"
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
for batch in 1 2 3; do
  remaining=$(python3 - "$path" <<'PY'
import json,re,sys
with open(sys.argv[1],encoding='utf-8') as f: data=json.load(f)
print(len(set(re.findall(r'https://(?:app-content|imagex|neetcare-image|gateclass(?:\.static)?)\.cdn\.examgoal\.net/[^\s)"<>\\]+',json.dumps(data['questions'],ensure_ascii=False)))))
PY
  )
  echo "$BANK: $remaining unique CDN URLs remaining"
  if [ "$remaining" -eq 0 ]; then break; fi
  python3 scripts/localize-pyq-images.py "$path" --limit 100 --attempts 150 --workers 20
  node scripts/check-question-assets.mjs
  git add "$path" "public/question-assets/$BANK"
  if git diff --cached --quiet; then echo 'No progress' >&2; exit 1; fi
  git commit -m "chore(pyq): archive $BANK images"
  git push origin HEAD:refs/heads/arena/061e3dfc-school-connect-4
done
