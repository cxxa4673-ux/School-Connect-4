#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
JEE Main PYQ image downloader (School-Connect / ExamGOAL bank)
==============================================================
Kya karta hai:
  1. Teen question-bank files kholta hai (physics / chemistry / mathematics).
  2. Har question me image markup dhoondta hai:  ![fig](https://…cdn.examgoal.net/…)
  3. Har image ko tag karta hai ki wo KAHAAN thi:
       question-<n>.png   -> sawal (question text) ki image
       option-a-<n>.png   -> option A ki image (b/c/d isi tarah)
       solution-<n>.png   -> answer / explanation (solution) ki image
       other-<field>.png  -> koi aur field me mila ho (expected: nahi milna chahiye)
  4. Sab download karke is structure me rakhta hai:
       <out>/<year>/<shift>/<question-id>/<location>.<ext>

Usage (Python 3.8+, koi pip install nahi chahiye):
  # sirf list dekhni hai (kuch download nahi):
  python download_jee_images.py --banks /path/to/jee-main-pyq-examgoal --manifest-only

  # full download:
  python download_jee_images.py --banks /path/to/jee-main-pyq-examgoal

  # banks GitHub se lena ho (private repo - 'gh' CLI logged in hona chahiye):
  python download_jee_images.py --from-github cxxa4673-ux/School-Connect-4

  # filters:
  python download_jee_images.py --banks ... --years 2024,2025 --subjects physics
  python download_jee_images.py --banks ... --limit 50        # test run

Resume-safe hai: beech me band ho jaye to wahi command dobara chalao,
jo files already download ho chuki hain wo skip ho jayengi.
"""
import argparse
import csv
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BANK_FILES = {
    "physics.json": "Physics",
    "chemistry.json": "Chemistry",
    "mathematics.json": "Mathematics",
}
GITHUB_REPO_PATH = "data/question-banks/jee-main-pyq-examgoal"

IMG_RE = re.compile(r"!\[[^\]]*\]\((https?://[^)\s]+)\)")
OPTION_LETTERS = "ABCDEFGH"

HEADERS = {
    "User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                   "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"),
    "Accept": "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.9,*/*;q=0.8",
    "Referer": "https://www.examgoal.net/",
}


def shift_slug(shift: str, year) -> str:
    """'JEE Main 2025 (Online) 23rd January Morning Shift' -> '23rd-january-morning-shift'"""
    s = str(shift or "").strip()
    s = re.sub(r"\([^)]*\)", " ", s)          # (Online) hata do
    s = s.replace(str(year), " ")              # year hata do (parent folder me hai)
    for prefix in ("JEE Main", "AIEEE", "JEE"):
        if s.upper().startswith(prefix.upper()):
            s = s[len(prefix):]
            break
    s = re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-").lower()
    if not s:  # e.g. 'AIEEE 2009' -> sab kuch hat gaya
        s = re.sub(r"[^A-Za-z0-9]+", "-", str(shift or "paper")).strip("-").lower()
    return s


def url_ext(url: str) -> str:
    from urllib.parse import urlparse
    path = urlparse(url).path.lower()
    for ext in (".png", ".jpg", ".jpeg", ".svg", ".gif", ".webp", ".bmp"):
        if path.endswith(ext):
            return ext.lstrip(".")
    return "png"


def load_banks(banks_dir: Path):
    for fname, subject in BANK_FILES.items():
        fpath = banks_dir / fname
        if not fpath.exists():
            continue
        with open(fpath, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        questions = data.get("questions") if isinstance(data, dict) else data
        yield fname, subject, questions


def fetch_banks_from_github(repo: str, cache_dir: Path) -> Path:
    """Private repo ho to 'gh api' se 3 bank files download karo."""
    cache_dir.mkdir(parents=True, exist_ok=True)
    for fname in BANK_FILES:
        dest = cache_dir / fname
        if dest.exists() and dest.stat().st_size > 1000:
            continue
        print(f"[github] {repo}/{GITHUB_REPO_PATH}/{fname} …")
        # gh api files endpoint -> base64 content
        out = subprocess.run(
            ["gh", "api", f"repos/{repo}/contents/{GITHUB_REPO_PATH}/{fname}",
             "--jq", ".content"],
            capture_output=True, text=True,
        )
        if out.returncode != 0:
            sys.exit(f"[error] gh api fail: {out.stderr.strip()}")
        import base64
        dest.write_bytes(base64.b64decode("".join(out.stdout.split())))
        print(f"        -> {dest} ({dest.stat().st_size // 1024} KB)")
    return cache_dir


def build_manifest(banks_dir: Path, years_filter=None, subjects_filter=None):
    """Har image reference ka record: year, shift, question-id, location (kahan ki image hai)."""
    entries = []
    questions_with_images = 0
    total_questions = 0

    for fname, subject, questions in load_banks(banks_dir):
        if subjects_filter and subject.lower() not in subjects_filter:
            continue
        for q in questions:
            total_questions += 1
            if years_filter and q.get("year") not in years_filter:
                continue
            qid = q.get("id", "unknown-id")
            year = q.get("year", 0)
            shift = str(q.get("shiftOrSet") or "paper")
            chapter = str(q.get("chapter") or "")
            sslug = shift_slug(shift, year)
            counters = {}
            found_here = 0

            def add(text, loc):
                nonlocal found_here
                if not isinstance(text, str):
                    return
                for m in IMG_RE.finditer(text):
                    url = m.group(1)
                    key = (loc, url)
                    counters[key] = counters.get(key, 0) + 1
                    n = counters[key]
                    entries.append({
                        "url": url,
                        "subject": subject,
                        "year": year,
                        "shift": shift,
                        "chapter": chapter,
                        "question_id": qid,
                        "location": loc,
                        "file": f"{year}/{sslug}/{qid}/{loc}-{n}.{url_ext(url)}",
                    })
                    found_here += 1

            # ---- location tagging: yahi 3 hi ummeed me hain, par "other" bhi scan karo ----
            add(q.get("questionText"), "question")
            opts = q.get("options") or []
            for i, opt in enumerate(opts):
                add(opt, f"option-{OPTION_LETTERS[i].lower()}" if i < len(OPTION_LETTERS) else f"option-{i}")
            add(q.get("explanation"), "solution")

            handled = {"questionText", "options", "explanation"}
            for key, val in q.items():
                if key in handled:
                    continue
                vals = val if isinstance(val, list) else [val]
                for v in vals:
                    if isinstance(v, str):
                        add(v, f"other-{key}")

            if found_here:
                questions_with_images += 1

    entries.sort(key=lambda e: (e["year"], e["shift"], e["question_id"],
                                e["location"], e["file"]))
    return entries, total_questions, questions_with_images


def looks_like_image(data: bytes) -> bool:
    if not data or len(data) < 8:
        return False
    if data.startswith(b"\x89PNG"):
        return True
    if data.startswith(b"\xff\xd8"):          # jpeg
        return True
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return True
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    if data.lstrip()[:100].startswith(b"<"):  # svg / xml
        return True
    return False


def download_one(url: str, dest: Path, retries: int, timeout: int):
    if dest.exists() and dest.stat().st_size > 0:
        return "skip-existing", ""
    dest.parent.mkdir(parents=True, exist_ok=True)
    last_err = ""
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
            if not looks_like_image(data):
                return "failed", f"not-an-image ({len(data)} bytes)"
            tmp = dest.with_suffix(dest.suffix + ".part")
            tmp.write_bytes(data)
            os.replace(tmp, dest)
            return "ok", ""
        except Exception as e:  # noqa: BLE001
            last_err = f"{type(e).__name__}: {e}"
            time.sleep(1.5 * (attempt + 1))
    return "failed", last_err


def main():
    ap = argparse.ArgumentParser(description="JEE Main PYQ image downloader (ExamGOAL CDN)")
    ap.add_argument("--banks", help="folder jisme physics/chemistry/mathematics.json hain")
    ap.add_argument("--from-github", metavar="OWNER/REPO",
                    help="bank files 'gh' CLI se GitHub repo se le lo")
    ap.add_argument("--out", default="JEE-Main-Images", help="output folder (default: JEE-Main-Images)")
    ap.add_argument("--workers", type=int, default=8, help="parallel downloads (default 8)")
    ap.add_argument("--retries", type=int, default=4)
    ap.add_argument("--timeout", type=int, default=25)
    ap.add_argument("--years", help="sirf ye years: '2025' ya '2020,2021' ya '2020-2025'")
    ap.add_argument("--subjects", help="sirf ye subjects: 'physics,chemistry'")
    ap.add_argument("--limit", type=int, help="sirf itni images (test ke liye)")
    ap.add_argument("--manifest-only", action="store_true",
                    help="sirf manifest.csv/json banao, download mat karo")
    args = ap.parse_args()

    # ---- banks locate ----
    if args.from_github:
        banks_dir = fetch_banks_from_github(args.from_github, Path(".bank-cache"))
    else:
        candidates = [
            Path(args.banks) if args.banks else None,
            Path(__file__).parent / "jee-main-pyq-examgoal",
            Path(__file__).parent / GITHUB_REPO_PATH,
            Path.cwd() / "jee-main-pyq-examgoal",
        ]
        banks_dir = next((c for c in candidates if c and any((c / f).exists() for f in BANK_FILES)), None)
        if banks_dir is None:
            sys.exit("[error] bank files nahi mili. --banks <folder> ya --from-github OWNER/REPO do.\n"
                     "         Folder me ye 3 files honi chahiye: physics.json, chemistry.json, mathematics.json")
    print(f"[banks] {banks_dir.resolve()}")

    # ---- filters ----
    years_filter = None
    if args.years:
        years_filter = set()
        for part in args.years.split(","):
            if "-" in part:
                a, b = part.split("-")
                years_filter.update(range(int(a), int(b) + 1))
            else:
                years_filter.add(int(part))
    subjects_filter = {s.strip().lower() for s in args.subjects.split(",")} if args.subjects else None

    # ---- manifest ----
    print("[scan ] saare questions khul rahi hain…")
    entries, total_q, q_with_img = build_manifest(banks_dir, years_filter, subjects_filter)
    if args.limit:
        entries = entries[: args.limit]

    unique_urls = {e["url"] for e in entries}
    print(f"[scan ] questions: {total_q} | image-wale questions: {q_with_img} | "
          f"image references: {len(entries)} | unique images: {len(unique_urls)}")

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    # index/manifest hamesha likho — ye batata hai har file kahan use hui hai
    csv_path = out / "_index.csv" if not args.manifest_only else out / "manifest.csv"
    with open(csv_path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=["url", "subject", "year", "shift", "chapter",
                                           "question_id", "location", "file"])
        w.writeheader()
        w.writerows(entries)
    print(f"[index ] {csv_path}  ({len(entries)} rows)")

    # location-wise summary (kahan ki kitni images)
    by_loc = {}
    for e in entries:
        loc = e["location"] if not e["location"].startswith("option-") else "option (a/b/c/d)"
        by_loc[loc] = by_loc.get(loc, 0) + 1
    print("[where] image kahan thi:")
    for loc in sorted(by_loc, key=by_loc.get, reverse=True):
        print(f"          {loc:<12} {by_loc[loc]:>5}")

    if args.manifest_only:
        with open(out / "manifest.json", "w", encoding="utf-8") as fh:
            json.dump({"total_questions": total_q, "questions_with_images": q_with_img,
                       "image_references": len(entries), "unique_images": len(unique_urls),
                       "by_location": by_loc, "entries": entries}, fh, ensure_ascii=False)
        print("[done ] manifest-only mode — download skip ho gaya.")
        return

    # ---- download ----
    print(f"[down ] {len(unique_urls)} unique images, {args.workers} workers…")
    url_to_local = {}
    jobs = []  # (url, dest)
    for e in entries:
        dest = out / e["file"]
        url = e["url"]
        if url in url_to_local:
            jobs.append((url, dest, url_to_local[url]))  # copy job
        else:
            jobs.append((url, dest, None))
            url_to_local[url] = dest

    report = []
    done = 0
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {}
        for url, dest, copy_src in jobs:
            if copy_src is not None:
                fut = None
                if copy_src.exists() and copy_src.stat().st_size > 0:
                    if not (dest.exists() and dest.stat().st_size > 0):
                        dest.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copyfile(copy_src, dest)
                    report.append((e_key(dest), url, "copied", ""))
                else:
                    fut = pool.submit(download_one, url, dest, args.retries, args.timeout)
                if fut:
                    futs[fut] = (dest, url)
            else:
                fut = pool.submit(download_one, url, dest, args.retries, args.timeout)
                futs[fut] = (dest, url)
        for fut in as_completed(futs):
            dest, url = futs[fut]
            status, err = fut.result()
            report.append((e_key(dest), url, status, err))
            done += 1
            if done % 100 == 0 or done == len(futs):
                print(f"          {done}/{len(futs)} done…")

    # ---- report ----
    rep_path = out / "_download-report.csv"
    with open(rep_path, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["file", "url", "status", "error"])
        w.writerows(report)
    ok = sum(1 for r in report if r[2] in ("ok", "skip-existing", "copied"))
    failed = [r for r in report if r[2] == "failed"]
    print(f"[report] {rep_path}")
    print(f"[done ] {ok} ok / {len(failed)} failed")
    if failed:
        print("       failed files dobara try karne ke liye wahi command fir se chalao (resume-safe hai).")


def e_key(dest: Path) -> str:
    return str(dest)


if __name__ == "__main__":
    main()
