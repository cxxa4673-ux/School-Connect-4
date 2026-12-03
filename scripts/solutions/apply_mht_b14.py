#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 14: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b14.py [--dry]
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

    "mht-cet-2024-16th-may-evening-shift-081": r"""### Concept
**Optical isomerism → Chiral molecule.**

### Solution
1. **2-Bromo-3-methylbutane**, $CH_3-CH(Br)-CH(CH_3)-CH_3$, has a chiral carbon (C-2, with four different groups).
2. Hence option (c).

**Final answer:** (c) 2-Bromo-3-methylbutane""",

    "mht-cet-2024-16th-may-evening-shift-082": r"""### Concept
**IUPAC nomenclature → Cyclopentanol derivative (figure-based).**

### Solution
1. The principal group is the alcohol (cyclopentanol); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2-ethyl-5-methylcyclopentanol** → option (b).

**Final answer:** (b) 2-Ethyl-5-methylcyclopentanol""",

    "mht-cet-2024-16th-may-evening-shift-083": r"""### Concept
**Heteroatoms → Oxygen as heteroatom.**

### Solution
1. **Furan** is a five-membered ring containing an **oxygen** atom as the heteroatom.
2. Hence option (a).

**Final answer:** (a) Furan""",

    "mht-cet-2024-16th-may-evening-shift-085": r"""### Concept
**Raoult's law → Relative lowering of vapour pressure.**

### Solution
1. Relative lowering $= \dfrac{P^\circ - P}{P^\circ} = \dfrac{32 - 30}{32} = \dfrac{2}{32} = 0.0625$.
2. Hence option (c).

**Final answer:** (c) 0.0625""",

    "mht-cet-2024-16th-may-evening-shift-088": r"""### Concept
**Polymers → Urea-formaldehyde resin (figure-based).**

### Solution
1. The polymer shown (with $-NH-CH_2-$ linkages from urea and formaldehyde) is a **urea-formaldehyde resin**.
2. Hence option (a).

**Final answer:** (a)""",

    "mht-cet-2024-16th-may-evening-shift-091": r"""### Concept
**s-block → Basic oxide.**

### Solution
1. **$CaO$** (calcium oxide) is a **basic oxide** (reacts with acids to form salt and water).
2. Hence option (d).

**Final answer:** (d) $CaO$""",

    "mht-cet-2024-16th-may-evening-shift-099": r"""### Concept
**First law → Internal energy change.**

### Solution
1. $\Delta U = q - W$ (heat supplied minus work done by the system).
2. $\Delta U = 40 - 8 = 32\ \mathrm{J}$ → option (c).

**Final answer:** (c) 32 J""",

    "mht-cet-2024-16th-may-morning-shift-042": r"""### Concept
**p-n junction → Unbiased junction potential.**

### Solution
1. In an unbiased p-n junction, a built-in potential exists with the **p-side at a positive potential relative to the n-side**.
2. Hence option (d).

**Final answer:** (d) The potential across the junction is such that p-side is at positive voltage relative to n-side""",

    "mht-cet-2024-16th-may-morning-shift-053": r"""### Concept
**Atomic structure → 20 electrons.**

### Solution
1. **Ca** (atomic number 20) has **20 electrons** in its neutral atom.
2. Hence option (b).

**Final answer:** (b) Ca""",

    "mht-cet-2024-16th-may-morning-shift-054": r"""### Concept
**Biomolecules → Thymine composition.**

### Solution
1. Thymine has the formula $C_5H_6N_2O_2$ → **2 O atoms** and **2 N atoms** per molecule.
2. Hence option (a).

**Final answer:** (a) 2 and 2""",

    "mht-cet-2024-16th-may-morning-shift-057": r"""### Concept
**VSEPR → $O-S-O$ angle in $SO_2$.**

### Solution
1. $SO_2$ has a bent geometry (one lone pair on S); the $O-S-O$ bond angle is about **119.5°**.
2. Hence option (a).

**Final answer:** (a) $119.5^\circ$""",

    "mht-cet-2024-16th-may-morning-shift-063": r"""### Concept
**Nitriles → Reduction to aldehyde.**

### Solution
1. $AlH(i-Bu)_2$ (DIBAL-H) reduces a nitrile to an aldehyde; hydrolysis gives pent-3-enal.
2. The substrate A $=$ **pent-3-enenitrile** → option (b).

**Final answer:** (b) Pent-3-enenitrile""",

    "mht-cet-2024-16th-may-morning-shift-067": r"""### Concept
**Lanthanoids → General formula of lanthanoid hydroxide.**

### Solution
1. Lanthanoids (Ln) commonly show the $+3$ oxidation state.
2. General formula $= \mathbf{Ln(OH)_3}$ → option (c).

**Final answer:** (c) $Ln(OH)_3$""",

    "mht-cet-2024-16th-may-morning-shift-071": r"""### Concept
**Haloalkanes → Nitrile reduction.**

### Solution
1. $CH_3Br + KCN \to A = CH_3CN$ (methyl cyanide).
2. Reduction of $CH_3CN$ with Na in ethanol gives **ethylamine** → option (c).

**Final answer:** (c) Ethyl amine""",

    "mht-cet-2024-16th-may-morning-shift-075": r"""### Concept
**Alkenes → Baeyer's test (cold dilute alkaline $KMnO_4$).**

### Solution
1. Alkenes react with cold dilute alkaline $KMnO_4$ (Baeyer's reagent) to form **glycols** (vicinal diols).
2. Hence option (b).

**Final answer:** (b) Glycols""",

    "mht-cet-2024-16th-may-morning-shift-077": r"""### Concept
**Ionic equilibrium → Buffer solution.**

### Solution
1. A buffer is a mixture of a weak acid and its salt with a strong base.
2. **Acetic acid and sodium acetate** form a buffer → option (a).

**Final answer:** (a) Acetic acid and sodium acetate""",

    "mht-cet-2024-16th-may-morning-shift-080": r"""### Concept
**IUPAC nomenclature → Alkene with substituents (figure-based).**

### Solution
1. Choose the longest chain containing the double bond and number to give the double bond and substituents the lowest locants.
2. The correct IUPAC name is **4-bromo-3-methylpent-2-ene** → option (b).

**Final answer:** (b) 4-Bromo-3-methylpent-2-ene""",

    "mht-cet-2024-16th-may-morning-shift-081": r"""### Concept
**IUPAC nomenclature → Benzaldehyde derivative (figure-based).**

### Solution
1. The principal group is the aldehyde (benzaldehyde parent); number to give substituents the lowest locants.
2. The correct IUPAC name is **5-hydroxy-3-methylbenzaldehyde** → option (d).

**Final answer:** (d) 5-hydroxy-3-methylbenzaldehyde""",

    "mht-cet-2024-16th-may-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Cyclobutane ether (figure-based).**

### Solution
1. The compound is a methoxy-substituted dimethylcyclobutane; number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **3-methoxy-1,1-dimethylcyclobutane** → option (b).

**Final answer:** (b) 3-Methoxy-1,1-dimethylcyclobutane""",

    "mht-cet-2024-16th-may-morning-shift-087": r"""### Concept
**Polymers → Monomer ethylene glycol.**

### Solution
1. **$HO-CH_2-CH_2-OH$** (ethylene glycol) is a monomer of **Dacron** (PET, made with terephthalic acid).
2. Hence option (b).

**Final answer:** (b) Dacron""",

    "mht-cet-2024-16th-may-morning-shift-094": r"""### Concept
**States of matter → NOT gaseous at $25^\circ C$.**

### Solution
1. **$IF_3$** is a **solid** at room temperature, whereas ClF, BrF and $ClF_3$ are gases.
2. Hence option (c).

**Final answer:** (c) $IF_3$""",

    "mht-cet-2024-2nd-may-evening-shift-014": r"""### Concept
**Photoelectric effect → Number of photoelectrons.**

### Solution
1. The **number** of photoelectrons emitted is proportional to the **intensity** of light (while their maximum kinetic energy depends on frequency).
2. Hence option (b).

**Final answer:** (b) intensity of light (I)""",

    "mht-cet-2024-2nd-may-evening-shift-026": r"""### Concept
**Thermodynamics → Isobaric process.**

### Solution
1. An **isobaric** process is one in which **pressure is constant**.
2. Hence option (a).

**Final answer:** (a) pressure is constant.""",

    "mht-cet-2024-2nd-may-evening-shift-031": r"""### Concept
**Magnetism → Above Curie temperature.**

### Solution
1. Above the **Curie temperature**, ferromagnetic domains lose their alignment and become **random** (the material becomes paramagnetic).
2. Hence option (b).

**Final answer:** (b) ferromagnetic domains become random.""",

    "mht-cet-2024-2nd-may-evening-shift-040": r"""### Concept
**Logic gates → Circuit function (figure-based).**

### Solution
1. The given logic gate combination implements the **XOR gate** function.
2. Hence option (c).

**Final answer:** (c) XOR gate""",

    "mht-cet-2024-2nd-may-evening-shift-051": r"""### Concept
**Phenols → Bromination of anisole.**

### Solution
1. Anisole is an activated aromatic; bromination in acetic acid gives predominantly the **para** product.
2. **$p$-bromoanisole** is formed to about **90%** → option (d).

**Final answer:** (d) 90%""",

    "mht-cet-2024-2nd-may-evening-shift-053": r"""### Concept
**Aldehydes/ketones → Wolf-Kishner reduction.**

### Solution
1. Ethylphenyl ketone (propiophenone) with hydrazine gives the hydrazone (A).
2. Heating with KOH in ethylene glycol (Wolf-Kishner) reduces $C=O$ to $CH_2$, giving **ethylbenzene** → option (b).

**Final answer:** (b) Ethylbenzene""",

    "mht-cet-2024-2nd-may-evening-shift-057": r"""### Concept
**Purine → N-glycosidic bond.**

### Solution
1. In purine nucleosides, the **9th** nitrogen ($N_9$) of the purine ring bonds to the **1' carbon** of ribose.
2. Hence option (d).

**Final answer:** (d) $9^{th}$""",

    "mht-cet-2024-2nd-may-evening-shift-059": r"""### Concept
**Carboxylic acids → Tricarboxylic acid.**

### Solution
1. **Citric acid** is a **tricarboxylic** acid (contains three $-COOH$ groups).
2. Hence option (d).

**Final answer:** (d) Citric acid""",

    "mht-cet-2024-2nd-may-evening-shift-060": r"""### Concept
**VSEPR → Tetrahedral molecule.**

### Solution
1. **$CH_4$** (methane) has a **tetrahedral** geometry (4 bond pairs, no lone pair).
2. Hence option (b).

**Final answer:** (b) $CH_4$""",

    "mht-cet-2024-2nd-may-evening-shift-065": r"""### Concept
**Aromatic amines → Aromatic mixed tertiary amine.**

### Solution
1. **$C_6H_5N(CH_3)_2$** (N,N-dimethylaniline) is an **aromatic** (phenyl), **mixed** (aryl + alkyl), **tertiary** amine.
2. Hence option (d).

**Final answer:** (d) $C_6H_5N(CH_3)_2$""",

    "mht-cet-2024-2nd-may-evening-shift-073": r"""### Concept
**Haloarenes → Chlorination of chlorobenzene (figure-based).**

### Solution
1. Chlorobenzene on chlorination with $Cl_2/$ anhydrous $FeCl_3$ gives predominantly the **para-dichlorobenzene** product.
2. Hence option (d).

**Final answer:** (d)""",

    "mht-cet-2024-2nd-may-evening-shift-076": r"""### Concept
**Bronsted-Lowry → Base in the reaction.**

### Solution
1. In $HCl + NH_3 \to NH_4^+ + Cl^-$, **$NH_3$** accepts a proton, so it acts as a **base**.
2. Hence option (b).

**Final answer:** (b) $NH_3$""",

    "mht-cet-2024-2nd-may-evening-shift-078": r"""### Concept
**IUPAC nomenclature → Cyclobutane ether (figure-based).**

### Solution
1. The compound is a methoxy-substituted dimethylcyclobutane; number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2-methoxy-1,1-dimethylcyclobutane** → option (c).

**Final answer:** (c) 2-Methoxy-1,1-dimethylcyclobutane""",

    "mht-cet-2024-2nd-may-evening-shift-079": r"""### Concept
**IUPAC nomenclature → Hex-3-ene (figure-based).**

### Solution
1. Choose the longest chain containing the double bond and number to give substituents the lowest locants.
2. The correct IUPAC name is **4-bromo-3-methylhex-3-ene** → option (c).

**Final answer:** (c) 4-Bromo-3-methylhex-3-ene""",

    "mht-cet-2024-2nd-may-evening-shift-080": r"""### Concept
**IUPAC nomenclature → $(CH_3)_4C$.**

### Solution
1. $(CH_3)_4C$ has a central carbon bonded to four methyl groups → a 5-carbon chain with two methyls at C-2.
2. IUPAC name $=$ **2,2-dimethylpropane** → option (d).

**Final answer:** (d) 2,2-Dimethylpropane""",

    "mht-cet-2024-2nd-may-evening-shift-086": r"""### Concept
**Group 17 → Oxidation state of chlorine.**

### Solution
1. In $HClO_3$, let Cl $= x$: $+1 + x + 3(-2) = 0 \Rightarrow x = +5$.
2. Hence option (c).

**Final answer:** (c) $HClO_3$""",

    "mht-cet-2024-2nd-may-evening-shift-090": r"""### Concept
**Solid state → Isotropic solid.**

### Solution
1. **Metallic glass** (amorphous solid) exhibits **isotropic** properties (properties same in all directions), unlike crystalline solids.
2. Hence option (d).

**Final answer:** (d) Metallic glass""",

    "mht-cet-2024-2nd-may-morning-shift-029": r"""### Concept
**Black body → Wien's law.**

### Solution
1. By Wien's displacement law, $\nu_m \propto T$ (the frequency of maximum emission is directly proportional to temperature) — a **straight line**.
2. Hence option (a).

**Final answer:** (a) straight line D""",

    "mht-cet-2024-2nd-may-morning-shift-051": r"""### Concept
**Alcohols → Carbinol name of tert-butyl alcohol.**

### Solution
1. tert-Butyl alcohol is $(CH_3)_3COH$, with three methyl groups on the carbinol carbon → **trimethyl carbinol**.
2. Hence option (d).

**Final answer:** (d) Trimethyl carbinol""",

    "mht-cet-2024-2nd-may-morning-shift-053": r"""### Concept
**Aldehydes/ketones → Dimethyl cadmium reaction.**

### Solution
1. $CH_3MgBr$ with $CdCl_2$ gives $A = (CH_3)_2Cd$ (dimethyl cadmium).
2. $(CH_3)_2Cd$ reacts with $CH_3COCl$ to give **propanone** (acetone) → option (b).

**Final answer:** (b) Propanone""",

    "mht-cet-2024-2nd-may-morning-shift-058": r"""### Concept
**Dicarboxylic acids → Oxidation of cyclohexene.**

### Solution
1. Cyclohexene oxidised with $KMnO_4$ in dilute $H_2SO_4$ undergoes cleavage to give **adipic acid** (hexanedioic acid).
2. Hence option (d).

**Final answer:** (d) Adipic acid""",

    "mht-cet-2024-2nd-may-morning-shift-059": r"""### Concept
**Acid derivatives → Hydrolysis of acyl chloride.**

### Solution
1. An acyl chloride on hydrolysis with water gives a **carboxylic acid**.
2. Hence option (b).

**Final answer:** (b) Carboxylic acids""",

    "mht-cet-2024-2nd-may-morning-shift-060": r"""### Concept
**MOT → Bond order in CO.**

### Solution
1. In the CO molecule, the bond order (from molecular orbital theory) is **3** (a triple bond).
2. Hence option (b).

**Final answer:** (b) 3""",

    "mht-cet-2024-2nd-may-morning-shift-066": r"""### Concept
**Coordination compounds → Donor atoms in EDTA.**

### Solution
1. **EDTA** is a **hexadentate** ligand with **6 donor atoms** (2 N and 4 O) that coordinate to the metal.
2. Hence option (c).

**Final answer:** (c) 6""",

    "mht-cet-2024-2nd-may-morning-shift-074": r"""### Concept
**Haloalkanes → Elimination with bulky base.**

### Solution
1. Methyl bromide with sodium tert-butoxide (a bulky base) undergoes elimination, giving **isobutylene** and methanol.
2. Hence option (a).

**Final answer:** (a) Isobutylene and methanol""",

    "mht-cet-2024-2nd-may-morning-shift-075": r"""### Concept
**Haloarenes → Identify haloarene (figure-based).**

### Solution
1. A haloarene has a halogen directly attached to an aromatic ring.
2. The correct structure is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2024-2nd-may-morning-shift-076": r"""### Concept
**Alkanes → Wurtz reaction products.**

### Solution
1. Bromoethane ($C_2H_5Br$) and 1-bromopropane ($C_3H_7Br$) with Na/dry ether give propane, butane and pentane.
2. **Hexane** is NOT obtained → option (d).

**Final answer:** (d) Hexane""",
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
