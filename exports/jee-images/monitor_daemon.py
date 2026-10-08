#!/usr/bin/env python3
"""
Autonomous monitor: /tmp/received ko watch karta hai.
- Har 10s me naye files detect karta hai (/tmp/monitor-state.json update)
- DONE.txt aate hi assemble_received.py khud chala deta hai
- /tmp/monitor.log me sab likhta hai
"""
import json
import os
import subprocess
import time

RECV = "/tmp/received"
STATE = "/tmp/monitor-state.json"
LOG = "/tmp/monitor.log"
ASM = "/home/user/School-Connect-4/exports/jee-images/assemble_received.py"


def log(msg):
    line = f"[{time.strftime('%H:%M:%S')}] {msg}"
    with open(LOG, "a") as fh:
        fh.write(line + "\n")
    print(line, flush=True)


def snapshot():
    try:
        return {f: os.path.getsize(os.path.join(RECV, f)) for f in os.listdir(RECV)}
    except OSError:
        return {}


def main():
    log(f"monitor shuru — watching {RECV}")
    seen = {}
    assembled = False
    while True:
        cur = snapshot()
        new = {f: s for f, s in cur.items() if seen.get(f) != s}
        if new:
            for f, s in sorted(new.items()):
                log(f"FILE: {f} ({s:,} bytes)")
            with open(STATE, "w") as fh:
                json.dump({"files": cur, "last_change": time.time()}, fh)
        done_present = "DONE.txt" in cur
        if done_present and not assembled and len(cur) > 1:
            log("DONE.txt mila — assembler chala raha hoon…")
            r = subprocess.run(["python3", ASM], capture_output=True, text=True, timeout=600)
            log("assembler exit=" + str(r.returncode))
            for line in (r.stdout or "").strip().splitlines()[-12:]:
                log("ASM | " + line)
            if r.returncode == 0:
                assembled = True
                log("ASSEMBLY COMPLETE — /tmp/final me year zips ready")
        # DONE ke baad bhi naye parts aa sakte hain (retry wale) — 3 baar re-assemble tak
        if done_present and assembled and new:
            assembled = False  # naya aaya to dobara assemble hoga
        seen = cur
        time.sleep(10)


if __name__ == "__main__":
    main()
