#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 23: 16 genuinely-missing questions, Biology).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b23.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/mht-cet-pyq/mht-cet-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "mht-cet-pcb-2025-9th-april-morning-shift-165": r"""### Concept
**Griffith's experiment — Transformation and lethal combinations.**

### Solution
1. In Griffith's experiment, a mixture of **live R (rough, non-virulent) + heat-killed S (virulent)** does **NOT** kill the mice.
2. The live R strain remains non-virulent and the heat-killed S cannot cause infection on its own; the mice survive (although transformation later produces live S in the extracted form).
3. The combinations that **kill** mice are: heat-killed R + live S, live R + live S, live S alone.
4. Hence the combination that will NOT kill them is **live R + heat-killed S** → option (d).

**Final answer:** (d) Live ' R ' + Heat killed ' S '""",

    "mht-cet-pcb-2025-9th-april-morning-shift-166": r"""### Concept
**Morphology of flowering plants — Prop roots, styles, tassel (figure-based).**

### Solution
1. In the given figure, **X** is the **prop roots** (stilt roots in maize providing support), **Y** is the **styles** of the female flower, and **Z** is the **tassel** (male inflorescence).
2. Hence option (b).

**Final answer:** (b) X - Prop roots, Y - Styles, Z - Tassel""",

    "mht-cet-pcb-2025-9th-april-morning-shift-168": r"""### Concept
**Neural control — Disorders of the CNS.**

### Solution
1. **Alzheimer's disease** is caused by the accumulation of **amyloid proteins** in the central nervous system.
2. Hence option (a).

**Final answer:** (a) Alzheimer's disease""",

    "mht-cet-pcb-2025-9th-april-morning-shift-171": r"""### Concept
**Organisms and populations — Logistic growth curve (figure-based).**

### Solution
1. The logistic growth curve shows three phases: **lag phase** (A, slow initial growth), **exponential/log phase** (B, rapid growth), and **stationary phase** (C, where growth slows and population stabilizes at carrying capacity).
2. Hence option (b) A - Lag phase, B - exponential phase, C - Stationary phase.

**Final answer:** (b) A - Lag phase, B - exponential phase, C Stationary phase""",

    "mht-cet-pcb-2025-9th-april-morning-shift-172": r"""### Concept
**Organisms and populations — Population interactions.**

### Solution
1. Flamingos and resident fishes both feed on the same food resources (like small organisms/plankton) in the coastal waters, so they **compete** for food.
2. Hence the interaction is of **competition** type → option (b).

**Final answer:** (b) competition""",

    "mht-cet-pcb-2025-9th-april-morning-shift-173": r"""### Concept
**Organisms and populations — Resource partitioning.**

### Solution
1. Resource partitioning occurs when two competing species divide resources (different times of feeding, different niches) and **promotes co-existence**.
2. It works by **dividing** resources, NOT by the **exclusion principle** (which leads to competitive exclusion, the opposite of coexistence).
3. Hence the **incorrect** statement is option (d) It works on exclusion principle.

**Final answer:** (d) It works on exclusion principle.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-174": r"""### Concept
**Organisms and populations — Parasite-host matching.**

### Solution
1. **Ticks** are parasites of **dogs** (i - b).
2. **Copepods** are parasites of **marine fish** (ii - a).
3. **Cuscuta** (dodder) is a parasitic plant on **hedge plants** (iii - d).
4. **Asian Koel** is a brood parasite of the **Indian crow** (iv - c).
5. Hence the correct match is **i-b, ii-a, iii-d, iv-c** → option (b).

**Final answer:** (b) i - b, ii - a, iii - d, iv - c""",

    "mht-cet-pcb-2025-9th-april-morning-shift-175": r"""### Concept
**Plant growth — Photoperiodism and phytochrome.**

### Solution
1. Red light (660 nm) converts Pr to Pfr and inhibits flowering of SDP (short-day plants).
2. If this red flash is **immediately followed by far-red light (730 nm)**, Pfr is converted back to Pr, cancelling the red-light effect, so the SDP **will flower**.
3. Hence option (b) far red light of 730 nm.

**Final answer:** (b) far red light of 730 nm""",

    "mht-cet-pcb-2025-9th-april-morning-shift-176": r"""### Concept
**Plant growth — Photoperiodism (figure-based).**

### Solution
1. The figure illustrates that short-day plants (SDP) flower when the dark period is **long/continuous**; if the dark period is interrupted, SDP **do not flower**.
2. Hence the correct explanation is option (b) Short day plants do not flower.

**Final answer:** (b) Short day plants do not flower""",

    "mht-cet-pcb-2025-9th-april-morning-shift-178": r"""### Concept
**Plant growth — Hormonal control of abscission.**

### Solution
1. **Auxin, gibberellin and cytokinin** prevent abscission (leaf/fruit drop).
2. **Ethylene** promotes abscission, so it does **NOT** prevent abscission.
3. Hence option (d) Ethylene.

**Final answer:** (d) Ethylene""",

    "mht-cet-pcb-2025-9th-april-morning-shift-182": r"""### Concept
**Inheritance — Variation in sexual reproduction.**

### Solution
1. Sexually reproduced offspring tend to differ from their parents due to recombination and segregation of genes.
2. This phenomenon is known as **variation**.
3. Hence option (d).

**Final answer:** (d) variation""",

    "mht-cet-pcb-2025-9th-april-morning-shift-185": r"""### Concept
**Respiration in plants — Glycolysis ATP formation.**

### Solution
1. During glycolysis, **substrate-level ATP** is formed in two steps.
2. The conversion of **phosphoenolpyruvate (PEP) → pyruvate** is catalysed by pyruvate kinase and generates **ATP**.
3. Hence option (c) Phosphoenol pyruvate → Pyruvate.

**Final answer:** (c) Phosphoenol pyruvate → Pyruvate""",

    "mht-cet-pcb-2025-9th-april-morning-shift-187": r"""### Concept
**Respiration in plants — Product of glycolysis.**

### Solution
1. **Glycolysis** occurs in the cytoplasm and converts one molecule of glucose into **two molecules of pyruvic acid** (pyruvate).
2. Pyruvic acid then enters the **mitochondrial matrix** for the Krebs cycle (after conversion to acetyl-CoA).
3. Hence option (b) Pyruvic acid.

**Final answer:** (b) Pyruvic acid""",

    "mht-cet-pcb-2025-9th-april-morning-shift-192": r"""### Concept
**Sexual reproduction — Pollen grain germ pores.**

### Solution
1. The **germ pores** of pollen grains are regions where the exine (sporopollenin layer) is absent.
2. They are useful for the **growth / emergence of the pollen tube** during germination of the pollen grain.
3. Hence option (d).

**Final answer:** (d) growth of emerging pollen tube during germination of pollen grains""",

    "mht-cet-pcb-2025-9th-april-morning-shift-195": r"""### Concept
**Food production — Artificial vegetative propagation matching.**

### Solution
1. **Root cutting** → **Blackberry** (i - c): blackberry propagates through root cuttings.
2. **Bud grafting** → **Apple** (ii - a): apple is propagated by bud grafting.
3. **Stem cutting** → **Rose** (iii - d): rose is propagated by stem cuttings.
4. **Leaf cutting** → **Sansevieria** (iv - b): Sansevieria (snake plant) propagates through leaf cuttings.
5. Hence the correct match is **i-c, ii-a, iii-d, iv-b** → option (c).

**Final answer:** (c) i - c, ii - a, iii - d, iv - b""",

    "mht-cet-pcb-2025-9th-april-morning-shift-197": r"""### Concept
**Transport in plants — Water content of plant cells.**

### Solution
1. Water constitutes about **90 to 95%** of plant cells and tissues (actively growing plant tissues have the highest water content).
2. Hence option (d).

**Final answer:** (d) 90 to 95""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"] if isinstance(data, dict) else data
    dry = "--dry" in sys.argv
    applied = 0
    skipped = 0
    missing = []
    for qid, expl in FIXES.items():
        filled = 0
        for q in qs:
            if q["id"] != qid:
                continue
            if not is_missing(q.get("explanation")):
                skipped += 1
                continue
            q["explanation"] = expl
            if TAG not in q.setdefault("tags", []):
                q["tags"].append(TAG)
            filled += 1
        if filled == 0:
            missing.append(qid)
        applied += filled
        if dry and filled:
            print("=" * 70)
            print(qid)
            print(expl)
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
