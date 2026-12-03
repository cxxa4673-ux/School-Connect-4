#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 24: final 2 questions,
Thermodynamics - First Law). School-Connect format.

Run: python3 scripts/solutions/apply_chem_b24.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/chemistry.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-lv2erykm": r"""### Concept
**Thermodynamics → First Law for an isothermal process.**

### Solution
1. For an **isothermal** process of an ideal gas, the change in internal energy is zero: $\Delta U = 0$.
2. By the first law, $Q = \Delta U - W = -W$.
3. The gas is **compressed** at a **constant (external) pressure** $P_{ext} = 5\ \mathrm{atm}$ from $60\ \mathrm{L}$ to $20\ \mathrm{L}$:
   $$W = -P_{ext}\,\Delta V = -5 \times (20 - 60) = -5 \times (-40) = +200\ \mathrm{Lit.\,atm}.$$
   (Work is done **on** the gas.)
4. Hence $Q = -W = -200\ \mathrm{Lit.\,atm}$.

**Final answer:** 200""",

    "jee-eg-m9dunrwx": r"""### Concept
**Thermodynamics → Free expansion of a gas (into vacuum).**

### Solution
1. When the stopcock is opened, the gas expands from vessel A into vessel **B, which is initially evacuated** (a vacuum).
2. This is a **free expansion**: the external pressure is zero, $P_{ext} = 0$.
3. Therefore: work done $w = -P_{ext}\Delta V = 0$, heat exchange $q = 0$, and for an ideal gas $\Delta U = 0$.
4. The correct statement is that **the pressure in vessel B before opening the stopcock is zero** → option (b).

**Final answer:** (b) The pressure in the vessel B before opening the stopcock is zero""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"] if isinstance(data, dict) else data
    by_id = {q["id"]: q for q in qs}
    dry = "--dry" in sys.argv
    applied = 0
    skipped = 0
    missing = []
    for qid, expl in FIXES.items():
        q = by_id.get(qid)
        if q is None:
            missing.append(qid)
            continue
        if not is_missing(q.get("explanation")):
            skipped += 1
            continue
        q["explanation"] = expl
        if TAG not in q.setdefault("tags", []):
            q["tags"].append(TAG)
        applied += 1
        if dry:
            print("=" * 70)
            print(qid)
            print(q["explanation"])
    if not dry:
        payload = data if isinstance(data, dict) else {"questions": qs}
        with open(PATH, "w", encoding="utf8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print(f"applied={applied} skipped_already_detailed={skipped} missing_ids={missing}")
    if dry:
        print("(dry-run: file not written)")


if __name__ == "__main__":
    main()
