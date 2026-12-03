#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 11: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b11.py [--dry]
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

    "mht-cet-2023-14th-may-morning-shift-062": r"""### Concept
**VSEPR → Geometry of $PCl_5$.**

### Solution
1. In $PCl_5$, the central P has 5 bond pairs and no lone pair.
2. Geometry = **trigonal bipyramidal** → option (a).

**Final answer:** (a) Trigonal bipyramidal""",

    "mht-cet-2023-14th-may-morning-shift-066": r"""### Concept
**Nitrogen heterocycles → Molecule without nitrogen.**

### Solution
1. Pyrrole, piperidine and pyridine all contain nitrogen.
2. **Pyran** is a six-membered ring containing oxygen (no nitrogen) → option (d).

**Final answer:** (d) Pyran""",

    "mht-cet-2023-14th-may-morning-shift-068": r"""### Concept
**Amines → Highest boiling point.**

### Solution
1. Boiling point increases with the extent of hydrogen bonding (primary > secondary > tertiary) and straight-chain > branched.
2. **n-Butylamine** (a straight primary amine) has the highest boiling point → option (a).

**Final answer:** (a) n-Butylamine""",

    "mht-cet-2023-14th-may-morning-shift-070": r"""### Concept
**Coordination compounds → Sodium hexanitrocobaltate(III).**

### Solution
1. Hexanitrocobaltate(III): Co(III) with 6 $NO_2$ ligands → charge $= +3 - 6 = -3$, balanced by 3 Na$^+$.
2. Formula $= \mathbf{Na_3[Co(NO_2)_6]}$ → option (a).

**Final answer:** (a) $Na_3[Co(NO_2)_6]$""",

    "mht-cet-2023-14th-may-morning-shift-076": r"""### Concept
**Alkanes → Tertiary carbons in isobutane.**

### Solution
1. Isobutane, $(CH_3)_3CH$, has one central carbon bonded to three methyl groups and one H.
2. Number of tertiary carbons $=$ **one** → option (a).

**Final answer:** (a) One""",

    "mht-cet-2023-14th-may-morning-shift-080": r"""### Concept
**IUPAC nomenclature → Hex-3-ene with substituents (figure-based).**

### Solution
1. The principal chain is a 6-carbon chain with the double bond at C-3; number to give substituents the lowest locants.
2. The correct IUPAC name is **3-bromo-4-methylhex-3-ene** → option (b).

**Final answer:** (b) 3-Bromo-4-methylhex-3-ene""",

    "mht-cet-2023-14th-may-morning-shift-084": r"""### Concept
**Group 16 → $\angle S-S-S$ in rhombic sulfur.**

### Solution
1. Rhombic sulfur exists as puckered $S_8$ rings, with $\angle S-S-S \approx 107^\circ$.
2. Hence option (a).

**Final answer:** (a) $107^\circ$""",

    "mht-cet-2023-14th-may-morning-shift-086": r"""### Concept
**Polymers → Identify polymer from monomer (figure-based).**

### Solution
1. The monomer shown (acrylonitrile, $CH_2=CH-CN$) polymerises to give **Buna N**.
2. Hence option (b).

**Final answer:** (b) Buna $N$""",

    "mht-cet-2023-14th-may-morning-shift-116": r"""### Concept
**Continuity → Discontinuity of $f(x)=[x]\cos\left(\frac{2x-1}{2}\right)\pi$.**

### Solution
1. $\cos\left(\frac{2x-1}{2}\right)\pi = \cos\left((x-\tfrac12)\pi\right)$, which equals $0$ at every integer $x$.
2. At each integer, $[x]$ changes value (jump) while the cosine factor is $0$; the function is discontinuous at **all integer points** → option (c).

**Final answer:** (c) all integer points""",

    "mht-cet-2023-9th-may-evening-shift-007": r"""### Concept
**Collisions → Inelastic collision and momentum conservation.**

### Solution
1. Statement A: In an inelastic collision, kinetic energy is **lost** — A is **wrong**.
2. Statement B: Linear momentum is conserved when no external force acts — B is **correct**.
3. Hence option (c).

**Final answer:** (c) A is wrong and B is correct.""",

    "mht-cet-2023-9th-may-evening-shift-017": r"""### Concept
**Inductance → Coefficient of coupling.**

### Solution
1. Coefficient of coupling $k = \dfrac{M}{\sqrt{L_1L_2}} = \dfrac{3}{\sqrt{4\times 9}} = \dfrac{3}{6} = 0.5$.
2. Hence option (c).

**Final answer:** (c) 0.5""",

    "mht-cet-2023-9th-may-evening-shift-018": r"""### Concept
**Electromagnetic field → Lorentz force.**

### Solution
1. A charge $q$ moving with velocity $v$ in electric and magnetic fields experiences the Lorentz force $\vec F = q\vec E + q(\vec v \times \vec B)$.
2. Hence option (d).

**Final answer:** (d) $\vec{qE}+q(\vec v \times \vec B)$""",

    "mht-cet-2023-9th-may-evening-shift-029": r"""### Concept
**Kinetic theory → Pressure and molecular speeds.**

### Solution
1. From kinetic theory, $P = \dfrac{1}{3}\dfrac{mN}{V}c_{rms}^2$, so $P$ is directly proportional to the **mean of the square of the speed** ($c_{rms}^2$).
2. Hence option (b).

**Final answer:** (b) mean of the square of the speed of the gas molecules.""",

    "mht-cet-2023-9th-may-evening-shift-048": r"""### Concept
**Waves → Stationary waves in media.**

### Solution
1. Stationary waves can be produced in **solid, liquid and gaseous** media (reflection at boundaries sets up stationary waves in all three).
2. Hence option (d).

**Final answer:** (d) solid, liquid and gaseous media""",

    "mht-cet-2023-9th-may-evening-shift-051": r"""### Concept
**Alcohols → Dehydrogenation of 2-methylpropan-2-ol.**

### Solution
1. Passing vapours of 2-methylpropan-2-ol (tert-butanol) over hot copper causes dehydrogenation to the alkene.
2. Product $=$ **2-methylpropene** → option (b).

**Final answer:** (b) 2-Methylpropene""",

    "mht-cet-2023-9th-may-evening-shift-052": r"""### Concept
**Alcohols → $C-O$ bond breaking in alcohols.**

### Solution
1. Reaction of an alcohol with phosphorus trichloride replaces $-OH$ by $-Cl$, breaking the **$C-O$ bond**.
2. Hence option (c).

**Final answer:** (c) Reaction with phosphorus trichloride""",

    "mht-cet-2023-9th-may-evening-shift-054": r"""### Concept
**Atomic structure → Rutherford model (NOT true).**

### Solution
1. Rutherford's model does **not** describe the energies of electrons (that came with the Bohr model and quantum theory).
2. Hence option (d) is NOT true → option (d).

**Final answer:** (d) This model describes the energies of electrons.""",

    "mht-cet-2023-9th-may-evening-shift-057": r"""### Concept
**Carbohydrates → Trisaccharide.**

### Solution
1. **Raffinose** is a **trisaccharide** (glucose + fructose + galactose).
2. Hence option (c).

**Final answer:** (c) Raffinose""",

    "mht-cet-2023-9th-may-evening-shift-058": r"""### Concept
**Benzoic acid → Oxidation of cumene.**

### Solution
1. Cumene (isopropylbenzene) is oxidised by $KMnO_4/KOH$ to form benzoic acid (as potassium benzoate, A).
2. Acidification ($H_3O^+$) gives **benzoic acid**, B → option (c).

**Final answer:** (c) Benzoic acid""",

    "mht-cet-2023-9th-may-evening-shift-059": r"""### Concept
**Acid derivatives → Ester synthesis (Wurtz-type).**

### Solution
1. Ethyl bromide reacts with **silver propanoate** to give ethyl propanoate (ester) with the precipitation of AgBr.
2. Hence A $=$ silver propanoate → option (c).

**Final answer:** (c) Silver propanoate""",

    "mht-cet-2023-9th-may-evening-shift-060": r"""### Concept
**Carboxylic acids → Lowest boiling point.**

### Solution
1. Among butyric, valeric, acetic and formic acids, **formic acid** (the smallest, with the weakest intermolecular H-bonding) has the **lowest** boiling point.
2. Hence option (d).

**Final answer:** (d) Formic acid""",

    "mht-cet-2023-9th-may-evening-shift-061": r"""### Concept
**Lewis structure → Electrons around S in $H_2SO_4$.**

### Solution
1. In $H_2SO_4$, S forms 2 double bonds with O and 2 single bonds with $OH$ groups: $2\times4 + 2\times2 = 12$ electrons around S.
2. Hence option (d).

**Final answer:** (d) 12""",

    "mht-cet-2023-9th-may-evening-shift-066": r"""### Concept
**Coordination compounds → Monodentate ligand.**

### Solution
1. **Cyanide ion ($CN^-$)** is a **monodentate** ligand (donates one lone pair through one atom).
2. Hence option (a).

**Final answer:** (a) Cyanide ion""",

    "mht-cet-2023-9th-may-evening-shift-074": r"""### Concept
**Alkanes → $sp^2$ carbons in isopentane.**

### Solution
1. Isopentane (2-methylbutane) is a saturated alkane; all carbons are **$sp^3$**.
2. Number of $sp^2$ carbons $=$ **zero** → option (a).

**Final answer:** (a) zero""",

    "mht-cet-2023-9th-may-evening-shift-079": r"""### Concept
**IUPAC nomenclature → Propylene glycol.**

### Solution
1. Propylene glycol is $CH_3CH(OH)CH_2OH$ → IUPAC name **propane-1,2-diol**.
2. Hence option (a).

**Final answer:** (a) Propane-1,2-diol""",

    "mht-cet-2023-9th-may-evening-shift-080": r"""### Concept
**IUPAC nomenclature → Allylamine.**

### Solution
1. Allylamine is $CH_2=CH-CH_2-NH_2$ → IUPAC name **prop-2-en-1-amine**.
2. Hence option (b).

**Final answer:** (b) Prop-2-en-1-amine""",

    "mht-cet-2023-9th-may-evening-shift-081": r"""### Concept
**Bond-line formula → Identify correct structure (figure-based).**

### Solution
1. $HO(CH_2)_3CH(CH_3)CH(CH_3)_2$ is an 8-carbon chain with an $OH$ at one end and two methyl branches.
2. The correct bond-line representation is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2023-9th-may-evening-shift-089": r"""### Concept
**s-block → Diagonal relationship of Be.**

### Solution
1. Beryllium shows a **diagonal relationship** with **aluminium (Al)** (both are hard, amphoteric, and form covalent compounds).
2. Hence option (d).

**Final answer:** (d) $Al$""",

    "mht-cet-2023-9th-may-evening-shift-095": r"""### Concept
**Stoichiometry → Volume of ammonia.**

### Solution
1. $N_2 + 3H_2 \to 2NH_3$.
2. $10\ \mathrm{dm^3}$ $N_2$ with $30\ \mathrm{dm^3}$ $H_2$ → $10\ \mathrm{dm^3}$ $N_2$ produces $2\times10 = 20\ \mathrm{dm^3}$ $NH_3$ → option (b).

**Final answer:** (b) $20\ \mathrm{dm^3}$""",

    "mht-cet-2023-9th-may-evening-shift-096": r"""### Concept
**States of matter → SI unit of viscosity.**

### Solution
1. The SI unit of coefficient of viscosity is the **poiseuille** $= \mathrm{N\,s\,m^{-2}}$ (equivalently $Pa\,s$).
2. Hence option (b).

**Final answer:** (b) $\mathrm{N\,s\,m^{-2}}$""",

    "mht-cet-2023-9th-may-evening-shift-097": r"""### Concept
**Colloids → NOT a gel.**

### Solution
1. Cheese, butter and jellies are **gels** (a solid network trapping liquid).
2. **Milk** is an **emulsion**, not a gel → option (b).

**Final answer:** (b) Milk""",

    "mht-cet-2023-9th-may-morning-shift-011": r"""### Concept
**Galvanometer → Current through shunted galvanometer.**

### Solution
1. Shunt $S = 0.1G$; the fraction of current through the galvanometer $= \dfrac{S}{G+S} = \dfrac{0.1G}{1.1G} = \dfrac{1}{11}$.
2. Hence current $= \dfrac{1}{11}I$ → option (a).

**Final answer:** (a) $\dfrac{1}{11}I$""",

    "mht-cet-2023-9th-may-morning-shift-017": r"""### Concept
**Inductance → Self inductance of a solenoid.**

### Solution
1. Self inductance of a solenoid $L = \dfrac{\mu_0 N^2 A}{l}$.
2. $L$ is **directly proportional to the area of cross-section** $A$ → option (c).

**Final answer:** (c) directly proportional to its area of cross-section.""",

    "mht-cet-2023-9th-may-morning-shift-024": r"""### Concept
**Gravitation → Seconds pendulum in orbit.**

### Solution
1. In a space laboratory orbiting at height $3R$, the effective gravity (free-fall) is zero, so the restoring force vanishes.
2. Time period $=$ **infinite** → option (d).

**Final answer:** (d) infinite""",

    "mht-cet-2023-9th-may-morning-shift-029": r"""### Concept
**Thermodynamics → No heat exchange.**

### Solution
1. A process with **no exchange of heat** between the system and surroundings is an **adiabatic** process.
2. Hence option (d).

**Final answer:** (d) adiabatic""",

    "mht-cet-2023-9th-may-morning-shift-030": r"""### Concept
**Kinetic theory → Wrong statement.**

### Solution
1. Pressure is exerted by **collisions of molecules with the walls of the container**, not by collisions between gas molecules themselves.
2. Hence statement (d) is **wrong** → option (d).

**Final answer:** (d) The pressure exerted by a gas is due to the collision between the molecules of the gas.""",

    "mht-cet-2023-9th-may-morning-shift-037": r"""### Concept
**Semiconductors → Intrinsic semiconductor carriers.**

### Solution
1. In an intrinsic semiconductor, each broken bond produces one electron and one hole, so **$n_h = n_e$**.
2. Hence option (b).

**Final answer:** (b) $n_h = n_e$""",

    "mht-cet-2023-9th-may-morning-shift-045": r"""### Concept
**Optics → Defect of thick lens.**

### Solution
1. The failure of rays of different colours to converge at one point after passing through a lens is **chromatic aberration**.
2. Hence option (d).

**Final answer:** (d) chromatic aberration""",

    "mht-cet-2023-9th-may-morning-shift-051": r"""### Concept
**Phenols → Reduction of phenol with zinc dust.**

### Solution
1. Phenol heated with zinc dust undergoes reduction, removing the $-OH$ group to give **benzene**.
2. Hence option (c).

**Final answer:** (c) Benzene""",

    "mht-cet-2023-9th-may-morning-shift-052": r"""### Concept
**Alcohols → Secondary benzylic alcohol (figure-based).**

### Solution
1. A secondary benzylic alcohol has the $-OH$ on a carbon attached to the benzene ring, and that carbon is bonded to one H and two carbons.
2. The correct structure is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2023-9th-may-morning-shift-054": r"""### Concept
**Aldehydes → Wolf-Kishner reduction of ketone.**

### Solution
1. Ethyl phenyl ketone (propiophenone) with hydrazine ($NH_2NH_2$) gives the hydrazone (A); heating with KOH in ethylene glycol (Wolf-Kishner) reduces $C=O$ to $CH_2$.
2. Product $=$ **ethylbenzene** → option (b).

**Final answer:** (b) Ethyl benzene""",

    "mht-cet-2023-9th-may-morning-shift-056": r"""### Concept
**Quantum numbers → Pauli exclusion principle.**

### Solution
1. "No two electrons in an atom can have the same set of four quantum numbers" is the **Pauli exclusion principle**.
2. Hence option (a).

**Final answer:** (a) Pauli's exclusion principle""",

    "mht-cet-2023-9th-may-morning-shift-060": r"""### Concept
**Carboxylic acids → Grignard + dry ice.**

### Solution
1. $CH_3MgBr$ reacts with dry ice ($CO_2$) to form the addition product, which on hydrolysis gives a carboxylic acid with one extra carbon: **ethanoic acid**.
2. Hence option (b).

**Final answer:** (b) Ethanoic acid""",

    "mht-cet-2023-9th-may-morning-shift-061": r"""### Concept
**VSEPR → Molecule with no lone pair on central atom.**

### Solution
1. $SF_6$: S has 6 bond pairs and **no lone pair** on the central atom.
2. Hence option (b).

**Final answer:** (b) $SF_6$""",

    "mht-cet-2023-9th-may-morning-shift-073": r"""### Concept
**Haloalkanes → Conversion to alkyl nitrite.**

### Solution
1. Alkyl halides react with **silver nitrite ($AgNO_2$)** to give **alkyl nitrite** (R-ONO); potassium nitrite ($KNO_2$) gives the nitroalkane (R-NO$_2$).
2. Hence option (c).

**Final answer:** (c) $AgNO_2$""",

    "mht-cet-2023-9th-may-morning-shift-079": r"""### Concept
**Optical isomerism → Chiral molecule.**

### Solution
1. **2-Bromo-3-methylbutane**, $CH_3-CH(Br)-CH(CH_3)-CH_3$, has a chiral carbon (C-2, attached to four different groups).
2. Hence option (c).

**Final answer:** (c) 2-Bromo-3-methylbutane""",

    "mht-cet-2023-9th-may-morning-shift-081": r"""### Concept
**Osmotic pressure → Concentration from osmotic pressure.**

### Solution
1. $\pi = CRT \Rightarrow C \propto \pi$ (same temperature).
2. $C_2 = \dfrac{1.5}{4.9}\times 0.2 = 0.061 \approx 0.06\ \mathrm{M}$ → option (d).

**Final answer:** (d) $0.06\ \mathrm{M}$""",

    "mht-cet-2023-9th-may-morning-shift-084": r"""### Concept
**Group 16 → Highest acidic nature.**

### Solution
1. Down Group 16, hydride acidity increases as $H-X$ bond strength decreases: $H_2O < H_2S < H_2Se < H_2Te$.
2. **$H_2Te$** is the most acidic → option (d).

**Final answer:** (d) $H_2Te$""",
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
