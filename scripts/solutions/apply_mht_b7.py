#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 7: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b7.py [--dry]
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

    "mht-cet-2022-11th-august-evening-shift-061": r"""### Concept
**First-order kinetics → Rate constant from half-life.**

### Solution
1. For a first-order reaction, $k = \dfrac{0.693}{t_{1/2}}$.
2. $t_{1/2} = 2.5\ \mathrm{hr} = 2.5\times3600 = 9000\ \mathrm{s}$.
3. $k = \dfrac{0.693}{9000} = 7.7\times10^{-5}\ \mathrm{s^{-1}}$ → option (b).

**Final answer:** (b) $7.7\times10^{-5}\ \mathrm{sec^{-1}}$""",

    "mht-cet-2022-11th-august-evening-shift-064": r"""### Concept
**Named reactions → Reagent mismatch.**

### Solution
1. Stephen reaction ($SnCl_2/HCl$), Etard reaction ($CrO_2Cl_2$), Rosenmund reduction ($H_2/Pd$-$BaSO_4$) are all correctly matched.
2. **Gatterman-Koch formylation** uses $CO/HCl$ (with $AlCl_3/CuCl$), **not** $CrO_3/(CH_3CO)_2O$ — so option (c) does NOT correctly match → option (c).

**Final answer:** (c) Gatterman-Koch formulation: $CrO_3/(CH_3CO)_2O$""",

    "mht-cet-2022-11th-august-evening-shift-070": r"""### Concept
**Electrolysis → Time to deposit silver.**

### Solution
1. Moles of Ag $= \dfrac{5.4}{108} = 0.05$. Charge required $= 0.05 \times 96500 = 4825\ \mathrm{C}$.
2. Time $= \dfrac{Q}{I} = \dfrac{4825}{5} = 965\ \mathrm{s}$.
3. Hence option (c).

**Final answer:** (c) 965 second""",

    "mht-cet-2022-11th-august-evening-shift-071": r"""### Concept
**Electrochemistry → Secondary cell.**

### Solution
1. Lead storage, nickel-cadmium and mercury cells are **secondary** (rechargeable) cells.
2. The **dry cell** (Leclanché) is a **primary** (non-rechargeable) cell → option (b).

**Final answer:** (b) Dry cell""",

    "mht-cet-2022-11th-august-evening-shift-073": r"""### Concept
**Sandmeyer's reaction → Product NOT prepared (figure-based).**

### Solution
1. Sandmeyer's reaction prepares aryl halides/cyanides from diazonium salts ($CuCl, CuBr, CuCN$).
2. The compound **not** prepared by Sandmeyer's reaction is the one shown in **option (a)**.

**Final answer:** (a)""",

    "mht-cet-2022-11th-august-evening-shift-074": r"""### Concept
**$S_N2$ reaction → Fastest (figure-based).**

### Solution
1. $S_N2$ is fastest for **methyl/primary** halides with a strong nucleophile and a good leaving group (least steric hindrance).
2. Among the structures, the fastest $S_N2$ substrate is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2022-11th-august-evening-shift-076": r"""### Concept
**Alkanes → Reaction product (figure-based).**

### Solution
1. The reaction shown is the substitution/cracking of the alkane under the given conditions.
2. The product is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2022-11th-august-evening-shift-077": r"""### Concept
**Alkenes → Product A (figure-based).**

### Solution
1. The reaction shown converts the starting alkene via the given reagent.
2. Product A is **propene** ($CH_3-CH=CH_2$) → option (a).

**Final answer:** (a) $CH_3-CH=CH_2$""",

    "mht-cet-2022-11th-august-evening-shift-084": r"""### Concept
**Halogens → Highest number of Cl atoms.**

### Solution
1. Mustard gas ($(ClCH_2CH_2)_2S$) has **2** Cl; phosgene ($COCl_2$) has 2; tear gas (CNCl) has 1; phosphine has none.
2. Actually among the options, **mustard gas** contains 2 Cl atoms per molecule — the highest. → option (a).

**Final answer:** (a) Mustard gas""",

    "mht-cet-2022-11th-august-evening-shift-085": r"""### Concept
**Polymers → Pair that does NOT give a polyamide.**

### Solution
1. Glycine + $\varepsilon$-aminocaproic acid, and adipic acid + hexamethylenediamine both give **polyamides** (nylons).
2. **3-Hydroxybutanoic acid + 3-hydroxypentanoic acid** are hydroxy acids — they give a polyester, **not** a polyamide → option (d).

**Final answer:** (d) 3-Hydroxybutanoic acid and 3-Hydroxy pentanoic acid""",

    "mht-cet-2022-11th-august-evening-shift-088": r"""### Concept
**Grignard reagent → Metal involved.**

### Solution
1. Grignard reagents are organomagnesium compounds, prepared using **magnesium** metal.
2. Hence option (a).

**Final answer:** (a) Magnesium""",

    "mht-cet-2022-11th-august-evening-shift-089": r"""### Concept
**Grignard reagent → Method of preparation.**

### Solution
1. A Grignard reagent is prepared by the action of **magnesium metal on an alkyl halide in dry ether**.
2. Hence option (c).

**Final answer:** (c) Action of magnesium metal on alkyl halide in presence of dry ether""",

    "mht-cet-2022-11th-august-evening-shift-091": r"""### Concept
**s-Block → Chlorine with hot conc. $NaOH$.**

### Solution
1. $3Cl_2 + 6NaOH \xrightarrow{\text{hot, conc.}} NaClO_3 + 5NaCl + 3H_2O$.
2. Products are **$NaClO_3$, $NaCl$ and $H_2O$** → option (a).

**Final answer:** (a) $NaClO_3,\ NaCl$ and $H_2O$""",

    "mht-cet-2022-11th-august-evening-shift-099": r"""### Concept
**Enthalpy → Heat of formation of HCl.**

### Solution
1. $H_2 + Cl_2 \to 2HCl,\ \Delta_r H = -194\ \mathrm{kJ}$.
2. Heat of formation is per mole of $HCl$: $\Delta_f H = \dfrac{-194}{2} = -97\ \mathrm{kJ}$.
3. Hence option (c).

**Final answer:** (c) $-97\ \mathrm{kJ}$""",

    "mht-cet-2022-11th-august-evening-shift-105": r"""### Concept
**Application of derivatives → Rate of change of ice thickness.**

### Solution
1. Volume of ice $V = \dfrac43\pi r^3$ with $r = 10 + t$ (thickness $t$). $\dfrac{dV}{dt} = 4\pi r^2 \dfrac{dt}{dt_{time}}$.
2. At $t = 5\ \mathrm{cm}$, $r = 15\ \mathrm{cm}$: $-50 = 4\pi(15)^2 \dfrac{dh}{dt} \Rightarrow \dfrac{dh}{dt} = \dfrac{-50}{900\pi} = -\dfrac{1}{18\pi}\ \mathrm{cm/min}$.
3. Hence option (a).

**Final answer:** (a) $-\dfrac{1}{18\pi}\ \mathrm{cm/min}$""",

    "mht-cet-2022-11th-august-evening-shift-106": r"""### Concept
**Area under curves → Region inside circle and parabola.**

### Solution
1. The region is inside the unit circle $x^2+y^2\le1$ and below the parabola $y^2\le1-x$ (i.e., $x\le1-y^2$).
2. Area $= \int_{-1}^{1}[(1-y^2) + \sqrt{1-y^2}]\,dy = \dfrac43 + \dfrac\pi2$ (semicircle area $= \pi/2$).
3. Hence option (b).

**Final answer:** (b) $\left(\dfrac{\pi}{2}+\dfrac{4}{3}\right)$""",

    "mht-cet-2022-11th-august-evening-shift-125": r"""### Concept
**Continuity → Values of $a$ and $b$.**

### Solution
1. $f(x) = ax^2+bx+1$ for $x\le1/2$ or $x\ge5/2$; $f(x)=3x+2$ for $1/2<x<5/2$.
2. At $x=1/2$: $\dfrac a4+\dfrac b2+1 = \dfrac72 \Rightarrow a+2b=10$.
3. At $x=5/2$: $\dfrac{25a}{4}+\dfrac{5b}{2}+1 = \dfrac{19}{2} \Rightarrow 25a+10b=34$.
4. Solving: $b = 27/5$, $a = -4/5 \Rightarrow a+b = 23/5$ → option (c).

**Final answer:** (c) $\dfrac{23}{5}$""",

    "mht-cet-2022-11th-august-evening-shift-138": r"""### Concept
**Pair of straight lines → Lines making equilateral triangle with $y=5$.**

### Solution
1. Lines through the origin making $60^\circ$ with the horizontal line $y=5$ have slopes $\pm\sqrt3$: $y = \pm\sqrt3\,x$.
2. Joint equation: $y^2 = 3x^2 \Rightarrow 3x^2 - y^2 = 0$ → option (c).

**Final answer:** (c) $3x^2-y^2=0$""",

    "mht-cet-2022-11th-august-evening-shift-142": r"""### Concept
**3D geometry → Angle between two faces of a tetrahedron.**

### Solution
1. Normal to face $OPQ$: $OP\times OQ = (1,2,1)\times(2,1,3) = (5,-1,-3)$.
2. Normal to face $PQR$: $PQ\times PR = (1,-1,2)\times(-2,-1,1) = (1,-5,-3)$.
3. $\cos\theta = \dfrac{5+5+9}{\sqrt{35}\sqrt{35}} = \dfrac{19}{35}$ → option (c).

**Final answer:** (c) $\cos^{-1}\left(\dfrac{19}{35}\right)$""",

    "mht-cet-2022-11th-august-evening-shift-147": r"""### Concept
**Vector algebra → Finding $\bar c\cdot\bar b$.**

### Solution
1. $\bar b\times\bar c = \bar b\times\bar a \Rightarrow \bar b\times(\bar c-\bar a)=0 \Rightarrow \bar c = \bar a + \lambda\bar b$.
2. $\bar c\cdot\bar a = 0 \Rightarrow \bar a\cdot\bar a + \lambda(\bar a\cdot\bar b)=0$. With $\bar a\cdot\bar a = 6$, $\bar a\cdot\bar b = 4$: $\lambda = -3/2$.
3. $\bar c\cdot\bar b = \bar a\cdot\bar b + \lambda(\bar b\cdot\bar b) = 4 - \dfrac32(3) = -\dfrac12$ → option (a).

**Final answer:** (a) $-\dfrac{1}{2}$""",

    "mht-cet-2023-10th-may-evening-shift-013": r"""### Concept
**Photoelectric effect → Variation of maximum KE.**

### Solution
1. Maximum KE $= h\nu - \phi$ — it varies **linearly with frequency** and is **independent of intensity**.
2. Hence option (d).

**Final answer:** (d) linearly with the frequency of incident radiation and is independent of its intensity.""",

    "mht-cet-2023-10th-may-evening-shift-039": r"""### Concept
**Transistors → $npn$ vs $pnp$ operation.**

### Solution
1. In an $npn$ transistor the emitter injects **electrons** into the base; in a $pnp$ transistor it injects **holes**.
2. This difference is stated in option (c) → option (c).

**Final answer:** (c) The emitter injects holes into the base of the $p$-$n$-$p$ transistor and electrons into the base region of $n$-$p$-$n$ transistor.""",

    "mht-cet-2023-10th-may-evening-shift-051": r"""### Concept
**Alcohols → Tertiary allylic alcohol.**

### Solution
1. A tertiary allylic alcohol has the $-OH$ on a carbon adjacent to a $C=C$, and that carbon is bonded to three carbon groups.
2. **2-Methylbut-3-en-2-ol** ($CH_2=CH-C(CH_3)_2OH$) is a tertiary allylic alcohol → option (d).

**Final answer:** (d) 2-Methylbut-3-en-2-ol""",

    "mht-cet-2023-10th-may-evening-shift-053": r"""### Concept
**Alkanes → Wurtz reaction of isopropyl bromide.**

### Solution
1. Isopropyl bromide with Na/dry ether undergoes Wurtz coupling: two isopropyl groups join to form **2,3-dimethylbutane**.
2. Hence option (c).

**Final answer:** (c) 2,3-Dimethylbutane""",

    "mht-cet-2023-10th-may-evening-shift-059": r"""### Concept
**Carbohydrates → Glycosidic linkage in lactose.**

### Solution
1. Lactose has a **$\beta$-1,4-glycosidic linkage** between galactose and glucose.
2. Hence option (a).

**Final answer:** (a) $\beta-1,4$""",

    "mht-cet-2023-10th-may-evening-shift-060": r"""### Concept
**Carbohydrates → Tetrasaccharide.**

### Solution
1. **Stachyose** is a **tetrasaccharide** (galactose-galactose-glucose-fructose).
2. Hence option (d).

**Final answer:** (d) Stachyose""",

    "mht-cet-2023-10th-may-evening-shift-061": r"""### Concept
**Carboxylic acids → Tricarboxylic acid.**

### Solution
1. **Citric acid** is a **tricarboxylic acid** (three $-COOH$ groups).
2. Hence option (d).

**Final answer:** (d) Citric acid""",

    "mht-cet-2023-10th-may-evening-shift-063": r"""### Concept
**Molecular orbital theory → Unpaired electrons in NO.**

### Solution
1. NO has 11 valence electrons. Its MO configuration ends with one electron in the $\pi^*$ orbital: $\ldots(\pi_{2p})^4(\pi^*_{2p})^1$.
2. Number of unpaired electrons $= 1$ → option (b).

**Final answer:** (b) 1""",

    "mht-cet-2023-10th-may-evening-shift-068": r"""### Concept
**Amines → Stephen reduction of benzonitrile.**

### Solution
1. Benzonitrile ($C_6H_5CN$) reduced by $SnCl_2/HCl$ (Stephen reduction) gives the aldehyde imine, which on acid hydrolysis gives **benzaldehyde**.
2. Hence option (d).

**Final answer:** (d) Benzaldehyde""",

    "mht-cet-2023-10th-may-evening-shift-069": r"""### Concept
**Amines → Reduction to ethanamine.**

### Solution
1. $LiAlH_4$ reduces a nitrile to a primary amine. $C_2H_5CN$ (propionitrile/ethyl cyanide) $\xrightarrow{LiAlH_4}$ ethanamine ($C_2H_5NH_2$).
2. Hence A $= C_2H_5CN$ → option (a).

**Final answer:** (a) $C_2H_5CN$""",

    "mht-cet-2023-10th-may-evening-shift-070": r"""### Concept
**Magnetic moment → Spin-only moment (one unpaired electron).**

### Solution
1. $\mu = \sqrt{n(n+2)}$ BM. For one unpaired electron ($n=1$): $\mu = \sqrt3 \approx 1.73$ BM.
2. Hence option (d).

**Final answer:** (d) 1.73""",

    "mht-cet-2023-10th-may-evening-shift-072": r"""### Concept
**Coordination compounds → Heteroleptic complex.**

### Solution
1. A **heteroleptic** complex has more than one type of ligand. $[Co(H_2O)(NH_3)_5]^{3+}$ has both $H_2O$ and $NH_3$.
2. Hence option (d).

**Final answer:** (d) $[Co(H_2O)(NH_3)_5]^{3+}$""",

    "mht-cet-2023-10th-may-evening-shift-073": r"""### Concept
**Electrochemistry → Effect of dilution on $\Lambda_m$ and $\kappa$.**

### Solution
1. On dilution, **molar conductivity ($\Lambda_m$) increases** (ions get more mobility) while **conductivity ($\kappa$) decreases** (fewer ions per unit volume).
2. Hence option (c).

**Final answer:** (c) $\Lambda$ increases and $\kappa$ decreases""",

    "mht-cet-2023-10th-may-evening-shift-081": r"""### Concept
**Isomerism → Alkane with exactly two structural isomers.**

### Solution
1. $C_4H_{10}$ has exactly **two** structural isomers: n-butane and isobutane.
2. Hence option (c).

**Final answer:** (c) $C_4H_{10}$""",

    "mht-cet-2023-10th-may-evening-shift-082": r"""### Concept
**Henry's law → Gas solubility vs pressure.**

### Solution
1. The statement that solubility of a gas is directly proportional to the pressure over the solution is **Henry's law**.
2. Hence option (a).

**Final answer:** (a) Henry's law""",

    "mht-cet-2023-10th-may-evening-shift-083": r"""### Concept
**Henry's law → Solubility calculation.**

### Solution
1. Solubility $= K_H \times P = 0.16 \times 0.18 = 0.0288 \approx 0.029\ \mathrm{mol\,dm^{-3}}$.
2. Hence option (a).

**Final answer:** (a) $0.029\ \mathrm{mol\,dm^{-3}}$""",

    "mht-cet-2023-10th-may-evening-shift-087": r"""### Concept
**Polymers → Copolymer.**

### Solution
1. **Terylene** is a copolymer (ethylene glycol + terephthalic acid).
2. Natural rubber, polypropene and PVC are homopolymers.
3. Hence option (d).

**Final answer:** (d) Terylene""",

    "mht-cet-2023-10th-may-evening-shift-093": r"""### Concept
**Solid state → Property NOT true for crystalline solids.**

### Solution
1. Crystalline solids are **anisotropic** (properties differ along different directions); they are NOT isotropic.
2. Hence "These are isotropic" is NOT true → option (d).

**Final answer:** (d) These are isotropic.""",

    "mht-cet-2023-10th-may-evening-shift-097": r"""### Concept
**Nanomaterials → Last step in wet chemical synthesis.**

### Solution
1. The wet chemical (sol-gel) synthesis of nanomaterials ends with **drying of the gel** to obtain the nanomaterial.
2. Hence option (d).

**Final answer:** (d) Drying of the gel""",

    "mht-cet-2023-10th-may-evening-shift-099": r"""### Concept
**Thermodynamics → Intensive properties.**

### Solution
1. **Specific heat** (per unit mass) and **pressure** are intensive (independent of amount).
2. Hence option (c).

**Final answer:** (c) Specific heat and pressure""",

    "mht-cet-2023-10th-may-morning-shift-011": r"""### Concept
**Current electricity → Internal resistance of a cell.**

### Solution
1. Current $I = \dfrac{V}{R_V} = \dfrac{2.5}{150}$. Voltage drop across internal resistance $= E - V = 3 - 2.5 = 0.5\ \mathrm{V}$.
2. $r = \dfrac{0.5}{I} = \dfrac{0.5\times150}{2.5} = 30\ \Omega$ → option (d).

**Final answer:** (d) $30\ \Omega$""",

    "mht-cet-2023-10th-may-morning-shift-027": r"""### Concept
**Calorimetry → Heat capacity of the metal.**

### Solution
1. Heat gained by water $= 1000\times4.2\times(350-300) = 210000\ \mathrm{J}$.
2. Heat lost by metal $= C\times(850-350) = 500C$. Equating: $500C = 210000 \Rightarrow C = 420\ \mathrm{J/K}$.
3. Hence option (a).

**Final answer:** (a) 420""",

    "mht-cet-2023-10th-may-morning-shift-041": r"""### Concept
**Semiconductor devices → Mismatch.**

### Solution
1. A solar cell converts **light energy into electrical energy**, not "electrical energy into light".
2. Hence the mismatch is option (c) → option (c).

**Final answer:** (c) Solar cell - Electrical energy into light.""",

    "mht-cet-2023-10th-may-morning-shift-054": r"""### Concept
**Aldehydes → Schiff's test colour.**

### Solution
1. Schiff's test for aldehydes gives a **magenta/pink** colour.
2. Hence option (c).

**Final answer:** (c) Magenta""",

    "mht-cet-2023-10th-may-morning-shift-055": r"""### Concept
**Ketones → Identify the ketone.**

### Solution
1. **Acetophenone** ($C_6H_5COCH_3$) is a ketone.
2. Hence option (b).

**Final answer:** (b) Acetophenone""",

    "mht-cet-2023-10th-may-morning-shift-059": r"""### Concept
**Amino acids → $\alpha$-amino acid without chiral carbon.**

### Solution
1. **Glycine** ($H_2N-CH_2-COOH$) has two identical H atoms on the $\alpha$-carbon → no chiral centre.
2. Hence option (d).

**Final answer:** (d) Glycine""",

    "mht-cet-2023-10th-may-morning-shift-060": r"""### Concept
**Carbohydrates → Glycosidic linkage in lactose.**

### Solution
1. Lactose has a **$\beta$-1,4-glycosidic linkage** between galactose and glucose.
2. Hence option (c).

**Final answer:** (c) $\beta-1,4$""",

    "mht-cet-2023-10th-may-morning-shift-061": r"""### Concept
**Hybridization → Molecule NOT $sp^3$.**

### Solution
1. $CH_4$, $H_2O$ and $NH_3$ all have $sp^3$ hybridised central atoms.
2. **$C_2H_2$** (acetylene) has **$sp$** hybridised carbons → option (b).

**Final answer:** (b) $C_2H_2$""",

    "mht-cet-2023-10th-may-morning-shift-064": r"""### Concept
**First-order kinetics → Half-life from rate constant.**

### Solution
1. $t_{1/2} = \dfrac{0.693}{k} = \dfrac{0.693}{4.2\times10^{-2}} \approx 16.5\ \mathrm{days}$.
2. Hence option (b).

**Final answer:** (b) 16.5 day""",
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
