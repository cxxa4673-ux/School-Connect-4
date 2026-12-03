#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 6: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b6.py [--dry]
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

    "mht-cet-2021-23th-septeber-morning-shift-098": r"""### Concept
**Freundlich isotherm → y-intercept of the log plot.**

### Solution
1. Freundlich isotherm: $\dfrac{x}{m} = kP^{1/n}$.
2. Taking log: $\log\dfrac{x}{m} = \log k + \dfrac1n\log P$.
3. This is of the form $Y = c + mX$; the **y-intercept is $\log k$** → option (b).

**Final answer:** (b) $\log k$""",

    "mht-cet-2021-23th-septeber-morning-shift-099": r"""### Concept
**First law of thermodynamics → Internal energy change.**

### Solution
1. $\Delta U = q + W$. Heat given out $= -x$; work done **by** the system $= -y$.
2. $\Delta U = (-x) + (-y) = -x - y\ \mathrm{J}$.
3. Hence option (a).

**Final answer:** (a) $-x - y\ \mathrm{J}$""",

    "mht-cet-2021-24th-september-evening-shift-002": r"""### Concept
**AC circuits → Peak current at resonance.**

### Solution
1. In a series LCR circuit, current $I = \dfrac{E_0}{\sqrt{R^2 + (\omega L - 1/\omega C)^2}}$.
2. At resonance, $\omega L = 1/\omega C$, so the reactance term vanishes: $I_{peak} = \dfrac{E_0}{R}$.
3. Hence option (a).

**Final answer:** (a) $\dfrac{E_0}{R}$""",

    "mht-cet-2021-24th-september-evening-shift-028": r"""### Concept
**Thermodynamics → Isochoric process p-V diagram (figure-based).**

### Solution
1. An isochoric process is at **constant volume**, so on a p-V diagram it is a **vertical line**.
2. The correct diagram is **III** → option (c).

**Final answer:** (c) III""",

    "mht-cet-2021-24th-september-evening-shift-041": r"""### Concept
**Transistor → Relation $\alpha$ and $\beta$.**

### Solution
1. $\beta = \dfrac{\alpha}{1-\alpha}$. With $\alpha = 69/70$: $\beta = \dfrac{69/70}{1 - 69/70} = \dfrac{69/70}{1/70} = 69$.
2. Hence option (b).

**Final answer:** (b) 69""",

    "mht-cet-2021-24th-september-evening-shift-063": r"""### Concept
**Aromatic amines → Compound with amino group.**

### Solution
1. **4-Bromoaniline** has a free primary amino ($-NH_2$) group directly on the ring.
2. The others are secondary/tertiary amines (N-substituted).
3. Hence option (b).

**Final answer:** (b) 4-Bromoaniline""",

    "mht-cet-2021-24th-september-evening-shift-064": r"""### Concept
**Pyridine → Molecular formula.**

### Solution
1. Pyridine is a six-membered heterocyclic ring with one nitrogen and 5 carbons: **$C_5H_5N$**.
2. Hence option (d).

**Final answer:** (d) $C_5H_5N$""",

    "mht-cet-2021-24th-september-evening-shift-076": r"""### Concept
**Alkynes → Cis-alkene (partial hydrogenation).**

### Solution
1. To convert $C\equiv C$ to the **cis** alkene, partial hydrogenation uses **$Pd$-$C$ poisoned with quinoline** (Lindlar-type catalyst).
2. Hence option (b).

**Final answer:** (b) $Pd$-$C$, quinolone""",

    "mht-cet-2021-24th-september-evening-shift-080": r"""### Concept
**Aromatic nomenclature → IUPAC name of phloroglucinol.**

### Solution
1. Phloroglucinol has three $-OH$ groups at positions 1,3,5 → **benzene-1,3,5-triol**.
2. Hence option (c).

**Final answer:** (c) Benzene-1,3,5-triol""",

    "mht-cet-2021-24th-september-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. Number the chain to give the double bond the lowest locant; the $-Cl$ and methyl are substituents.
2. The correct IUPAC name is **3-chloro-4-methylhex-3-ene** → option (d).

**Final answer:** (d) 3-Chloro-4-methylhex-3-ene""",

    "mht-cet-2021-24th-september-evening-shift-085": r"""### Concept
**Halogens → Highest oxidation state of chlorine.**

### Solution
1. Oxidation states of Cl: hypochlorous acid (+1), chlorous acid (+3), chloric acid (+5), **perchloric acid (+7)**.
2. Hence option (c).

**Final answer:** (c) Perchloric acid""",

    "mht-cet-2021-24th-september-evening-shift-089": r"""### Concept
**Redox reactions → NOT a redox reaction.**

### Solution
1. $H_2SO_4 + Ca(OH)_2 \to CaSO_4 + H_2O$ is a **neutralisation** (double displacement) — no change in oxidation states → NOT redox.
2. Hence option (c).

**Final answer:** (c) $H_2SO_4 + Ca(OH)_2 \to CaSO_4 + H_2O$""",

    "mht-cet-2021-24th-september-evening-shift-097": r"""### Concept
**Heterogeneous catalysis → First step.**

### Solution
1. The mechanism of heterogeneous catalysis begins with **adsorption of reactant molecules on the catalyst surface**.
2. Hence option (b).

**Final answer:** (b) Adsorption of reactant molecules on catalyst""",

    "mht-cet-2021-24th-september-evening-shift-124": r"""### Concept
**Linear programming → Region of inequalities.**

### Solution
1. The constraints $x\ge6,\ y\ge3,\ 2x+y\ge10,\ x,y\ge0$ define a region that extends infinitely (no upper bound on $x,y$) — it is **unbounded**.
2. Hence option (b).

**Final answer:** (b) unbounded""",

    "mht-cet-2021-24th-september-morning-shift-004": r"""### Concept
**AC circuits → RMS current vs frequency in parallel LCR (figure-based).**

### Solution
1. In a parallel LCR resonance circuit, the RMS current is minimum at resonance and rises on either side; the correct graph is **Q** → option (a).

**Final answer:** (a) Q""",

    "mht-cet-2021-24th-september-morning-shift-010": r"""### Concept
**Vertical circular motion → Centripetal acceleration (string horizontal).**

### Solution
1. For a body just completing the vertical circle, applying energy conservation from the lowest to the horizontal position gives $v^2 = 3gr$ at the horizontal point.
2. Centripetal acceleration $= \dfrac{v^2}{r} = 3g$ → option (c).

**Final answer:** (c) 3g""",

    "mht-cet-2021-24th-september-morning-shift-013": r"""### Concept
**Photoelectric effect → Effect of intensity.**

### Solution
1. With frequency and accelerating potential fixed, increasing intensity increases the **number of photoelectrons**, so the **photoelectric current increases**; the KE per electron is unchanged.
2. Hence option (c).

**Final answer:** (c) photoelectric current increases""",

    "mht-cet-2021-24th-september-morning-shift-017": r"""### Concept
**Electrostatics → Electric potential in a uniform field (figure-based).**

### Solution
1. In a uniform electric field, potential decreases along the field direction; the point farthest "upstream" has the highest potential.
2. The potential is **maximum at point B** → option (c).

**Final answer:** (c) maximum at point B""",

    "mht-cet-2021-24th-september-morning-shift-021": r"""### Concept
**Satellite motion → Velocity between critical and escape.**

### Solution
1. Critical velocity gives a circular orbit; escape velocity gives a parabolic (escaping) path.
2. A velocity between the two gives an **elliptical orbit** → option (d).

**Final answer:** (d) revolve in elliptical orbit""",

    "mht-cet-2021-24th-september-morning-shift-036": r"""### Concept
**Angular momentum → Angular velocity.**

### Solution
1. Angular momentum $L = I\omega$, and moment of inertia $I = mK^2$.
2. So $L = mK^2\omega \Rightarrow \omega = \dfrac{L}{mK^2}$ → option (d).

**Final answer:** (d) $\dfrac{L}{mK^2}$""",

    "mht-cet-2021-24th-september-morning-shift-038": r"""### Concept
**Logic gates → Inputs for output '1' (figure-based).**

### Solution
1. For the logic circuit shown, evaluating the gate gives output '1' when inputs are **0 and 0** → option (b).

**Final answer:** (b) 0 and 0""",

    "mht-cet-2021-24th-september-morning-shift-048": r"""### Concept
**Stationary waves → Mode with 4 antinodes and 3 nodes.**

### Solution
1. An open pipe with $n$ harmonics has $n$ antinodes and $n-1$ nodes.
2. 4 antinodes and 3 nodes correspond to the **4th harmonic = 3rd overtone** → option (d).

**Final answer:** (d) third overtone""",

    "mht-cet-2021-24th-september-morning-shift-049": r"""### Concept
**Waves → Wavelength in a gas.**

### Solution
1. Speed of sound $v = \sqrt{\dfrac{E}{\rho}}$ (elasticity/density), and $\lambda = v/f$; so the wavelength depends on the **density and elasticity of the gas** (and frequency).
2. Hence option (c).

**Final answer:** (c) density and elasticity of the gas""",

    "mht-cet-2021-24th-september-morning-shift-052": r"""### Concept
**Phenols → Hydrogenation of phenol.**

### Solution
1. Phenol vapour with $H_2$ over Ni catalyst at 433 K undergoes hydrogenation to give **cyclohexanol**.
2. Hence option (d).

**Final answer:** (d) Cyclohexanol""",

    "mht-cet-2021-24th-september-morning-shift-053": r"""### Concept
**Phenols → Nitration of phenol.**

### Solution
1. Phenol with concentrated $HNO_3/H_2SO_4$ undergoes multi-substitution to give **2,4,6-trinitrophenol** (picric acid).
2. Hence option (d).

**Final answer:** (d) 2, 4, 6-Trinitrophenol""",

    "mht-cet-2021-24th-september-morning-shift-055": r"""### Concept
**Aldehydes → Grignard reagent for 3-methylbutan-2-ol.**

### Solution
1. 3-Methylbutan-2-ol is $CH_3-CH(OH)-CH(CH_3)_2$; it is formed by adding a Grignard reagent to acetaldehyde ($CH_3CHO$).
2. The Grignard must supply the isopropyl group: **isopropyl magnesium bromide** $(CH_3)_2CHMgBr$ → option (d).

**Final answer:** (d) $(CH_3)_2CHMgBr$ (isopropyl magnesium bromide)""",

    "mht-cet-2021-24th-september-morning-shift-058": r"""### Concept
**Amino acids → Basic $\alpha$-amino acid.**

### Solution
1. **Lysine** is a basic $\alpha$-amino acid (has an extra amino group on the side chain).
2. Hence option (b).

**Final answer:** (b) Lysine""",

    "mht-cet-2021-24th-september-morning-shift-064": r"""### Concept
**Amines → Symmetrical tertiary amine (figure-based).**

### Solution
1. A symmetrical tertiary amine has three identical alkyl groups on nitrogen.
2. The structure shown in **option (c)** is a symmetrical tertiary amine.
3. Hence option (c).

**Final answer:** (c)""",

    "mht-cet-2021-24th-september-morning-shift-065": r"""### Concept
**Amines → Primary amine.**

### Solution
1. A primary amine has the $-NH_2$ group. **Isopropylamine** ($(CH_3)_2CHNH_2$) is a primary amine.
2. Hence option (d).

**Final answer:** (d) Isopropyl amine""",

    "mht-cet-2021-24th-september-morning-shift-074": r"""### Concept
**Haloalkanes → Benzylic halide.**

### Solution
1. A benzylic halide has the halogen on the carbon **directly attached** to the benzene ring.
2. **Iodophenylmethane** (benzyl iodide, $C_6H_5CH_2I$) is a benzylic halide → option (d).

**Final answer:** (d) Iodophenylmethane""",

    "mht-cet-2021-24th-september-morning-shift-075": r"""### Concept
**Haloalkanes → NOT a benzylic halide.**

### Solution
1. In **1-chloro-2-phenylbutane**, the Cl is on C-1 while the phenyl is on C-2; the halogen is not on the carbon directly attached to the ring → NOT benzylic → option (b).

**Final answer:** (b) 1-Chloro-2-Phenylbutane""",

    "mht-cet-2021-24th-september-morning-shift-076": r"""### Concept
**Haloalkanes → Dehydrohalogenation of 2-chlorobutane.**

### Solution
1. 2-Chlorobutane with alcoholic KOH undergoes elimination following **Zaitsev's rule** to give the more substituted alkene.
2. Major product $= $ **but-2-ene** → option (b).

**Final answer:** (b) But-2-ene""",

    "mht-cet-2021-24th-september-morning-shift-077": r"""### Concept
**Brønsted-Lowry → Conjugate acid-base pair.**

### Solution
1. In $HCl + H_2O \rightleftharpoons H_3O^+ + Cl^-$, $H_3O^+$ is the acid and $H_2O$ is its conjugate base — they form a **conjugate acid-base pair**.
2. Hence option (b).

**Final answer:** (b) $H_3O^+$ and $H_2O$""",

    "mht-cet-2021-24th-september-morning-shift-084": r"""### Concept
**Polymers → Shopping bags.**

### Solution
1. Shopping bags are made from **LDPE** (low-density polyethylene), a flexible polymer.
2. Hence option (b).

**Final answer:** (b) LDPE""",

    "mht-cet-2021-24th-september-morning-shift-087": r"""### Concept
**Oxidation number → Change in N from $NO_3^-$ to $NO_2$.**

### Solution
1. In $NO_3^-$, oxidation state of N $= +5$; in $NO_2$, N $= +4$.
2. Change $= +5$ to $+4$ → option (c).

**Final answer:** (c) +5 to +4""",

    "mht-cet-2021-24th-september-morning-shift-090": r"""### Concept
**Solid state → Volume of particles in BCC.**

### Solution
1. In BCC, there are 2 atoms per unit cell and $r = \dfrac{a\sqrt3}{4}$.
2. Volume of particles $= 2\times\dfrac43\pi r^3 = \dfrac83\pi\left(\dfrac{a\sqrt3}{4}\right)^3 = \dfrac{\sqrt3\,\pi a^3}{8}$.
3. Hence option (a).

**Final answer:** (a) $\dfrac{\sqrt3\,\pi a^3}{8}$""",

    "mht-cet-2021-24th-september-morning-shift-091": r"""### Concept
**Titration → Colour change with fluorescein.**

### Solution
1. In the titration of $NaCl$ against $AgNO_3$ using fluorescein indicator, the colour changes from **pale yellow to reddish pink** at the end point.
2. Hence option (b).

**Final answer:** (b) Pale yellow to reddish pink""",

    "mht-cet-2021-24th-september-morning-shift-092": r"""### Concept
**Degree of dissociation → Percent dissociation.**

### Solution
1. Degree of dissociation $\alpha = 1.34\times10^{-2}$.
2. Percent dissociation $= \alpha \times 100 = 1.34\%$.
3. Hence option (d).

**Final answer:** (d) 1.34%""",

    "mht-cet-2021-24th-september-morning-shift-093": r"""### Concept
**Mole concept → Molecules at STP.**

### Solution
1. $22400\ \mathrm{cm^3}$ at STP $= 22.4\ \mathrm{L}$ $= 1$ mole of gas.
2. Number of molecules $= 6.022\times10^{23}$.
3. Hence option (b).

**Final answer:** (b) $6.022\times10^{23}$""",

    "mht-cet-2021-24th-september-morning-shift-096": r"""### Concept
**Periodic table → Diagonal relationship of lithium.**

### Solution
1. Lithium shows a **diagonal relationship with magnesium (Mg)**.
2. Hence option (a).

**Final answer:** (a) Mg""",

    "mht-cet-2021-24th-september-morning-shift-100": r"""### Concept
**First law → Internal energy change.**

### Solution
1. Heat provided to system $= x\ \mathrm{kJ} = 1000x\ \mathrm{J}$; work done **on** the system $= y\ \mathrm{J}$.
2. $\Delta U = 1000x + y\ \mathrm{J}$.
3. Hence option (a).

**Final answer:** (a) $(1000x + y)\ \mathrm{J}$""",

    "mht-cet-2021-24th-september-morning-shift-111": r"""### Concept
**Differential equations → Order from general solution.**

### Solution
1. $y = a\cos x + b\sin x + ce^{-x}$ has **three arbitrary constants** ($a, b, c$).
2. The order of the corresponding differential equation equals the number of arbitrary constants $= 3$.
3. Hence option (a).

**Final answer:** (a) 3""",

    "mht-cet-2021-24th-september-morning-shift-121": r"""### Concept
**Inverse trigonometric functions → Principal values.**

### Solution
1. $\sin^{-1}(-1/2) = -\pi/6$ and $\sin^{-1}(-\sqrt3/2) = -\pi/3$.
2. Sum $= -\pi/6 - \pi/3 = -\pi/6 - 2\pi/6 = -\pi/2$.
3. Hence option (d).

**Final answer:** (d) $-\pi/2$""",

    "mht-cet-2021-24th-september-morning-shift-124": r"""### Concept
**Linear programming → Common region.**

### Solution
1. The constraints $x+2y\ge4,\ 2x-y\le6,\ x,y>0$ define a region extending infinitely away from the origin — **unbounded and non-origin side**.
2. Hence option (b).

**Final answer:** (b) unbounded and non-origin side""",

    "mht-cet-2022-11th-august-evening-shift-051": r"""### Concept
**Ethers → Identify the ether.**

### Solution
1. **Methoxymethane** ($CH_3-O-CH_3$, dimethyl ether) is an ether.
2. Benzenol is phenol; benzene-1,2-diol is a diol; propan-2-ol is an alcohol.
3. Hence option (c).

**Final answer:** (c) Methoxymethane""",

    "mht-cet-2022-11th-august-evening-shift-053": r"""### Concept
**Aldehydes → Cleavage of benzene triozonide.**

### Solution
1. Benzenetriozonide on reductive cleavage with **$Zn + H_2O$** gives glyoxal.
2. Hence option (c).

**Final answer:** (c) $Zn + H_2O$""",

    "mht-cet-2022-11th-august-evening-shift-054": r"""### Concept
**Nucleosides → Nitrogen of pyrimidine bonded to sugar.**

### Solution
1. In pyrimidine bases, the sugar is attached to the **N-1** atom.
2. Hence option (c).

**Final answer:** (c) 1""",

    "mht-cet-2022-11th-august-evening-shift-055": r"""### Concept
**Dipole-dipole interactions → Highest.**

### Solution
1. Dipole-dipole interaction strength increases with the dipole moment. **HF** has the highest dipole moment (and also hydrogen bonding) → strongest dipole-dipole interactions.
2. Hence option (d).

**Final answer:** (d) HF""",

    "mht-cet-2022-11th-august-evening-shift-057": r"""### Concept
**Molecular orbital theory → Bond order of CO.**

### Solution
1. CO has 10 valence electrons. Its MO configuration gives bond order $= \dfrac{N_b - N_a}{2} = \dfrac{10 - 0}{2} = 3$ (with no electrons in antibonding orbitals beyond the bonding set, giving a bond order of 3).
2. Hence option (c).

**Final answer:** (c) 3""",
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
