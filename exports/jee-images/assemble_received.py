#!/usr/bin/env python3
"""
Assembler: browser-downloader ke /tmp/received/ files ko final year-zips me
jodta hai aur summary banata hai.

- 2002.zip                  -> as-is
- 2019.zip.part000/.part001 + 2019.zip.parts.json -> 2019.zip reassemble
- DONE.txt                  -> sab complete hua
Output: /tmp/final/<year>.zip + /tmp/final/REPORT.txt
"""
import json
import os
import sys

RECV = "/tmp/received"
OUT = "/tmp/final"


def main():
    os.makedirs(OUT, exist_ok=True)
    if not os.path.isdir(RECV):
        sys.exit("kuch receive nahi hua")

    names = sorted(os.listdir(RECV))
    years_done, parts_files, total_bytes = [], 0, 0

    # pehle parts wale — .parts.json hi base zip ka record hai
    parts_meta = {}
    for n in names:
        if n.endswith(".parts.json"):
            with open(os.path.join(RECV, n)) as fh:
                parts_meta[n[:-len(".parts.json")]] = json.load(fh)

    # reassemble: har parts.json ke liye base.zip banao
    for base, meta in parts_meta.items():
        dest = os.path.join(OUT, base)
        got, missing = 0, []
        with open(dest, "wb") as out:
            for i in range(meta["parts"]):
                p = os.path.join(RECV, f"{base}.part{i:03d}")
                if not os.path.exists(p):
                    missing.append(os.path.basename(p))
                    continue
                with open(p, "rb") as pf:
                    out.write(pf.read())
                got += 1
        size = os.path.getsize(dest)
        if missing:
            print(f"[BROKEN] {base}: parts missing {missing} — skip kiya")
            os.unlink(dest)
            continue
        ok = size == meta["bytes"]
        print(f"[join ] {base}: {got}/{meta['parts']} parts, {size:,} bytes "
              f"[{'OK' if ok else 'SIZE-MISMATCH'}]")
        if ok:
            years_done.append(base)
            total_bytes += size
        parts_files += 1

    # direct (chhote) zips — copy karo
    for n in names:
        if n == "DONE.txt" or n.endswith(".parts.json") or ".zip.part" in n:
            continue
        if n.endswith(".zip") and n not in parts_meta:
            src = os.path.join(RECV, n)
            dest = os.path.join(OUT, n)
            with open(src, "rb") as f, open(dest, "wb") as o:
                o.write(f.read())
            size = os.path.getsize(dest)
            print(f"[copy ] {n}: {size:,} bytes")
            years_done.append(n)
            total_bytes += size

    done = os.path.exists(os.path.join(RECV, "DONE.txt"))
    report = [
        f"files received: {len(names)}",
        f"years assembled: {len(years_done)} -> {', '.join(years_done)}",
        f"total bytes: {total_bytes:,}",
        f"DONE.txt present: {done}",
    ]
    with open(os.path.join(OUT, "REPORT.txt"), "w") as fh:
        fh.write("\n".join(report) + "\n")
    print("\n".join(report))
    if not done:
        print("\nNOTE: DONE.txt abhi nahi aaya — download abhi chal raha hai.")


if __name__ == "__main__":
    main()
