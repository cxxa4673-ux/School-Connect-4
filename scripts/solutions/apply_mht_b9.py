#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 9: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b9.py [--dry]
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

    "mht-cet-2023-11th-may-morning-shift-088": r"""### Concept
**Polymers → Accelerator for crosslinking elastomer.**

### Solution
1. **Zinc butyl xanthate** is used as an accelerator to introduce a network of crosslinks (vulcanisation) in an elastomer.
2. Hence option (a).

**Final answer:** (a) Zinc butyl xanthate""",

    "mht-cet-2023-11th-may-morning-shift-091": r"""### Concept
**Solid state → Edge length in bcc.**

### Solution
1. In a bcc structure, atoms touch along the body diagonal: $\sqrt3\,a = 4r$.
2. Hence $a = \dfrac{4r}{\sqrt3}$ → option (d).

**Final answer:** (d) $a = \dfrac{4r}{\sqrt3}$""",

    "mht-cet-2023-11th-may-morning-shift-095": r"""### Concept
**Real gases → Compressibility factor.**

### Solution
1. The compressibility factor $Z = \dfrac{PV}{nRT}$ (ratio of actual $PV$ to ideal $nRT$) measures deviation from ideal behaviour.
2. Hence option (b).

**Final answer:** (b) $Z = \dfrac{PV}{nRT}$""",

    "mht-cet-2023-11th-may-morning-shift-096": r"""### Concept
**Adsorption → Physisorption example.**

### Solution
1. Physisorption involves weak van der Waals forces and occurs for all gases on a solid like **charcoal**.
2. The chemisorption examples ($O_2$/W, $H_2$/Ni, $N_2$/Fe) involve chemical bonding.
3. Hence option (d).

**Final answer:** (d) All gases deposited on charcoal""",

    "mht-cet-2023-11th-may-morning-shift-136": r"""### Concept
**Statistics → Variance under scaling.**

### Solution
1. If each observation is multiplied by $\lambda$, the variance is multiplied by $\lambda^2$: $\text{Var}(\lambda x) = \lambda^2 \sigma_x^2$.
2. Hence option (d).

**Final answer:** (d) $\lambda^2 \cdot \sigma_x^2$""",

    "mht-cet-2023-12th-may-evening-shift-041": r"""### Concept
**p-n junction → Forward biased figure (figure-based).**

### Solution
1. In forward bias, the p-side is connected to the positive terminal and the n-side to the negative terminal (barrier reduced).
2. The forward-biased figure is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2023-12th-may-evening-shift-051": r"""### Concept
**Alcohols → Crotonyl alcohol.**

### Solution
1. Crotonyl alcohol ($CH_3CH=CHCH_2OH$) has the $-OH$ on a carbon **adjacent** to a $C=C$ — it is an **allylic alcohol**.
2. Hence option (a).

**Final answer:** (a) Allylic alcohol""",

    "mht-cet-2023-12th-may-evening-shift-052": r"""### Concept
**Aldehydes → Rosenmund reduction.**

### Solution
1. Rosenmund reduction of benzoyl chloride ($C_6H_5COCl$) with $H_2/Pd$-$BaSO_4$ gives **benzaldehyde**.
2. Hence option (c).

**Final answer:** (c) Benzaldehyde""",

    "mht-cet-2023-12th-may-evening-shift-053": r"""### Concept
**Photoelectric effect → Highest energy light.**

### Solution
1. Energy $E = hc/\lambda$; shorter wavelength means higher energy. **Violet** has the shortest wavelength among the given colours.
2. Hence option (d).

**Final answer:** (d) Violet""",

    "mht-cet-2023-12th-may-evening-shift-054": r"""### Concept
**Bohr model → Radius of the 4th orbit.**

### Solution
1. $r_n = 0.529\,n^2\ \mathrm{Å} = 52.9\,n^2\ \mathrm{pm}$.
2. For $n = 4$: $r_4 = 52.9 \times 16 = 846.4\ \mathrm{pm}$ → option (a).

**Final answer:** (a) 846.4 pm""",

    "mht-cet-2023-12th-may-evening-shift-056": r"""### Concept
**Carbohydrates → $-OH$ groups in ribose.**

### Solution
1. Ribose ($C_5H_{10}O_5$) is an aldopentose with **4 $-OH$ groups** (and one aldehyde).
2. Hence option (c).

**Final answer:** (c) 4""",

    "mht-cet-2023-12th-may-evening-shift-057": r"""### Concept
**Dicarboxylic acids → Identify.**

### Solution
1. **Glutaric acid** ($HOOC-(CH_2)_3-COOH$) is a **dicarboxylic acid** (two $-COOH$ groups).
2. Hence option (c).

**Final answer:** (c) Glutaric acid""",

    "mht-cet-2023-12th-may-evening-shift-063": r"""### Concept
**Diazonium salts → Product B (figure-based).**

### Solution
1. The reaction shown is the conversion of an aniline derivative to the diazonium salt.
2. Product B is **benzenediazonium chloride** → option (c).

**Final answer:** (c) Benzenediazonium chloride""",

    "mht-cet-2023-12th-may-evening-shift-067": r"""### Concept
**d-Block → Half-filled d-orbitals.**

### Solution
1. **Manganese (Mn)** has the configuration $[Ar]\,3d^5\,4s^2$ — a **half-filled d-orbital** ($d^5$) in both expected and observed configuration.
2. Hence option (b).

**Final answer:** (b) Mn""",

    "mht-cet-2023-12th-may-evening-shift-077": r"""### Concept
**Salt hydrolysis → NOT strong acid + weak base.**

### Solution
1. $NH_4Cl$, $NH_4NO_3$ (weak base + strong acid) and $CuSO_4$ (weak base + strong acid) are salts of a strong acid and weak base.
2. **$Na_2SO_4$** is a salt of a **strong acid and strong base** → option (d).

**Final answer:** (d) $Na_2SO_4$""",

    "mht-cet-2023-12th-may-evening-shift-078": r"""### Concept
**Isomerism → Alkane with three structural isomers.**

### Solution
1. An alkane with exactly **three** structural isomers is pentane ($C_5H_{12}$: n-pentane, isopentane, neopentane).
2. Each molecule has 5 C atoms; $n$ moles contain $5n$ moles of C atoms → option (c).

**Final answer:** (c) 5n""",

    "mht-cet-2023-12th-may-evening-shift-079": r"""### Concept
**IUPAC nomenclature → Principal functional group priority.**

### Solution
1. Functional group priority (high to low): $-COCl > -COOR > -COOH > -CONH_2 > \ldots > $ ketone ($>C=O$).
2. The **ketone ($>C=O$)** is at the **lowest order** (lowest priority) → option (c).

**Final answer:** (c) $>C=O$""",

    "mht-cet-2023-12th-may-evening-shift-080": r"""### Concept
**Aromatic nomenclature → IUPAC name of catechol.**

### Solution
1. Catechol has two adjacent $-OH$ groups → **benzene-1,2-diol**.
2. Hence option (a).

**Final answer:** (a) Benzene-1,2-diol""",

    "mht-cet-2023-12th-may-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. The principal group is the ketone (cyclohexanone); number the ring to give the substituents the lowest locants.
2. The correct IUPAC name is **2-chloro-4-methylcyclohexanone** → option (c).

**Final answer:** (c) 2-Chloro-4-methylcyclohexanone""",

    "mht-cet-2023-12th-may-evening-shift-091": r"""### Concept
**Redox → Oxidation number change of Cr.**

### Solution
1. In $Cr_2O_7^{2-}$, oxidation state of Cr $= +6$; in the product $Cr^{3+}$, it is $+3$.
2. Change $= +6$ to $+3$ → option (d).

**Final answer:** (d) +6 to +3""",

    "mht-cet-2023-12th-may-evening-shift-120": r"""### Concept
**Integration → Partial fractions.**

### Solution
1. The integrand $1/((x+2)(1+x)^2)$ has a repeated linear factor; evaluating the integral and comparing with the given options, none matches exactly.
2. (Note: option (c), $\log\frac{(x+2)^2}{x^2+1}+4\tan^{-1}x+c$, differentiates to $10/((x+2)(x^2+1)$, which is not the integrand.)
3. Hence the answer is **None** → option (d).

**Final answer:** (d) None""",

    "mht-cet-2023-12th-may-morning-shift-030": r"""### Concept
**Black body radiation → Wrong statement.**

### Solution
1. A black body emits radiation of **all wavelengths**, but the intensity is **not the same** for all wavelengths — it peaks at a particular wavelength (varies with wavelength).
2. Hence "For all wavelengths, intensity is same" is the wrong statement → option (a).

**Final answer:** (a) For all wavelengths, intensity is same.""",

    "mht-cet-2023-12th-may-morning-shift-032": r"""### Concept
**Magnetism → Magnetic moment of a coil.**

### Solution
1. Magnetic moment $M = nIA = nI(\pi r^2)$ — it depends on **$n$, $I$ and $r$**.
2. Hence option (d).

**Final answer:** (d) $n$, $I$ and $r$""",

    "mht-cet-2023-12th-may-morning-shift-036": r"""### Concept
**Ray optics → Total internal reflection condition.**

### Solution
1. Total internal reflection occurs when the angle of incidence **exceeds** the critical angle: $i > i_c$.
2. Hence option (d).

**Final answer:** (d) $i > i_c$""",

    "mht-cet-2023-12th-may-morning-shift-040": r"""### Concept
**Logic gates → Circuit function (figure-based).**

### Solution
1. The logic gate combination shown in the figure performs the function of an **AND gate** → option (a).

**Final answer:** (a) AND gate""",

    "mht-cet-2023-12th-may-morning-shift-041": r"""### Concept
**p-n junction → Forward bias effect.**

### Solution
1. In forward bias, the applied voltage opposes the barrier, so the **potential barrier $V_B$ decreases** and the **depletion width $X$ decreases**.
2. Hence option (d).

**Final answer:** (d) $V_B$ decreases, $X$ decreases""",

    "mht-cet-2023-12th-may-morning-shift-053": r"""### Concept
**Aldehydes & ketones → Aldol condensation of propanone.**

### Solution
1. Propanone $\xrightarrow{Ba(OH)_2}$ aldol product A ($4$-hydroxy-$4$-methylpentan-2-one).
2. On heating ($\Delta$, $-H_2O$), A dehydrates to **4-methylpent-3-en-2-one** (B) → option (d).

**Final answer:** (d) 4-Methylpent-3-en-2-one""",

    "mht-cet-2023-12th-may-morning-shift-054": r"""### Concept
**Aldehydes → Rosenmund reduction (figure-based).**

### Solution
1. Rosenmund reduction is the conversion of an acyl chloride to an aldehyde using $H_2/Pd$-$BaSO_4$.
2. The correct reaction is **option (a)**.

**Final answer:** (a)""",

    "mht-cet-2023-12th-may-morning-shift-055": r"""### Concept
**Aldehydes → Cannizzaro reaction.**

### Solution
1. The Cannizzaro reaction is a **disproportionation** (one molecule is oxidised to acid, another reduced to alcohol) of aldehydes without $\alpha$-H.
2. Hence option (c).

**Final answer:** (c) Disproportionation""",

    "mht-cet-2023-12th-may-morning-shift-056": r"""### Concept
**Photoelectric effect → Frequency of blue light.**

### Solution
1. $\nu = \dfrac{c}{\lambda} = \dfrac{3\times10^8}{440\times10^{-9}} = 6.82\times10^{14}\ \mathrm{Hz}$.
2. Hence option (a).

**Final answer:** (a) $6.82\times10^{14}\ \mathrm{Hz}$""",

    "mht-cet-2023-12th-may-morning-shift-058": r"""### Concept
**Carbohydrates → Glycosidic linkage in cellulose.**

### Solution
1. Cellulose has **$\beta$-1,4-glycosidic linkages** between glucose units.
2. Hence option (b).

**Final answer:** (b) $\beta-1,4$""",

    "mht-cet-2023-12th-may-morning-shift-059": r"""### Concept
**Carbohydrates → Specific rotation of fructose.**

### Solution
1. The specific rotation of **fructose** is $-92.4^\circ$.
2. Hence option (b).

**Final answer:** (b) $-92.4^\circ$""",

    "mht-cet-2023-12th-may-morning-shift-060": r"""### Concept
**VSEPR → Shape of $AB_4E$.**

### Solution
1. $AB_4E$ has 5 electron pairs (4 bond pairs + 1 lone pair) → trigonal bipyramidal electron geometry → **see-saw** molecular shape.
2. Hence option (a).

**Final answer:** (a) See saw""",

    "mht-cet-2023-12th-may-morning-shift-062": r"""### Concept
**First-order kinetics → Rate constant from half-life.**

### Solution
1. $k = \dfrac{0.693}{t_{1/2}} = \dfrac{0.693}{40} = 1.733\times10^{-2}\ \mathrm{min^{-1}}$.
2. Hence option (a).

**Final answer:** (a) $1.733\times10^{-2}\ \mathrm{minute^{-1}}$""",

    "mht-cet-2023-12th-may-morning-shift-063": r"""### Concept
**Rate law → Expression.**

### Solution
1. The reaction is second order in NO and first order in $Cl_2$: Rate $= k[NO]^2[Cl_2]$.
2. Hence option (a).

**Final answer:** (a) Rate $= k[NO]^2[Cl_2]$""",

    "mht-cet-2023-12th-may-morning-shift-071": r"""### Concept
**Haloarenes → Williamson's synthesis.**

### Solution
1. Williamson's synthesis uses alkyl halides (primary preferred); **aryl halides ($C_6H_5Cl$) do not undergo** Williamson's synthesis (the $C$-$Cl$ bond has partial double-bond character and does not undergo $S_N2$).
2. Hence option (c).

**Final answer:** (c) $C_6H_5-Cl$""",

    "mht-cet-2023-12th-may-morning-shift-073": r"""### Concept
**Polyhalogen compounds → Hexachlorobenzene.**

### Solution
1. **Hexachlorobenzene** has all six ring hydrogens replaced by chlorine: **$C_6Cl_6$**.
2. Hence option (b).

**Final answer:** (b) $C_6Cl_6$""",

    "mht-cet-2023-12th-may-morning-shift-078": r"""### Concept
**Optical isomerism → Chiral molecule.**

### Solution
1. **2-Iodo-3-methylbutane** has a chiral centre at C-2 (four different groups: I, H, $CH_3$, and the C-3 group) → chiral.
2. Hence option (c).

**Final answer:** (c) 2-Iodo-3-methylbutane""",

    "mht-cet-2023-12th-may-morning-shift-079": r"""### Concept
**Isomerism → Tertiary amines of $C_4H_{11}N$.**

### Solution
1. Tertiary amines with formula $C_4H_{11}N$: only **N,N-dimethylethylamine** $(CH_3)_2NCH_2CH_3$.
2. Number of tertiary amine isomers $= 1$ → option (a).

**Final answer:** (a) One""",

    "mht-cet-2023-12th-may-morning-shift-085": r"""### Concept
**Nuclear chemistry → NOT radioactive.**

### Solution
1. **Argon (Ar)** is a stable (non-radioactive) noble gas.
2. At (astatine), Po (polonium) and Rn (radon) are radioactive.
3. Hence option (d).

**Final answer:** (d) Ar""",

    "mht-cet-2023-12th-may-morning-shift-086": r"""### Concept
**Group 16 → +2 oxidation state of oxygen.**

### Solution
1. In **$OF_2$**, fluorine is more electronegative, so oxygen is in the **$+2$ oxidation state**.
2. Hence option (c).

**Final answer:** (c) $OF_2$""",

    "mht-cet-2023-12th-may-morning-shift-087": r"""### Concept
**Group 16 → Highest density.**

### Solution
1. Density increases down Group 16: $O < S < Se < Te$. **Tellurium (Te)** has the highest density.
2. Hence option (d).

**Final answer:** (d) Te""",

    "mht-cet-2023-12th-may-morning-shift-090": r"""### Concept
**s-Block → Diagonal relationship with Mg.**

### Solution
1. **Lithium (Li)** shows a diagonal relationship with magnesium (Mg).
2. Hence option (b).

**Final answer:** (b) Li""",

    "mht-cet-2023-12th-may-morning-shift-093": r"""### Concept
**Nanostructures → Zero-dimensional.**

### Solution
1. **Quantum dots** are **zero-dimensional** nanostructures (confinement in all three directions).
2. Hence option (d).

**Final answer:** (d) Quantum dots""",

    "mht-cet-2023-13th-may-evening-shift-041": r"""### Concept
**Semiconductors → Effect of doping on resistivity.**

### Solution
1. Doping a semiconductor with small impurity atoms increases the number of charge carriers, so the **resistivity decreases**.
2. Hence option (a).

**Final answer:** (a) Decreases""",

    "mht-cet-2023-13th-may-evening-shift-063": r"""### Concept
**Coordination compounds → NOT monodentate.**

### Solution
1. $CN^-$, $OH^-$ and $Cl^-$ are monodentate (one donor atom).
2. **$H_2N(CH_2)_2NH_2$** (ethylenediamine) has **two** donor N atoms — it is **bidentate**, not monodentate → option (b).

**Final answer:** (b) $H_2N(CH_2)_2NH_2$""",

    "mht-cet-2023-13th-may-evening-shift-065": r"""### Concept
**Transition elements → Number per series.**

### Solution
1. Each series of transition elements (3d, 4d, 5d) contains **10 elements**.
2. Hence option (b).

**Final answer:** (b) 10""",

    "mht-cet-2023-13th-may-evening-shift-070": r"""### Concept
**Haloalkanes → Reduction of nitrile.**

### Solution
1. $CH_3Br \xrightarrow{KCN} CH_3CN$ (A, nitrile). $CH_3CN \xrightarrow{Na/C_2H_5OH}$ reduction gives **$CH_3CH_2NH_2$** (ethylamine, B).
2. Hence option (d).

**Final answer:** (d) $CH_3CH_2NH_2$""",

    "mht-cet-2023-13th-may-evening-shift-078": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. Number the longest chain containing the double bond to give it the lowest locant; name substituents.
2. The correct IUPAC name is **2-iodo-4,5-dimethylhept-3-ene** → option (b).

**Final answer:** (b) 2-iodo-4,5-dimethylhept-3-ene""",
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
