#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 22: 50 questions, Chemistry + Biology).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b22.py [--dry]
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
    "mht-cet-2021-20th-september-morning-shift-058": r"""### Concept
**Carbohydrates → Milk sugar.**

### Solution
1. The sugar found in milk is **lactose**.
2. Hence option (c).

**Final answer:** (c) Lactose""",

    "mht-cet-2023-13th-may-morning-shift-091": r"""### Concept
**Solid state → hcp metal.**

### Solution
1. **Zinc (Zn)** has a **hcp** crystal structure.
2. Hence option (b).

**Final answer:** (b) Zn""",

    "mht-cet-2025-22nd-april-evening-shift-080": r"""### Concept
**IUPAC nomenclature → Catechol.**

### Solution
1. Catechol is **benzene-1,2-diol**.
2. Hence option (a).

**Final answer:** (a) Benzene-1,2-diol""",

    "mht-cet-2025-25th-april-morning-shift-057": r"""### Concept
**Biomolecules → Source of eugenol.**

### Solution
1. **Eugenol** is obtained from **clove**.
2. Hence option (a).

**Final answer:** (a) Clove""",

    "mht-cet-pcb-2025-9th-april-evening-shift-148": r"""### Concept
**Human health → Modern pandemic.**

### Solution
1. **AIDS** is called the **modern pandemic**.
2. Hence option (d).

**Final answer:** (d) AIDS""",

    "mht-cet-pcb-2025-9th-april-evening-shift-174": r"""### Concept
**Plant growth → Epinasty.**

### Solution
1. **Ethylene** is the phytohormone that causes **epinasty** (bending/growth of the upper part).
2. Hence option (c).

**Final answer:** (c) Ethylene""",

    "mht-cet-pcb-2025-9th-april-evening-shift-175": r"""### Concept
**Inheritance → Colour blindness.**

### Solution
1. A colourblind male ($X^bY$) and a normal-vision female ($X^BX^B$): sons receive the $X^B$ from the mother, so all sons are normal.
2. Probability of a colourblind son $=$ **zero** → option (a).

**Final answer:** (a) zero""",

    "mht-cet-pcb-2025-9th-april-evening-shift-176": r"""### Concept
**Inheritance → Incomplete dominance.**

### Solution
1. $RR \times rr$ giving all pink ($Rr$) offspring indicates the gene is **incompletely dominant** (the heterozygote shows an intermediate phenotype).
2. Hence option (c).

**Final answer:** (c) incompletely dominant""",

    "mht-cet-pcb-2025-9th-april-evening-shift-181": r"""### Concept
**Reproduction → Modes of reproduction.**

### Solution
1. **Statement I**: Plants have different modes of asexual reproduction — **correct**.
2. **Statement II**: Sexual reproduction in plants involves two major events (meiosis and fertilization) — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-183": r"""### Concept
**Reproductive health → MTP Act.**

### Solution
1. The MTP Act 2017 aims at reducing illegal abortion, maternal mortality and unwanted pregnancy.
2. **Amniocentesis for sex determination** is NOT an aim (it is prohibited) → option (c).

**Final answer:** (c) Amniocentesis for sex determination""",

    "mht-cet-pcb-2025-9th-april-evening-shift-187": r"""### Concept
**Respiration → Glycolysis.**

### Solution
1. During **glycolysis**, ATP is produced by **substrate-level phosphorylation**.
2. Hence option (d).

**Final answer:** (d) Substrate level phosphorylation""",

    "mht-cet-pcb-2025-9th-april-evening-shift-189": r"""### Concept
**Reproduction → Lever mechanism of pollination.**

### Solution
1. **Salvia** shows the **lever mechanism** of pollination.
2. Hence option (d).

**Final answer:** (d) Salvia""",

    "mht-cet-pcb-2025-9th-april-evening-shift-190": r"""### Concept
**Reproduction → Monocot embryo (figure-based).**

### Solution
1. In the developing monocot embryo, the labels are: i $=$ suspensor, ii $=$ radicle, iii $=$ cotyledon.
2. Hence option (c).

**Final answer:** (c) i - Suspensor, ii - Radicle, iii - Cotyledon""",

    "mht-cet-pcb-2025-9th-april-evening-shift-191": r"""### Concept
**Reproduction → Male gametophyte formation.**

### Solution
1. From a pollen mother cell, **one meiotic division** forms microspores, and **two mitotic divisions** form the male gametophyte (pollen grain).
2. Hence option (a).

**Final answer:** (a) One and two""",

    "mht-cet-pcb-2025-9th-april-evening-shift-193": r"""### Concept
**Reproduction → Microspore covering.**

### Solution
1. **Statement I**: A microspore is covered by a two-layered **sporoderm** — **correct**.
2. **Statement II**: **Sporopollenin is absent** in the germ-pore region — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-198": r"""### Concept
**Transport in plants → Apoplastic route.**

### Solution
1. Secondary roots provide an additional apoplastic route to the xylem because they **have no Casparian strips**.
2. Hence option (a).

**Final answer:** (a) have no casparian strips""",

    "mht-cet-pcb-2025-9th-april-evening-shift-199": r"""### Concept
**Transport in plants → Xylem sap.**

### Solution
1. **Statement I**: Xylem sap shows **negative hydrostatic pressure** (tension) — **correct**.
2. **Statement II**: It shows very **low osmotic pressure** — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-052": r"""### Concept
**Alcohols → Secondary benzylic alcohol.**

### Solution
1. A secondary benzylic alcohol has $-OH$ on a benzylic carbon bonded to two carbons: $C_6H_5-CH(OH)-CH_3$.
2. The correct structure is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-pcb-2025-9th-april-morning-shift-064": r"""### Concept
**Amines → Reduction of acetamide.**

### Solution
1. Acetamide ($CH_3CONH_2$) with $4[H]$ (Na in ethanol) undergoes reduction to **ethanamine**.
2. Hence option (c).

**Final answer:** (c) Ethanamine""",

    "mht-cet-pcb-2025-9th-april-morning-shift-072": r"""### Concept
**Environmental chemistry → Composition of air.**

### Solution
1. **Nitrogen ($N_2$)** has the highest percentage by volume in air (~78%).
2. Hence option (b).

**Final answer:** (b) $N_2$""",

    "mht-cet-pcb-2025-9th-april-morning-shift-074": r"""### Concept
**General organic chemistry → Molecular formula (figure-based).**

### Solution
1. The compound shown (benzene hexachloride, $BHC$) has the molecular formula **$C_6H_6Cl_6$**.
2. Hence option (a).

**Final answer:** (a) $C_6H_6Cl_6$""",

    "mht-cet-pcb-2025-9th-april-morning-shift-077": r"""### Concept
**Hydrogen → Water gas shift reaction.**

### Solution
1. The **water gas shift reaction** is $CO(g) + H_2O(g) \xrightarrow{673K,\ iron\ chromate} CO_2(g) + H_2(g)$.
2. Hence option (d).

**Final answer:** (d) $CO(g) + H_2O(g) \xrightarrow[673K]{\text{Iron chromate}} CO_2(g) + H_2(g)$""",

    "mht-cet-pcb-2025-9th-april-morning-shift-078": r"""### Concept
**Ionic equilibrium → Ostwald's dilution law.**

### Solution
1. Ostwald's dilution law applies to **weak electrolytes**.
2. **NaOH** is a **strong electrolyte** (fully dissociated), so the law is **NOT applicable** → option (a).

**Final answer:** (a) NaOH""",

    "mht-cet-pcb-2025-9th-april-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Glyoxal.**

### Solution
1. Glyoxal is $OHC-CHO$ (a dialdehyde with 2 carbons) → IUPAC name **ethanedial**.
2. Hence option (a).

**Final answer:** (a) Ethanedial""",

    "mht-cet-pcb-2025-9th-april-morning-shift-085": r"""### Concept
**Solutions → Benzoic acid in benzene.**

### Solution
1. Benzene (liquid) is the **solvent** and benzoic acid (solid) is the **solute** → liquid solvent, solid solute.
2. Hence option (b).

**Final answer:** (b) Liquid as solvent and solid as solute.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-101": r"""### Concept
**Animal kingdom → Pongidae.**

### Solution
1. **Pongidae** includes **gorilla, chimpanzee and orangutan** (great apes).
2. Hence option (d).

**Final answer:** (d) gorilla, chimpanzee, orangutan""",

    "mht-cet-pcb-2025-9th-april-morning-shift-103": r"""### Concept
**Biomolecules → Enzyme activity graph (figure-based).**

### Solution
1. In the graph of substrate concentration vs enzyme activity, the **Y-axis** represents the **velocity of reaction**.
2. Hence option (b).

**Final answer:** (b) Velocity of reaction""",

    "mht-cet-pcb-2025-9th-april-morning-shift-104": r"""### Concept
**Biomolecules → Prime elements.**

### Solution
1. Carbon, oxygen and hydrogen are prime elements; **nitrogen** is NOT a prime element.
2. Hence option (d).

**Final answer:** (d) Nitrogen""",

    "mht-cet-pcb-2025-9th-april-morning-shift-107": r"""### Concept
**Biomolecules → Cerebrosides.**

### Solution
1. **Cerebrosides** contain **glycerol, fatty acids and galactose only** (no nitrogenous base).
2. Hence option (c).

**Final answer:** (c) glycerol, fatty acids, and galactose only""",

    "mht-cet-pcb-2025-9th-april-morning-shift-108": r"""### Concept
**Biotechnology → Oil-spill biopatent.**

### Solution
1. ***Pseudomonas*** was the first genetically engineered microorganism given a **biopatent** for clearing oil spills.
2. Hence option (b).

**Final answer:** (b) Pseudomonas""",

    "mht-cet-pcb-2025-9th-april-morning-shift-109": r"""### Concept
**Biotechnology → Traditional knowledge.**

### Solution
1. Farming, conservation of biodiversity and biologically important medicines are traditional knowledge.
2. **Use of genetically engineered microorganism for cleaning oil spills** is NOT traditional knowledge → option (d).

**Final answer:** (d) Use of genetically engineered microorganism for cleaning oil spills.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-110": r"""### Concept
**Biotechnology → PCR cycle duration.**

### Solution
1. The time required for completion of **one PCR cycle** is about **3 to 4 minutes**.
2. Hence option (b).

**Final answer:** (b) 3 to 4 minutes""",

    "mht-cet-pcb-2025-9th-april-morning-shift-112": r"""### Concept
**Biotechnology → Foreign DNA.**

### Solution
1. In genetic engineering, the **foreign DNA** is also called **passenger DNA**.
2. Hence option (c).

**Final answer:** (c) passenger DNA""",

    "mht-cet-pcb-2025-9th-april-morning-shift-113": r"""### Concept
**Body fluids → Heart structure.**

### Solution
1. **Statement I**: The left ventricle wall is more muscular and ~3 times thicker — **correct**.
2. **Statement II**: Columnae carneae are present in the atria as well as ventricles — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-116": r"""### Concept
**Body fluids → Plasma volume.**

### Solution
1. Plasma forms about **55%** of blood; of 10 ml blood, plasma $\approx 5\text{–}5.5\ \mathrm{ml}$.
2. Hence option (b).

**Final answer:** (b) 5 to 5.5 ml""",

    "mht-cet-pcb-2025-9th-april-morning-shift-127": r"""### Concept
**Digestion → Starch to maltose in mouth.**

### Solution
1. About **30%** of starch gets converted to maltose in the mouth (by salivary amylase).
2. Hence option (c).

**Final answer:** (c) 30%""",

    "mht-cet-pcb-2025-9th-april-morning-shift-129": r"""### Concept
**Digestion → Histology of alimentary canal (figure-based).**

### Solution
1. In the histology diagram, P $=$ **submucosa (loose connective tissue)** and Q $=$ **circular muscle layer (smooth muscles)**.
2. Hence option (a).

**Final answer:** (a) P - Submucosa - loose connective tissue, Q - Circular muscle layer - Smooth muscles""",

    "mht-cet-pcb-2025-9th-april-morning-shift-132": r"""### Concept
**Ecosystem → Ecological succession.**

### Solution
1. The amount of **soil** determines the pattern of ecological succession in a given area.
2. Hence option (a).

**Final answer:** (a) soil""",

    "mht-cet-pcb-2025-9th-april-morning-shift-134": r"""### Concept
**Environmental issues → Reducing vehicle exhaust.**

### Solution
1. A **catalytic converter** reduces CO and hydrocarbons in motor-vehicle exhaust.
2. Hence option (a) iii only.

**Final answer:** (a) iii only""",

    "mht-cet-pcb-2025-9th-april-morning-shift-135": r"""### Concept
**Environmental issues → Ozone layer.**

### Solution
1. **Statement I**: Ozone thickness is more above the poles than at the equator — **correct**.
2. **Statement II**: Ozone holes are generally found in the Antarctic region — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-136": r"""### Concept
**Environmental issues → Biomagnification of DDT.**

### Solution
1. Matching with DDT content: small fishes (0.5 ppm), fish-eating birds of prey (2 ppm), large fishes (25 ppm), zooplankton (0.04 ppm).
2. Hence option (a) i-b, ii-d, iii-c, iv-a.

**Final answer:** (a) i-b, ii-d, iii-c, iv-a""",

    "mht-cet-pcb-2025-9th-april-morning-shift-141": r"""### Concept
**Excretion → Severe haemorrhage.**

### Solution
1. In severe haemorrhage, ADH secretion increases, water is reabsorbed, urine volume **decreases** (not increases) — so "urine volume increases" is **incorrect**.
2. Hence option (c).

**Final answer:** (c) Urine volume increases.""",

    "mht-cet-pcb-2025-9th-april-morning-shift-143": r"""### Concept
**Excretion → Primary urine.**

### Solution
1. Primary urine (glomerular filtrate) contains glucose, amino acids, salts, vitamins, etc., but **not blood cells and macromolecules like proteins**.
2. Hence option (d).

**Final answer:** (d) Blood cells and macro molecules like proteins""",

    "mht-cet-pcb-2025-9th-april-morning-shift-144": r"""### Concept
**Excretion → Cystine stones.**

### Solution
1. Cystine stones are a **genetic disorder** (ii) and occur in people who excrete too much of certain amino acids (v).
2. Hence option (d) ii and v only.

**Final answer:** (d) ii and v only""",

    "mht-cet-pcb-2025-9th-april-morning-shift-149": r"""### Concept
**Human health → Marasmus.**

### Solution
1. Disappearance of subcutaneous fat, prominent ribs, dry skin and atrophy of digestive glands are symptoms of **marasmus**.
2. Hence option (b).

**Final answer:** (b) Marasmus""",

    "mht-cet-pcb-2025-9th-april-morning-shift-150": r"""### Concept
**Human health → Drug abuse.**

### Solution
1. Excessive dosage of **cocaine** causes extreme happiness, irritability and paranoia.
2. Hence option (c).

**Final answer:** (c) Cocaine""",

    "mht-cet-pcb-2025-9th-april-morning-shift-153": r"""### Concept
**Human reproduction → Blastocyst stage.**

### Solution
1. The **blastocyst** stage of development is reached by the end of the **5th day**.
2. Hence option (a).

**Final answer:** (a) $5^{th}$""",

    "mht-cet-pcb-2025-9th-april-morning-shift-156": r"""### Concept
**Microbes → Fenny (Goa wine).**

### Solution
1. The Goan wine 'fenny' is made by fermenting the fleshy pedicels of **cashew** fruits.
2. Hence option (a).

**Final answer:** (a) Cashew""",

    "mht-cet-pcb-2025-9th-april-morning-shift-159": r"""### Concept
**Mineral nutrition → Absorption region.**

### Solution
1. Minerals are absorbed by plants in ionic form through the **maturation** region of roots.
2. Hence option (d).

**Final answer:** (d) maturation""",

    "mht-cet-pcb-2025-9th-april-morning-shift-164": r"""### Concept
**Molecular basis of inheritance → Gene linkage.**

### Solution
1. The probability of two genes being inherited together is least when they are **farthest apart** on the chromosome.
2. **A and T** are the farthest apart → option (b).

**Final answer:** (b) A and T""",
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
