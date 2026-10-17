#!/usr/bin/env python3
"""
worklist_v2: har image ka EXACT context nikalta hai:
  - location: question / option-a..d / solution
  - line: us field me image kis line par thi (1-based)
  - before / after: image ke aage-peeche ka text (80 chars)
  - option_text: agar option ki image thi to option ka pura text
Output: worklist_v2.json  (year -> {meta…, files: […]})
"""
import json
import re
from pathlib import Path

SRC = Path("/home/user/School-Connect-4/data/question-banks/jee-main-pyq-examgoal")
OUT = Path("/home/user/School-Connect-4/exports/jee-images/worklist_v2.json")
IMG_RE = re.compile(r"!\[[^\]]*\]\((https?://[^)\s]+)\)")
LETTERS = "abcd"

def shift_slug(shift, year):
    s = re.sub(r"\([^)]*\)", " ", str(shift or ""))
    s = s.replace(str(year), " ")
    for p in ("JEE Main", "AIEEE", "JEE"):
        if s.upper().startswith(p.upper()):
            s = s[len(p):]
            break
    s = re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-").lower()
    return s or re.sub(r"[^A-Za-z0-9]+", "-", str(shift or "paper")).strip("-").lower()

def ctx(text, pos, n=80):
    before = text[max(0, pos - n):pos].replace("\n", " ⏎ ")
    after = text[pos:pos + n].replace("\n", " ⏎ ")
    return before.strip(), after.strip()

def url_ext(u):
    p = u.split("?")[0].lower()
    for e in (".png", ".jpg", ".jpeg", ".svg", ".gif", ".webp"):
        if p.endswith(e):
            return e.lstrip(".")
    return "png"

def field_entries(text, loc, qid, counters, out, meta):
    if not isinstance(text, str):
        return
    lines = text.split("\n")
    pos = 0
    for li, line in enumerate(lines, 1):
        for m in IMG_RE.finditer(line):
            u = m.group(1)
            key = (loc, u)
            counters[key] = counters.get(key, 0) + 1
            n = counters[key]
            before = text[max(0, pos + m.start() - 80):pos + m.start()].replace("\n", " ⏎ ").strip()
            after = text[pos + m.end():pos + m.end() + 80].replace("\n", " ⏎ ").strip()
            out.append({
                "f": f"{meta['year']}/{meta['slug']}/{qid}/{loc}-{n}.{url_ext(u)}",
                "u": u,
                "loc": loc,
                "line": li,
                "before": before,
                "after": after,
                **meta,
            })
        pos += len(line) + 1

years = {}
total = 0
for fname, subject in [("physics.json", "Physics"), ("chemistry.json", "Chemistry"), ("mathematics.json", "Mathematics")]:
    data = json.load(open(SRC / fname))
    for q in (data["questions"] if isinstance(data, dict) else data):
        qid = q.get("id", "?")
        year = q.get("year", 0)
        shift = str(q.get("shiftOrSet") or "paper")
        meta = {"year": year, "shift": shift, "slug": shift_slug(shift, year),
                "subject": subject, "chapter": q.get("chapter") or "",
                "qid": qid}
        y = years.setdefault(str(year), {"year": year, "files": []})
        counters = {}
        # question text
        field_entries(q.get("questionText"), "question", qid, counters, y["files"], meta)
        # options
        for i, opt in enumerate(q.get("options") or []):
            field_entries(opt, f"option-{LETTERS[i]}" if i < 4 else f"option-{i+1}",
                          qid, counters, y["files"], meta)
            # option ka pura text bhi note karo (image wali options ke liye)
            if isinstance(opt, str) and IMG_RE.search(opt):
                for e in y["files"]:
                    pass  # (text neeche alag se add hota hai)
        # solution
        field_entries(q.get("explanation"), "solution", qid, counters, y["files"], meta)

# option text add karo (jo options me image hai unka original text)
opt_text = {}
for fname in ["physics.json", "chemistry.json", "mathematics.json"]:
    data = json.load(open(SRC / fname))
    for q in (data["questions"] if isinstance(data, dict) else data):
        for i, opt in enumerate(q.get("options") or []):
            if isinstance(opt, str) and IMG_RE.search(opt):
                loc = f"option-{LETTERS[i]}" if i < 4 else f"option-{i+1}"
                opt_text[(q["id"], loc)] = opt[:300]

for y in years.values():
    for e in y["files"]:
        if e["loc"].startswith("option-"):
            e["option_full_text"] = opt_text.get((e["qid"], e["loc"]), "")

wl = [years[k] for k in sorted(years, key=int)]
for y in wl:
    y["unique"] = len({e["u"] for e in y["files"]})
    total += y["unique"]

OUT.write_text(json.dumps(wl, ensure_ascii=False), encoding="utf-8")
print(f"worklist_v2.json: {len(wl)} years, {sum(len(y['files']) for y in wl)} refs, {total} unique, {OUT.stat().st_size:,} bytes")
# sample
e = wl[-1]["files"][0]
print("SAMPLE:", json.dumps(e, ensure_ascii=False, indent=1)[:600])
