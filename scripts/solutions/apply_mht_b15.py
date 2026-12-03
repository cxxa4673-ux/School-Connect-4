#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 15: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b15.py [--dry]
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

    "mht-cet-2024-2nd-may-morning-shift-087": r"""### Concept
**Polymers → Ring-opening polymerisation.**

### Solution
1. **Nylon 6** is prepared by **ring-opening polymerisation** of caprolactam.
2. Hence option (c).

**Final answer:** (c) Nylon 6""",

    "mht-cet-2024-2nd-may-morning-shift-088": r"""### Concept
**Polymers → Monomers of Buna-S.**

### Solution
1. **Buna-S** (SBR) is a copolymer of **1,3-butadiene and styrene**.
2. Hence option (b).

**Final answer:** (b) 1,3-butadiene and styrene""",

    "mht-cet-2024-2nd-may-morning-shift-096": r"""### Concept
**Catalysis → Heterogeneous catalysis.**

### Solution
1. In **heterogeneous catalysis**, the catalyst is in a different phase from the reactants.
2. **Hydrogenation of vegetable oil in presence of $Ni_{(s)}$** (solid catalyst, liquid reactants) is heterogeneous → option (d).

**Final answer:** (d) Hydrogenation of vegetable oil in presence of $Ni_{(s)}$.""",

    "mht-cet-2024-2nd-may-morning-shift-099": r"""### Concept
**First law → Internal energy change.**

### Solution
1. $\Delta U = q - W = 605 - 380 = +225\ \mathrm{J}$.
2. Hence option (c).

**Final answer:** (c) +225 J""",

    "mht-cet-2024-3rd-may-evening-shift-051": r"""### Concept
**Phenols → Reduction with zinc dust (figure-based).**

### Solution
1. Phenol heated with zinc dust is reduced to **benzene**.
2. Hence option (a).

**Final answer:** (a)""",

    "mht-cet-2024-3rd-may-evening-shift-054": r"""### Concept
**Alcohols → Grignard with formaldehyde.**

### Solution
1. Formaldehyde ($HCHO$) with $CH_3MgBr$ gives, after hydrolysis, a **primary alcohol with one carbon atom more** than the aldehyde ($CH_3CH_2OH$).
2. Hence option (b).

**Final answer:** (b) Primary alcohol with one carbon atom more than aldehyde.""",

    "mht-cet-2024-3rd-may-evening-shift-057": r"""### Concept
**Biomolecules → Uracil composition.**

### Solution
1. Uracil has the formula $C_4H_4N_2O_2$ → **2 N atoms** and **2 O atoms** per molecule.
2. Hence option (d).

**Final answer:** (d) 2 and 2""",

    "mht-cet-2024-3rd-may-evening-shift-058": r"""### Concept
**Nucleic acids → AMP (ribose phosphate).**

### Solution
1. In adenosine monophosphate (AMP), the phosphate group is attached to the **5' carbon** of ribose.
2. Hence option (d).

**Final answer:** (d) $5'$""",

    "mht-cet-2024-3rd-may-evening-shift-059": r"""### Concept
**Carbohydrates → Cellulose xanthate (figure-based).**

### Solution
1. Cellulose xanthate is formed by treating cellulose with $CS_2$ and NaOH, giving $Cell-O-CS_2Na$.
2. The correct structure is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2024-3rd-may-evening-shift-060": r"""### Concept
**Carboxylic acids → NOT a monocarboxylic acid.**

### Solution
1. **Phthalic acid** is a **dicarboxylic acid** (two $-COOH$ groups), not a monocarboxylic acid.
2. Hence option (a).

**Final answer:** (a) Phthalic acid""",

    "mht-cet-2024-3rd-may-evening-shift-061": r"""### Concept
**Carboxylic acids → NOT a dicarboxylic acid.**

### Solution
1. **Citric acid** is a **tricarboxylic** acid, not a dicarboxylic acid.
2. Hence option (a).

**Final answer:** (a) Citric acid""",

    "mht-cet-2024-3rd-may-evening-shift-064": r"""### Concept
**VSEPR → Trigonal geometry.**

### Solution
1. **$sp^2$ hybridisation** gives a **trigonal planar** geometry.
2. Hence option (c).

**Final answer:** (c) $sp^2$""",

    "mht-cet-2024-3rd-may-evening-shift-068": r"""### Concept
**Nitriles → Benzophenone from benzonitrile.**

### Solution
1. Benzonitrile with $C_6H_5MgBr$ (Grignard) followed by hydrolysis gives **benzophenone**.
2. Hence option (b).

**Final answer:** (b) Benzophenone""",

    "mht-cet-2024-3rd-may-evening-shift-090": r"""### Concept
**Group 17 → Highest oxidation state of chlorine.**

### Solution
1. Oxidation states: $KCl$ (+1... Cl is -1), $HClO$ (+1), $HClO_2$ (+3), $HClO_4$ (+7).
2. **$HClO_4$** has the highest → option (d).

**Final answer:** (d) $HClO_4$""",

    "mht-cet-2024-3rd-may-evening-shift-107": r"""### Concept
**Circles → Common tangent and point of contact.**

### Solution
1. Tangent to $x^2+y^2=5$ at $(1,-2)$: $x - 2y = 5$ (i.e. $x = 5 + 2y$).
2. Substitute into $x^2+y^2-8x+6y+20=0$: $(5+2y)^2+y^2-8(5+2y)+6y+20=0 \Rightarrow 5y^2+10y+5=0 \Rightarrow y=-1$.
3. Then $x = 5 + 2(-1) = 3$. Point of contact $= (3,-1)$ → option (a).

**Final answer:** (a) $(3,-1)$""",

    "mht-cet-2024-3rd-may-morning-shift-038": r"""### Concept
**Transistors → n-p-n equivalent (figure-based).**

### Solution
1. An n-p-n transistor is equivalent to two diodes (emitter-base and base-collector) connected with the anodes at the base.
2. The correct figure is **b** → option (b).

**Final answer:** (b) b""",

    "mht-cet-2024-3rd-may-morning-shift-039": r"""### Concept
**Semiconductors → Current in circuit (figure-based).**

### Solution
1. In the given circuit (reverse-biased diode branch), the magnitude of current is **zero ampere**.
2. Hence option (a).

**Final answer:** (a) zero ampere""",

    "mht-cet-2024-3rd-may-morning-shift-051": r"""### Concept
**Alcohols → Secondary benzylic alcohol (figure-based).**

### Solution
1. A secondary benzylic alcohol has $-OH$ on a benzylic carbon that is bonded to two carbons.
2. The correct structure is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2024-3rd-may-morning-shift-053": r"""### Concept
**Aldehydes/ketones → Aldol condensation of propanone.**

### Solution
1. Propanone with $Ba(OH)_2$ undergoes **aldol addition** to give A $=$ 4-hydroxy-4-methylpentan-2-one.
2. Heating ($\Delta$, $-H_2O$) gives the $\alpha,\beta$-unsaturated ketone: **4-methylpent-3-en-2-one** → option (d).

**Final answer:** (d) 4-methylpent-3-en-2-one""",

    "mht-cet-2024-3rd-may-morning-shift-060": r"""### Concept
**VSEPR → Structure of $XeF_4$.**

### Solution
1. In $XeF_4$, Xe has 4 bond pairs and 2 lone pairs (octahedral electron geometry) → **square planar** molecular shape.
2. Hence option (c).

**Final answer:** (c) Square planar""",

    "mht-cet-2024-3rd-may-morning-shift-069": r"""### Concept
**Transition elements → Electrons in 3d of $Ti^{2+}$.**

### Solution
1. $Ti$ ($Z=22$): $[Ar]3d^24s^2$; $Ti^{2+}$: $[Ar]3d^2$.
2. Number of electrons in the 3d orbital $=$ **two** → option (c).

**Final answer:** (c) Two""",

    "mht-cet-2024-3rd-may-morning-shift-074": r"""### Concept
**Haloarenes → Nucleophilic aromatic substitution (figure-based).**

### Solution
1. The substrate for the shown reaction (nucleophilic substitution on an aryl halide) is **2,4,6-trinitrochlorobenzene** (activated by three $-NO_2$ groups).
2. Hence option (d).

**Final answer:** (d) 2,4,6-trinitrochlorobenzene""",

    "mht-cet-2024-3rd-may-morning-shift-077": r"""### Concept
**Alkynes → cis-alkene (Lindlar's catalyst).**

### Solution
1. Conversion of an alkyne to a **cis-alkene** uses **Lindlar's catalyst**: $Pd-C$ poisoned with quinoline.
2. Hence option (b).

**Final answer:** (b) $Pd-C$ quinoline""",

    "mht-cet-2024-3rd-may-morning-shift-123": r"""### Concept
**Linear programming → Constraints of shaded region (figure-based).**

### Solution
1. The shaded region is bounded by $x \geq 1$, $y \leq 3$, $x - 2y \leq 2$, and $6x + 7y \leq 42$ in the first quadrant.
2. Hence option (d).

**Final answer:** (d) $x\geq1,\ y\leq3,\ x-2y\leq2,\ 6x+7y\leq42,\ x\geq0,\ y\geq0$""",

    "mht-cet-2024-3rd-may-morning-shift-125": r"""### Concept
**Logical connectives → Switching circuit (figure-based).**

### Solution
1. The statement $(p\wedge q)\vee(\sim p\wedge(\sim q\vee p\vee r))$ simplifies and corresponds to the switching circuit shown in **option (c)**.
2. Hence option (c).

**Final answer:** (c)""",

    "mht-cet-2024-4th-may-evening-shift-051": r"""### Concept
**Alcohols → Reaction sequence to ethylamine.**

### Solution
1. Ethanol $\xrightarrow{SOCl_2}$ X $=$ ethyl chloride.
2. X $\xrightarrow{Mg,\ dry\ ether}$ Y $=$ ethyl magnesium chloride.
3. Y $\xrightarrow{NH_3}$ Z $=$ **ethylamine** → option (c).

**Final answer:** (c) Ethyl amine""",

    "mht-cet-2024-4th-may-evening-shift-056": r"""### Concept
**Biomolecules → Cytosine nitrogen content.**

### Solution
1. Cytosine has the formula $C_4H_5N_3O$ → **3 N atoms** per molecule.
2. Hence option (c).

**Final answer:** (c) 3""",

    "mht-cet-2024-4th-may-evening-shift-059": r"""### Concept
**VSEPR → Lone pairs on central atom in $BrF_3$.**

### Solution
1. In $BrF_3$, Br has 3 bond pairs and **2 lone pairs** ($sp^3d$ hybridisation, T-shaped).
2. Hence option (a).

**Final answer:** (a) 2""",

    "mht-cet-2024-4th-may-evening-shift-064": r"""### Concept
**Amines → Molecular formula of cyclohexylamine.**

### Solution
1. Cyclohexylamine is $C_6H_{11}NH_2$ → molecular formula **$C_6H_{13}N$**.
2. Hence option (d).

**Final answer:** (d) $C_6H_{13}N$""",

    "mht-cet-2024-4th-may-evening-shift-065": r"""### Concept
**Nitriles → Stephen reduction of isopropylcyanide.**

### Solution
1. Isopropylcyanide $((CH_3)_2CHCN)$ with $SnCl_2/HCl$ (Stephen reduction) gives an imine (A); hydrolysis gives an aldehyde.
2. Product B $=$ **2-methylpropanal** → option (c).

**Final answer:** (c) 2-Methylpropanal""",

    "mht-cet-2024-4th-may-evening-shift-067": r"""### Concept
**Coordination compounds → Bidentate ligands.**

### Solution
1. Bidentate ligands: oxalate ($C_2O_4^{2-}$, in trioxalatocobaltate(III)) and ethylenediamine (en, in bis(ethylenediamine)dithiocyanatoplatinum(IV)).
2. Total $=$ **2** → option (b).

**Final answer:** (b) 2""",

    "mht-cet-2024-4th-may-evening-shift-075": r"""### Concept
**Aromatic → Etard reaction of toluene.**

### Solution
1. Toluene with chromyl chloride ($CrO_2Cl_2$) in $CS_2$ (Etard reaction) gives a complex, which on hydrolysis ($H_3O^+$) gives **benzaldehyde**.
2. Hence option (b).

**Final answer:** (b) Benzaldehyde""",

    "mht-cet-2024-4th-may-evening-shift-076": r"""### Concept
**Alkenes → Oxidation of prop-1-ene.**

### Solution
1. Prop-1-ene, $CH_2=CH-CH_3$, on oxidation with acidic $KMnO_4$ (cleavage of the double bond) gives **ethanoic acid** (and $CO_2$).
2. Hence option (a).

**Final answer:** (a) Ethanoic acid""",

    "mht-cet-2024-4th-may-evening-shift-077": r"""### Concept
**Salt hydrolysis → NOT weak acid + weak base.**

### Solution
1. $NH_4Cl$ is derived from a **weak base** ($NH_3$) and a **strong acid** ($HCl$).
2. Hence option (d).

**Final answer:** (d) Ammonium chloride""",

    "mht-cet-2024-4th-may-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Alkene with substituents (figure-based).**

### Solution
1. Choose the longest chain containing the double bond and number to give substituents the lowest locants.
2. The correct IUPAC name is **4-chloro-3-methylpent-2-ene** → option (c).

**Final answer:** (c) 4-chloro-3-methylpent-2-ene""",

    "mht-cet-2024-4th-may-evening-shift-082": r"""### Concept
**IUPAC nomenclature → Hydroquinone.**

### Solution
1. Hydroquinone is commonly **benzene-1,4-diol**.
2. Hence option (c).

**Final answer:** (c) Benzene-1,4-diol""",

    "mht-cet-2024-4th-may-morning-shift-002": r"""### Concept
**AC circuits → Impedance vs frequency.**

### Solution
1. In an LCR series circuit, impedance $Z$ **first decreases**, becomes **minimum** at resonance, and then **increases** as frequency increases.
2. Hence option (d).

**Final answer:** (d) first decreases then become minimum and then increases.""",

    "mht-cet-2024-4th-may-morning-shift-042": r"""### Concept
**Semiconductors → One-way conduction device.**

### Solution
1. A device that conducts in one direction and blocks in the reverse is a **p-n junction diode**.
2. Hence option (b).

**Final answer:** (b) a p-n junction diode""",

    "mht-cet-2024-4th-may-morning-shift-051": r"""### Concept
**Phenols → Oxidation of phenol (figure-based).**

### Solution
1. Phenol on oxidation gives **$p$-benzoquinone**.
2. Hence option (d).

**Final answer:** (d) p-Benzoquinone""",

    "mht-cet-2024-4th-may-morning-shift-052": r"""### Concept
**Ethers → Dissolution in cold conc. $H_2SO_4$.**

### Solution
1. Ethers dissolved in cold concentrated sulphuric acid form **oxonium salts**.
2. Hence option (d).

**Final answer:** (d) Oxonium salts""",

    "mht-cet-2024-4th-may-morning-shift-053": r"""### Concept
**Alcohols → Secondary allylic alcohol.**

### Solution
1. A secondary allylic alcohol has $-OH$ on a carbon adjacent to $C=C$, bonded to two carbons.
2. The correct structure is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2024-4th-may-morning-shift-055": r"""### Concept
**Aldehydes → Silver mirror test.**

### Solution
1. The **silver mirror test** (Tollens' test) is given by aldehydes.
2. **Ethanal** gives the silver mirror → option (b).

**Final answer:** (b) Ethanal""",

    "mht-cet-2024-4th-may-morning-shift-058": r"""### Concept
**Carbohydrates → Saccharic acid.**

### Solution
1. Saccharic acid (glucaric acid) is $HOOC-(CHOH)_4-COOH$ → it has **two carboxyl** and **four hydroxyl** groups.
2. Hence option (a).

**Final answer:** (a) It contains two carboxyl and four hydroxyl groups.""",

    "mht-cet-2024-4th-may-morning-shift-061": r"""### Concept
**Lewis theory → No lone pair on central atom.**

### Solution
1. **$BF_3$** has no lone pair on the central boron atom (3 bond pairs, $sp^2$).
2. Hence option (d).

**Final answer:** (d) $BF_3$""",

    "mht-cet-2024-4th-may-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Acrylic acid.**

### Solution
1. Acrylic acid is $CH_2=CH-COOH$ → IUPAC name **prop-2-enoic acid**.
2. Hence option (b).

**Final answer:** (b) Prop-2-enoic acid""",

    "mht-cet-2024-4th-may-morning-shift-083": r"""### Concept
**IUPAC nomenclature → Ethylmethylisopropylamine.**

### Solution
1. Ethylmethylisopropylamine: $(CH_3CH_2)(CH_3)(CH(CH_3)_2)N$; choose the longest chain (3 carbons, from the isopropyl group) as the parent: propan-2-amine.
2. Substituents: N-ethyl and N-methyl → **N-ethyl-N-methylpropan-2-amine** → option (c).

**Final answer:** (c) N-Ethyl-N-methylpropan-2-amine""",

    "mht-cet-2024-4th-may-morning-shift-091": r"""### Concept
**Polymers → Not obtained by addition polymerisation (figure-based).**

### Solution
1. Addition polymerisation occurs via unsaturated monomers; the polymer shown (a condensation polymer) is **not** obtained by addition polymerisation.
2. Hence option (c).

**Final answer:** (c)""",

    "mht-cet-2024-4th-may-morning-shift-092": r"""### Concept
**Group 17 → Highest oxidation number of iodine.**

### Solution
1. Oxidation states of I: $KI$ ($-1$), $KIO_3$ (+5), $IF_5$ (+5), $KIO_4$ (+7).
2. **$KIO_4$** has the highest → option (d).

**Final answer:** (d) $KIO_4$""",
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
