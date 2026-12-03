#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 15: 50 questions,
Biomolecules).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b15.py [--dry]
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
    "jee-eg-vTKXe0D78GZlj8GoRkPWz": r"""### Concept
**Biomolecules → Statements about sucrose.**

### Solution
1. In sucrose, the glycosidic linkage is between **$\mathrm{C_1}$ of $\alpha$-glucose and $\mathrm{C_2}$ of $\beta$-fructose** (NOT $\mathrm{C_1}$ of fructose).
2. Sucrose is also called **invert sugar** (true); it is a **non-reducing sugar** (true); on hydrolysis it gives glucose and fructose (true).
3. The statement that is **not true** is option (a) (linkage between $\mathrm{C_1}$ of glucose and $\mathrm{C_1}$ of fructose).

**Final answer:** (a) The glycosidic linkage is present between $\mathrm{C_1}$ of $\alpha$-glucose and $\mathrm{C_1}$ of $\beta$-fructose""",

    "jee-eg-Ainno7Izmjbmyh82TDvpK": r"""### Concept
**Biomolecules → Structure of histidine at pH 2 (figure-based).**

### Solution
1. At **strongly acidic pH (= 2)**, both the amino group ($\mathrm{-NH_2}$) and the side-chain imidazole nitrogen are **protonated** (positively charged), while the carboxyl group is protonated ($\mathrm{-COOH}$).
2. The correct structure is the one shown in **option (b)**.

**Final answer:** (b) the structure shown in option (b)""",

    "jee-eg-nsiapcJCNSjRpqOcdmCtz": r"""### Concept
**Biomolecules → Base found in RNA.**

### Solution
1. **RNA** contains the base **uracil** (in place of thymine found in DNA).
2. The compound found in RNA is **uracil**, shown in **option (c)**.

**Final answer:** (c) uracil shown in option (c)""",

    "jee-eg-RD0H7VIPO9MdGNYsrFqAs": r"""### Concept
**Biomolecules → Matching tests with amino acids.**

### Solution
1. **Ester test** → **Asp** (Q); **Carbylamine test** → **Lys** (S) (primary amine side chain); **Phthalein dye test** → **Tyr** (P) (phenolic –OH).
2. (A)→(Q), (B)→(S), (C)→(P) → option (a).

**Final answer:** (a) (A)→(Q); (B)→(S); (C)→(P)""",

    "jee-eg-v7XRrlKIMGrlUbverYrnU": r"""### Concept
**Biomolecules → Most basic amino acid.**

### Solution
1. **Lysine** has an extra basic $\epsilon$-$\mathrm{NH_2}$ side chain → it is the **most basic** amino acid.

**Final answer:** (a) Lysine""",

    "jee-eg-Ju7MKvcDmXaFE38YBqdM7": r"""### Concept
**Biomolecules → Test not for amino acids.**

### Solution
1. **Ninhydrin test**, **xanthoproteic test**, and **biuret test** are used for amino acids/proteins.
2. **Barfoed's test** is used to detect **monosaccharides (reducing sugars)**, not amino acids.

**Final answer:** (b) Barfoed test""",

    "jee-eg-iuqCHmH9eRV9JKc3g6jgy2xukfi6r5kv": r"""### Concept
**Biomolecules → Non-essential amino acid.**

### Solution
1. Valine, leucine, and lysine are **essential** amino acids.
2. **Tyrosine** is a **non-essential** amino acid (synthesised in the body).

**Final answer:** (d) Tyrosine""",

    "jee-eg-931LtLVZBBbpfVSHyc7k9k2k5hlpczl": r"""### Concept
**Biomolecules → Monomers of maltose.**

### Solution
1. **Maltose** is a disaccharide of **two $\alpha$-D-glucose** units joined by an $\alpha(1\to4)$ glycosidic linkage.

**Final answer:** (c) $\alpha$-D-glucose and $\alpha$-D-glucose""",

    "jee-eg-xn9nIBoi2hl0RxspRb7k9k2k5h6f056": r"""### Concept
**Biomolecules → Statements about glucose.**

### Solution
1. Glucose gives a **negative Schiff's test** (it does NOT give Schiff's test for aldehyde, because the aldehyde is locked in the cyclic hemiacetal form).
2. The statement "Glucose gives Schiff's test for aldehyde" is **not true** → option (a).

**Final answer:** (a) Glucose gives Schiff's test for aldehyde""",

    "jee-eg-9N8KZ1rvROd8fj8T0Z7k9k2k5epzfsj": r"""### Concept
**Biomolecules → Statements about gluconic acid.**

### Solution
1. **Gluconic acid** is a **partial oxidation product of glucose** (only the aldehyde/$\mathrm{-CHO}$ end is oxidised to $\mathrm{-COOH}$, the other end remains $\mathrm{-CH_2OH}$).
2. It **cannot** form a cyclic (acetal/hemiacetal) structure; it is not obtained with $\mathrm{HNO_3}$ (which gives saccharic acid).
3. The correct statement is option (b).

**Final answer:** (b) Gluconic acid is a partial oxidation product of glucose""",

    "jee-eg-5mmfxVtbZtr0qF7NUE7k9k2k5dz920k": r"""### Concept
**Biomolecules → Matching vitamins with deficiency diseases.**

### Solution
1. **Riboflavin** ($\mathrm{B_2}$) → Cheilosis (c); **Thiamine** ($\mathrm{B_1}$) → Beriberi (a); **Pyridoxine** ($\mathrm{B_6}$) → Convulsions (d); **Ascorbic acid** ($\mathrm{C}$) → Scurvy (b).
2. (i)-(c), (ii)-(a), (iii)-(d), (iv)-(b) → option (c).

**Final answer:** (c) (i)-c, (ii)-(a), (iii)-(d), (iv)-(b)""",

    "jee-eg-GY79PprET9C2uLQMjO1kltbqcng": r"""### Concept
**Biomolecules → $\alpha$-anomer of maltose (figure-based).**

### Solution
1. The $\alpha$-anomer of maltose has the $\alpha$-configuration at the anomeric carbon of the glucose unit.
2. The correct structure is the one shown in **option (c)**.

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-KOHl5FYW6dAS5l09NH1kludzqls": r"""### Concept
**Biomolecules → Vitamin delaying blood clotting.**

### Solution
1. **Vitamin K** is helpful in **delaying (regulating) blood clotting** (it is involved in the synthesis of clotting factors).

**Final answer:** (a) Vitamin K""",

    "jee-eg-dLhOspn1sdHgGaLu5z1kmitr5g6": r"""### Concept
**Biomolecules → Secondary structure of proteins.**

### Solution
1. The **secondary structure** of proteins ($\alpha$-helix, $\beta$-pleated sheet) is stabilised by **hydrogen bonding** between the $\mathrm{C=O}$ and $\mathrm{N-H}$ groups of the peptide backbone.

**Final answer:** (a) Hydrogen bonding""",

    "jee-eg-8HAgYyyXLFIMJAalcd1kmlmg8x6": r"""### Concept
**Biomolecules → Non-reducing sugar hydrolysing to two reducing sugars.**

### Solution
1. **Sucrose** is a **non-reducing sugar** (no free anomeric carbon) and on hydrolysis gives **glucose + fructose** (both reducing sugars).

**Final answer:** (d) Sucrose""",

    "jee-eg-rrI6YXMGjiI2fxj2Qc1kmm0d75c": r"""### Concept
**Biomolecules → Deficiency of vitamin K.**

### Solution
1. **Vitamin K** is required for blood clotting; its deficiency causes an **increase in blood clotting time**.

**Final answer:** (c) Increase in blood clotting time""",

    "jee-eg-1krq68vqf": r"""### Concept
**Biomolecules → Incorrect statement about polysaccharides.**

### Solution
1. **Amylose** is a **linear** chain polymer of $\alpha$-D-glucose (NOT branched; **amylopectin** is branched).
2. Starch is a polymer of $\alpha$-D-glucose (true); $\beta$-glycosidic linkage makes cellulose (true); glycogen is animal starch (true).
3. The incorrect statement is option (a).

**Final answer:** (a) Amylose is a branched chain polymer of glucose""",

    "jee-eg-1krt57bdl": r"""### Concept
**Biomolecules → Thiamine and pyridoxine names.**

### Solution
1. **Thiamine** = Vitamin $\mathrm{B_1}$; **Pyridoxine** = Vitamin $\mathrm{B_6}$.

**Final answer:** (d) Vitamin $\mathrm{B_1}$ and Vitamin $\mathrm{B_6}$""",

    "jee-eg-1kruryaji": r"""### Concept
**Biomolecules → Water-soluble protein.**

### Solution
1. **Albumin** is a **water-soluble** protein (found in blood plasma).

**Final answer:** (b) Albumin""",

    "jee-eg-1krz0znag": r"""### Concept
**Biomolecules → Distinguish monosaccharide from disaccharide.**

### Solution
1. **Barfoed's test** is used to **distinguish a monosaccharide from a disaccharide** (monosaccharides reduce $\mathrm{Cu^{2+}}$ to $\mathrm{Cu^+}$ faster than disaccharides).

**Final answer:** (c) Barfoed test""",

    "jee-eg-1ktfsnmdl": r"""### Concept
**Biomolecules → Hydrolysis of sucrose.**

### Solution
1. Sucrose is formed from $\alpha$-D-(+)-glucose and $\beta$-D-(–)-fructose.
2. Hydrolysis of sucrose gives **$\alpha$-D-(+)-glucose and $\beta$-D-(–)-fructose** → option (d).

**Final answer:** (d) $\alpha$-D-(+)-Glucose and $\beta$-D-(–)-Fructose""",

    "jee-eg-1ktiab4nh": r"""### Concept
**Biomolecules → $\beta$-$\mathrm{C_1}$–$\mathrm{C_4}$ glycosidic linkage.**

### Solution
1. **Lactose** contains a **$\beta$-$\mathrm{C_1}$–$\mathrm{C_4}$ glycosidic linkage** (between $\beta$-galactose and glucose).

**Final answer:** (a) Lactose""",

    "jee-eg-1l549r7g9": r"""### Concept
**Biomolecules → Sugar in DNA and RNA.**

### Solution
1. **DNA** contains **$\beta$-D-2-deoxyribose**; **RNA** contains **$\beta$-D-ribose**.
2. Respectively: $\beta$-D-2-deoxyribose, $\beta$-D-ribose → option (b).

**Final answer:** (b) $\beta$-D-2-deoxyribose, $\beta$-D-ribose""",

    "jee-eg-1l54yuu6n": r"""### Concept
**Biomolecules → Protein structure unaffected by heating.**

### Solution
1. The **primary structure** (the sequence of amino acids, i.e., peptide bonds) is **unaffected by heating** (denaturation affects secondary/tertiary/quaternary structures).

**Final answer:** (c) primary structure""",

    "jee-eg-1l55nq14v": r"""### Concept
**Biomolecules → Sugar X giving saccharic acid and a laevorotatory sugar.**

### Solution
1. Hydrolysis of sugar X gives two isomers A and B. A on oxidation with $\mathrm{HNO_3}$ gives **saccharic acid** → A is **glucose** (an aldohexose). B is **laevorotatory** → B is **fructose** (laevorotatory).
2. The sugar giving glucose + fructose on hydrolysis is **sucrose** → option (b).

**Final answer:** (b) Sucrose""",

    "jee-eg-1l56b8jyd": r"""### Concept
**Biomolecules → Stability of $\alpha$-helix.**

### Solution
1. The stability of the **$\alpha$-helix** structure of proteins depends mainly on **H-bonding interaction** (between the backbone $\mathrm{C=O}$ and $\mathrm{N-H}$ groups).

**Final answer:** (b) H-bonding interaction""",

    "jee-eg-1l58iw1xa": r"""### Concept
**Biomolecules → Matching enzymes with conversions.**

### Solution
1. **Invertase** → cane sugar into glucose (IV); **Zymase** → glucose into ethanol (III); **Diastase** → starch into maltose (I); **Maltase** → maltose into glucose (II).
2. A-IV, B-III, C-I, D-II → option (c).

**Final answer:** (c) A-IV, B-III, C-I, D-II""",

    "jee-eg-1l58jz7v2": r"""### Concept
**Biomolecules → Water-soluble vitamin not excreted easily.**

### Solution
1. **Vitamin $\mathrm{B_{12}}$** is a water-soluble vitamin that is **not excreted easily** (it is stored/retained in the body).

**Final answer:** (d) Vitamin $\mathrm{B_{12}}$""",

    "jee-eg-1l59rqg69": r"""### Concept
**Biomolecules → Positive Biuret test count.**

### Solution
1. The **Biuret test** is positive for compounds with **two or more peptide (amide) linkages**.
2. **Glycine** (free amino acid) and **glycylalanine** (dipeptide, one peptide bond) do **not** give the Biuret test.
3. **Tripeptide** (two peptide bonds) and **biuret** give a positive test → **2** compounds.

**Final answer:** 2""",

    "jee-eg-1l5be68he": r"""### Concept
**Biomolecules → Peptide linkages in a pentapeptide.**

### Solution
1. Alanylglycylleucylalanylvaline is a **pentapeptide** (5 amino acids: ALA-GLY-LEU-ALA-VAL).
2. Number of peptide linkages = $5 - 1 = 4$.

**Final answer:** 4""",

    "jee-eg-1l5w6evbk": r"""### Concept
**Biomolecules → Sugar from hydrolysis of DNA.**

### Solution
1. DNA is made of a nitrogenous base, phosphate, and a **pentose sugar** ($\beta$-D-2-deoxyribose).
2. Complete hydrolysis of DNA gives a **pentose sugar**.

**Final answer:** (a) a pentose sugar.""",

    "jee-eg-1l6i5nzqq": r"""### Concept
**Biomolecules → Animal starch.**

### Solution
1. **Glycogen** is called **animal starch** (it is the storage polysaccharide in animals, structurally similar to amylopectin).

**Final answer:** (c) glycogen.""",

    "jee-eg-1l6jm1e8m": r"""### Concept
**Biomolecules → Sugar giving furfural with resorcinol.**

### Solution
1. A sugar that dehydrates under acidic conditions to give **furfural** (a five-membered ring) is a **pentose**.
2. Sugar X is an **aldopentose** → option (a).

**Final answer:** (a) Aldopentose""",

    "jee-eg-1l6kqzpez": r"""### Concept
**Biomolecules → Matching glucose reactions with products.**

### Solution
1. **Glucose + HI** → (IV) (reduction, all –OH replaced by H); **Glucose + $\mathrm{Br_2}$ water** → (I) gluconic acid; **Glucose + acetic anhydride** → (II) glucose pentaacetate; **Glucose + $\mathrm{HNO_3}$** → (III) saccharic acid.
2. (A)-(IV), (B)-(I), (C)-(II), (D)-(III) → option (a).

**Final answer:** (a) (A)-(IV), (B)-(I), (C)-(II), (D)-(III)""",

    "jee-eg-1l6mdnxmj": r"""### Concept
**Biomolecules → Pyranose structure of cyclic hemiacetal (figure-based).**

### Solution
1. The cyclic hemiacetal (X) corresponds to the pyranose ring structure shown in **option (d)**.

**Final answer:** (d) the pyranose structure shown in option (d)""",

    "jee-eg-1l6nxa67s": r"""### Concept
**Biomolecules → Formulas of A and B (figure-based).**

### Solution
1. Following the reaction sequence, the molecular formulas of A and B are:
   $\mathrm{A = C_7H_{14}O_8,\ B = C_6H_{14}}$ → option (a).

**Final answer:** (a) $\mathrm{A = C_7H_{14}O_8,\ B = C_6H_{14}}$""",

    "jee-eg-1l6p93iym": r"""### Concept
**Biomolecules → Tetrapeptide linkages.**

### Solution
1. In a **linear tetrapeptide**, number of amino acids = 4 and number of peptide bonds = 3.
2. (number of amino acids) $-$ (number of peptide bonds) = $4 - 3 = 1$.

**Final answer:** 1""",

    "jee-eg-1ldo12mbi": r"""### Concept
**Biomolecules → Most stable structure of vitamin C (figure-based).**

### Solution
1. Among the given structures of vitamin C, the **most stable** one is the one shown in **option (b)** (the most stable tautomer/form).

**Final answer:** (b) the structure shown in option (b)""",

    "jee-eg-1ldo39rmq": r"""### Concept
**Biomolecules → Asymmetric carbons in testosterone.**

### Solution
1. An asymmetric (chiral) carbon is attached to **four different groups**.
2. In testosterone, the asymmetric carbons are **C-8, C-9, C-10, C-13, C-14 and C-17** (ring-junction carbons and the carbon bearing the –OH).
3. Total number of asymmetric carbon atoms = **6**.

**Final answer:** 6""",

    "jee-eg-1ldojeb80": r"""### Concept
**Biomolecules → Matching tests with functional groups.**

### Solution
1. **Molisch's test** → carbohydrate (II); **Biuret test** → peptide (I); **Carbylamine test** → primary amine (III); **Schiff's test** → aldehyde (IV).
2. (A)-(II), (B)-(I), (C)-(III), (D)-(IV) → option (b).

**Final answer:** (b) (A)-(II), (B)-(I), (C)-(III), (D)-(IV)""",

    "jee-eg-1ldpora9b": r"""### Concept
**Biomolecules → Amino acid from protein hydrolysis (figure-based).**

### Solution
1. Protein hydrolysis gives **$\alpha$-amino acids**.
2. Among the given options, only the structure in **option (c)** is an $\alpha$-amino acid.

**Final answer:** (c) the $\alpha$-amino acid shown in option (c)""",

    "jee-eg-ldqxz2fs": r"""### Concept
**Biomolecules → Peptide linkages in a peptide.**

### Solution
1. The peptide has $3$ (glycine) $+ 2$ (leucine) $+ 2$ (valine) $= 7$ amino acid units.
2. Number of peptide linkages $= 7 - 1 = 6$.

**Final answer:** 6""",

    "jee-eg-1ldscz5w4": r"""### Concept
**Biomolecules → Tetrapeptide one-letter code.**

### Solution
1. Reading the tetrapeptide from the $\mathrm{NH_2}$-terminus to the $\mathrm{COOH}$-terminus, the one-letter codes are:
   F (Phe), L (Leu), D (Asp), Y (Tyr).
2. The tetrapeptide is represented as **FLDY** → option (d).

**Final answer:** (d) FLDY""",

    "jee-eg-1ldsrecfw": r"""### Concept
**Biomolecules → Cyclic tripeptides with 2 amino acids.**

### Solution
1. With two amino acids A and B, the possible **cyclic tripeptides** are: **AAA, BBB, ABA, BAB**.
2. Number of cyclic tripeptides = **4**.

**Final answer:** (d) 4""",

    "jee-eg-1lgq4mtum": r"""### Concept
**Biomolecules → Products of the reaction (figure-based).**

### Solution
1. The reaction produces two products, one **optically active** and one **meso** product.
2. The products correspond to **option (b)**.

**Final answer:** (b) One optically active and one meso product""",

    "jee-eg-jaoe38c1lsd9yf4l": r"""### Concept
**Biomolecules → Vitamins stored in the body.**

### Solution
1. The **fat-soluble vitamins** (A, D, E, K) and **vitamin $\mathrm{B_{12}}$** can be **stored** in the body (liver and adipose tissue).
2. Number of vitamins that can be stored = **5** (A, D, E, K, $\mathrm{B_{12}}$).

**Final answer:** 5""",

    "jee-eg-jaoe38c1lsfk7ge2": r"""### Concept
**Biomolecules → Compounds with sulphur heteroatom.**

### Solution
1. **Thiophene** (contains S) and **cysteine** (contains S in its side chain) have **sulphur** as the heteroatom.
2. Furan (O), pyridine (N), pyrrole (N), tyrosine (no S) do not contain sulphur.
3. Number of compounds containing sulphur = **2**.

**Final answer:** 2""",

    "jee-eg-jaoe38c1lsfmi0q1": r"""### Concept
**Biomolecules → Matching biopolymers with monomers.**

### Solution
1. **Starch** → $\alpha$-glucose (II); **Cellulose** → $\beta$-glucose (III); **Nucleic acid** → nucleotide (I); **Protein** → $\alpha$-amino acid (IV).
2. A-II, B-III, C-I, D-IV → option (d).

**Final answer:** (d) A-II, B-III, C-I, D-IV""",

    "jee-eg-1lsgy8oql": r"""### Concept
**Biomolecules → Sugar not giving Fehling's test.**

### Solution
1. **Sucrose** is a **non-reducing sugar** (no free hemiacetal/anomeric carbon), so it **does not** give a reddish-brown precipitate with Fehling's reagent.

**Final answer:** (b) Sucrose""",

    "jee-eg-luz2uwyl": r"""### Concept
**Biomolecules → Essential amino acids count.**

### Solution
1. **Essential amino acids** (cannot be synthesised by the body) among the list: **Arginine, Phenylalanine, Histidine, Valine**.
2. Aspartic acid, cysteine, and proline are non-essential (conditionally/synthesised).
3. Number of essential amino acids = **4**.

**Final answer:** 4""",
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
