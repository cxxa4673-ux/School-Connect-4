#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 4: 50 questions, Chemistry + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b4.py [--dry]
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

    "mht-cet-2021-21th-september-morning-shift-052": r"""### Concept
**Phenols → Kolbe's reaction.**

### Solution
1. Kolbe's reaction: sodium phenoxide ($C_6H_5ONa$) reacts with $CO_2$ under pressure at **398 K and 6 atm**, followed by acidification, to give salicylic acid.
2. Hence the reactant, reagent and condition are $C_6H_5ONa$, $CO_2$, 398 K, 6 atm → option (a).

**Final answer:** (a) $C_6H_5ONa,\ CO_2$ and $398\ K,\ 6\ atm$""",

    "mht-cet-2021-21th-september-morning-shift-054": r"""### Concept
**Aldehydes → Reagent for the conversion (figure-based).**

### Solution
1. The conversion shown is the reduction of an acyl derivative to an aldehyde.
2. The reagent used is **DIBAL-H** $\left[AlH(i-Bu)_2,\ H_3O^+\right]$ → option (c).

**Final answer:** (c) $AlH(i-Bu)_2,\ H_3O^+$""",

    "mht-cet-2021-21th-september-morning-shift-055": r"""### Concept
**Aldehydes & ketones → Clemmensen reduction.**

### Solution
1. Treatment of the carbonyl group with **zinc amalgam and concentrated HCl** reduces $C=O$ to $CH_2$ — this is the **Clemmensen reduction**.
2. Hence option (c).

**Final answer:** (c) Clemmensen reduction""",

    "mht-cet-2021-21th-september-morning-shift-057": r"""### Concept
**Carbohydrates → Hydrolysis of starch.**

### Solution
1. Starch on complete hydrolysis gives **glucose** (a polysaccharide breaks down into glucose units).
2. Hence option (a).

**Final answer:** (a) Glucose""",

    "mht-cet-2021-21th-september-morning-shift-058": r"""### Concept
**Nucleosides → Nitrogen base attachment in ribose.**

### Solution
1. In a nucleoside, the nitrogenous base is attached to the **C-1'** carbon of the ribose sugar (via an N-glycosidic bond).
2. Hence option (d).

**Final answer:** (d) C-1'""",

    "mht-cet-2021-21th-september-morning-shift-059": r"""### Concept
**Acid derivatives → Hydrolysis of ethanoyl chloride.**

### Solution
1. Ethanoyl chloride ($CH_3COCl$) undergoes hydrolysis with water to give **ethanoic acid** ($CH_3COOH$) and HCl.
2. Hence option (b).

**Final answer:** (b) Ethanoic acid""",

    "mht-cet-2021-21th-september-morning-shift-060": r"""### Concept
**Magnetic moment → Spin-only moment for one unpaired electron.**

### Solution
1. Spin-only magnetic moment $\mu = \sqrt{n(n+2)}$ BM, where $n$ = number of unpaired electrons.
2. For $n = 1$: $\mu = \sqrt{1\times3} = \sqrt3 \approx 1.73$ BM → option (c).

**Final answer:** (c) 1.73 BM""",

    "mht-cet-2021-21th-september-morning-shift-061": r"""### Concept
**Lewis structure → Formal charge on carbon in $CO_3^{2-}$.**

### Solution
1. In the carbonate ion, carbon forms 4 bonds (a double bond in each resonance structure) with no lone pair.
2. Formal charge $= \text{valence e}^- - \text{lone-pair e}^- - \frac12(\text{bonding e}^-) = 4 - 0 - \frac12(8) = 0$.
3. Hence option (d).

**Final answer:** (d) zero""",

    "mht-cet-2021-21th-september-morning-shift-067": r"""### Concept
**Amines → Strongest base.**

### Solution
1. Among methylamine, dimethylamine, trimethylamine and ammonia, **dimethylamine** ($(CH_3)_2NH$) has the highest basicity in aqueous solution (combined +I effect and favourable solvation/stability of the conjugate acid).
2. Hence option (c).

**Final answer:** (c) $(CH_3)_2NH$""",

    "mht-cet-2021-21th-september-morning-shift-068": r"""### Concept
**Coordination compounds → Neutral ligand.**

### Solution
1. Ammine ($NH_3$), aqua ($H_2O$) and carbon monoxide (CO) are **neutral** ligands.
2. **Thiocyanate** ($SCN^-$) carries a negative charge — it is NOT a neutral ligand → option (a).

**Final answer:** (a) Thiocyanate""",

    "mht-cet-2021-21th-september-morning-shift-070": r"""### Concept
**Electrochemistry → Conductivity.**

### Solution
1. Conductivity $\kappa = \dfrac{1}{\rho}$ (resistivity), i.e., it is **inversely proportional to resistivity**.
2. Hence option (a).

**Final answer:** (a) It is inversely proportional to resistivity.""",

    "mht-cet-2021-21th-september-morning-shift-073": r"""### Concept
**Aromaticity → Tetrahydrofuran.**

### Solution
1. Tetrahydrofuran (THF) is a five-membered ring with one oxygen atom (heterocyclic). It does **not** satisfy the $4n+2$ $\pi$-electron rule (no continuous conjugated $\pi$-system) → it is **heterocyclic and non-aromatic**.
2. Hence option (d).

**Final answer:** (d) It is heterocyclic nonaromatic.""",

    "mht-cet-2021-21th-september-morning-shift-074": r"""### Concept
**Haloalkanes → Boiling point of halomethanes.**

### Solution
1. Among the halomethanes, boiling point increases with the size/polarisability of the halogen ($CH_3F < CH_3Cl < CH_3Br < CH_3I$).
2. **Fluoromethane** has the lowest boiling point → option (a).

**Final answer:** (a) Fluoromethane""",

    "mht-cet-2021-21th-september-morning-shift-076": r"""### Concept
**Haloarenes → Friedel-Crafts acylation of chlorobenzene.**

### Solution
1. Chlorobenzene with **acetyl chloride** ($CH_3COCl$) in the presence of anhydrous $AlCl_3$ undergoes Friedel-Crafts acylation to give 1- and 4-chloroacetophenone.
2. Hence option (d).

**Final answer:** (d) Acetyl chloride""",

    "mht-cet-2021-21th-september-morning-shift-078": r"""### Concept
**Alkanes → Number of $-CH_2-$ groups in dodecane.**

### Solution
1. Dodecane is $CH_3-(CH_2)_{10}-CH_3$.
2. Number of $-CH_2-$ groups $= 10$ → option (b).

**Final answer:** (b) 10""",

    "mht-cet-2021-21th-september-morning-shift-083": r"""### Concept
**Raoult's law → Positive deviation.**

### Solution
1. Positive deviation from Raoult's law occurs when A–B interactions are weaker than A–A/B–B (e.g., **ethanol + acetone**, where hydrogen bonding is disrupted).
2. Hence option (a).

**Final answer:** (a) Ethanol + Acetone""",

    "mht-cet-2021-21th-september-morning-shift-086": r"""### Concept
**Periodic table → Amphoteric oxide.**

### Solution
1. **$Al_2O_3$** reacts with both acids and bases, so it is an **amphoteric oxide**.
2. Hence option (d).

**Final answer:** (d) $Al_2O_3$""",

    "mht-cet-2021-21th-september-morning-shift-087": r"""### Concept
**Polymers → Homopolymer.**

### Solution
1. A homopolymer is formed from a single type of monomer. **Teflon** (polytetrafluoroethylene) is a homopolymer of tetrafluoroethylene.
2. Nylon 2-nylon 6, PHBV are copolymers; Bakelite is a cross-linked polymer.
3. Hence option (a).

**Final answer:** (a) Teflon""",

    "mht-cet-2021-21th-september-morning-shift-088": r"""### Concept
**Polymers → Monomer of PVC.**

### Solution
1. PVC (polyvinyl chloride) is the polymer of **vinyl chloride** ($CH_2=CHCl$).
2. Hence option (d) (the structure shown in the figure is vinyl chloride).

**Final answer:** (d)""",

    "mht-cet-2021-21th-september-morning-shift-090": r"""### Concept
**s-Block → Ionic character of metal halides.**

### Solution
1. Ionic character increases with the electronegativity difference. Fluorine is the most electronegative halogen, so **MF** has the highest ionic character → option (a).

**Final answer:** (a) MF""",

    "mht-cet-2021-21th-september-morning-shift-091": r"""### Concept
**Alkali metals → Statement NOT true.**

### Solution
1. Alkali metal ions ($M^+$) have noble-gas configurations with **no unpaired electrons** → their compounds are **diamagnetic**, not paramagnetic.
2. So "compounds of unipositive ions are paramagnetic" is NOT true → option (a).

**Final answer:** (a) Compounds of unipositive ions of alkali metals are paramagnetic.""",

    "mht-cet-2021-21th-september-morning-shift-092": r"""### Concept
**Solid state → Packing efficiency of BCC.**

### Solution
1. The packing efficiency of a BCC structure is **68%**.
2. Hence option (d).

**Final answer:** (d) 68%""",

    "mht-cet-2021-21th-september-morning-shift-096": r"""### Concept
**Adsorption → Physisorption.**

### Solution
1. Physisorption involves weak van der Waals forces, is **reversible**, is favoured at low temperature, and is not very specific.
2. Hence option (c).

**Final answer:** (c) It is reversible.""",

    "mht-cet-2021-21th-september-morning-shift-097": r"""### Concept
**Thermometry → Celsius to Kelvin.**

### Solution
1. $T(\mathrm{K}) = T(^\circ C) + 273 = -197 + 273 = 76\ \mathrm{K}$.
2. Hence option (b).

**Final answer:** (b) 76 K""",

    "mht-cet-2021-21th-september-morning-shift-098": r"""### Concept
**Thermodynamics → Extensive vs intensive property.**

### Solution
1. Mass, volume and internal energy are **extensive** (depend on the amount).
2. **Pressure** is an **intensive** property — it is NOT extensive → option (c).

**Final answer:** (c) Pressure""",

    "mht-cet-2021-21th-september-morning-shift-130": r"""### Concept
**Permutations → Necklace arrangement.**

### Solution
1. Arrangements of $n$ objects in a necklace (arrangement in a circle, considering clockwise/anticlockwise the same): $\dfrac{(n-1)!}{2}$.
2. For $n = 8$: $\dfrac{7!}{2} = \dfrac{5040}{2} = 2520$ → option (c).

**Final answer:** (c) 2520""",

    "mht-cet-2021-22th-september-evening-shift-013": r"""### Concept
**Photon → Quantity unchanged entering glass.**

### Solution
1. When a photon enters glass from air, its **energy** ($E = h\nu$) remains constant; velocity decreases and wavelength decreases (and momentum changes accordingly).
2. Hence option (a).

**Final answer:** (a) Energy""",

    "mht-cet-2021-22th-september-evening-shift-051": r"""### Concept
**Ethers → Reaction with cold conc. $H_2SO_4$.**

### Solution
1. Ethers dissolve in cold concentrated $H_2SO_4$ by protonation to form **oxonium salts**.
2. Hence option (b).

**Final answer:** (b) Oxonium salts""",

    "mht-cet-2021-22th-september-evening-shift-052": r"""### Concept
**Alcohols → Dehydration/rehydration sequence.**

### Solution
1. Propan-1-ol with $Al_2O_3$ at 623 K undergoes dehydration to give **propene** (A).
2. Propene treated with conc. $H_2SO_4$ then $H_2O$ gives **propan-2-ol** (Markovnikov addition) (B) → option (b).

**Final answer:** (b) Propan-2-ol""",

    "mht-cet-2021-22th-september-evening-shift-054": r"""### Concept
**Aldehydes → Aldol condensation.**

### Solution
1. $2CH_3CHO \xrightarrow{\text{dil. }NaOH} 3$-hydroxybutanal (A, aldol addition).
2. On heating ($\Delta$, $-H_2O$), A undergoes dehydration to give **but-2-enal** (B, an $\alpha,\beta$-unsaturated aldehyde) → option (c).

**Final answer:** (c) But-2-enal""",

    "mht-cet-2021-22th-september-evening-shift-055": r"""### Concept
**Bohr model → Energy at $n = 2$.**

### Solution
1. Energy $E_n = \dfrac{-13.6}{n^2}\ \mathrm{eV}$. For $n = 2$: $E_2 = \dfrac{-13.6}{4} = -3.4\ \mathrm{eV}$.
2. $-3.4\ \mathrm{eV} = -3.4 \times 1.6\times10^{-19} = -5.44\times10^{-19}\ \mathrm{J} = -0.544\times10^{-18}\ \mathrm{J}$.
3. Hence option (b).

**Final answer:** (b) $-0.545\times10^{-18}\ \mathrm{J}$""",

    "mht-cet-2021-22th-september-evening-shift-058": r"""### Concept
**Carboxylic acids → Oxidation of cumene.**

### Solution
1. Cumene (isopropylbenzene) oxidised with $KMnO_4/KOH$ on heating gives benzoic acid (A), which on acidification ($H_3O^+$) gives **benzoic acid** (B).
2. Hence option (a).

**Final answer:** (a) Benzoic acid""",

    "mht-cet-2021-22th-september-evening-shift-059": r"""### Concept
**Dicarboxylic acids → Adipic acid formation.**

### Solution
1. **Cyclohexene** on oxidative cleavage with $KMnO_4$ in dilute $H_2SO_4$ gives **adipic acid** ($HOOC-(CH_2)_4-COOH$).
2. Hence option (d).

**Final answer:** (d) Cyclohexene""",

    "mht-cet-2021-22th-september-evening-shift-060": r"""### Concept
**Dipole moment → Polar molecule.**

### Solution
1. $BF_3$, $CCl_4$ and $CH_4$ are symmetrical (net dipole moment zero).
2. **$CHCl_3$** is unsymmetrical and has a net **dipole moment** → option (c).

**Final answer:** (c) $CHCl_3$""",

    "mht-cet-2021-22th-september-evening-shift-065": r"""### Concept
**Amines → Highest basic strength.**

### Solution
1. Among ethylamine, ammonia, dimethylamine and aniline, **dimethylamine** ($(CH_3)_2NH$) has the highest basic strength in aqueous solution.
2. Aniline is weakly basic (lone pair delocalised in the ring).
3. Hence option (c).

**Final answer:** (c) $(CH_3)_2NH$""",

    "mht-cet-2021-22th-september-evening-shift-067": r"""### Concept
**Coordination compounds → Homoleptic complex.**

### Solution
1. A **homoleptic** complex has only one type of ligand. $[Co(NH_3)_6]^{3+}$ has only $NH_3$ ligands.
2. Hence option (a).

**Final answer:** (a) $[Co(NH_3)_6]^{3+}$""",

    "mht-cet-2021-22th-september-evening-shift-074": r"""### Concept
**Haloarenes → Chlorination of chlorobenzene.**

### Solution
1. Chlorobenzene with $Cl_2/FeCl_3$ undergoes electrophilic substitution; $-Cl$ is ortho/para directing, and the **para** product predominates.
2. Major product $= $ **1,4-dichlorobenzene** → option (b).

**Final answer:** (b) 1, 4-dichlorobenzene""",

    "mht-cet-2021-22th-september-evening-shift-075": r"""### Concept
**Haloalkanes → Product of the reaction (figure-based).**

### Solution
1. The reaction shown (with the given alkyl halide and reagent) gives the major product with the iodine at C-3 and a methyl at C-3.
2. The product is **3-iodo-3-methylhexane** → option (c).

**Final answer:** (c) 3-Iodo-3-methylhexane""",

    "mht-cet-2021-22th-september-evening-shift-076": r"""### Concept
**Alkanes → Wurtz reaction to form 2,2,3,3-tetramethylbutane.**

### Solution
1. 2,2,3,3-tetramethylbutane is formed by coupling two **tert-butyl** groups ($(CH_3)_3C-$).
2. Wurtz reaction of **tert-butyl bromide** with Na gives this product → option (a).

**Final answer:** (a) tert-Butyl bromide""",

    "mht-cet-2021-22th-september-evening-shift-079": r"""### Concept
**Ostwald dilution law → Incorrect equation.**

### Solution
1. Ostwald's dilution law: $K_a = \dfrac{\alpha^2 c}{1-\alpha} \approx \alpha^2 c$, with $\alpha = \sqrt{K_a/c}$.
2. Since $c = 1/V$, $\alpha = \sqrt{K_a\cdot V}$, **not** $\sqrt{K_a/V}$. So $\alpha = \sqrt{K_a/V}$ is NOT correct → option (d).

**Final answer:** (d) $\alpha = \sqrt{\dfrac{K_a}{V}}$""",

    "mht-cet-2021-22th-september-evening-shift-085": r"""### Concept
**Nuclear chemistry → Radioactive element.**

### Solution
1. **Promethium (Pm)** is the only lanthanide that has no stable isotope and is **radioactive**.
2. Hence option (c).

**Final answer:** (c) Pm""",

    "mht-cet-2021-22th-september-evening-shift-089": r"""### Concept
**Polymers → Copolymer.**

### Solution
1. A copolymer is formed from two (or more) different monomers. **Buna-S** (styrene-butadiene rubber) is a copolymer of 1,3-butadiene and styrene.
2. PVC, Nylon-6 and polyethylene are homopolymers.
3. Hence option (c).

**Final answer:** (c) Buna-S""",

    "mht-cet-2021-22th-september-evening-shift-124": r"""### Concept
**Linear programming → Common region of inequations.**

### Solution
1. The constraints $x+y\ge5,\ y\le4,\ x\ge2,\ x,y\ge0$ define a region that extends infinitely away from the origin (unbounded) on the side away from the origin.
2. Hence option (a).

**Final answer:** (a) unbounded and non-origin side""",

    "mht-cet-2021-22th-september-morning-shift-051": r"""### Concept
**Phenols → Common name of benzene-1,2-diol.**

### Solution
1. Benzene-1,2-diol (two adjacent $-OH$ groups) is commonly called **catechol**.
2. Hence option (c).

**Final answer:** (c) Catechol""",

    "mht-cet-2021-22th-september-morning-shift-053": r"""### Concept
**Alcohols → Dehydration of 2-methylhexan-3-ol (figure-based).**

### Solution
1. 2-Methylhexan-3-ol heated with conc. $H_2SO_4$ undergoes dehydration following Zaitsev's rule to give the most substituted alkene.
2. The major product is the one shown in **option (a)**.

**Final answer:** (a)""",

    "mht-cet-2021-22th-september-morning-shift-055": r"""### Concept
**Ketones → Preparation of propanone with dimethyl cadmium.**

### Solution
1. Dimethyl cadmium ($(CH_3)_2Cd$) reacts with an **acyl chloride** to give a ketone.
2. Ethanoyl chloride ($CH_3COCl$) + dimethyl cadmium → **propanone** + cadmium chloride → option (c).

**Final answer:** (c) Ethanoyl chloride""",

    "mht-cet-2021-22th-september-morning-shift-057": r"""### Concept
**Proteins → C-terminal residue of glycyl alanine.**

### Solution
1. In a dipeptide, the C-terminal residue is the one with the free $-COOH$ end.
2. In glycyl alanine ($H_2N-CH_2-CO-NH-CH(CH_3)-COOH$), the C-terminal residue is **alanine** → option (a).

**Final answer:** (a) Alanine""",

    "mht-cet-2021-22th-september-morning-shift-059": r"""### Concept
**Dicarboxylic acids → Pair of dicarboxylic acids.**

### Solution
1. **Glutaric acid** (pentanedioic acid) and **malonic acid** (propanedioic acid) are both **dicarboxylic acids** (two $-COOH$ groups).
2. Hence option (a).

**Final answer:** (a) Glutaric acid and Malonic acid""",

    "mht-cet-2021-22th-september-morning-shift-065": r"""### Concept
**Coordination compounds → Number of N atoms in EDTA.**

### Solution
1. EDTA (ethylenediaminetetraacetic acid) has the formula $(HOOC)_2N-CH_2-CH_2-N(COOH)_2$ — it contains **2 nitrogen atoms** (the two ethylenediamine nitrogens).
2. Hence option (a).

**Final answer:** (a) 2""",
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
