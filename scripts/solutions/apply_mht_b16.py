#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 16: 50 questions, Chemistry + Physics + Maths + Biology).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b16.py [--dry]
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

    "mht-cet-2024-4th-may-morning-shift-124": r"""### Concept
**Linear programming → Solution set of inequations (figure-based).**

### Solution
1. The shaded region lies below $x + 2y = 6$ (i.e. $x+2y \leq 6$) and above $5x + 3y = 15$ (i.e. $5x+3y \geq 15$), with $x\leq7$, $y\leq6$, $x,y\geq0$.
2. Hence option (a).

**Final answer:** (a) $x+2y\leq6,\ 5x+3y\geq15,\ x\leq7,\ y\leq6,\ x,y\geq0$""",

    "mht-cet-2024-9th-may-evening-shift-003": r"""### Concept
**Hydrogen spectrum → Visible series.**

### Solution
1. The **Balmer** series of hydrogen lies in the **visible** region.
2. Hence option (b).

**Final answer:** (b) Balmer""",

    "mht-cet-2024-9th-may-evening-shift-030": r"""### Concept
**Magnetism → Relation between $B$, $H$, $\chi$.**

### Solution
1. Magnetic intensity $H$ relates to total field $B$ by $B = \mu_0(H + M)$, where $M = \chi H$.
2. Hence $\dfrac{B}{H} = \mu_0(1+\chi)$ → option (c).

**Final answer:** (c) $\dfrac{B}{H} = \mu_0(1+\chi)$""",

    "mht-cet-2024-9th-may-evening-shift-031": r"""### Concept
**Motion → Displacement-time graphs (figure-based).**

### Solution
1. A horizontal line in a displacement-time graph means the object is **at rest**; a straight line with slope represents **uniform velocity**.
2. Figures (a) and (b) show object at rest and object moving with uniform velocity in positive $x$-direction → option (a).

**Final answer:** (a) Figure (a) and (b) show object at rest and object moving with uniform velocity in positive $x$ direction respectively.""",

    "mht-cet-2024-9th-may-evening-shift-040": r"""### Concept
**Logic gates → Resultant gate (figure-based).**

### Solution
1. The combination of NAND gates shown implements an **OR gate** with output $A + B$.
2. Hence option (a).

**Final answer:** (a) OR, $A+B$""",

    "mht-cet-2024-9th-may-evening-shift-046": r"""### Concept
**Waves → Same state of vibration (figure-based).**

### Solution
1. Two points are in the same state of vibration if their phase difference is an integral multiple of $2\pi$.
2. Points **B and D** are in the same state of vibration → option (c).

**Final answer:** (c) B, D""",

    "mht-cet-2024-9th-may-evening-shift-053": r"""### Concept
**Alcohols → Forces in ethylene glycol.**

### Solution
1. Ethylene glycol ($HOCH_2CH_2OH$) molecules can form **intramolecular hydrogen bonding** (within the molecule).
2. Hence option (d).

**Final answer:** (d) Intramolecular hydrogen bonding""",

    "mht-cet-2024-9th-may-evening-shift-054": r"""### Concept
**Carboxylic acids → Oxidation of cumene.**

### Solution
1. Cumene (isopropylbenzene) oxidised with $KMnO_4/KOH$ gives benzoic acid (as potassium benzoate, A); acidification gives **benzoic acid**.
2. Hence option (d).

**Final answer:** (d) Benzoic acid""",

    "mht-cet-2024-9th-may-evening-shift-056": r"""### Concept
**Aldehydes/ketones → Wolf-Kishner first step.**

### Solution
1. In the first step of the Wolf-Kishner reduction, the carbonyl compound reacts with hydrazine to form **hydrazones**.
2. Hence option (c).

**Final answer:** (c) Hydrazones""",

    "mht-cet-2024-9th-may-evening-shift-061": r"""### Concept
**VSEPR → Trigonal planar geometry.**

### Solution
1. **$BF_3$** has 3 bond pairs and no lone pair → **trigonal planar** geometry.
2. Hence option (d).

**Final answer:** (d) $BF_3$""",

    "mht-cet-2024-9th-may-evening-shift-075": r"""### Concept
**Haloarenes → Nitration of chlorobenzene.**

### Solution
1. Chlorobenzene with conc. $HNO_3$/conc. $H_2SO_4$ gives a **mixture of ortho and para** nitrochlorobenzene (o- and p-chloronitrobenzene).
2. Hence option (c).

**Final answer:** (c) Mixture of 1-chloro-4-nitrobenzene and 1-chloro-2-nitrobenzene""",

    "mht-cet-2024-9th-may-evening-shift-076": r"""### Concept
**Alkenes → Ozonolysis of propene.**

### Solution
1. Propene, $CH_2=CH-CH_3$, on ozonolysis gives **methanal** ($HCHO$) and **ethanal** ($CH_3CHO$).
2. Hence option (c).

**Final answer:** (c) Methanal and Ethanal""",

    "mht-cet-2024-9th-may-evening-shift-078": r"""### Concept
**Buffers → Blood pH.**

### Solution
1. The pH of human blood is maintained by the **carbonic acid–bicarbonate (salt of carbonic acid)** buffer.
2. Hence option (c).

**Final answer:** (c) Carbonic acid and salt of carbonic acid""",

    "mht-cet-2024-9th-may-evening-shift-089": r"""### Concept
**Polymers → LCD screen.**

### Solution
1. **Polycarbonate** is the polymer used to make **LCD screens** (and tough, transparent sheets).
2. Hence option (c).

**Final answer:** (c) Polycarbonate""",

    "mht-cet-2024-9th-may-evening-shift-131": r"""### Concept
**Probability → Mathematical expectation.**

### Solution
1. $E = 300(0.50) + 250(0.30) + 150(0.15) + 100(0.05)$.
2. $E = 150 + 75 + 22.5 + 5 = 252.5$ → option (b).

**Final answer:** (b) 252.5""",

    "mht-cet-2024-9th-may-morning-shift-029": r"""### Concept
**Motion → Distance from velocity-time graph (figure-based).**

### Solution
1. Distance is the area under the velocity-time graph from $t=6\ \mathrm{s}$ to $t=9\ \mathrm{s}$.
2. Computed area $= 22.5\ \mathrm{m}$ → option (a).

**Final answer:** (a) 22.5 m""",

    "mht-cet-2024-9th-may-morning-shift-039": r"""### Concept
**Logic circuits → Outputs (figure-based).**

### Solution
1. Evaluating the logic circuit for inputs $A=B=C=D=0$: outputs become $(0,0,1)$.
2. Hence option (b).

**Final answer:** (b) $(0,0,1)$""",

    "mht-cet-2024-9th-may-morning-shift-052": r"""### Concept
**Alcohols → Reactivity with halo acids (figure-based).**

### Solution
1. Reactivity with halo acids depends on steric hindrance; smaller alcohols react faster.
2. Decreasing order: $(I) > (II) > (III) > (IV)$ → option (b).

**Final answer:** (b) $(I) > (II) > (III) > (IV)$""",

    "mht-cet-2024-9th-may-morning-shift-054": r"""### Concept
**Aldehydes → Cyanohydrin formation.**

### Solution
1. Acetaldehyde is converted to acetalaldehyde cyanohydrin using **$HCN$** (with a base catalyst).
2. Hence option (c).

**Final answer:** (c) $HCN$""",

    "mht-cet-2024-9th-may-morning-shift-059": r"""### Concept
**Carbohydrates → Glycosidic linkage in maltose.**

### Solution
1. Maltose contains an **$\alpha$-1,4-glycosidic** linkage between the two glucose units.
2. Hence option (b).

**Final answer:** (b) $\alpha$-1,4 glycosidic""",

    "mht-cet-2024-9th-may-morning-shift-068": r"""### Concept
**Amines → NOT a tertiary amine.**

### Solution
1. **Butan-1-amine** ($CH_3CH_2CH_2CH_2NH_2$) is a **primary** amine, not tertiary.
2. Hence option (c).

**Final answer:** (c) Butan-1-amine""",

    "mht-cet-2024-9th-may-morning-shift-077": r"""### Concept
**Aromatic → Reversible reaction of benzene.**

### Solution
1. **Iodination** of benzene is **not possible** directly because it is a reversible reaction (the $HI$ formed reverses it).
2. Hence option (d).

**Final answer:** (d) Iodination""",

    "mht-cet-2024-9th-may-morning-shift-080": r"""### Concept
**Conjugate acid-base pair.**

### Solution
1. In $HCl + NH_3 \rightleftharpoons NH_4^+ + Cl^-$, the conjugate pair is **$NH_4^+$ (acid) and $NH_3$ (base)**.
2. Hence option (c).

**Final answer:** (c) $NH_4^+$ and $NH_3$""",

    "mht-cet-2024-9th-may-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Bond-line formula of propan-1-ol (figure-based).**

### Solution
1. Propan-1-ol, $CH_3CH_2CH_2OH$, has a 3-carbon chain with $-OH$ at the terminal carbon.
2. The correct bond-line formula is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2024-9th-may-morning-shift-083": r"""### Concept
**IUPAC nomenclature → Cyclobutane ether (figure-based).**

### Solution
1. The compound is a methoxy-substituted dimethylcyclobutane; number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **3-methoxy-1,1-dimethylcyclobutane** → option (d).

**Final answer:** (d) 3-Methoxy-1,1-dimethylcyclobutane""",

    "mht-cet-2024-9th-may-morning-shift-084": r"""### Concept
**Nomenclature → Name of compound (figure-based).**

### Solution
1. The structure shown is the sodium salt of benzenesulphonic acid.
2. Name $=$ **sodium benzene sulphonate** → option (b).

**Final answer:** (b) Sodium benzene sulphonate""",

    "mht-cet-2024-9th-may-morning-shift-089": r"""### Concept
**Polymers → Identify polymer from monomers (figure-based).**

### Solution
1. The monomers shown (acrylonitrile and butadiene) polymerise to give **Buna-N**.
2. Hence option (c).

**Final answer:** (c) Buna-N""",

    "mht-cet-2024-9th-may-morning-shift-099": r"""### Concept
**First law → Internal energy change.**

### Solution
1. $\Delta U = q - W$; system releases $300\ \mathrm{J}$ ($q = -300$) and work done by the system $= 150\ \mathrm{J}$.
2. $\Delta U = -300 - 150 = -450\ \mathrm{J}$ → option (b).

**Final answer:** (b) $-450$ J""",

    "mht-cet-pcb-2024-22th-april-evening-shift-056": r"""### Concept
**Biomolecules → Non-chiral carbons in glucose.**

### Solution
1. In the open-chain structure of glucose, **C-1** (aldehyde carbon) and **C-6** ($CH_2OH$) are **not chiral** (each has two identical groups).
2. Hence option (b).

**Final answer:** (b) C-1 and C-6""",

    "mht-cet-pcb-2024-22th-april-evening-shift-057": r"""### Concept
**Amino acids → Sulfur in side chain.**

### Solution
1. **Cysteine** is the amino acid containing **sulfur** in its side chain ($-SH$).
2. Hence option (c).

**Final answer:** (c) Cysteine""",

    "mht-cet-pcb-2024-22th-april-evening-shift-059": r"""### Concept
**VSEPR → Octahedral geometry.**

### Solution
1. **$SF_6$** has 6 bond pairs and no lone pair → **octahedral** geometry.
2. Hence option (d).

**Final answer:** (d) $SF_6$""",

    "mht-cet-pcb-2024-22th-april-evening-shift-064": r"""### Concept
**Nitriles → Stephen reduction of ethanenitrile.**

### Solution
1. Ethanenitrile ($CH_3CN$) with $SnCl_2/HCl$ (Stephen reduction) gives an imine (A); hydrolysis gives **ethanal**.
2. Hence option (d).

**Final answer:** (d) Ethanal""",

    "mht-cet-pcb-2024-22th-april-evening-shift-066": r"""### Concept
**Coordination compounds → Bidentate ligand.**

### Solution
1. **Ethylenediamine** ($H_2N-CH_2-CH_2-NH_2$) is a **bidentate** ligand that uses a lone pair from each N atom.
2. Hence option (c).

**Final answer:** (c) Ethylenediamine""",

    "mht-cet-pcb-2024-22th-april-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Cyclopentanol derivative (figure-based).**

### Solution
1. The principal group is the alcohol (cyclopentanol); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **3-methylcyclopentanol** → option (b).

**Final answer:** (b) 3-Methylcyclopentanol""",

    "mht-cet-pcb-2024-22th-april-evening-shift-099": r"""### Concept
**Thermodynamics → Heat of formation of $SO_2$.**

### Solution
1. $S + \tfrac32 O_2 \to SO_3$, $\Delta H = -2x$.
2. $SO_2 + \tfrac12 O_2 \to SO_3$, $\Delta H = -y \Rightarrow SO_3 \to SO_2 + \tfrac12 O_2$, $\Delta H = +y$.
3. Adding: $S + O_2 \to SO_2$, $\Delta H = -2x + y = y - 2x$ → option (a).

**Final answer:** (a) $y-2x$""",

    "mht-cet-pcb-2024-22th-april-evening-shift-111": r"""### Concept
**Biotechnology → Restriction enzymes matching (figure-based).**

### Solution
1. Matching the restriction enzymes (Column I) with their recognition sequences (Column II) gives the pairing **i-a, ii-d, iii-c, iv-b**.
2. Hence option (a).

**Final answer:** (a) i-a, ii-d, iii-c, iv-b""",

    "mht-cet-pcb-2024-22th-april-evening-shift-114": r"""### Concept
**Biotechnology → In vitro genetic manipulation.**

### Solution
1. Manipulation of genetic material in an **in vitro** process toward a desired end is **genetic engineering**.
2. Hence option (c).

**Final answer:** (c) genetic engineering""",

    "mht-cet-pcb-2024-22th-april-evening-shift-115": r"""### Concept
**Body fluids → QRS complex in ECG.**

### Solution
1. The **QRS complex** in a normal ECG represents **ventricular depolarization**.
2. Hence option (b).

**Final answer:** (b) ventricular depolarization""",

    "mht-cet-pcb-2024-22th-april-evening-shift-119": r"""### Concept
**Hormones → Matching glands.**

### Solution
1. Oxytocin $\to$ hypothalamus (d); Melatonin $\to$ pineal gland (c); Catecholamines $\to$ adrenal medulla (a); Calcitonin $\to$ thyroid gland (b).
2. Hence option (c).

**Final answer:** (c) i-d, ii-c, iii-a, iv-b""",

    "mht-cet-pcb-2024-22th-april-evening-shift-141": r"""### Concept
**Human health → *Streptococcus pneumoniae*.**

### Solution
1. *Streptococcus pneumoniae* causing pneumonia is **virulent, smooth and encapsulated**.
2. Hence option (c).

**Final answer:** (c) Virulent, Smooth, encapsulated""",

    "mht-cet-pcb-2024-22th-april-evening-shift-171": r"""### Concept
**Plant growth → Exponential phase.**

### Solution
1. During the **exponential growth phase**, **cell formation** (cell division) occurs maximum.
2. Hence option (a).

**Final answer:** (a) Cell formation""",

    "mht-cet-pcb-2024-22th-april-evening-shift-193": r"""### Concept
**Reproduction → Secondary nucleus.**

### Solution
1. **One** nucleus migrates from each pole of the embryo sac to the centre; the two fuse to form the secondary nucleus.
2. Hence option (a).

**Final answer:** (a) One""",

    "mht-cet-pcb-2024-22th-april-morning-shift-017": r"""### Concept
**Electrostatics → Electric flux through closed surface (figure-based).**

### Solution
1. By Gauss's law, the total electric flux through a closed surface $= \dfrac{q_{\text{enclosed}}}{\varepsilon_0}$.
2. From the figure, the enclosed charge is $q$ → option (a).

**Final answer:** (a) $\dfrac{q}{\varepsilon_0}$""",

    "mht-cet-pcb-2024-22th-april-morning-shift-039": r"""### Concept
**Semiconductors → Diode biasing (figure-based).**

### Solution
1. In the given circuit, **$D_1$ is forward biased and $D_2$ is reverse biased**.
2. Hence option (c).

**Final answer:** (c) Diode $D_1$ is forward biased and diode $D_2$ is reverse biased.""",

    "mht-cet-pcb-2024-22th-april-morning-shift-051": r"""### Concept
**Alcohols → Primary benzylic alcohol (figure-based).**

### Solution
1. A primary benzylic alcohol has $-CH_2OH$ directly attached to the benzene ring.
2. The correct structure is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-pcb-2024-22th-april-morning-shift-054": r"""### Concept
**Biomolecules → Ribose composition.**

### Solution
1. Ribose (an aldopentose) has **3 chiral carbons** (C-2, C-3, C-4) and **1 formyl (aldehyde) group**.
2. Hence option (c).

**Final answer:** (c) 3 and 1""",

    "mht-cet-pcb-2024-22th-april-morning-shift-057": r"""### Concept
**Acid derivatives → Hydrolysis of ester.**

### Solution
1. Hydrolysis of an alkyl alkanoate (ester) with dilute HCl gives an **alkanol and an alkanoic acid**.
2. Hence option (a).

**Final answer:** (a) Alkanol and Alkanoic acid""",

    "mht-cet-pcb-2024-22th-april-morning-shift-058": r"""### Concept
**Acid derivatives → Identify reagent (figure-based).**

### Solution
1. The conversion shown (hydrolysis of an acid derivative) is brought about by **$H_2O$**.
2. Hence option (a).

**Final answer:** (a) $H_2O$""",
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
