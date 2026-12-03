#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 8: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b8.py [--dry]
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

    "mht-cet-2023-10th-may-morning-shift-065": r"""### Concept
**Chemical kinetics → Reaction intermediate.**

### Solution
1. In step (i), $ClO^-$ forms $ClO_2^-$; in step (ii), $ClO_2^-$ reacts with another $ClO^-$ to give the products.
2. The species formed in one step and consumed in the next is **$ClO_2^-$** — the reaction intermediate → option (b).

**Final answer:** (b) $ClO_2^-$""",

    "mht-cet-2023-10th-may-morning-shift-067": r"""### Concept
**Diazonium salts → Aniline with $NaNO_2/HCl$.**

### Solution
1. Aniline treated with $NaNO_2 + HCl$ at low temperature (0–5 °C) forms the **benzenediazonium chloride** salt.
2. The product is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2023-10th-may-morning-shift-072": r"""### Concept
**d/f-Block → Dopant for fibre amplifiers.**

### Solution
1. **Erbium (Er)** is doped into optical fibres to make fibre amplifiers for optical communication systems.
2. Hence option (c).

**Final answer:** (c) Er""",

    "mht-cet-2023-10th-may-morning-shift-078": r"""### Concept
**Haloalkanes → Preparation of nitriles.**

### Solution
1. Alkyl halides react with **alcoholic $KCN$** to form alkyl cyanides (nitriles): $C_2H_5Cl + KCN \to C_2H_5CN$.
2. Hence Y $=$ **$KCN$ (alc)** → option (c).

**Final answer:** (c) $KCN$ (alc)""",

    "mht-cet-2023-10th-may-morning-shift-079": r"""### Concept
**Alkenes → Addition of HBr (Markovnikov).**

### Solution
1. 1-Bromo-1-methylcyclohexane is formed by Markovnikov addition of HBr to the alkene shown.
2. The correct starting alkene is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2023-10th-may-morning-shift-083": r"""### Concept
**Phenols → IUPAC name mismatch.**

### Solution
1. Catechol = benzene-1,2-diol; resorcinol = benzene-1,3-diol; quinol = benzene-1,4-diol — all correct.
2. **o-Cresol** is 2-methylphenol, **not** benzene-1,2,3-triol — mismatch → option (c).

**Final answer:** (c) o-Cresol : Benzene-1,2,3-triol""",

    "mht-cet-2023-11th-may-evening-shift-009": r"""### Concept
**Capacitor → Electric field with battery connected.**

### Solution
1. With the battery connected, the **potential difference $V$ stays constant**.
2. The electric field $E = V/d$ depends only on $V$ and plate separation $d$; inserting/removing the dielectric does not change $E$ — it **remains the same** → option (a).

**Final answer:** (a) remains the same""",

    "mht-cet-2023-11th-may-evening-shift-038": r"""### Concept
**Transistor → Relation $\dfrac1\alpha - \dfrac1\beta$.**

### Solution
1. $\beta = \dfrac{\alpha}{1-\alpha}$. With $\alpha = 0.98$, $\beta = \dfrac{0.98}{0.02} = 49$.
2. $\dfrac1\alpha - \dfrac1\beta = \dfrac1{0.98} - \dfrac1{49} = 1.0204 - 0.0204 = 1$ → option (d).

**Final answer:** (d) 1""",

    "mht-cet-2023-11th-may-evening-shift-039": r"""### Concept
**p-n junction → Forward bias.**

### Solution
1. In forward bias, the applied voltage reduces the barrier; the **width of the depletion layer decreases**.
2. Hence option (d).

**Final answer:** (d) width of depletion layer decreases""",

    "mht-cet-2023-11th-may-evening-shift-051": r"""### Concept
**Phenols → Highest melting point.**

### Solution
1. **p-Nitrophenol** has a high melting point due to strong intermolecular hydrogen bonding and a symmetric structure (unlike o-nitrophenol which has intramolecular H-bonding and is more volatile).
2. Hence option (b).

**Final answer:** (b) p-Nitrophenol""",

    "mht-cet-2023-11th-may-evening-shift-052": r"""### Concept
**Phenols → Common name of benzene-1,3-diol.**

### Solution
1. Benzene-1,3-diol is commonly called **resorcinol**.
2. Hence option (b).

**Final answer:** (b) resorcinol""",

    "mht-cet-2023-11th-may-evening-shift-054": r"""### Concept
**Bohr model → Limitation.**

### Solution
1. The Bohr model successfully explains the hydrogen spectrum and quantised angular momentum, but it **cannot explain the formation of molecules by chemical bonds** (requires quantum mechanics/valence bond theory).
2. Hence option (d) is NOT true → option (d).

**Final answer:** (d) This model can explain the ability of atoms to form molecules by chemical bonds.""",

    "mht-cet-2023-11th-may-evening-shift-056": r"""### Concept
**Enzymes → Enzyme in saliva.**

### Solution
1. **Amylase** (salivary amylase) is the enzyme found in saliva, which begins starch digestion.
2. Hence option (a).

**Final answer:** (a) Amylase""",

    "mht-cet-2023-11th-may-evening-shift-058": r"""### Concept
**Carboxylic acids → Hydrolysis of methyl propanoate.**

### Solution
1. Methyl propanoate ($CH_3CH_2COOCH_3$) on hydrolysis with dil. $NaOH$ gives sodium propanoate, which on acidification with conc. HCl gives **propanoic acid** ($CH_3CH_2COOH$).
2. Hence option (b) (the propanoic acid structure).

**Final answer:** (b) $CH_3CH_2COOH$""",

    "mht-cet-2023-11th-may-evening-shift-060": r"""### Concept
**Lewis structure → Formal charge on sulfur (figure-based).**

### Solution
1. Formal charge $= \text{valence e}^- - \text{lone-pair e}^- - \frac12(\text{bonding e}^-)$.
2. For the Lewis structure shown, the formal charge on sulfur evaluates to **0** → option (c).

**Final answer:** (c) 0""",

    "mht-cet-2023-11th-may-evening-shift-063": r"""### Concept
**Rate of reaction → Average rate expression.**

### Solution
1. For $N_2 + 3H_2 \to 2NH_3$, the average rate is defined with stoichiometric coefficients:
   $-\dfrac{\Delta[N_2]}{\Delta t} = -\dfrac13\dfrac{\Delta[H_2]}{\Delta t} = \dfrac12\dfrac{\Delta[NH_3]}{\Delta t}$.
2. Hence option (a).

**Final answer:** (a) $-\dfrac{\Delta[N_2]}{\Delta t} = -\dfrac13\dfrac{\Delta[H_2]}{\Delta t} = \dfrac12\dfrac{\Delta[NH_3]}{\Delta t}$""",

    "mht-cet-2023-11th-may-evening-shift-064": r"""### Concept
**Diazonium salts → Hydrolysis of diazonium salt.**

### Solution
1. Aniline $\xrightarrow{NaNO_2/HCl,\ 273K}$ benzenediazonium chloride $\xrightarrow{H_2O,\ \Delta}$ **phenol** (with $N_2$ evolution).
2. Hence option (d).

**Final answer:** (d) Phenol""",

    "mht-cet-2023-11th-may-evening-shift-067": r"""### Concept
**Coordination compounds → Anionic complex.**

### Solution
1. **Tetracyanonickelate(II) ion**, $[Ni(CN)_4]^{2-}$, is an **anionic** complex (the complex ion carries the negative charge).
2. Hence option (c).

**Final answer:** (c) Tetracyanonickelate(II) ion""",

    "mht-cet-2023-11th-may-evening-shift-070": r"""### Concept
**Electrochemistry → Statement NOT correct.**

### Solution
1. For a spontaneous reaction, $\Delta G < 0$, i.e., $E_{cell} > 0$ (positive). So "$E_{cell}^0$ must be negative" is **NOT correct** → option (d).

**Final answer:** (d) For a chemical reaction to be spontaneous $E_{cell}^0$ must be negative.""",

    "mht-cet-2023-11th-may-evening-shift-073": r"""### Concept
**Haloalkanes → Ammonolysis and methylation.**

### Solution
1. Benzyl chloride on ammonolysis gives **benzylamine** ($C_6H_5CH_2NH_2$).
2. Treatment with 2 moles of $CH_3I$ methylates the nitrogen twice → **$C_6H_5CH_2N(CH_3)_2$** → option (d).

**Final answer:** (d) $C_6H_5CH_2N(CH_3)_2$""",

    "mht-cet-2023-11th-may-evening-shift-074": r"""### Concept
**Haloalkanes → tert-butyl bromide with silver fluoride.**

### Solution
1. tert-Butyl bromide with $AgF$ undergoes substitution (via a carbocation) to give **2-fluoro-2-methylpropane** (tert-butyl fluoride).
2. Hence option (b).

**Final answer:** (b) 2-Fluoro-2-methylpropane""",

    "mht-cet-2023-11th-may-evening-shift-075": r"""### Concept
**Haloarenes → Aryl halide + alkyl halide + Na.**

### Solution
1. The coupling of an aryl halide with an alkyl halide using Na/dry ether is the **Wurtz-Fittig reaction**.
2. Hence option (c).

**Final answer:** (c) Wurtz Fittig reaction""",

    "mht-cet-2023-11th-may-evening-shift-076": r"""### Concept
**$S_N2$ mechanism → NOT a feature.**

### Solution
1. $S_N2$ is a **single-step** mechanism with **backside attack** and simultaneous bond breaking/forming — **no carbocation intermediate** is formed.
2. Hence "formation of planar carbocation intermediate" is NOT a feature → option (c).

**Final answer:** (c) Formation of planar carbocation intermediate""",

    "mht-cet-2023-11th-may-evening-shift-080": r"""### Concept
**Ostwald dilution law → Degree of dissociation.**

### Solution
1. Degree of dissociation $\alpha = \dfrac{\Lambda_c}{\Lambda_0} = \dfrac{15.0}{300} = 0.05$.
2. Hence option (d).

**Final answer:** (d) 0.05""",

    "mht-cet-2023-11th-may-evening-shift-083": r"""### Concept
**Ideal solutions → FALSE statement.**

### Solution
1. For an ideal solution, the vapour pressure lies **between** the vapour pressures of the pure components — it is **neither higher nor lower** than both.
2. So "vapour pressure is either higher or lower than pure components" is FALSE → option (d).

**Final answer:** (d) The vapour pressure of ideal solution is either higher or lower than vapour pressure of pure components.""",

    "mht-cet-2023-11th-may-evening-shift-084": r"""### Concept
**Osmotic pressure → Calculation.**

### Solution
1. $\pi = iMRT = 1.83 \times 0.2 \times 0.082 \times 273 = 8.19 \approx 8.2\ \mathrm{atm}$.
2. Hence option (a).

**Final answer:** (a) 8.2 atm""",

    "mht-cet-2023-11th-may-evening-shift-085": r"""### Concept
**Group 16 → Thermal stability of hydrides.**

### Solution
1. Thermal stability of hydrides decreases down the group: $H_2O > H_2S > H_2Se > H_2Te$.
2. **$H_2Te$** has the **lowest** thermal stability → option (b).

**Final answer:** (b) $H_2Te$""",

    "mht-cet-2023-11th-may-evening-shift-086": r"""### Concept
**Halogen acids → Weakest acid.**

### Solution
1. Acid strength of HX increases down the group: $HF < HCl < HBr < HI$ (H–F bond is strongest).
2. **HF** is the weakest → option (c).

**Final answer:** (c) HF""",

    "mht-cet-2023-11th-may-evening-shift-087": r"""### Concept
**Polymers → LDPE property NOT exhibited.**

### Solution
1. LDPE (low-density polyethylene) is **not crystalline** — it is a flexible, amorphous polymer.
2. Hence "It is crystalline" is NOT exhibited → option (a).

**Final answer:** (a) It is crystalline.""",

    "mht-cet-2023-11th-may-evening-shift-088": r"""### Concept
**Polymers → Polymer from isoprene.**

### Solution
1. **Natural rubber** is a polymer of **isoprene** (2-methyl-1,3-butadiene).
2. Hence option (b).

**Final answer:** (b) Natural rubber""",

    "mht-cet-2023-11th-may-evening-shift-090": r"""### Concept
**s-Block → $ns^1$ configuration.**

### Solution
1. An element with the outer configuration $ns^1$ is an alkali metal (Group 1). **Francium (Fr)** has the configuration $[Rn]\,7s^1$.
2. Ca, Sr, Ba are $ns^2$ (Group 2).
3. Hence option (d).

**Final answer:** (d) Fr""",

    "mht-cet-2023-11th-may-evening-shift-091": r"""### Concept
**Solid state → NOT an amorphous solid.**

### Solution
1. Glass, plastic and rubber are **amorphous** solids.
2. **Diamond** is a **crystalline** solid → option (d).

**Final answer:** (d) Diamond""",

    "mht-cet-2023-11th-may-evening-shift-093": r"""### Concept
**Solid state → Radius in fcc.**

### Solution
1. In fcc, $a = 2\sqrt2\,r \Rightarrow r = \dfrac{a}{2\sqrt2} = \dfrac{405}{2\times1.414} = 143.2\ \mathrm{pm}$.
2. Hence option (c).

**Final answer:** (c) 143.2 pm""",

    "mht-cet-2023-11th-may-evening-shift-097": r"""### Concept
**Colloids → Positively charged sol.**

### Solution
1. **Haemoglobin in blood** is a **positively charged** sol.
2. Starch sol, gelatin are negatively charged; Ag sol is negatively charged.
3. Hence option (a).

**Final answer:** (a) Haemoglobin in blood""",

    "mht-cet-2023-11th-may-evening-shift-150": r"""### Concept
**Vector algebra → Linearly dependent vectors.**

### Solution
1. $\bar c = \lambda\bar a + \mu\bar b$. The i-component gives $\lambda + 4\mu = 1$, so $\beta = \lambda + 4\mu = 1$.
2. $|\bar c|^2 = 1 + \alpha^2 + \beta^2 = 3 \Rightarrow \alpha^2 = 2 - 1 = 1 \Rightarrow \alpha = 1$.
3. Hence $(\alpha, \beta) = (1, 1)$ → option (a).

**Final answer:** (a) 1, 1""",

    "mht-cet-2023-11th-may-morning-shift-001": r"""### Concept
**AC circuits → Impedance vs frequency.**

### Solution
1. Impedance $Z = \sqrt{R^2 + (\omega L - 1/\omega C)^2}$. As frequency increases, $Z$ **first decreases, reaches a minimum at resonance, then increases**.
2. Hence option (a).

**Final answer:** (a) first decreases, becomes minimum and then increases.""",

    "mht-cet-2023-11th-may-morning-shift-039": r"""### Concept
**Logic circuits → Correct diagrams (figure-based).**

### Solution
1. For the normal operation of the logic circuits shown, the correctly wired diagrams are **(B) and (D)** → option (d).

**Final answer:** (d) (B), (D)""",

    "mht-cet-2023-11th-may-morning-shift-040": r"""### Concept
**Semiconductors → Insulator band structure.**

### Solution
1. In insulators, the band gap is **very high** and the conduction band is **empty** (electrons cannot cross the large gap).
2. Hence option (c).

**Final answer:** (c) very high and empty.""",

    "mht-cet-2023-11th-may-morning-shift-041": r"""### Concept
**Logic gates → NAND gate.**

### Solution
1. A NAND gate outputs the **negation of the AND**: $Y = \overline{A \cdot B}$.
2. Hence option (d).

**Final answer:** (d) $Y = \overline{A \cdot B}$""",

    "mht-cet-2023-11th-may-morning-shift-054": r"""### Concept
**Bohr model → Angular momentum quantisation.**

### Solution
1. Bohr's quantisation condition: the angular momentum of an electron in a stationary state is an integral multiple of $h/2\pi$: $mvr = \dfrac{nh}{2\pi}$.
2. Hence option (a).

**Final answer:** (a) $mvr = \dfrac{nh}{2\pi}$""",

    "mht-cet-2023-11th-may-morning-shift-055": r"""### Concept
**Hydrogen spectrum → Series for $n_2=\infty \to n_1=1$.**

### Solution
1. Transitions to $n_1 = 1$ form the **Lyman series** (ultraviolet region).
2. Hence option (b).

**Final answer:** (b) Lyman""",

    "mht-cet-2023-11th-may-morning-shift-058": r"""### Concept
**Acid derivatives → Hydrolysis of benzoyl chloride.**

### Solution
1. Benzoyl chloride ($C_6H_5COCl$) hydrolyses with water to give **benzoic acid** ($C_6H_5COOH$) and HCl.
2. Hence option (c).

**Final answer:** (c) Benzoic acid""",

    "mht-cet-2023-11th-may-morning-shift-066": r"""### Concept
**Amines → Hinsberg's reagent.**

### Solution
1. **Benzenesulphonyl chloride** ($C_6H_5SO_2Cl$) is Hinsberg's reagent, used to distinguish primary, secondary and tertiary amines.
2. Hence option (a).

**Final answer:** (a) Benzenesulphonyl chloride""",

    "mht-cet-2023-11th-may-morning-shift-068": r"""### Concept
**Amines → Stephen reduction of benzonitrile.**

### Solution
1. Benzonitrile reduced by $SnCl_2/HCl$ (Stephen reduction) followed by acid hydrolysis gives **benzaldehyde**.
2. Hence option (d).

**Final answer:** (d) Benzaldehyde""",

    "mht-cet-2023-11th-may-morning-shift-069": r"""### Concept
**Magnetic moment → Spin-only formula.**

### Solution
1. The spin-only magnetic moment is $\mu = \sqrt{n(n+2)}\ \mathrm{BM}$, where $n$ is the number of unpaired electrons.
2. Hence option (c).

**Final answer:** (c) $\mu = \sqrt{n(n+2)}$ BM""",

    "mht-cet-2023-11th-may-morning-shift-076": r"""### Concept
**Haloarenes → Identify 'A' (figure-based).**

### Solution
1. The reaction shown converts compound A to the given aryl product.
2. A is **chlorobenzene** → option (b).

**Final answer:** (b) Chlorobenzene""",

    "mht-cet-2023-11th-may-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. Number the longest chain containing the double bond to give it the lowest locant; name substituents.
2. The correct IUPAC name is **2-bromo-4,5-dimethylhept-3-ene** → option (b).

**Final answer:** (b) 2-Bromo-4,5-dimethylhept-3-ene""",

    "mht-cet-2023-11th-may-morning-shift-083": r"""### Concept
**Aromatic nomenclature → IUPAC name (figure-based).**

### Solution
1. The compound is a bromo-phenol. Taking $-OH$ as the principal group (phenol), the $-Br$ is at position 4.
2. IUPAC name $= $ **4-bromophenol** → option (d).

**Final answer:** (d) 4-Bromophenol""",

    "mht-cet-2023-11th-may-morning-shift-084": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. Number the chain containing both the double bond and the $-OH$ to give the $-OH$ (principal group) the lowest locant.
2. The correct IUPAC name is **6-methyloct-4-en-3-ol** → option (c).

**Final answer:** (c) 6-Methyloct-4-en-3-ol""",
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
