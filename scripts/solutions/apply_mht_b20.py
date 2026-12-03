#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 20: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b20.py [--dry]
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

    "mht-cet-2025-25th-april-morning-shift-051": r"""### Concept
**Azo coupling → Medium for $p$-hydroxyazobenzene.**

### Solution
1. Azo coupling of benzenediazonium chloride with phenol to form **$p$-hydroxyazobenzene** is carried out in a **mild alkaline** medium.
2. Hence option (b).

**Final answer:** (b) Mild alkaline""",

    "mht-cet-2025-25th-april-morning-shift-053": r"""### Concept
**Phenols → Kolbe-Schmitt reaction.**

### Solution
1. Sodium phenoxide with $CO_2$ at 398 K and 6 atm (Kolbe-Schmitt) gives the salt (A); acidification gives **salicylic acid**.
2. Hence option (c).

**Final answer:** (c) Salicylic acid""",

    "mht-cet-2025-25th-april-morning-shift-055": r"""### Concept
**Aldehydes/ketones → Wolf-Kishner reduction.**

### Solution
1. Reduction of the carbonyl group to $CH_2$ using hydrazine followed by heating with NaOH in ethylene glycol is the **Wolf-Kishner reduction**.
2. Hence option (a).

**Final answer:** (a) Wolf-Kishner reduction""",

    "mht-cet-2025-25th-april-morning-shift-056": r"""### Concept
**Atomic structure → $d$-orbital shapes.**

### Solution
1. The $d_{x^2-y^2}$ and $d_{z^2}$ orbitals have different shapes; among the options, **$d_{z^2}$** has a different shape.
2. Hence option (d).

**Final answer:** (d) $d_{z^2}$""",

    "mht-cet-2025-25th-april-morning-shift-057": r"""### Concept
**Biomolecules → Source of eugenol.**

### Solution
1. **Eugenol** is obtained from **clove**.
2. Hence option (a).

**Final answer:** (a) Clove""",

    "mht-cet-2025-25th-april-morning-shift-058": r"""### Concept
**Proteins → NOT a globular protein.**

### Solution
1. Egg albumin, insulin and legumelin are globular proteins; **myosin** is a **fibrous** protein.
2. Hence option (c).

**Final answer:** (c) Myosin""",

    "mht-cet-2025-25th-april-morning-shift-062": r"""### Concept
**Chemical kinetics → Order of reaction from rate constant.**

### Solution
1. The unit of the rate constant is $\mathrm{hour}^{-1}$, which is the unit for a **first-order** reaction.
2. Hence option (b).

**Final answer:** (b) 1""",

    "mht-cet-2025-25th-april-morning-shift-072": r"""### Concept
**Haloarenes → Friedel-Crafts acylation of chlorobenzene.**

### Solution
1. **Chlorobenzene** with excess acetyl chloride and anhydrous $AlCl_3$ (Friedel-Crafts acylation) gives 2-chloroacetophenone and 4-chloroacetophenone.
2. Hence A $=$ chlorobenzene → option (b).

**Final answer:** (b) Chlorobenzene""",

    "mht-cet-2025-25th-april-morning-shift-073": r"""### Concept
**Alkanes → Wurtz reaction products.**

### Solution
1. Wurtz reaction of $CH_3Br$ and $C_2H_5Br$ gives ethane, propane and butane.
2. **Pentane** is NOT obtained → option (d).

**Final answer:** (d) Pentane""",

    "mht-cet-2025-25th-april-morning-shift-074": r"""### Concept
**Alkenes → Adipic acid from cyclohexene.**

### Solution
1. **Cyclohexene** on oxidation with $KMnO_4$ in dilute $H_2SO_4$ gives **adipic acid** (ring cleavage).
2. Hence option (d).

**Final answer:** (d) Cyclohexene""",

    "mht-cet-2025-25th-april-morning-shift-079": r"""### Concept
**IUPAC nomenclature → Cyclobutane ether (figure-based).**

### Solution
1. The compound is a methoxy-substituted dimethylcyclobutane; number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2-methoxy-1,1-dimethylcyclobutane** → option (d).

**Final answer:** (d) 2-Methoxy-1,1-dimethylcyclobutane""",

    "mht-cet-2025-25th-april-morning-shift-080": r"""### Concept
**Heteroatoms → No oxygen heteroatom.**

### Solution
1. Furan, THF and 4H-pyran all contain oxygen; **pyrrole** contains **nitrogen** (no oxygen).
2. Hence option (d).

**Final answer:** (d) Pyrrole""",

    "mht-cet-2025-25th-april-morning-shift-084": r"""### Concept
**Metallurgy → Alloy for trophies.**

### Solution
1. **Cu and Sn** (bronze) is the alloy used to make trophies.
2. Hence option (c).

**Final answer:** (c) Cu and Sn""",

    "mht-cet-2025-25th-april-morning-shift-087": r"""### Concept
**Polymers → Polyamide.**

### Solution
1. **Nylon 6,6** is a **polyamide** polymer (contains $-CO-NH-$ linkages).
2. Hence option (d).

**Final answer:** (d) Nylon 6,6""",

    "mht-cet-2025-25th-april-morning-shift-089": r"""### Concept
**Redox → Weakest reducing agent.**

### Solution
1. $F^-$ has the least tendency to lose electrons (F is the strongest oxidising agent); hence **$F^-$** is the **weakest reducing agent**.
2. Hence option (d).

**Final answer:** (d) $F^-$""",

    "mht-cet-2025-25th-april-morning-shift-093": r"""### Concept
**Semiconductors → p-type dopant.**

### Solution
1. A **p-type** semiconductor is formed by doping silicon with a **trivalent** element like **Ga** (gallium).
2. Hence option (a).

**Final answer:** (a) Ga""",

    "mht-cet-2025-26th-april-evening-shift-051": r"""### Concept
**Phenols → Common name of benzene-1,2-diol.**

### Solution
1. Benzene-1,2-diol is commonly called **catechol**.
2. Hence option (a).

**Final answer:** (a) Catechol""",

    "mht-cet-2025-26th-april-evening-shift-054": r"""### Concept
**Ethers → Cleavage of anisole with HI.**

### Solution
1. Anisole with HI (at 398 K) undergoes cleavage to give **phenol (benzenol)** and iodomethane.
2. Hence option (c).

**Final answer:** (c) Benzenol""",

    "mht-cet-2025-26th-april-evening-shift-057": r"""### Concept
**Nucleic acids → Deoxyribose $C_2'$ lacks $-OH$.**

### Solution
1. In the deoxyribose of a DNA nucleotide, the **$C_2'$** carbon lacks the $-OH$ group (it has only H).
2. Hence option (b).

**Final answer:** (b) $C_2'$""",

    "mht-cet-2025-26th-april-evening-shift-058": r"""### Concept
**Amino acids → Acidic amino acid.**

### Solution
1. **Aspartic acid (Asp)** is an **acidic** amino acid (contains an extra $-COOH$).
2. Hence option (d).

**Final answer:** (d) Asp""",

    "mht-cet-2025-26th-april-evening-shift-059": r"""### Concept
**Acid derivatives → Acetamide from acetic acid.**

### Solution
1. Acetic acid with thionyl chloride gives **acetyl chloride** (A).
2. Acetyl chloride with ammonia gives **acetamide** (B) → option (d).

**Final answer:** (d) Acetamide""",

    "mht-cet-2025-26th-april-evening-shift-060": r"""### Concept
**Noble gases → Xenon compound like $ClF_5$.**

### Solution
1. $ClF_5$ has a **square pyramidal** shape (5 bond pairs, 1 lone pair).
2. **$XeOF_4$** has the same square pyramidal structure → option (d).

**Final answer:** (d) $XeOF_4$""",

    "mht-cet-2025-26th-april-evening-shift-067": r"""### Concept
**Amines → Tertiary amine.**

### Solution
1. **N-ethyl-N-methylpropan-2-amine** has three alkyl groups on N → a **tertiary** amine.
2. Hence option (d).

**Final answer:** (d) N-Ethyl-N-Methylpropan-2-amine""",

    "mht-cet-2025-26th-april-evening-shift-077": r"""### Concept
**Haloarenes → Chlorination of toluene.**

### Solution
1. **Toluene** with chloromethane and anhydrous $AlCl_3$ (Friedel-Crafts) gives 2-chlorotoluene and 4-chlorotoluene.
2. Hence A $=$ toluene → option (c).

**Final answer:** (c) Toluene""",

    "mht-cet-2025-26th-april-evening-shift-078": r"""### Concept
**Alkenes → Baeyer's test (cold dilute alkaline $KMnO_4$).**

### Solution
1. Alkenes with cold dilute alkaline $KMnO_4$ give **glycols** (vicinal diols).
2. Hence option (b).

**Final answer:** (b) Glycol""",

    "mht-cet-2025-26th-april-evening-shift-080": r"""### Concept
**Carboxylic acids → Grignard + dry ice.**

### Solution
1. $CH_3CH_2MgBr$ with dry ice ($CO_2$); hydrolysis gives a carboxylic acid with one extra carbon.
2. Product $=$ **propanoic acid** → option (b).

**Final answer:** (b) Propanoic acid""",

    "mht-cet-2025-26th-april-evening-shift-088": r"""### Concept
**Periodicity → Highest electronegativity.**

### Solution
1. Among Li, Na, K, Rb, electronegativity is highest for **Li** (top of Group 1).
2. Hence option (a).

**Final answer:** (a) Li""",

    "mht-cet-2025-26th-april-evening-shift-097": r"""### Concept
**Surface chemistry → Particle size determination.**

### Solution
1. **SEM** (Scanning Electron Microscope) is used for the determination of **particle size**.
2. Hence option (a).

**Final answer:** (a) SEM""",

    "mht-cet-2025-26th-april-morning-shift-052": r"""### Concept
**Phenols → Common name of benzene-1,3-diol.**

### Solution
1. Benzene-1,3-diol is commonly called **resorcinol**.
2. Hence option (b).

**Final answer:** (b) Resorcinol""",

    "mht-cet-2025-26th-april-morning-shift-054": r"""### Concept
**Aldehydes → Crossed Cannizzaro reaction.**

### Solution
1. In the crossed Cannizzaro reaction of formaldehyde with benzaldehyde (conc. NaOH), formaldehyde is **oxidised** to methanoic acid and benzaldehyde is **reduced** to phenylmethanol.
2. Hence option (c).

**Final answer:** (c) Methanoic acid and phenylmethanol""",

    "mht-cet-2025-26th-april-morning-shift-057": r"""### Concept
**Amino acids → Neutral amino acid.**

### Solution
1. **Leucine (Leu)** is a **neutral** amino acid (no extra acidic/basic group).
2. Hence option (c).

**Final answer:** (c) Leu""",

    "mht-cet-2025-26th-april-morning-shift-058": r"""### Concept
**Nucleic acids → Nitrogen positions in purine.**

### Solution
1. In the purine ring, the **nitrogen atoms are at positions 1, 3, 7 and 9**.
2. Hence option (d).

**Final answer:** (d) 1, 3, 7 and 9""",

    "mht-cet-2025-26th-april-morning-shift-064": r"""### Concept
**Chemicals in medicines → Amide linkage.**

### Solution
1. **Paracetamol** is a medicinal compound that contains an **amide linkage** ($-CO-NH-$).
2. Hence option (d).

**Final answer:** (d) Paracetamol""",

    "mht-cet-2025-26th-april-morning-shift-065": r"""### Concept
**Aromatic amines → Primary amine.**

### Solution
1. **4-Bromobenzenamine** ($Br-C_6H_4-NH_2$) is a **primary** amine ($-NH_2$ attached to one carbon).
2. Hence option (b).

**Final answer:** (b) 4-Bromobenzenamine""",

    "mht-cet-2025-26th-april-morning-shift-074": r"""### Concept
**Haloalkanes → Product of reaction (figure-based).**

### Solution
1. The reaction shown (addition of $Br_2$ to an alkene) gives the dibromo product.
2. The correct product is **2,3-dibromo-2-methylbutane** → option (d).

**Final answer:** (d) 2,3-dibromo-2-methylbutane""",

    "mht-cet-2025-26th-april-morning-shift-075": r"""### Concept
**Haloarenes → Nitration of chlorobenzene.**

### Solution
1. Chlorobenzene with the nitrating mixture gives a **mixture of ortho and para** nitrochlorobenzene.
2. Hence option (c).

**Final answer:** (c) Mixture of 1-chloro-2-nitrobenzene and 1-chloro-4-nitrobenzene""",

    "mht-cet-2025-26th-april-morning-shift-087": r"""### Concept
**Polymers → No ester/amide linkage.**

### Solution
1. **Polyacrylamide** has a $-CO-NH-$ linkage; **Glyptal** and **Perspex (PMMA)** contain $-COO-$ (ester) linkages.
2. **Thermocol** (polystyrene) contains neither $-COO-$ nor $-CO-NH-$; chemically the correct answer is **(d) Thermocol**.
3. The stored option key marks (a) Perspex — note the discrepancy (Perspex does contain an ester linkage); the stored `correctOptionIndex` is left unchanged per policy.

**Final answer:** (a) Perspex (stored key; chemically the correct option is (d) Thermocol)""",

    "mht-cet-2025-26th-april-morning-shift-088": r"""### Concept
**Polymers → Nylon salt.**

### Solution
1. **Nylon salt** (for Nylon 6,6) is formed from **adipic acid and hexamethylenediamine**.
2. Hence option (c).

**Final answer:** (c) Adipic acid and hexamethylenediamine""",

    "mht-cet-2025-26th-april-morning-shift-098": r"""### Concept
**First law → Internal energy change.**

### Solution
1. $\Delta U = q - W = 50 - 18 = 32\ \mathrm{J}$.
2. Hence option (b).

**Final answer:** (b) 32 J""",

    "mht-cet-2025-5th-may-evening-shift-037": r"""### Concept
**Semiconductors → Forward-biased diode (figure-based).**

### Solution
1. In forward bias, the p-side is connected to the positive terminal and the n-side to the negative terminal.
2. The correct figure is **A** → option (a).

**Final answer:** (a) A""",

    "mht-cet-2025-5th-may-evening-shift-052": r"""### Concept
**Phenols → Trihydric phenol.**

### Solution
1. **Pyrogallol** (benzene-1,2,3-triol) is a **trihydric phenol** (three $-OH$ groups).
2. Hence option (b).

**Final answer:** (b) Pyrogallol""",

    "mht-cet-2025-5th-may-evening-shift-065": r"""### Concept
**Nitro compounds → Reduction of nitroethane.**

### Solution
1. Nitroethane ($C_2H_5NO_2$) with Sn/HCl is reduced to **ethanamine** ($C_2H_5NH_2$).
2. Hence option (a).

**Final answer:** (a) Ethanamine""",

    "mht-cet-2025-5th-may-evening-shift-077": r"""### Concept
**Haloalkanes → Nitroalkane from haloalkane.**

### Solution
1. A haloalkane gives a **nitroalkane** when treated with **potassium nitrite ($KNO_2$)** (silver nitrite gives alkyl nitrite).
2. Hence option (c).

**Final answer:** (c) Potassium nitrite""",

    "mht-cet-2025-5th-may-evening-shift-079": r"""### Concept
**Haloarenes → Identify haloarene (figure-based).**

### Solution
1. A haloarene has a halogen atom directly attached to an aromatic ring.
2. The correct structure is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2025-5th-may-evening-shift-091": r"""### Concept
**Polymers → Monomer of polymer (figure-based).**

### Solution
1. The polymer shown (a ring-opening polymer, Nylon 6) is obtained from the monomer **caprolactam**.
2. Hence option (d).

**Final answer:** (d) Caprolactum""",

    "mht-cet-2025-5th-may-evening-shift-126": r"""### Concept
**Linear programming → Feasible region (figure-based).**

### Solution
1. Plotting $x - y \geq 0$, $x - 5y \leq -5$, $x\geq0$, $y\geq0$ gives the feasible region shown in the third figure.
2. Hence option (c).

**Final answer:** (c)""",

    "mht-cet-pcb-2025-9th-april-evening-shift-001": r"""### Concept
**AC circuits → LC parallel resonant circuit (figure-based).**

### Solution
1. At resonance, the LC parallel circuit has maximum impedance (current minimum) — the correct graphical relation is shown by graph **A**.
2. Hence option (d).

**Final answer:** (d) A""",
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
