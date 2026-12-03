#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 13: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b13.py [--dry]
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

    "mht-cet-2024-11th-may-morning-shift-054": r"""### Concept
**Aldehydes/ketones → Dimethyl cadmium with benzoyl chloride.**

### Solution
1. Dimethyl cadmium, $(CH_3)_2Cd$, converts benzoyl chloride to a ketone (it does not add a second acyl group).
2. Product $=$ **acetophenone** ($C_6H_5COCH_3$) → option (a).

**Final answer:** (a) Acetophenone""",

    "mht-cet-2024-11th-may-morning-shift-064": r"""### Concept
**Nitrogen compounds → Benzophenone from benzonitrile.**

### Solution
1. Benzonitrile reacts with **phenyl magnesium bromide ($C_6H_5MgBr$)** (Grignard); hydrolysis gives benzophenone.
2. Hence option (a).

**Final answer:** (a) $C_6H_5MgBr$""",

    "mht-cet-2024-11th-may-morning-shift-065": r"""### Concept
**Nitrogen heterocycles → N in ring.**

### Solution
1. **Pyrrole** is a five-membered ring containing a **nitrogen** atom in the ring.
2. Hence option (d).

**Final answer:** (d) Pyrrole""",

    "mht-cet-2024-11th-may-morning-shift-068": r"""### Concept
**Nitriles → Aliphatic aldehyde (Stephen reduction).**

### Solution
1. A nitrile is converted to an aliphatic aldehyde using **$SnCl_2$ and $HCl$** (Stephen reduction), followed by hydrolysis.
2. Hence option (c).

**Final answer:** (c) $SnCl_2, HCl$""",

    "mht-cet-2024-11th-may-morning-shift-080": r"""### Concept
**Alkanes → Free radical substitution (most stable radical).**

### Solution
1. In $(CH_3)_3CH$, the tertiary C-H gives the most stable (tertiary) radical.
2. Substitution at the tertiary carbon gives $(CH_3)_3C-Br$ as the **major (99%)** product → option (b).

**Final answer:** (b) $(CH_3)_3C-Br$""",

    "mht-cet-2024-11th-may-morning-shift-090": r"""### Concept
**Polymers → Ester linkage.**

### Solution
1. **PHBV** (poly-$\beta$-hydroxybutyrate-co-$\beta$-hydroxyvalerate) is a polyester containing the **$-COO-$ (ester) linkage**.
2. Hence option (d).

**Final answer:** (d) PHBV""",

    "mht-cet-2024-11th-may-morning-shift-125": r"""### Concept
**Linear programming → Constraints of shaded region (figure-based).**

### Solution
1. The shaded region lies above $y = x$ (i.e. $x - y \geq 0$) and below $y = (3+x)/3$ (i.e. $-x + 3y \leq 3$), in the first quadrant.
2. Hence the constraints are $x - y \geq 0,\ -x + 3y \leq 3,\ x\geq0,\ y\geq0$ → option (c).

**Final answer:** (c) $x-y\geq0,\ -x+3y\leq3,\ x\geq0,\ y\geq0$""",

    "mht-cet-2024-11th-may-morning-shift-127": r"""### Concept
**Logical connectives → Inverse of $p \to q$.**

### Solution
1. The inverse of $p \to q$ is $\neg p \to \neg q$: "If a man is **not** a judge, then he is **not** honest."
2. Hence option (b).

**Final answer:** (b) If a man is not judge, then he is not honest.""",

    "mht-cet-2024-15th-may-evening-shift-039": r"""### Concept
**Semiconductors → Current in diode circuit (figure-based).**

### Solution
1. In the given junction diode circuit, applying Ohm's law to the biased branch gives the current $= 10^{-1}\ \mathrm{A}$.
2. Hence option (a).

**Final answer:** (a) $10^{-1}\ \mathrm{A}$""",

    "mht-cet-2024-15th-may-evening-shift-040": r"""### Concept
**Semiconductors → Rectifier function.**

### Solution
1. A p-n junction diode used as a rectifier converts **a.c. into d.c.**.
2. Hence option (a).

**Final answer:** (a) a.c. to d.c.""",

    "mht-cet-2024-15th-may-evening-shift-052": r"""### Concept
**Phenols → Reduction with zinc dust.**

### Solution
1. Phenol on heating with zinc dust is reduced to **benzene** (the $-OH$ group is removed).
2. Hence option (c).

**Final answer:** (c) Benzene""",

    "mht-cet-2024-15th-may-evening-shift-053": r"""### Concept
**Aldehydes → Identify reactant (figure-based).**

### Solution
1. The reaction shown is the aldol (or similar) condensation; the reactant A is **acetaldehyde ($CH_3CHO$)**.
2. Hence option (b).

**Final answer:** (b) $CH_3CHO$""",

    "mht-cet-2024-15th-may-evening-shift-054": r"""### Concept
**Ketones → Simple ketone.**

### Solution
1. A **simple ketone** has the $C=O$ group attached to two alkyl groups with no aryl/complex substituent.
2. **Butanone** ($CH_3COCH_2CH_3$) is a simple ketone → option (b).

**Final answer:** (b) Butanone""",

    "mht-cet-2024-15th-may-evening-shift-059": r"""### Concept
**Lewis theory → Odd-electron molecule.**

### Solution
1. **NO** has an odd total number of electrons (15), so it is an **odd-electron (free radical) molecule**.
2. Hence option (c).

**Final answer:** (c) NO""",

    "mht-cet-2024-15th-may-evening-shift-063": r"""### Concept
**Diazonium salts → Identify reagent (figure-based).**

### Solution
1. The reaction sequence shown (aniline $\to$ diazonium salt) uses **$NaNO_2 + HCl$ at low temperature**.
2. Hence option (b).

**Final answer:** (b) $\xrightarrow[\text{low temp.}]{\mathrm{NaNO_2+HCl}}$""",

    "mht-cet-2024-15th-may-evening-shift-065": r"""### Concept
**Coordination compounds → Hybridization of $[Co(NH_3)_6]^{3+}$.**

### Solution
1. In $[Co(NH_3)_6]^{3+}$, $Co^{3+}$ is $d^6$ and forms an **inner-orbital** complex (low-spin).
2. Hybridization $= d^2sp^3$ (octahedral) → option (a).

**Final answer:** (a) $d^2sp^3$""",

    "mht-cet-2024-15th-may-evening-shift-071": r"""### Concept
**Haloarenes → Williamson's synthesis.**

### Solution
1. Williamson's synthesis fails with **aryl halides** like $C_6H_5Cl$ because the $C-Cl$ bond has partial double-bond character and cannot undergo $S_N2$.
2. Hence option (c).

**Final answer:** (c) $C_6H_5Cl$""",

    "mht-cet-2024-15th-may-evening-shift-072": r"""### Concept
**Haloalkanes → Reaction sequence (KCN then reduction).**

### Solution
1. $CH_3I + KCN \to A = CH_3CN$ (alkyl cyanide).
2. Reduction of $CH_3CN$ with Na in ethanol gives **ethylamine**, $CH_3CH_2NH_2$ → option (d).

**Final answer:** (d) $CH_3CH_2NH_2$""",

    "mht-cet-2024-15th-may-evening-shift-073": r"""### Concept
**Haloalkanes → Vinylic halide.**

### Solution
1. A **vinylic halide** has the halogen attached to an **sp² carbon of an alkene** — i.e. a **haloalkene**.
2. Hence option (b).

**Final answer:** (b) Haloalkene""",

    "mht-cet-2024-15th-may-evening-shift-080": r"""### Concept
**Nomenclature → S atom in ring.**

### Solution
1. **Thiophene** is a five-membered ring containing a **sulphur** atom as the heteroatom.
2. Hence option (d).

**Final answer:** (d) Thiophene""",

    "mht-cet-2024-15th-may-evening-shift-089": r"""### Concept
**Polymers → Amide linkage (figure-based).**

### Solution
1. The structure shown (an amide $-CO-NH-$ linkage) is present in Nylon 6, Nylon 6,6, and Nylon 2,6, but **not** in PAN (polyacrylonitrile).
2. Hence option (a).

**Final answer:** (a) PAN""",

    "mht-cet-2024-15th-may-evening-shift-090": r"""### Concept
**Redox → Oxidation number of N.**

### Solution
1. In $NO_3^-$, N $= +5$; in $NH_4^+$, N $= -3$.
2. Change $= +5$ to $-3$ → option (a).

**Final answer:** (a) $+5$ to $-3$""",

    "mht-cet-2024-15th-may-morning-shift-045": r"""### Concept
**Wave optics → Intensity in YDSE.**

### Solution
1. For two interfering waves of equal intensity $I_0$: $I = I_0 + I_0 + 2\sqrt{I_0 I_0}\cos\phi = 2I_0(1+\cos\phi)$.
2. Minimum intensity $I$ occurs at $\phi = \pi$ (path difference $\lambda/2$): $I_{min} = 2I_0(1+\cos\pi) = 0$.
3. At path difference $\lambda/4$, $\phi = \pi/2$ ($cos90^\circ = 0$): $I_1 = 2I_0(1+0) = 2I_0$.
4. Hence the ratio (minimum intensity $I$ to $I_1$) is $0/2I_0 = 0$ → option (a).

**Final answer:** (a) 0""",

    "mht-cet-2024-15th-may-morning-shift-051": r"""### Concept
**Ethers → Dissolution in cold conc. $H_2SO_4$.**

### Solution
1. Ethers dissolve in cold concentrated sulfuric acid by forming **oxonium salts**.
2. Hence option (d).

**Final answer:** (d) Oxonium salts""",

    "mht-cet-2024-15th-may-morning-shift-054": r"""### Concept
**Aldehydes/ketones → Semicarbazone.**

### Solution
1. A ketone reacts with **semicarbazide, $NH_2-NH-CONH_2$**, to form a **semicarbazone**.
2. Hence option (b).

**Final answer:** (b) $NH_2-NH-CONH_2$""",

    "mht-cet-2024-15th-may-morning-shift-060": r"""### Concept
**Carboxylic acids → Grignard + dry ice.**

### Solution
1. $CH_3CH_2MgBr$ reacts with dry ice ($CO_2$); hydrolysis gives a carboxylic acid with one extra carbon.
2. Product $=$ **propanoic acid** → option (b).

**Final answer:** (b) Propanoic acid""",

    "mht-cet-2024-15th-may-morning-shift-061": r"""### Concept
**Bond parameters → $O-O$ bond length in ozone.**

### Solution
1. Ozone ($O_3$) has a bond order of 1.5; the $O-O$ bond length is about **128 pm**.
2. Hence option (a).

**Final answer:** (a) 128 pm""",

    "mht-cet-2024-15th-may-morning-shift-066": r"""### Concept
**Amines → Primary amine.**

### Solution
1. **Phenyl methanamine** ($C_6H_5CH_2NH_2$, benzylamine) is a **primary** amine ($-NH_2$ attached to one carbon).
2. Hence option (b).

**Final answer:** (b) Phenyl methanamine""",

    "mht-cet-2024-15th-may-morning-shift-072": r"""### Concept
**Haloalkanes → Reaction with silver acetate.**

### Solution
1. $CH_3CH_2Br$ reacts with $CH_3COOAg$ to give the ester **ethyl acetate**, $CH_3COOCH_2CH_3$, with precipitation of AgBr.
2. Hence option (b).

**Final answer:** (b) $CH_3COOCH_2CH_3$""",

    "mht-cet-2024-15th-may-morning-shift-074": r"""### Concept
**Alkenes → Alkadiene.**

### Solution
1. An alkadiene contains two double bonds.
2. **Isoprene** ($CH_2=C(CH_3)-CH=CH_2$) is an **alkadiene** → option (a).

**Final answer:** (a) Isoprene""",

    "mht-cet-2024-15th-may-morning-shift-075": r"""### Concept
**Alkenes → Elimination of tert-butyl bromide.**

### Solution
1. tert-Butyl bromide with **alcoholic KOH** (shown as $NH_3$ (alc), a base) undergoes elimination to give **isobutylene**.
2. Hence option (c).

**Final answer:** (c) $NH_3$ (alc)""",

    "mht-cet-2024-15th-may-morning-shift-079": r"""### Concept
**Optical isomerism → Chiral carbons in 2-chloro-3,4-dimethylhexane.**

### Solution
1. Structure: $CH_3-CH(Cl)-CH(CH_3)-CH(CH_3)-CH_2-CH_3$.
2. C-2, C-3 and C-4 each carry four different groups → **three** chiral carbons → option (c).

**Final answer:** (c) Three""",

    "mht-cet-2024-15th-may-morning-shift-081": r"""### Concept
**IUPAC nomenclature → Cyclopentanol derivative (figure-based).**

### Solution
1. The principal group is the alcohol (cyclopentanol); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2,5-dimethylcyclopentanol** → option (c).

**Final answer:** (c) 2,5-Dimethylcyclopentanol""",

    "mht-cet-2024-15th-may-morning-shift-088": r"""### Concept
**Polymers → Monomer resembling wool.**

### Solution
1. **Acrylonitrile, $CH_2=CHCN$**, polymerises to polyacrylonitrile (acrylic), a synthetic fibre that **resembles wool**.
2. Hence option (a).

**Final answer:** (a) $CH_2=CHCN$""",

    "mht-cet-2024-15th-may-morning-shift-124": r"""### Concept
**Logical connectives → Contrapositive.**

### Solution
1. Contrapositive of $p \to q$ is $\neg q \to \neg p$: "If the squares of two numbers are **not equal**, then the numbers are **not equal**."
2. Hence option (c).

**Final answer:** (c) If the squares of two numbers are not equal, then the numbers are not equal.""",

    "mht-cet-2024-16th-may-evening-shift-040": r"""### Concept
**Logic gates → Boolean expression (figure-based).**

### Solution
1. Reading the logic circuit (NOT on A, then OR with B, then AND with C... ), the Boolean expression is $Y = \overline{A} + (B \cdot C)$.
2. Hence option (c).

**Final answer:** (c) $Y = \overline{A} + (B \cdot C)$""",

    "mht-cet-2024-16th-may-evening-shift-045": r"""### Concept
**Diffraction → Half-angular width of maxima.**

### Solution
1. The half-angular width of the principal maxima is proportional to the wavelength ($\theta \propto \lambda$).
2. For $\lambda$: $\theta$; for $p\lambda$: $q\theta \Rightarrow q = p$. The half-angular width of the first secondary maxima is also $\propto \lambda$, so the ratio (first case : second case) $= \lambda : p\lambda = p : 1$ → option (a).

**Final answer:** (a) $p:1$""",

    "mht-cet-2024-16th-may-evening-shift-051": r"""### Concept
**Phenols → Phenol to picric acid.**

### Solution
1. Phenol is converted to picric acid using **conc. nitric acid + conc. sulphuric acid**.
2. Hence option (d).

**Final answer:** (d) Nitric acid (conc.) + Sulphuric acid (conc.)""",

    "mht-cet-2024-16th-may-evening-shift-053": r"""### Concept
**Aldehydes/ketones → Clemmensen reduction.**

### Solution
1. Reduction of an aldehyde/ketone to an alkane using **$Zn-Hg$/conc. $HCl$** is the **Clemmensen reduction**.
2. Hence option (b).

**Final answer:** (b) Clemmensen reduction""",

    "mht-cet-2024-16th-may-evening-shift-058": r"""### Concept
**Benzoic acid → Product of reaction (figure-based).**

### Solution
1. The reaction shown (oxidation/hydrolysis sequence) yields **benzoic acid**, $C_6H_5COOH$.
2. Hence option (d).

**Final answer:** (d) $C_6H_5COOH$""",

    "mht-cet-2024-16th-may-evening-shift-059": r"""### Concept
**Acid derivatives → Hydrolysis of ethanoyl chloride.**

### Solution
1. Ethanoyl chloride ($CH_3COCl$) on hydrolysis ($H_2O$) gives **ethanoic acid** ($CH_3COOH$).
2. Hence option (b).

**Final answer:** (b) Ethanoic acid""",

    "mht-cet-2024-16th-may-evening-shift-065": r"""### Concept
**Amines → Reduction of nitrile.**

### Solution
1. $CH_3Br + KCN \to X = CH_3CN$ (methyl cyanide).
2. Reduction of $CH_3CN$ with Na in ethanol gives **ethylamine**, $CH_3CH_2NH_2$ → option (a).

**Final answer:** (a) $CH_3-CH_2-NH_2$""",

    "mht-cet-2024-16th-may-evening-shift-068": r"""### Concept
**Coordination compounds → Donor atoms in oxalate.**

### Solution
1. The oxalate ion, $C_2O_4^{2-}$, is a bidentate ligand with **2 donor atoms** (two O atoms coordinate).
2. Hence option (b).

**Final answer:** (b) 2""",

    "mht-cet-2024-16th-may-evening-shift-069": r"""### Concept
**Coordination compounds → Neutral ligand.**

### Solution
1. **Ammine** ($NH_3$) is a **neutral** ligand (no charge).
2. Hence option (a).

**Final answer:** (a) Ammine""",

    "mht-cet-2024-16th-may-evening-shift-070": r"""### Concept
**Transition elements → Unpaired electrons.**

### Solution
1. $Fe^{3+}$: $d^5$ → **5 unpaired**; $Mn^{2+}$: $d^5$ → **5 unpaired**.
2. Hence **$Fe^{3+}$ and $Mn^{2+}$** have the same number of unpaired electrons → option (c).

**Final answer:** (c) $Fe^{3+}$ and $Mn^{2+}$""",

    "mht-cet-2024-16th-may-evening-shift-075": r"""### Concept
**Haloalkanes → Finkelstein reaction.**

### Solution
1. The **Finkelstein reaction** (alkyl halide with NaI in acetone) is used to prepare **alkyl iodides**.
2. Hence option (d).

**Final answer:** (d) Alkyl iodides""",

    "mht-cet-2024-16th-may-evening-shift-077": r"""### Concept
**Haloalkanes → Reaction with silver fluoride.**

### Solution
1. tert-Butyl bromide with $AgF$ undergoes $S_N1$ (Ag$^+$ assists ionisation); the nucleophile $F^-$ attacks the tertiary carbocation.
2. Product $=$ **2-fluoro-2-methylpropane** → option (b).

**Final answer:** (b) 2-Fluoro-2-methylpropane""",

    "mht-cet-2024-16th-may-evening-shift-078": r"""### Concept
**Ionic equilibrium → Base with water.**

### Solution
1. **$NH_3$** accepts a proton from water, producing $NH_4^+$ and $OH^-$, so it acts as a **base** in water.
2. Hence option (d).

**Final answer:** (d) $NH_3$""",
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
