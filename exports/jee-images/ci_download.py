#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
CI downloader: ExamGOAL CDN -> per-year zips.
Chalta hai GitHub Actions runner pe (jahan poora internet open hota hai).

Input : manifest.csv  (columns: url,subject,year,shift,chapter,question_id,location,file)
Output: <out>/zips/<year>.zip          — har saal ka zip, andar JEE-Main-Images/<year>/<shift>/<qid>/…
        <out>/SUMMARY.json             — counts + failures
        <out>/tree/JEE-Main-Images/…   — zips banane se pehle ki poori directory tree

Exit 1 agar koi image retry ke baad bhi fail ho.
"""
import argparse
import csv
import hashlib
import json
import shutil
import sys
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import urlparse

HEADERS = {
    "User-Agent": ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                   "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"),
    "Accept": "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.9,*/*;q=0.8",
    "Referer": "https://www.examgoal.net/",
    "Accept-Language": "en-US,en;q=0.9",
}


def looks_like_image(data: bytes) -> bool:
    if not data or len(data) < 8:
        return False
    if data.startswith(b"\x89PNG"):
        return True
    if data.startswith(b"\xff\xd8"):
        return True
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return True
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    if data.lstrip()[:100].startswith(b"<"):
        return True
    return False


def url_ext(url: str) -> str:
    path = urlparse(url).path.lower()
    for ext in (".png", ".jpg", ".jpeg", ".svg", ".gif", ".webp", ".bmp"):
        if path.endswith(ext):
            return ext.lstrip(".")
    return "png"


def fetch(url: str, dest: Path, retries: int, timeout: int):
    """returns (status, err) — status in {'ok','skip-existing','failed'}"""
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
            tmp.replace(dest)
            return "ok", ""
        except Exception as e:  # noqa: BLE001
            last_err = f"{type(e).__name__}: {e}"
            time.sleep(min(2.0 * (attempt + 1), 15.0))
    return "failed", last_err


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--workers", type=int, default=16)
    ap.add_argument("--retries", type=int, default=5)
    ap.add_argument("--timeout", type=int, default=30)
    args = ap.parse_args()

    out = Path(args.out)
    cache_dir = out / ".cache"
    tree_root = out / "tree" / "JEE-Main-Images"
    zips_dir = out / "zips"
    cache_dir.mkdir(parents=True, exist_ok=True)
    tree_root.mkdir(parents=True, exist_ok=True)
    zips_dir.mkdir(parents=True, exist_ok=True)

    with open(args.manifest, encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    urls = sorted({r["url"] for r in rows})
    print(f"[manifest] rows={len(rows)} unique_urls={len(urls)}", flush=True)

    # ---- phase 1: har unique URL ek baar download (cache me) ----
    url_dest = {}
    for u in urls:
        h = hashlib.sha1(u.encode()).hexdigest()[:16]
        url_dest[u] = cache_dir / f"{h}.{url_ext(u)}"

    failures = {}
    done = 0
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = {pool.submit(fetch, u, d, args.retries, args.timeout): u
                for u, d in url_dest.items()}
        for fut in as_completed(futs):
            u = futs[fut]
            status, err = fut.result()
            done += 1
            if status == "failed":
                failures[u] = err
            if done % 500 == 0 or done == len(futs):
                rate = done / max(time.time() - t0, 1e-9)
                print(f"[fetch ] {done}/{len(futs)} ({rate:.0f}/s) failed={len(failures)}", flush=True)

    # ek aur sweep — jo fail hue unko serial retry
    if failures:
        print(f"[retry ] {len(failures)} failed — serial retry…", flush=True)
        for u in list(failures):
            status, err = fetch(u, url_dest[u], args.retries * 2, args.timeout * 2)
            if status == "failed":
                failures[u] = err
            else:
                del failures[u]

    if failures:
        print(f"[FAILED] {len(failures)} images could not be downloaded:", flush=True)
        for u, e in list(failures.items())[:20]:
            print(f"   {u} -> {e}", flush=True)
        (out / "FAILURES.json").write_text(json.dumps(failures, indent=1))
        sys.exit(1)

    # ---- phase 2: tree banao (duplicates = copy) ----
    per_year_rows = {}
    for r in rows:
        dest = tree_root / r["file"]
        if not dest.exists() or dest.stat().st_size == 0:
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(url_dest[r["url"]], dest)
        per_year_rows.setdefault(r["year"], []).append(r)
    print(f"[tree  ] {sum(len(v) for v in per_year_rows.values())} files placed", flush=True)

    # ---- phase 3: har saal ka zip ----
    summary = {
        "total_references": len(rows),
        "unique_images": len(urls),
        "years": {},
    }
    readme_txt = (
        "JEE Main PYQ images (ExamGOAL archive 2002-2025)\n"
        "================================================\n"
        "Naming: question-N = sawal ki image | option-a/b/c-d-N = option ki image\n"
        "        solution-N = answer/explanation ki image\n"
        "Folders: <year>/<shift>/<question-id>/\n"
        "_index.csv me har image ka URL + chapter + location hai.\n"
    )
    for year in sorted(per_year_rows, key=lambda y: int(y)):
        src = tree_root / year
        idx = src / "_index.csv"
        with open(idx, "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=["url", "subject", "year", "shift",
                                               "chapter", "question_id", "location", "file"])
            w.writeheader()
            w.writerows(per_year_rows[year])
        (src / "README.txt").write_text(readme_txt, encoding="utf-8")
        zp = zips_dir / f"{year}.zip"
        with zipfile.ZipFile(zp, "w", zipfile.ZIP_DEFLATED) as zf:
            for p in sorted(src.rglob("*")):
                if p.is_file():
                    zf.write(p, p.relative_to(tree_root))
        qids = {r["question_id"] for r in per_year_rows[year]}
        summary["years"][year] = {
            "image_references": len(per_year_rows[year]),
            "questions_with_images": len(qids),
            "zip_bytes": zp.stat().st_size,
        }
        print(f"[zip   ] {zp.name}: {zp.stat().st_size // 1024} KB, "
              f"{len(per_year_rows[year])} files, {len(qids)} questions", flush=True)

    (out / "SUMMARY.json").write_text(json.dumps(summary, indent=1))
    total_zip = sum(z.stat().st_size for z in zips_dir.glob("*.zip"))
    print(f"[done  ] {len(per_year_rows)} year zips, total {total_zip / 1e6:.1f} MB", flush=True)


if __name__ == "__main__":
    main()
