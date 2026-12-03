#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 1: first 50, Chemistry + Physics + Mathematics).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b1.py [--dry]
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
    "mht-cet-2019-2nd-may-evening-shift-055": r"""### Concept
**Chemical bonding → Counting sigma and pi bonds in 2-formylbenzoic acid.**

### Solution
1. 2-Formylbenzoic acid: benzene ring (6 C–C $\sigma$ + 4 C–H $\sigma$ = 10 $\sigma$, 3 $\pi$), formyl group (–CHO: ring–C $\sigma$, C–H $\sigma$, C=O $\sigma$ = 3 $\sigma$, 1 $\pi$), carboxyl group (–COOH: ring–C $\sigma$, C=O $\sigma$, C–O $\sigma$, O–H $\sigma$ = 4 $\sigma$, 1 $\pi$).
2. $\sigma$ bonds $= 10 + 3 + 4 = 17$; $\pi$ bonds $= 3 + 1 + 1 = 5$.
3. Hence (17, 5) → option (d).

**Final answer:** (d) 17, 5""",

    "mht-cet-2019-2nd-may-evening-shift-056": r"""### Concept
**Lewis structure → Formal charge on central O in ozone.**

### Solution
1. In ozone ($O_3$), the central oxygen forms a double bond with one oxygen and a single bond with the other, and has one lone pair.
2. Formal charge $= \text{valence e}^- - \text{lone-pair e}^- - \dfrac12(\text{bonding e}^-) = 6 - 2 - \dfrac12(6) = +1$.
3. Hence option (d).

**Final answer:** (d) $+1$""",

    "mht-cet-2019-2nd-may-evening-shift-086": r"""### Concept
**p-Block (Group 15) → Reaction with hot concentrated $H_2SO_4$.**

### Solution
1. Phosphorus, arsenic and antimony are reduced/oxidised by hot concentrated sulphuric acid.
2. **Nitrogen** is too unreactive (lacks available d-orbitals and its strong triple bond) and does **not** react with hot concentrated $H_2SO_4$.
3. Hence option (b).

**Final answer:** (b) N""",

    "mht-cet-2019-2nd-may-evening-shift-090": r"""### Concept
**Oxidation number → Sulphur in $S_8$.**

### Solution
1. $S_8$ is an elemental molecule (homonuclear), so the oxidation number of sulphur is **zero**.
2. Hence option (b).

**Final answer:** (b) 0""",

    "mht-cet-2019-2nd-may-evening-shift-126": r"""### Concept
**Mathematical reasoning → Negation of a universal statement.**

### Solution
1. Negation of $\forall n\in\mathbb{N},\ n+7>6$ is $\exists n\in\mathbb{N}$ such that $n+7 \le 6$.
2. Hence option (a).

**Final answer:** (a) $\exists n \in N$, such that $n+7 \leq 6$""",

    "mht-cet-2019-2nd-may-morning-shift-060": r"""### Concept
**Chemistry in everyday life → Decaffeination of coffee.**

### Solution
1. **Methylene dichloride** ($CH_2Cl_2$) is the solvent used to extract caffeine from coffee beans (decaffeination).
2. Hence option (c).

**Final answer:** (c) Methylene dichloride""",

    "mht-cet-2019-2nd-may-morning-shift-063": r"""### Concept
**Chemistry in everyday life → Antiseptics.**

### Solution
1. Boric acid, iodoform and hydrogen peroxide are all antiseptics.
2. **Potassium sulphite** is a food preservative, not an antiseptic.
3. Hence option (d).

**Final answer:** (d) Potassium sulphite""",

    "mht-cet-2019-2nd-may-morning-shift-064": r"""### Concept
**Nitrogen compounds → Reaction of acetaldoxime.**

### Solution
1. Acetaldoxime $CH_3CH=NOH \xrightarrow{\text{Na/alcohol}} A = CH_3CH_2NH_2$ (reduction to amine).
2. $A$ (ethylamine) with $NaNO_2/HCl$ gives $B + H_2O + N_2$: the diazonium salt decomposes to give ethanol $C_2H_5OH$.
3. Hence option (b).

**Final answer:** (b) $C_2H_5OH$""",

    "mht-cet-2019-2nd-may-morning-shift-077": r"""### Concept
**IUPAC nomenclature → Bond-line formula of 1-iodo-2,3-dimethylpentane.**

### Solution
1. The parent chain is pentane (5 carbons) with iodo at C-1 and methyl at C-2 and C-3.
2. Among the given structures, the correct bond-line formula is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2019-2nd-may-morning-shift-089": r"""### Concept
**Polymers → Semi-synthetic polymers.**

### Solution
1. Viscose-rayon, cupra-ammonium silk and acetate rayon are all **semi-synthetic** (regenerated) polymers derived from natural cellulose.
2. **Terylene** is a fully synthetic polymer (polyester).
3. Hence option (a).

**Final answer:** (a) Terylene""",

    "mht-cet-2019-2nd-may-morning-shift-112": r"""### Concept
**Functions → Composite function $f\circ g$.**

### Solution
1. $(f\circ g)(x) = f(g(x)) = f(x^2) = 3(x^2) - 2 = 3x^2 - 2$.
2. Hence option (a).

**Final answer:** (a) $3x^2 - 2$""",

    "mht-cet-2019-2nd-may-morning-shift-125": r"""### Concept
**Mathematical reasoning → Equivalences of $p \to q$.**

### Solution
1. $p \to q$ means "$p$ only if $q$", "$q$ is necessary for $p$", and "$p$ is sufficient for $q$".
2. "$q$ only if $p$" means $q \to p$, which is **not** equivalent to $p \to q$.
3. Hence option (c).

**Final answer:** (c) $q$ only if $p$""",

    "mht-cet-2019-2nd-may-morning-shift-126": r"""### Concept
**Mathematical reasoning → Negation of an implication.**

### Solution
1. $\sim(p \to \sim q) = \sim(\sim p \vee \sim q) = p \wedge q$.
2. Hence option (a).

**Final answer:** (a) $p \wedge q$""",

    "mht-cet-2019-2nd-may-morning-shift-135": r"""### Concept
**GP → $m^{\text{th}}$ term from $(m+n)^{\text{th}}$ and $(m-n)^{\text{th}}$ terms.**

### Solution
1. Let first term $= a$, common ratio $= r$. Then $a\,r^{m+n-1} = p$ and $a\,r^{m-n-1} = q$.
2. $m^{\text{th}}$ term $= a\,r^{m-1} = \sqrt{(a\,r^{m+n-1})(a\,r^{m-n-1})} = \sqrt{pq}$.
3. Hence option (b).

**Final answer:** (b) $\sqrt{pq}$""",

    "mht-cet-2019-2nd-may-morning-shift-147": r"""### Concept
**Trigonometric equations → Equation with no solution.**

### Solution
1. $\sec\theta = 23$ is valid; $\tan\theta = 1/7$ is valid; $\sin\theta = -1/5$ is valid.
2. $\cos\theta = \sqrt2 \approx 1.414 > 1$ — **impossible**, since $|\cos\theta| \le 1$.
3. Hence option (b).

**Final answer:** (b) $\cos \theta = \sqrt{2}$""",

    "mht-cet-2019-3rd-may-morning-shift-007": r"""### Concept
**Communication systems → Amplitude modulation.**

### Solution
1. In AM, if $A_m/A_c > 1$, the modulated signal is over-modulated, causing **distortion** of the output signal.
2. Hence the ratio is kept $\le 1$ to avoid distortion → option (a).

**Final answer:** (a) distortion""",

    "mht-cet-2019-3rd-may-morning-shift-090": r"""### Concept
**Oxidation number → Nitrogen in nitric oxide (NO).**

### Solution
1. In NO, oxygen is $-2$. Let the oxidation state of N be $x$: $x + (-2) = 0 \Rightarrow x = +2$.
2. Hence option (a).

**Final answer:** (a) +2""",

    "mht-cet-2020-16th-october-evening-shift-054": r"""### Concept
**Alcohols → Tertiary benzylic alcohol.**

### Solution
1. A tertiary alcohol has the carbon bearing $-OH$ attached to three carbon groups.
2. **2-Phenylpropan-2-ol** has the $-OH$ carbon attached to a phenyl and two methyl groups — tertiary.
3. Hence option (b).

**Final answer:** (b) 2-phenyl propan-2-ol""",

    "mht-cet-2020-16th-october-evening-shift-080": r"""### Concept
**IUPAC nomenclature → Common name of 1-chloro-2,2-dimethylpropane.**

### Solution
1. $1$-chloro-$2,2$-dimethylpropane is neopentyl chloride ($(CH_3)_3CCH_2Cl$).
2. Hence option (b).

**Final answer:** (b) neo-pentyl chloride""",

    "mht-cet-2020-16th-october-evening-shift-081": r"""### Concept
**Aromatic nomenclature → IUPAC name of hydroquinone.**

### Solution
1. Hydroquinone is benzene-1,4-diol (two $-OH$ groups at para positions).
2. Hence option (c).

**Final answer:** (c) Benzene-1, 4-diol""",

    "mht-cet-2020-16th-october-evening-shift-125": r"""### Concept
**Mathematical reasoning → Negation of "poor but happy".**

### Solution
1. "He is poor but happy" $= p \wedge q$ (poor $p$, happy $q$).
2. Negation $= \sim(p \wedge q) = \sim p \vee \sim q$: "He is not poor or not happy".
3. Hence option (d).

**Final answer:** (d) He is not poor or not happy""",

    "mht-cet-2020-19th-october-evening-shift-028": r"""### Concept
**Magnetism → Susceptibility of a paramagnetic substance.**

### Solution
1. Paramagnetic substances are attracted by magnetic fields; their magnetic susceptibility is **small and positive**.
2. Hence option (b).

**Final answer:** (b) small and positive""",

    "mht-cet-2020-19th-october-evening-shift-052": r"""### Concept
**Phenols → Bromination of phenol with bromine water.**

### Solution
1. Phenol is strongly activating; with bromine water it undergoes electrophilic substitution at the $2,4,6$-positions to give **2,4,6-tribromophenol** (white precipitate).
2. Hence option (b).

**Final answer:** (b) 2, 4, 6 - tribromophenol""",

    "mht-cet-2020-19th-october-evening-shift-056": r"""### Concept
**Aldehydes & ketones → Urotropine formation.**

### Solution
1. Urotropine (hexamethylenetetramine) is formed by the reaction of **methanal** (formaldehyde) with ammonia: $6HCHO + 4NH_3 \to (CH_2)_6N_4 + 6H_2O$.
2. Hence option (d).

**Final answer:** (d) Methanal""",

    "mht-cet-2020-19th-october-evening-shift-095": r"""### Concept
**Solid state → Packing efficiency of fcc.**

### Solution
1. The packing efficiency of an fcc (ccp) unit cell is $74\%$.
2. Hence the **unoccupied** space $= 100\% - 74\% = 26\%$ → option (d).

**Final answer:** (d) $26\%$""",

    "mht-cet-2021-20th-september-evening-shift-002": r"""### Concept
**AC → Step-down transformer.**

### Solution
1. In an ideal step-down transformer, $V_s < V_p$ (voltage decreases). Since power is conserved ($V_p I_p = V_s I_s$), the **current increases** in the secondary.
2. Frequency remains unchanged.
3. Hence option (c).

**Final answer:** (c) Current""",

    "mht-cet-2021-20th-september-evening-shift-006": r"""### Concept
**Bohr model → Gyromagnetic ratio.**

### Solution
1. The gyromagnetic ratio $= \dfrac{e}{2m_e}$ (classically, and in the Bohr model), which is a **constant independent of the quantum number $n$**.
2. Hence option (b).

**Final answer:** (b) independent of which orbit it is in.""",

    "mht-cet-2021-20th-september-evening-shift-011": r"""### Concept
**Current electricity → Shunt for ammeter conversion.**

### Solution
1. Shunt $S = \dfrac{G I_g}{I - I_g}$. For range $3I$: $S_1 = \dfrac{G I_g}{3I - I_g}$. For range $4I$: $S_2 = \dfrac{G I_g}{4I - I_g}$.
2. $\dfrac{S_2}{S_1} = \dfrac{3I - I_g}{4I - I_g}$ → option (b).

**Final answer:** (b) $\dfrac{3I - I_g}{4I - I_g}$""",

    "mht-cet-2021-20th-september-evening-shift-012": r"""### Concept
**Potentiometer → Effect of increasing wire length.**

### Solution
1. The potential gradient $k = V/L$ where $V$ is the driving voltage and $L$ is the wire length.
2. For the same cell (same EMF), increasing $L$ decreases $k$, so the balancing length $l = E/k$ **increases**.
3. Hence option (b).

**Final answer:** (b) increase""",

    "mht-cet-2021-20th-september-evening-shift-032": r"""### Concept
**Magnetism → Magnetic moment from field $B$ and area $A$.**

### Solution
1. For a circular coil of radius $r$: $A = \pi r^2 \Rightarrow r = \sqrt{A/\pi}$. The field at the centre $B = \dfrac{\mu_0 I}{2r} \Rightarrow I = \dfrac{2rB}{\mu_0}$.
2. Magnetic moment $M = IA = \dfrac{2rB}{\mu_0}A = \dfrac{2B}{\mu_0}\sqrt{A/\pi}\,A = \dfrac{2BA^{3/2}}{\mu_0\sqrt{\pi}}$ → option (a).

**Final answer:** (a) $\dfrac{2BA^{3/2}}{\mu_0\sqrt{\pi}}$""",

    "mht-cet-2021-20th-september-evening-shift-033": r"""### Concept
**Magnetic moment → Relation with principal quantum number.**

### Solution
1. Orbital magnetic moment $M \propto L \propto n$ (since $L \propto n$ in the Bohr model, $L = n\hbar$).
2. Hence $M \propto n$ → option (b).

**Final answer:** (b) $M \propto n$""",

    "mht-cet-2021-20th-september-evening-shift-038": r"""### Concept
**Logic gates → OR gate output.**

### Solution
1. An OR gate outputs '1' if **either or both** inputs are '1'; it outputs '0' only when both inputs are '0'.
2. Hence option (d).

**Final answer:** (d) if either or both inputs are 'one'.""",

    "mht-cet-2021-20th-september-evening-shift-039": r"""### Concept
**Semiconductors → Band gap of insulators.**

### Solution
1. In insulators, the band gap is **very high** and the conduction band is **empty** (electrons cannot be excited across the large gap).
2. Hence option (a).

**Final answer:** (a) very high empty.""",

    "mht-cet-2021-20th-september-evening-shift-040": r"""### Concept
**Semiconductor devices → Function of a rectifier.**

### Solution
1. A rectifier converts **AC to DC** using the unidirectional conduction of a p-n junction diode.
2. Hence option (a).

**Final answer:** (a) convert a.c. to d.c.""",

    "mht-cet-2021-20th-september-evening-shift-045": r"""### Concept
**Wave optics → Position of first maxima in YDSE.**

### Solution
1. For the first maxima, the path difference $= \lambda = 6300\ \mathring{A}$.
2. Hence option (d).

**Final answer:** (d) path difference is $6300\ \mathring{A}$""",

    "mht-cet-2021-20th-september-evening-shift-047": r"""### Concept
**Waves → Nature of sound and light waves in air.**

### Solution
1. Sound waves in air are **longitudinal** (particles oscillate along the direction of propagation); light waves in air are **transverse** (oscillations perpendicular to propagation).
2. Hence option (a).

**Final answer:** (a) The sound waves in air are longitudinal while the light waves in air are transverse.""",

    "mht-cet-2021-20th-september-evening-shift-051": r"""### Concept
**Alcohols → Carbinol naming of isobutyl alcohol.**

### Solution
1. Isobutyl alcohol is $(CH_3)_2CHCH_2OH$. In the carbinol system it is named as a carbinol with alkyl groups on the carbon bearing $-OH$.
2. The $-OH$ carbon has one isopropyl group and one hydrogen: **isopropyl carbinol** → option (c).

**Final answer:** (c) Isopropyl carbinol""",

    "mht-cet-2021-20th-september-evening-shift-052": r"""### Concept
**Aldehydes → Boiling point comparison.**

### Solution
1. Boiling point increases with molecular mass (and thus chain length) among aldehydes.
2. **Hexanal** ($C_6$) has the largest molecular mass, hence the highest boiling point → option (a).

**Final answer:** (a) Hexanal""",

    "mht-cet-2021-20th-september-evening-shift-054": r"""### Concept
**Atomic structure → Frequency from energy difference.**

### Solution
1. From the Planck relation, $\Delta E = h\nu \Rightarrow \nu = \dfrac{\Delta E}{h}$.
2. Hence option (c).

**Final answer:** (c) $v = \dfrac{\Delta E}{h}$""",

    "mht-cet-2021-20th-september-evening-shift-055": r"""### Concept
**Biomolecules → Oxidation of glucose to saccharic acid.**

### Solution
1. Oxidation of glucose with dilute $HNO_3$ converts **both** terminal $-CH_2OH$ groups to $-COOH$, giving saccharic acid (glucaric acid).
2. This confirms glucose contains **two primary alcoholic groups** → option (b).

**Final answer:** (b) two primary alcoholic groups.""",

    "mht-cet-2021-20th-september-evening-shift-056": r"""### Concept
**Biomolecules → Trisaccharides.**

### Solution
1. **Raffinose** is a trisaccharide (galactose + glucose + fructose).
2. Ribose is a monosaccharide; glycogen is a polysaccharide; stachyose is a tetrasaccharide.
3. Hence option (b).

**Final answer:** (b) Raffinose""",

    "mht-cet-2021-20th-september-evening-shift-059": r"""### Concept
**Chemical bonding → Bond angle in $SO_2$.**

### Solution
1. In $SO_2$, the central S has 3 electron domains (2 bonds + 1 lone pair) $\Rightarrow$ $sp^2$ hybridisation, bent shape.
2. The bond angle $O-S-O$ is slightly less than $120^\circ$, about **$119.5^\circ$** → option (d).

**Final answer:** (d) $119.5^\circ$""",

    "mht-cet-2021-20th-september-evening-shift-060": r"""### Concept
**Chemical bonding → Bond enthalpy comparison.**

### Solution
1. Triple bonds are stronger than double and single bonds. The $N\equiv N$ triple bond in $N_2$ has the **highest bond enthalpy** (~941 kJ/mol).
2. Hence option (d).

**Final answer:** (d) $N\equiv N$ in $N_2$""",

    "mht-cet-2021-20th-september-evening-shift-064": r"""### Concept
**Chemical kinetics → Order of radioactive decay.**

### Solution
1. Radioactive decay is a first-order process: the rate depends only on the amount of the substance, $\dfrac{dN}{dt} = -\lambda N$.
2. Hence option (b).

**Final answer:** (b) 1""",

    "mht-cet-2021-20th-september-evening-shift-068": r"""### Concept
**d- and f-Block → Compounds of lanthanoids with $N_2$ and halogens.**

### Solution
1. Lanthanoids (Ln) are strongly electropositive and form nitrides $LnN$ (analogous to alkali/alkaline-earth nitrides) and trihalides $LnX_3$.
2. Hence option (a).

**Final answer:** (a) $LnN$ and $LnX_3$""",

    "mht-cet-2021-20th-september-evening-shift-069": r"""### Concept
**d- and f-Block → Properties of lanthanoids.**

### Solution
1. Lanthanoids are good conductors of heat and electricity, are strongly paramagnetic, and have high coordination numbers.
2. Several lanthanoids are **radioactive** (e.g., promethium, and naturally occurring decay products), so "all are non-radioactive" is **NOT true** → option (c).

**Final answer:** (c) These all are non-radioactive.""",

    "mht-cet-2021-20th-september-evening-shift-070": r"""### Concept
**Electrochemistry → Standard solution for cell constant.**

### Solution
1. An aqueous **KCl** solution (of known conductivity) is used in a conductivity cell to determine the cell constant.
2. Hence option (c).

**Final answer:** (c) KCl""",

    "mht-cet-2021-20th-september-evening-shift-074": r"""### Concept
**Haloalkanes → Wurtz reaction to form 3,4-diethyl-3,4-dimethylhexane.**

### Solution
1. The Wurtz reaction (Na/dry ether) couples two identical alkyl halides: $2RX \to R-R + 2NaX$.
2. The product is 3,4-diethyl-3,4-dimethylhexane. The monomer that dimerises to give this is **3-chloro-3-methylpentane** → option (a).

**Final answer:** (a) 3-Chloro-3-methylpentane""",

    "mht-cet-2021-20th-september-evening-shift-075": r"""### Concept
**Haloalkanes → Alkylation of dimethylamine.**

### Solution
1. Dimethylamine $(CH_3)_2NH$ reacts with methyl iodide. One $CH_3I$ methylates the N-H to give trimethylamine $(CH_3)_3N$.
2. A second $CH_3I$ alkylates the nitrogen to give tetramethylammonium iodide $[(CH_3)_4N]^+I^-$.
3. Hence **2** molecules of methyl iodide are required → option (c).

**Final answer:** (c) 2""",

    "mht-cet-2021-20th-september-evening-shift-076": r"""### Concept
**Hydrogen → Uses of dihydrogen.**

### Solution
1. Dihydrogen is used in vanaspati ghee formation (hydrogenation of oils), preparation of HCl, and formation of metal hydrides.
2. **Gasification of coal** produces syngas ($CO + H_2$) but does not *use* dihydrogen → option (a).

**Final answer:** (a) Gasification of coal""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"] if isinstance(data, dict) else data
    by_id = {q["id"]: q for q in qs}
    dry = "--dry" in sys.argv
    applied = 0
    skipped = 0
    missing = []
    for qid, expl in FIXES.items():
        q = by_id.get(qid)
        if q is None:
            missing.append(qid)
            continue
        if not is_missing(q.get("explanation")):
            skipped += 1
            continue
        q["explanation"] = expl
        if TAG not in q.setdefault("tags", []):
            q["tags"].append(TAG)
        applied += 1
        if dry:
            print("=" * 70)
            print(qid)
            print(q["explanation"])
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
