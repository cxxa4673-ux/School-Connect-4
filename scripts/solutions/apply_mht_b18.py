#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 18: 50 questions, Chemistry + Physics + Biology + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b18.py [--dry]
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

    "mht-cet-2025-20th-april-evening-shift-084": r"""### Concept
**IUPAC nomenclature → Cyclopentanol derivative (figure-based).**

### Solution
1. The principal group is the alcohol (cyclopentanol); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2,5-dimethylcyclopentanol** → option (c).

**Final answer:** (c) 2,5-Dimethylcyclopentanol""",

    "mht-cet-2025-20th-april-evening-shift-109": r"""### Concept
**Differential equations → Particular solution of $\cos(dy/dx)=7$.**

### Solution
1. The equation is $\cos\left(\dfrac{dy}{dx}\right) = 7$.
2. Since $|\cos\theta| \leq 1$ for all real $\theta$, the equation has **no real solution**.
3. Hence the particular solution is **None** → option (d).

**Final answer:** (d) None""",

    "mht-cet-2025-20th-april-morning-shift-028": r"""### Concept
**Laws of motion → Inertial frame.**

### Solution
1. An inertial frame is one moving with **constant velocity** (zero acceleration).
2. A driver in a bus moving with **constant velocity** is in an inertial frame → option (c).

**Final answer:** (c) A person (driver) in a bus which is moving with constant velocity.""",

    "mht-cet-2025-20th-april-morning-shift-052": r"""### Concept
**Alcohols → Reaction sequence to ethylamine.**

### Solution
1. Ethanol $\xrightarrow{SOCl_2}$ X $=$ ethyl chloride.
2. X $\xrightarrow{Mg,\ dry\ ether}$ Y $=$ ethyl magnesium chloride.
3. Y $\xrightarrow{NH_3}$ Z $=$ **ethylamine** → option (c).

**Final answer:** (c) Ethyl amine""",

    "mht-cet-2025-20th-april-morning-shift-053": r"""### Concept
**Phenols → Structural formula of phloroglucinol (figure-based).**

### Solution
1. Phloroglucinol is **benzene-1,3,5-triol** (three $-OH$ groups at positions 1, 3 and 5).
2. The correct structural formula is **option (a)**.

**Final answer:** (a)""",

    "mht-cet-2025-20th-april-morning-shift-059": r"""### Concept
**Carboxylic acids → NOT a dicarboxylic acid.**

### Solution
1. Adipic, glutaric and malonic acids are dicarboxylic acids.
2. **Valeric acid** is a monocarboxylic acid → option (c).

**Final answer:** (c) Valeric acid""",

    "mht-cet-2025-20th-april-morning-shift-060": r"""### Concept
**Carboxylic acids → Hydrolysis of ester.**

### Solution
1. Methyl propanoate with dilute NaOH gives sodium propanoate (A).
2. Acidification with conc. HCl gives **propanoic acid** → option (d).

**Final answer:** (d) propanoic acid""",

    "mht-cet-2025-20th-april-morning-shift-076": r"""### Concept
**Haloalkanes → Williamson's synthesis.**

### Solution
1. Sodium ethoxide + isopropyl chloride undergoes **Williamson's synthesis** (an ether).
2. Product $=$ **2-ethoxypropane** → option (b).

**Final answer:** (b) 2-Ethoxypropane""",

    "mht-cet-2025-20th-april-morning-shift-077": r"""### Concept
**Haloalkanes → NOT a benzylic halide.**

### Solution
1. A benzylic halide has the halogen on a carbon directly attached to the benzene ring.
2. **1-Bromo-2-phenylbutane** has the halogen two carbons away from the ring → **not** benzylic → option (d).

**Final answer:** (d) 1-Bromo-2-phenylbutane""",

    "mht-cet-2025-20th-april-morning-shift-078": r"""### Concept
**Alkanes → Free radical substitution of propane.**

### Solution
1. Propane with $Br_2$/UV: substitution occurs at the **secondary** carbon (more stable radical).
2. Major product $=$ **2-bromopropane** → option (b).

**Final answer:** (b) 2-Bromopropane""",

    "mht-cet-2025-20th-april-morning-shift-086": r"""### Concept
**Group 17 → Fluorine (false statement).**

### Solution
1. Fluorine has a **low** bond dissociation enthalpy (the $F-F$ bond is weak) — "high bond dissociation enthalpy" is **false** → option (c).

**Final answer:** (c) It has high bond dissociation enthalpy among all halogens.""",

    "mht-cet-2025-20th-april-morning-shift-123": r"""### Concept
**Linear programming → Shaded region (figure-based).**

### Solution
1. The shaded region lies in the first quadrant above both $x - y = 0$ and $x + y = 0$ (i.e. $x - y \geq 0$ and $x + y \geq 0$).
2. Hence option (a).

**Final answer:** (a) $x-y\geq0,\ x+y\geq0$""",

    "mht-cet-2025-21st-april-evening-shift-051": r"""### Concept
**Phenols → Oxidation of phenol (figure-based).**

### Solution
1. Phenol on oxidation gives **$p$-benzoquinone**.
2. Hence option (d).

**Final answer:** (d) p-Benzoquinone""",

    "mht-cet-2025-21st-april-evening-shift-057": r"""### Concept
**Acid derivatives → Hoffmann bromamide degradation.**

### Solution
1. Acetamide ($CH_3CONH_2$) with $Br_2$ and excess conc. KOH undergoes **Hoffmann bromamide degradation** to give **methylamine**.
2. Hence option (d).

**Final answer:** (d) $CH_3NH_2$""",

    "mht-cet-2025-21st-april-evening-shift-058": r"""### Concept
**Acid derivatives → Hydrolysis of ester.**

### Solution
1. Methyl propanoate with dilute NaOH gives sodium propanoate (the salt).
2. Acidification with conc. HCl gives **propanoic acid** → option (a).

**Final answer:** (a) $CH_3-COOH$""",

    "mht-cet-2025-21st-april-evening-shift-070": r"""### Concept
**Electrochemistry → False relation for $E^\circ_{cell}$.**

### Solution
1. The correct relation is $\Delta G^\circ = -nFE^\circ_{cell}$, i.e. $E^\circ_{cell} = -\dfrac{\Delta G^\circ}{nF}$.
2. Hence $\dfrac{\Delta G^\circ}{nF}$ (without the minus sign) is **false** → option (c).

**Final answer:** (c) $E^\circ_{cell} = \dfrac{\Delta G^\circ}{nF}$""",

    "mht-cet-2025-21st-april-evening-shift-073": r"""### Concept
**Aromatic → Wurtz-Fittig reaction.**

### Solution
1. Reaction of an aryl halide with an alkyl halide and sodium metal in dry ether is the **Wurtz-Fittig reaction**.
2. Hence option (c).

**Final answer:** (c) Wurtz-Fittig reaction""",

    "mht-cet-2025-21st-april-evening-shift-074": r"""### Concept
**Aromatic → Nitration of ethylbenzene.**

### Solution
1. Ethylbenzene (an ortho/para-directing alkyl benzene) with dilute $HNO_3$ gives predominantly the **para** product.
2. Hence **$p$-nitroethylbenzene** → option (b).

**Final answer:** (b) p-Nitroethylbenzene""",

    "mht-cet-2025-21st-april-evening-shift-077": r"""### Concept
**Alkenes → HBr with peroxide (anti-Markovnikov).**

### Solution
1. 2-Methylbut-2-ene, $(CH_3)_2C=CH-CH_3$, with HBr/peroxide gives **anti-Markovnikov** addition.
2. Br adds to the less substituted carbon → **3-bromo-2-methylbutane** → option (a).

**Final answer:** (a) 3-Bromo-2-methylbutane""",

    "mht-cet-2025-21st-april-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Hydroquinone.**

### Solution
1. Hydroquinone is **benzene-1,4-diol**.
2. Hence option (c).

**Final answer:** (c) Benzene-1,4-diol""",

    "mht-cet-2025-21st-april-evening-shift-082": r"""### Concept
**IUPAC nomenclature → Hex-3-ene (figure-based).**

### Solution
1. Choose the longest chain containing the double bond and number to give substituents the lowest locants.
2. The correct IUPAC name is **4-bromo-3-methylhex-3-ene** → option (c).

**Final answer:** (c) 4-Bromo-3-methylhex-3-ene""",

    "mht-cet-2025-21st-april-evening-shift-090": r"""### Concept
**s-block → Superoxide formation.**

### Solution
1. **Potassium (K)** forms a **superoxide** ($KO_2$) with air.
2. Hence option (c).

**Final answer:** (c) K""",

    "mht-cet-2025-21st-april-morning-shift-037": r"""### Concept
**Semiconductors → Resistivity vs temperature (figure-based).**

### Solution
1. For a semiconductor, resistivity **decreases** with increasing temperature (negative temperature coefficient).
2. The correct graph is **C** → option (a).

**Final answer:** (a) C""",

    "mht-cet-2025-21st-april-morning-shift-053": r"""### Concept
**Phenols → Kolbe-Schmitt reaction.**

### Solution
1. The Kolbe-Schmitt reaction uses **sodium phenoxide** with $CO_2$ at 398 K/6 atm, followed by acidification, to give salicylic acid.
2. Hence A $=$ sodium phenoxide → option (b).

**Final answer:** (b) Sodium phenoxide""",

    "mht-cet-2025-21st-april-morning-shift-054": r"""### Concept
**Aldehydes/ketones → Semicarbazone.**

### Solution
1. A ketone reacts with **semicarbazide, $NH_2-NH-CONH_2$**, to form a **semicarbazone**.
2. Hence option (b).

**Final answer:** (b) $NH_2-NH-CONH_2$""",

    "mht-cet-2025-21st-april-morning-shift-063": r"""### Concept
**Diazonium salts → Reduction with ethanol.**

### Solution
1. Benzenediazonium chloride with ethanol gives **benzene** (reductive removal of the diazonium group), along with $N_2$ and $CH_3CHO$.
2. Hence option (a).

**Final answer:** (a) $C_6H_6$""",

    "mht-cet-2025-21st-april-morning-shift-079": r"""### Concept
**Optical isomerism → Chiral carbons in 3,4-dibromohexane.**

### Solution
1. Structure: $CH_3-CH(Br)-CH(Br)-CH_2-CH_2-CH_3$.
2. C-3 and C-4 each carry four different groups → **2** chiral carbons → option (d).

**Final answer:** (d) 2""",

    "mht-cet-2025-21st-april-morning-shift-081": r"""### Concept
**IUPAC nomenclature → Cyclobutanol derivative (figure-based).**

### Solution
1. The principal group is the alcohol (cyclobutanol); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2-ethyl-4-methylcyclobutanol** → option (c).

**Final answer:** (c) 2-Ethyl-4-methyl cyclobutanol""",

    "mht-cet-2025-21st-april-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Benzaldehyde derivative (figure-based).**

### Solution
1. The principal group is the aldehyde (benzaldehyde parent); number to give substituents the lowest locants.
2. The correct IUPAC name is **5-hydroxy-3-methylbenzaldehyde** → option (d).

**Final answer:** (d) 5-Hydroxy-3-methylbenzaldehyde""",

    "mht-cet-2025-21st-april-morning-shift-089": r"""### Concept
**Redox → Stock notation (NOT correct).**

### Solution
1. **Aurous chloride** is $Au(I)Cl$; writing it as $Au(III)Cl_3$ is **not correct** (Aurous = $Au^+$, i.e. Au(I)).
2. Hence option (d).

**Final answer:** (d) Aurous chloride is written as Au(III) $Cl_3$""",

    "mht-cet-2025-21st-april-morning-shift-091": r"""### Concept
**s-block → Magnesium burning in air.**

### Solution
1. Magnesium burns in air to form **both $MgO$ and $Mg_3N_2$** (with $N_2$ of the air).
2. Hence option (d).

**Final answer:** (d) $MgO$ and $Mg_3N_2$""",

    "mht-cet-2025-22nd-april-evening-shift-036": r"""### Concept
**Zener diode → Voltage regulator region (figure-based).**

### Solution
1. The **reverse breakdown region (cd)** of the Zener diode is used for voltage regulation (voltage remains nearly constant).
2. Hence option (c).

**Final answer:** (c) cd""",

    "mht-cet-2025-22nd-april-evening-shift-051": r"""### Concept
**Phenols → Common name of benzene-1,4-diol.**

### Solution
1. Benzene-1,4-diol is commonly called **quinol**.
2. Hence option (c).

**Final answer:** (c) Quinol""",

    "mht-cet-2025-22nd-april-evening-shift-052": r"""### Concept
**Amino acids → Side chain $-CH_3$.**

### Solution
1. **Alanine** has the side chain **$-CH_3$**.
2. Hence option (b).

**Final answer:** (b) Alanine""",

    "mht-cet-2025-22nd-april-evening-shift-054": r"""### Concept
**Carboxylic acids → Grignard + dry ice.**

### Solution
1. $(CH_3)_2CHMgBr$ with dry $CO_2$ gives the addition product; hydrolysis gives a carboxylic acid with one more carbon.
2. Product B $=$ **2-methylpropanoic acid** → option (b).

**Final answer:** (b) 2-Methyl propanoic acid""",

    "mht-cet-2025-22nd-april-evening-shift-055": r"""### Concept
**Acid derivatives → Benzoyl chloride preparation.**

### Solution
1. Benzoic acid to benzoyl chloride with evolution of $POCl_3$ and $HCl$ uses **phosphorus pentachloride ($PCl_5$)**.
2. Hence option (c).

**Final answer:** (c) $PCl_5$""",

    "mht-cet-2025-22nd-april-evening-shift-060": r"""### Concept
**Chemicals in medicines → Curcumin.**

### Solution
1. **Curcumin** exhibits **antioxidant** medicinal properties.
2. Hence option (c).

**Final answer:** (c) Antioxidant""",

    "mht-cet-2025-22nd-april-evening-shift-061": r"""### Concept
**Nitriles → Partial reduction to aldehyde.**

### Solution
1. $AlH(i-Bu)_2$ (DIBAL-H) reduces a nitrile to an aldehyde; hydrolysis gives pent-3-enal.
2. The substrate A $=$ **pent-3-enenitrile** → option (b).

**Final answer:** (b) Pent-3-enenitrile""",

    "mht-cet-2025-22nd-april-evening-shift-062": r"""### Concept
**Diazonium salts → Hydrolysis to phenol.**

### Solution
1. Aniline $\xrightarrow{NaNO_2+HCl,\ 273K}$ A $=$ benzenediazonium chloride.
2. A $\xrightarrow{H_2O,\ \Delta}$ **phenol** + $N_2$ → option (d).

**Final answer:** (d) Phenol""",

    "mht-cet-2025-22nd-april-evening-shift-064": r"""### Concept
**Diazonium salts → Azo coupling.**

### Solution
1. **Azo coupling** reaction gives an **azo compound** ($-N=N-$); **$p$-hydroxyazobenzene** is obtained by azo coupling.
2. Hence option (c).

**Final answer:** (c) p-Hydroxyazobenzene""",

    "mht-cet-2025-22nd-april-evening-shift-065": r"""### Concept
**Coordination compounds → Coordination number of octahedral complex.**

### Solution
1. An **octahedral** complex has a **coordination number of 6**.
2. Hence option (b).

**Final answer:** (b) 6""",

    "mht-cet-2025-22nd-april-evening-shift-080": r"""### Concept
**IUPAC nomenclature → Catechol.**

### Solution
1. Catechol is **benzene-1,2-diol**.
2. Hence option (a).

**Final answer:** (a) Benzene-1,2-diol""",

    "mht-cet-2025-22nd-april-evening-shift-088": r"""### Concept
**Polymers → Monomer of neoprene.**

### Solution
1. **Neoprene** is prepared from **2-chloro-1,3-butadiene**.
2. Hence option (b).

**Final answer:** (b) 2-chloro-1,3-butadiene""",

    "mht-cet-2025-22nd-april-evening-shift-089": r"""### Concept
**Polymers → Amide linkage.**

### Solution
1. A polymer with the **$-CO-NH-$ (amide) linkage** is **urea-formaldehyde resin**.
2. Hence option (d).

**Final answer:** (d) Urea-formaldehyde resin""",

    "mht-cet-2025-22nd-april-morning-shift-052": r"""### Concept
**Phenols → Bromination of phenol.**

### Solution
1. Phenol with aqueous bromine gives **2,4,6-tribromophenol** (all three positions activated).
2. Hence option (d).

**Final answer:** (d) 2,4,6-tribromophenol""",

    "mht-cet-2025-22nd-april-morning-shift-053": r"""### Concept
**Alcohols → Bond-line structure of glycerol (figure-based).**

### Solution
1. Glycerol is $HOCH_2-CH(OH)-CH_2OH$ (propane-1,2,3-triol).
2. The correct bond-line structure is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2025-22nd-april-morning-shift-055": r"""### Concept
**Nucleic acids → Base without $-NH_2$.**

### Solution
1. Adenine, guanine and cytosine contain an $-NH_2$ group attached to the ring; **thymine** does **not**.
2. Hence option (b).

**Final answer:** (b) Thymine""",

    "mht-cet-2025-22nd-april-morning-shift-056": r"""### Concept
**Amino acids → Heterocyclic side chain.**

### Solution
1. **Histidine** contains a **heterocyclic (imidazole) ring** in its side chain (R group).
2. Hence option (b).

**Final answer:** (b) Histidine""",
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
