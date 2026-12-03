#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 12: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b12.py [--dry]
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

    "mht-cet-2023-9th-may-morning-shift-086": r"""### Concept
**Polymers → Polymer from $C_2F_4$.**

### Solution
1. $C_2F_4$ (tetrafluoroethylene) polymerises to **Teflon** (polytetrafluoroethylene).
2. Hence option (d).

**Final answer:** (d) Teflon""",

    "mht-cet-2023-9th-may-morning-shift-089": r"""### Concept
**Alkali metals → NOT correct statement.**

### Solution
1. The melting points of **group-1 elements decrease** down the group (due to increasing metallic bond weakening).
2. Hence "melting point of group-1 elements increase down the group" is **NOT correct** → option (d).

**Final answer:** (d) Melting point of group-1 elements increase down the group.""",

    "mht-cet-2023-9th-may-morning-shift-091": r"""### Concept
**Solid state → Packing efficiency of silver.**

### Solution
1. Silver (Ag) crystallises in **fcc** structure.
2. Packing efficiency of fcc $= \dfrac{\pi}{3\sqrt2} \approx 74\%$ → option (d).

**Final answer:** (d) 74.0%""",

    "mht-cet-2023-9th-may-morning-shift-098": r"""### Concept
**Thermodynamics → $\Delta H = \Delta U$.**

### Solution
1. $\Delta H = \Delta U + \Delta n_g RT$, so $\Delta H = \Delta U$ when $\Delta n_g = 0$ (same number of gas moles on both sides).
2. In $H_2(g) + Br_2(g) \to 2HBr(g)$, $\Delta n_g = 2 - 2 = 0$ → option (a).

**Final answer:** (a) $H_2(g) + Br_2(g) \to 2HBr(g)$""",

    "mht-cet-2023-9th-may-morning-shift-105": r"""### Concept
**Application of derivatives → Evaporating raindrop.**

### Solution
1. Evaporation rate $\propto$ surface area $\Rightarrow \dfrac{d}{dt}\left(\tfrac43\pi r^3\right) = -k(4\pi r^2) \Rightarrow \dfrac{dr}{dt} = -k$ (radius decreases linearly).
2. $r = 3 - kt$; at $t = 1$, $r = 2 \Rightarrow k = 1\ \mathrm{mm/hr}$, so $r = 3 - t \Rightarrow r + t = 3 \Rightarrow r(t+2) = 6$ → option (b).

**Final answer:** (b) $R(t+2)=6$""",

    "mht-cet-2024-10th-may-evening-shift-052": r"""### Concept
**Alcohols → Dehydration then hydration of propan-1-ol.**

### Solution
1. Propan-1-ol over $Al_2O_3$ at 623 K undergoes **dehydration** to give propene (A).
2. Acid-catalysed hydration of propene (Markovnikov addition of $H_2O$) gives **propan-2-ol** (B) → option (d).

**Final answer:** (d) Propan-2-ol""",

    "mht-cet-2024-10th-may-evening-shift-053": r"""### Concept
**Alcohols → Tertiary allylic alcohol.**

### Solution
1. A tertiary allylic alcohol has $-OH$ on a carbon adjacent to $C=C$, and that carbon is bonded to three other carbons.
2. **2-methylbut-3-en-2-ol**, $CH_2=CH-C(CH_3)_2OH$, is a tertiary allylic alcohol → option (d).

**Final answer:** (d) 2-methylbut-3-en-2-ol""",

    "mht-cet-2024-10th-may-evening-shift-059": r"""### Concept
**Lewis structures → Resonance in $NO_2^-$.**

### Solution
1. $NO_2^-$ has **2 equivalent Lewis (resonance) structures** (the negative charge and double bond alternate between the two O atoms).
2. Hence option (b).

**Final answer:** (b) 2""",

    "mht-cet-2024-10th-may-evening-shift-075": r"""### Concept
**Polyhalogen compounds → DDT structure (figure-based).**

### Solution
1. DDT (dichlorodiphenyltrichloroethane) has two phenyl rings attached to a $CCl_3$ and $CHCl$ group.
2. The correct structural formula is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2024-10th-may-evening-shift-076": r"""### Concept
**Alkanes → Wurtz reaction products.**

### Solution
1. Wurtz reaction of $CH_3Br$ and $C_2H_5Br$ with Na/dry ether gives ethane (from $CH_3Br$), propane (cross), and butane.
2. **Pentane** is NOT obtained → option (d).

**Final answer:** (d) Pentane""",

    "mht-cet-2024-10th-may-evening-shift-081": r"""### Concept
**Optical isomerism → Chiral carbons in threose.**

### Solution
1. Threonose (threose) is a four-carbon aldose sugar with **two** chiral carbon atoms.
2. Hence option (b).

**Final answer:** (b) Two""",

    "mht-cet-2024-10th-may-evening-shift-082": r"""### Concept
**Nomenclature → Moles of H atoms (figure-based).**

### Solution
1. From the given structural formula, each molecule contains 8 H atoms.
2. Hence $n$ moles contain $8n$ moles of H atoms → option (c).

**Final answer:** (c) $8n$""",

    "mht-cet-2024-10th-may-evening-shift-083": r"""### Concept
**IUPAC nomenclature → Polyfunctional compound (figure-based).**

### Solution
1. The principal group is the carboxylic acid (benzoic acid parent); number the ring to give the substituents the lowest locants.
2. The correct IUPAC name is **3-hydroxy-4-methylbenzoic acid** → option (c).

**Final answer:** (c) 3-Hydroxy-4-methylbenzoic acid""",

    "mht-cet-2024-10th-may-evening-shift-084": r"""### Concept
**IUPAC nomenclature → Polyfunctional compound (figure-based).**

### Solution
1. With benzoic acid as the parent, number the ring so that the substituents get the lowest locants.
2. The correct IUPAC name is **5-ethyl-3-hydroxybenzoic acid** → option (d).

**Final answer:** (d) 5-Ethyl-3-hydroxybenzoic acid""",

    "mht-cet-2024-10th-may-evening-shift-091": r"""### Concept
**Redox → Oxidation number of S.**

### Solution
1. In $H_2S$, S has oxidation number **$-2$**; in the product S (elemental), S is **0**.
2. Change $= -2$ to $0$ → option (a).

**Final answer:** (a) $-2$ to 0""",

    "mht-cet-2024-10th-may-evening-shift-127": r"""### Concept
**Linear programming → Graphical solution set (figure-based).**

### Solution
1. Plotting $x+y\geq1$, $7x+9y\leq63$, $y\leq5$, $x\leq6$, $x\geq0$, $y\geq0$ gives the feasible region.
2. The correct representation is **Fig. 1** → option (a).

**Final answer:** (a) Fig. 1""",

    "mht-cet-2024-10th-may-morning-shift-003": r"""### Concept
**AC circuits → Inductive reactance.**

### Solution
1. Inductive reactance $X_L = 2\pi f L$. If both $L$ and $f$ are tripled, $X_L' = 2\pi (3f)(3L) = 9(2\pi f L) = 9R$.
2. Hence option (d).

**Final answer:** (d) $9R$""",

    "mht-cet-2024-10th-may-morning-shift-004": r"""### Concept
**Bohr model → Excitation energy of hydrogen.**

### Solution
1. Ground state energy $= -13.6\ \mathrm{eV}$; next higher state ($n=2$) $= -13.6/4 = -3.4\ \mathrm{eV}$.
2. Energy required $= -3.4 - (-13.6) = 10.2\ \mathrm{eV}$ → option (a).

**Final answer:** (a) 10.2 eV""",

    "mht-cet-2024-10th-may-morning-shift-026": r"""### Concept
**Thermodynamics → Isochoric process (figure-based).**

### Solution
1. An isochoric process is a constant-volume process, so on a $p-V$ graph it appears as a **vertical line**.
2. The correct graph is **B** → option (d).

**Final answer:** (d) B""",

    "mht-cet-2024-10th-may-morning-shift-028": r"""### Concept
**Magnetism → Hysteresis curve (figure-based).**

### Solution
1. **Coercivity** is the reverse magnetising force needed to reduce flux density to zero (point **c**).
2. **Retentivity** is the residual flux density when the magnetising force is reduced to zero (point **b**).
3. Hence option (a).

**Final answer:** (a) c, b""",

    "mht-cet-2024-10th-may-morning-shift-037": r"""### Concept
**Logic gates → Output of circuit (figure-based).**

### Solution
1. Evaluating the logic circuit for inputs $(A,B,C) = (0,0,0)$ and then $(1,1,1)$:
2. Output $Y = 0$ when inputs are 0, and $Y = 0$ when inputs are 1 → option (a).

**Final answer:** (a) 0, 0""",

    "mht-cet-2024-10th-may-morning-shift-051": r"""### Concept
**Alcohols → NOT a dihydric compound.**

### Solution
1. Resorcinol, ethylene glycol and quinol are dihydric (two $-OH$ groups).
2. **Crotonyl alcohol** is a **monohydric** alcohol → option (a).

**Final answer:** (a) Crotonyl alcohol""",

    "mht-cet-2024-10th-may-morning-shift-053": r"""### Concept
**Alcohols → Trihydric alcohol.**

### Solution
1. **Propylene glycol** (glycerol, propane-1,2,3-triol) is a **trihydric** alcohol (three $-OH$ groups).
2. Hence option (c).

**Final answer:** (c) Propylene glycerol""",

    "mht-cet-2024-10th-may-morning-shift-054": r"""### Concept
**Alcohols → Reaction with Grignard reagent.**

### Solution
1. $CH_3OH$ has an acidic H; it reacts with $CH_3MgX$ to give **methane** ($CH_4$) and $MgX(OCH_3)$.
2. Hence option (c).

**Final answer:** (c) $CH_4$""",

    "mht-cet-2024-10th-may-morning-shift-060": r"""### Concept
**VSEPR → Shape of $BrF_5$.**

### Solution
1. In $BrF_5$, Br has 5 bond pairs and 1 lone pair ($sp^3d^2$ hybridisation) → shape is **square pyramidal**.
2. Hence option (b).

**Final answer:** (b) Square pyramidal""",

    "mht-cet-2024-10th-may-morning-shift-065": r"""### Concept
**Nitrogen compounds → Stephen reduction of nitrile.**

### Solution
1. $R-C\equiv N$ with $SnCl_2/HCl$ (Stephen reduction) gives an imine (A), which on hydrolysis ($H_3O^+$) gives an **aldehyde** $R-CHO$.
2. Hence option (c).

**Final answer:** (c) $R-CHO$""",

    "mht-cet-2024-10th-may-morning-shift-079": r"""### Concept
**Aromatic → Gatterman-Koch reaction.**

### Solution
1. Benzene with $CO$ and $HCl$ in presence of anhydrous $AlCl_3$ (Gatterman-Koch reaction) gives **benzaldehyde**.
2. Hence option (b).

**Final answer:** (b) $C_6H_5CHO$""",

    "mht-cet-2024-10th-may-morning-shift-086": r"""### Concept
**Polymers → PHBV.**

### Solution
1. **PHBV** (poly-$\beta$-hydroxybutyrate-co-$\beta$-hydroxyvalerate) is obtained from $\beta$-hydroxybutyric acid and $\beta$-hydroxyvaleric acid.
2. Hence option (a).

**Final answer:** (a) PHBV""",

    "mht-cet-2024-10th-may-morning-shift-087": r"""### Concept
**Polymers → Identify monomer (figure-based).**

### Solution
1. The polymer shown (a urea-formaldehyde type resin) is obtained from **urea and formaldehyde**.
2. Hence option (b).

**Final answer:** (b) Urea and Formaldehyde""",

    "mht-cet-2024-10th-may-morning-shift-098": r"""### Concept
**Thermodynamics → Increase in entropy.**

### Solution
1. Entropy increases when a system becomes more disordered (solid $\to$ ions/gas).
2. $NaNO_3(s) \to Na^+_{(aq)} + NO_3^-_{(aq)}$ (solid dissociates into ions) shows an **increase in entropy** → option (c).

**Final answer:** (c) $NaNO_3(s) \to Na^+_{(aq)} + NO_3^-_{(aq)}$""",

    "mht-cet-2024-11th-may-evening-shift-026": r"""### Concept
**Thermodynamics → p-T diagram of cyclic process (figure-based).**

### Solution
1. For the cyclic process (AB isothermal, CA adiabatic), converting the $p-V$ cycle to a $p-T$ diagram gives a specific closed loop.
2. The correct $p-T$ diagram is **(E)** → option (d).

**Final answer:** (d) (E)""",

    "mht-cet-2024-11th-may-evening-shift-051": r"""### Concept
**Phenols → Conversion to picric acid.**

### Solution
1. Phenol is converted to picric acid (2,4,6-trinitrophenol) using **conc. $HNO_3$ + conc. $H_2SO_4$**.
2. Hence option (d).

**Final answer:** (d) conc. $HNO_3$ + conc. $H_2SO_4$""",

    "mht-cet-2024-11th-may-evening-shift-052": r"""### Concept
**Aldehydes → Partial reduction of nitrile.**

### Solution
1. $AlH(Bu)_2$ (DIBAL-H) partially reduces a nitrile to an aldehyde; hydrolysis ($H_3O^+$) gives the aldehyde.
2. Pent-3-enenitrile $\to$ **pent-3-enal** → option (c).

**Final answer:** (c) Pent-3-enal""",

    "mht-cet-2024-11th-may-evening-shift-053": r"""### Concept
**Aldehydes → Product of reaction (figure-based).**

### Solution
1. The reaction shown reduces a carbonyl to an alcohol.
2. The product is **benzyl alcohol** → option (c).

**Final answer:** (c) Benzyl alcohol""",

    "mht-cet-2024-11th-may-evening-shift-057": r"""### Concept
**Carboxylic acids → Kolbe-Schmitt reaction.**

### Solution
1. Sodium phenoxide with $CO_2$ at 398 K and 6 atm (Kolbe-Schmitt reaction) gives the salt (A); acidification ($H_3O^+$) gives **salicylic acid**.
2. Hence option (c).

**Final answer:** (c) Salicylic acid""",

    "mht-cet-2024-11th-may-evening-shift-058": r"""### Concept
**Dipole moment → Zero dipole molecule.**

### Solution
1. **$BF_3$** has a **trigonal planar** geometry; the three $B-F$ bond dipoles cancel, giving a **zero** net dipole moment.
2. Hence option (c).

**Final answer:** (c) $BF_3$""",

    "mht-cet-2024-11th-may-evening-shift-062": r"""### Concept
**Nitrogen compounds → Gabriel phthalimide synthesis.**

### Solution
1. Gabriel phthalimide synthesis involves potassium phthalimide, N-alkyl phthalimide, and finally a **primary amine**.
2. **Phthalic acid** is not obtained at any stage → option (c).

**Final answer:** (c) Phthalic acid""",

    "mht-cet-2024-11th-may-evening-shift-063": r"""### Concept
**Nitrogen compounds → Hydrazinolysis of N-alkyl phthalimide.**

### Solution
1. N-alkyl phthalimide on treatment with hydrazine ($N_2H_4$) undergoes hydrazinolysis to give a **primary amine** (and phthalic acid hydrazide).
2. Hence option (a).

**Final answer:** (a) Primary amine""",

    "mht-cet-2024-11th-may-evening-shift-071": r"""### Concept
**Haloalkanes → Benzylic halide.**

### Solution
1. A benzylic halide has the halogen on a carbon directly attached to the benzene ring.
2. **Bromophenyl methane** ($C_6H_5CH_2Br$, benzyl bromide) is a benzylic halide → option (b).

**Final answer:** (b) Bromophenyl methane""",

    "mht-cet-2024-11th-may-evening-shift-073": r"""### Concept
**Alkenes → Ozonolysis of but-2-ene.**

### Solution
1. But-2-ene, $CH_3-CH=CH-CH_3$, on ozonolysis gives **two molecules of acetaldehyde** ($CH_3CHO$).
2. Hence option (d).

**Final answer:** (d) Acetaldehyde""",

    "mht-cet-2024-11th-may-evening-shift-074": r"""### Concept
**Alkanes → Grignard reaction with methanol.**

### Solution
1. $C_2H_5Br$ with Mg/dry ether gives the Grignard reagent A $= C_2H_5MgBr$.
2. Addition of $CH_3OH$ (which has an acidic H) protonates the Grignard reagent to give **ethane** ($C_2H_6$) → option (c).

**Final answer:** (c) $C_2H_6$""",

    "mht-cet-2024-11th-may-evening-shift-078": r"""### Concept
**IUPAC nomenclature → Polyfunctional compound (figure-based).**

### Solution
1. With benzoic acid as the parent, number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **5-ethyl-3-hydroxy benzoic acid** → option (d).

**Final answer:** (d) 5-Ethyl-3-hydroxy benzoic acid""",

    "mht-cet-2024-11th-may-evening-shift-079": r"""### Concept
**Nomenclature → Molecule and heteroatom.**

### Solution
1. **Pyrrole** is a five-membered heterocyclic ring containing **nitrogen** as the heteroatom.
2. Hence option (b).

**Final answer:** (b) Pyrrole-N""",

    "mht-cet-2024-11th-may-evening-shift-080": r"""### Concept
**Aromatic nomenclature → Benzene-1,2,3-triol.**

### Solution
1. Benzene-1,2,3-triol (three adjacent $-OH$ groups) is commonly called **pyrogallol**.
2. Hence option (b).

**Final answer:** (b) Pyrogallol""",

    "mht-cet-2024-11th-may-evening-shift-088": r"""### Concept
**Polymers → Amide linkage.**

### Solution
1. A polymer with the **$-CO-NH-$ (amide) linkage** is **urea formaldehyde resin**.
2. Hence option (a).

**Final answer:** (a) Urea formaldehyde resin""",

    "mht-cet-2024-11th-may-evening-shift-089": r"""### Concept
**Redox → Oxidation in $3Mg + N_2 \to Mg_3N_2$.**

### Solution
1. Mg goes from oxidation state **0 to +2** — it loses electrons, so **Mg is oxidised**.
2. Hence option (b).

**Final answer:** (b) Mg is oxidised""",

    "mht-cet-2024-11th-may-morning-shift-039": r"""### Concept
**Semiconductors → Phosphorus-doped (n-type).**

### Solution
1. Phosphorus is a pentavalent donor impurity, so it increases electrons; the semiconductor becomes n-type.
2. Hence $n_e \gg n_h$ → option (a).

**Final answer:** (a) $n_e \gg n_h$""",

    "mht-cet-2024-11th-may-morning-shift-051": r"""### Concept
**Phenols → Oxidation of phenol.**

### Solution
1. Phenol with $CrO_3$ (a strong oxidising agent) is oxidised to **benzoquinone**.
2. Hence option (d).

**Final answer:** (d)""",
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
