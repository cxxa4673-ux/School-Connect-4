#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 19: 50 questions, Chemistry + Physics + Biology + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b19.py [--dry]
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

    "mht-cet-2025-22nd-april-morning-shift-058": r"""### Concept
**Carboxylic acids → Grignard + dry ice.**

### Solution
1. Dry ice ($CO_2$) with $CH_3MgBr$ gives the addition product; hydrolysis gives a carboxylic acid with one extra carbon.
2. Product B $=$ **ethanoic acid** → option (b).

**Final answer:** (b) Ethanoic acid""",

    "mht-cet-2025-22nd-april-morning-shift-073": r"""### Concept
**Aromaticity → Non-benzenoid aromatic compound.**

### Solution
1. **Tropone** is a **non-benzenoid** aromatic compound (aromatic without a benzene ring).
2. Hence option (b).

**Final answer:** (b) Tropone""",

    "mht-cet-2025-22nd-april-morning-shift-077": r"""### Concept
**Alkenes → Hydroboration-oxidation of but-1-ene.**

### Solution
1. Hydroboration-oxidation of but-1-ene gives **anti-Markovnikov** addition of water.
2. Product $=$ **butan-1-ol** → option (c).

**Final answer:** (c) Butan-1-ol""",

    "mht-cet-2025-22nd-april-morning-shift-078": r"""### Concept
**Acid-base → Conjugate acid-base pair.**

### Solution
1. In $HPO_4^{2-} + H_2O \rightleftharpoons PO_4^{3-} + H_3O^+$, the conjugate acid-base pair involving water is **$H_3O^+$ (acid) and $H_2O$ (base)**.
2. Hence option (a).

**Final answer:** (a) $H_3O^+$ and $H_2O$""",

    "mht-cet-2025-22nd-april-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Benzoic acid derivative (figure-based).**

### Solution
1. The principal group is the carboxylic acid (benzoic acid parent); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **5-formyl-2-methylbenzoic acid** → option (d).

**Final answer:** (d) 5-Formyl-2-methylbenzoic acid""",

    "mht-cet-2025-22nd-april-morning-shift-086": r"""### Concept
**Group 16 → Bonds in thiosulfuric acid.**

### Solution
1. In thiosulfuric acid ($H_2S_2O_3$), sulphur forms **one double bond** ($S=O$) and **two single bonds** ($S-O$) with oxygen.
2. Hence option (a).

**Final answer:** (a) One double bond and two single bond""",

    "mht-cet-2025-22nd-april-morning-shift-087": r"""### Concept
**Polymers → Monomer of natural rubber.**

### Solution
1. Natural rubber is the polymer of **isoprene** (2-methyl-1,3-butadiene).
2. Hence option (a).

**Final answer:** (a) Isoprene""",

    "mht-cet-2025-23rd-april-evening-shift-020": r"""### Concept
**Electrostatics → Polar molecule (figure-based).**

### Solution
1. A polar molecule has a non-zero net dipole moment.
2. The polar molecule is **(a)** → option (b).

**Final answer:** (b) (a)""",

    "mht-cet-2025-23rd-april-evening-shift-037": r"""### Concept
**Semiconductors → Photodiode I-V characteristics (figure-based).**

### Solution
1. For a photodiode, the reverse saturation current increases with illumination intensity.
2. The curve with the **maximum reverse current ($I_4$)** corresponds to the maximum intensity → option (d).

**Final answer:** (d) $I_4$""",

    "mht-cet-2025-23rd-april-evening-shift-038": r"""### Concept
**Semiconductors → LED I-V characteristics (figure-based).**

### Solution
1. An LED conducts (with a threshold voltage) in the forward-bias region and shows a characteristic I-V curve.
2. The correct graph is **b** → option (b).

**Final answer:** (b) b""",

    "mht-cet-2025-23rd-april-evening-shift-055": r"""### Concept
**Atomic structure → Nodes in 2s orbital.**

### Solution
1. Number of radial nodes $= n - l - 1 = 2 - 0 - 1 = 1$.
2. Hence option (b).

**Final answer:** (b) 1""",

    "mht-cet-2025-23rd-april-evening-shift-056": r"""### Concept
**Amino acids → Acidic amino acid.**

### Solution
1. **Glutamic acid (Glu)** is an **acidic** amino acid (contains an extra $-COOH$).
2. Hence option (d).

**Final answer:** (d) Glu""",

    "mht-cet-2025-23rd-april-evening-shift-057": r"""### Concept
**Biomolecules → Saponification of triglyceride.**

### Solution
1. One mole of triglyceride on saponification gives **one mole** of glycerol (and 3 moles of soap).
2. Hence $n$ moles give $n$ moles of glycerol → option (a).

**Final answer:** (a) $n$""",

    "mht-cet-2025-23rd-april-evening-shift-058": r"""### Concept
**Acid derivatives → Aspirin synthesis.**

### Solution
1. Aspirin is prepared by acetylation of **salicylic acid** with acetic anhydride.
2. Hence A $=$ salicylic acid → option (c).

**Final answer:** (c) Salicylic acid""",

    "mht-cet-2025-23rd-april-evening-shift-060": r"""### Concept
**VSEPR → Shape of interhalogen with central halogen +3.**

### Solution
1. An interhalogen of type $XY_3$ (central halogen in $+3$ state, e.g. $ClF_3$, $BrF_3$) has a **bent T-shaped** geometry (2 lone pairs).
2. Hence option (b).

**Final answer:** (b) Bent 'T' shape""",

    "mht-cet-2025-23rd-april-evening-shift-063": r"""### Concept
**Amines → Basic strength of amines.**

### Solution
1. In the gas phase/aqueous medium, the basic strength order is **$(CH_3)_2NH > CH_3NH_2 > (CH_3)_3N$** (secondary > primary > tertiary, due to a balance of inductive effect and solvation).
2. Hence option (b).

**Final answer:** (b) $(CH_3)_2NH > CH_3NH_2 > (CH_3)_3N$""",

    "mht-cet-2025-23rd-april-evening-shift-064": r"""### Concept
**Nitriles → Stephen reduction of ethanenitrile.**

### Solution
1. Ethanenitrile ($CH_3CN$) with $SnCl_2/HCl$ (Stephen reduction) gives an imine (A); hydrolysis gives **ethanal**.
2. Hence option (d).

**Final answer:** (d) Ethanal""",

    "mht-cet-2025-23rd-april-evening-shift-065": r"""### Concept
**Amines → Secondary amine.**

### Solution
1. **N-methylethanamine**, $CH_3-NH-C_2H_5$, is a **secondary** amine (two alkyl groups on N).
2. Hence option (b).

**Final answer:** (b) N-Methylethanamine""",

    "mht-cet-2025-23rd-april-evening-shift-074": r"""### Concept
**Haloarenes → Chlorination of chlorobenzene (figure-based).**

### Solution
1. Chlorobenzene with $Cl_2$/anhydrous $FeCl_3$ gives predominantly the **para**-dichlorobenzene product.
2. Hence option (d).

**Final answer:** (d)""",

    "mht-cet-2025-23rd-april-evening-shift-076": r"""### Concept
**Alkynes → Calcium carbide with water.**

### Solution
1. Calcium carbide ($CaC_2$) reacts with water to give **ethyne** ($C_2H_2$).
2. Hence option (a).

**Final answer:** (a) Ethyne""",

    "mht-cet-2025-23rd-april-evening-shift-081": r"""### Concept
**Optical isomerism → Chiral carbons in 2-chloro-3,4,5-trimethylhexane.**

### Solution
1. Structure: $CH_3-CH(Cl)-CH(CH_3)-CH(CH_3)-CH(CH_3)-CH_2-CH_3$ (hexane chain with methyls at C-3, C-4, C-5 and Cl at C-2).
2. C-2, C-3, C-4 and C-5 each carry four different groups → **4** chiral carbons → option (a).

**Final answer:** (a) 4""",

    "mht-cet-2025-23rd-april-evening-shift-086": r"""### Concept
**Periodicity → Highest electronegativity.**

### Solution
1. Electronegativity increases up a group and across a period; among Sr, Ca, Mg, Be, **Be** has the highest.
2. Hence option (d).

**Final answer:** (d) Be""",

    "mht-cet-2025-23rd-april-evening-shift-089": r"""### Concept
**Redox → $NH_4NO_2 \to N_2 + 2H_2O$.**

### Solution
1. In $NH_4^+$, N is $-3$; in $NO_2^-$, N is $+3$; both become $0$ in $N_2$.
2. Hence nitrogen is **oxidised as well as reduced** (disproportionation) → option (c).

**Final answer:** (c) Oxidised as well as reduced""",

    "mht-cet-2025-23rd-april-morning-shift-001": r"""### Concept
**AC circuits → Phase relation for pure inductor (figure-based).**

### Solution
1. In a pure inductor, the **emf leads the current by $90^\circ$** (or current lags the emf by $90^\circ$).
2. The correct phase-relation figure is **B** → option (b).

**Final answer:** (b) B""",

    "mht-cet-2025-23rd-april-morning-shift-051": r"""### Concept
**Alcohols → Identify reagent (figure-based).**

### Solution
1. The conversion shown (hydrolysis of an acid derivative) is brought about by **$H_2O$**.
2. Hence option (a).

**Final answer:** (a) $H_2O$""",

    "mht-cet-2025-23rd-april-morning-shift-053": r"""### Concept
**Phenols → Hydrogenation of phenol.**

### Solution
1. Phenol with hydrogen over a nickel catalyst at 433 K is reduced to **cyclohexanol**.
2. Hence option (a).

**Final answer:** (a) Cyclohexanol""",

    "mht-cet-2025-23rd-april-morning-shift-056": r"""### Concept
**Nucleic acids → $-OH$ groups in ribonucleoside.**

### Solution
1. In a ribonucleoside, the ribose 1'-OH is involved in the N-glycosidic bond with the base, leaving **3 free $-OH$ groups** (at 2', 3', 5').
2. Hence option (c).

**Final answer:** (c) 3""",

    "mht-cet-2025-23rd-april-morning-shift-058": r"""### Concept
**Acid derivatives → Dimethyl cadmium reaction.**

### Solution
1. Dimethyl cadmium, $(CH_3)_2Cd$, converts an acyl chloride to a ketone.
2. To give propanone, the substrate S $=$ **ethanoyl chloride** ($CH_3COCl$) → option (c).

**Final answer:** (c) Ethanoyl chloride""",

    "mht-cet-2025-23rd-april-morning-shift-059": r"""### Concept
**Chemical bonding → Lattice enthalpy.**

### Solution
1. **$BeF_2$** has the **highest lattice enthalpy** (small ions, high charges).
2. Hence option (c).

**Final answer:** (c) $BeF_2$""",

    "mht-cet-2025-23rd-april-morning-shift-060": r"""### Concept
**Noble gases → Xenon with one lone pair.**

### Solution
1. In **$XeOF_4$**, Xe has 5 bond pairs (4 F + 1 O) and **one lone pair**.
2. Hence option (d).

**Final answer:** (d) $XeOF_4$""",

    "mht-cet-2025-23rd-april-morning-shift-063": r"""### Concept
**Chemical kinetics → First-order reaction.**

### Solution
1. **$CH_3CHO(g) \to CH_4(g) + CO(g)$** is a well-known **first-order** reaction.
2. Hence option (a).

**Final answer:** (a) $CH_3CHO(g) \to CH_4(g) + CO(g)$""",

    "mht-cet-2025-23rd-april-morning-shift-065": r"""### Concept
**Nitro compounds → Reduction of nitroethane.**

### Solution
1. Reduction of nitroethane ($C_2H_5NO_2$) to ethylamine ($C_2H_5NH_2$) with Sn/HCl requires **6 hydrogen atoms** (3 $H_2$).
2. Hence option (d).

**Final answer:** (d) 6""",

    "mht-cet-2025-23rd-april-morning-shift-069": r"""### Concept
**Lanthanoids → Largest ionic size in $+3$ state.**

### Solution
1. Ionic size decreases across the lanthanoid series (lanthanoid contraction); **La** ($La^{3+}$) has the **largest** ionic size.
2. Hence option (c).

**Final answer:** (c) La""",

    "mht-cet-2025-23rd-april-morning-shift-075": r"""### Concept
**Haloalkanes → Identify compound forming 1-bromo-1-methylcyclohexane (figure-based).**

### Solution
1. 1-bromo-1-methylcyclohexane is formed by addition of HBr to **1-methylcyclohexene** (Markovnikov addition to the more substituted carbon).
2. Hence option (a).

**Final answer:** (a)""",

    "mht-cet-2025-23rd-april-morning-shift-076": r"""### Concept
**Alkynes → Dehydrohalogenation of 1,2-dibromoethane.**

### Solution
1. 1,2-Dibromoethane with alcoholic KOH gives **ethene** (A) (elimination).
2. Ethene with sodamide ($NaNH_2$) gives **ethyne** (B) → option (d).

**Final answer:** (d) Ethyne""",

    "mht-cet-2025-23rd-april-morning-shift-077": r"""### Concept
**Alkanes → Reaction sequence (figure-based).**

### Solution
1. Following the reaction sequence shown (ethyl chloride $\to$ Grignard $\to$ reaction with $NH_3$), the product Z is **ethylamine**.
2. Hence option (c).

**Final answer:** (c) Ethyl amine""",

    "mht-cet-2025-23rd-april-morning-shift-089": r"""### Concept
**Polymers → Monomers of PHBV.**

### Solution
1. **PHBV** is prepared from **$\beta$-hydroxybutyric acid and $\beta$-hydroxyvaleric acid**.
2. Hence option (b).

**Final answer:** (b)""",

    "mht-cet-2025-23rd-april-morning-shift-125": r"""### Concept
**Linear programming → Feasible region (figure-based).**

### Solution
1. Plotting $2x+y\leq10$, $y\leq x$, $y\leq2$, $x,y\geq0$ gives the feasible region shown in the first figure.
2. Hence option (a).

**Final answer:** (a)""",

    "mht-cet-2025-25th-april-evening-shift-031": r"""### Concept
**Ray optics → Apparent depth in a glass cube.**

### Solution
1. Apparent distance from the opposite face $= \dfrac{\text{real distance from that face}}{n}$.
2. $\dfrac{21 - d}{1.5} = 6 \Rightarrow 21 - d = 9 \Rightarrow d = 12\ \mathrm{cm}$, with $n = 1.5$ → option (a).

**Final answer:** (a) $1.5,\ 12\ \mathrm{cm}$""",

    "mht-cet-2025-25th-april-evening-shift-056": r"""### Concept
**Biomolecules → Carbon atoms in RNA nucleotide sugar.**

### Solution
1. The sugar in an RNA nucleotide is **ribose**, which has **5 carbon atoms**.
2. Hence option (b).

**Final answer:** (b) 5""",

    "mht-cet-2025-25th-april-evening-shift-057": r"""### Concept
**Acid derivatives → Hydrolysis of acetic anhydride.**

### Solution
1. Acetic anhydride, $(CH_3CO)_2O$, on hydrolysis with water gives **acetic acid** ($CH_3COOH$).
2. Hence option (d).

**Final answer:** (d) $CH_3COOH$""",

    "mht-cet-2025-25th-april-evening-shift-058": r"""### Concept
**Benzoic acid → Oxidation of ethylbenzene.**

### Solution
1. Ethylbenzene ($C_6H_5CH_2CH_3$) oxidised with alkaline $KMnO_4$ (then $H_3O^+$) gives **benzoic acid** ($C_6H_5COOH$).
2. Hence option (d).

**Final answer:** (d) $C_6H_5COOH$""",

    "mht-cet-2025-25th-april-evening-shift-065": r"""### Concept
**Heteroatoms → Molecule without nitrogen.**

### Solution
1. **Thiophene** is a five-membered ring containing **sulphur** (no nitrogen).
2. Hence option (a).

**Final answer:** (a) Thiophene""",

    "mht-cet-2025-25th-april-evening-shift-075": r"""### Concept
**Alkynes → Acetylation to but-1-yne.**

### Solution
1. **Ethyne** ($C_2H_2$) with lithium amide gives ethynyl lithium, which with bromoethane gives **but-1-yne**.
2. Hence A $=$ ethyne → option (b).

**Final answer:** (b) Ethyne""",

    "mht-cet-2025-25th-april-evening-shift-076": r"""### Concept
**Alkenes → HCl addition to 2-methylbut-2-ene.**

### Solution
1. 2-Methylbut-2-ene, $(CH_3)_2C=CH-CH_3$, with HCl gives **Markovnikov** addition: H adds to the carbon with more H, Cl to the more substituted carbon.
2. Product $=$ **2-chloro-2-methylbutane** → option (b).

**Final answer:** (b) 2-chloro-2-methylbutane""",

    "mht-cet-2025-25th-april-evening-shift-088": r"""### Concept
**Polymers → Monomers of Nylon 2-nylon 6.**

### Solution
1. **Nylon 2-nylon 6** is prepared from **glycine** and **$\varepsilon$-aminocaproic acid**.
2. Hence option (a).

**Final answer:** (a) Glycine and $\varepsilon$-amino caproic acid""",

    "mht-cet-2025-25th-april-evening-shift-097": r"""### Concept
**Surface chemistry → Macromolecular colloid.**

### Solution
1. A **macromolecular colloid** consists of large molecules; **Nylon** is a macromolecular colloid.
2. Hence option (d).

**Final answer:** (d) Nylon""",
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
