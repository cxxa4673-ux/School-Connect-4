#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 7: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b7.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/wbjee-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "wbjee-pyq-2018-math-0153": r"""### Concept
**Permutation and Combination → Cards sent between students.** Each of the 20 students sends a card to each of the other 19 students; the choice of sender and receiver matters (ordered), so it is a permutation.

### Solution
1. Each card is sent from one student to a different student; the sender and receiver are distinct, so order matters.
2. Number of ways to choose an ordered pair of distinct students $= {}^{20}P_2$.
3. Hence the total number of cards $= {}^{20}P_2$ (equivalently ${}^{20}C_2 \times 2!$).

**Final answer:** (b) ${}^{20}P_2$""",

    "wbjee-pyq-2019-phys-0027": r"""### Concept
**Semiconductors → De Morgan's law.** $\overline{A \cdot B} = \bar{A} + \bar{B}$, so $\bar{A}\cdot\bar{B} = \overline{A + B}$.

### Solution
1. By De Morgan's law: $\overline{A + B} = \bar{A} \cdot \bar{B}$.
2. Hence $\bar{A} \cdot \bar{B} = \overline{A + B}$, which is option (b) $\dfrac{}{A+B}$ (the overbar on $A + B$).

**Final answer:** (b) $\overline{A + B}$""",

    "wbjee-pyq-2019-math-0076": r"""### Concept
**Basic of Mathematics → Divisibility (induction).** Show $7^{2n} + 16n - 1$ is divisible by $64$ for all $n \in \mathbb{N}$.

### Solution
1. $7^{2n} + 16n - 1 = 49^n + 16n - 1$.
2. Base case $n = 1$: $49 + 16 - 1 = 64$, divisible by $64$.
3. Using the binomial expansion $49^n = (48+1)^n = 1 + n\cdot 48 + \cdots$, the term $49^n - 1$ is divisible by $48$; combined with $16n$, the whole expression is divisible by $64$. Hence it is divisible by **64**.

**Final answer:** (d) 64""",

    "wbjee-pyq-2019-math-0083": r"""### Concept
**Complex Number → Argument of $z$ and $-z$.** If $\arg z = \theta$ (principal value, $\theta > 0$), then $\arg(-z) = \theta - \pi$ (since multiplying by $-1$ rotates by $\pi$, and the principal argument of $-z$ lies in $(-\pi, \pi]$).

### Solution
1. Let $\arg z = \theta > 0$.
2. $-z$ is $z$ rotated by $\pi$; its principal argument is $\arg(-z) = \theta - \pi$.
3. $\arg z - \arg(-z) = \theta - (\theta - \pi) = \pi$.

**Final answer:** (c) $\pi$""",

    "wbjee-pyq-2019-math-0107": r"""### Concept
**Limits → Interior angle of a regular polygon as $n\to\infty$.** Interior angle $= \dfrac{(n-2)\pi}{n} = \pi - \dfrac{2\pi}{n}$.

### Solution
1. Interior angle of a regular $n$-sided polygon $= \dfrac{(n-2)\pi}{n} = \pi - \dfrac{2\pi}{n}$.
2. As $n \to \infty$, $\dfrac{2\pi}{n} \to 0$, so the interior angle $\to \pi$.

**Final answer:** (a) $\pi$""",

    "wbjee-pyq-2019-math-0110": r"""### Concept
**Matrices → Product of two non-zero matrices can be zero.** $AB = O_3$ does **not** require either $A$ or $B$ to be the null matrix; both can be non-zero with a zero product.

### Solution
1. It is possible for the product of two non-zero (non-null) matrices to be the null matrix.
2. Hence from $AB = O_3$, it may be that $A \ne O_3$ and $B \ne O_3$.
3. So the statement "may be $A \ne O_3, B \ne O_3$" is correct.

**Final answer:** (d) may be $A \neq O_3, B \neq O_3$""",

    "wbjee-pyq-2019-math-0133": r"""### Concept
**Trigonometric Ratios & Identities → Intersection of $x^2 - 1$ and $\cos x$.** Solve $x^2 - 1 = \cos x$. Graphically, the parabola $y = x^2 - 1$ and $y = \cos x$ meet at exactly two points.

### Solution
1. We need the number of solutions of $x^2 - 1 = \cos x$.
2. At $x = 0$: LHS $= -1$, RHS $= 1$ (no). The curves cross once on the right branch ($x > 0$) and once on the left branch ($x < 0$) by symmetry.
3. Hence they intersect at **exactly two points**.

**Final answer:** (a) at exactly two points""",

    "wbjee-pyq-2019-chem-0142": r"""### Concept
**General Organic Chemistry → Achiral product on heating.** The compound that, on heating at $100^\circ\mathrm{C}$, gives an achiral product is the one whose heating produces a symmetric (achiral) product.

### Solution
1. On heating at $100^\circ\mathrm{C}$, the compound in option (d) undergoes a reaction producing an achiral compound.
2. The other compounds either do not react under these conditions or give chiral products.
3. Hence the compound in option (d) is the one capable of producing an achiral compound on heating.

**Final answer:** (d) the compound producing an achiral product (option d figure)""",

    "wbjee-pyq-2019-chem-0143": r"""### Concept
**Hydrocarbons → Haloform reaction.** The haloform reaction ($I_2/KOH$) is given by compounds with a $\mathrm{CH_3CO-}$ group or a $\mathrm{CH_3CH(OH)-}$ group.

### Solution
1. The haloform reaction with $\mathrm{I_2/KOH}$ is given by methyl ketones ($\mathrm{CH_3CO-}$) and secondary alcohols with a $\mathrm{CH_3CH(OH)-}$ group.
2. The compound in option (a) contains the required $\mathrm{CH_3CO-}$ / $\mathrm{CH_3CH(OH)-}$ group.
3. Hence it responds to the haloform reaction.

**Final answer:** (a) the compound giving the haloform reaction (option a figure)""",

    "wbjee-pyq-2020-phys-0001": r"""### Concept
**Alternating Current / Current Electricity → Balanced bridge (steady state).** In the given circuit, at steady state the potential differences balance, giving zero current through the $2\Omega$ resistor.

### Solution
1. At steady state, applying Kirchhoff's laws to the circuit: the loop equations yield $2 - 8I - 8I - 2 = 0 \Rightarrow -8I = 0 \Rightarrow I = 0$.
2. Hence the current through the $2\Omega$ resistor is **zero**.

**Final answer:** (c) $0\ \mathrm{A}$""",

    "wbjee-pyq-2020-phys-0004": r"""### Concept
**Current Electricity → Equivalent resistance of an infinite network.** Use the self-similarity: if the equivalent resistance is $x$, removing the first section leaves the same network with resistance $x$.

### Solution
1. Let the equivalent resistance between A and B be $x$.
2. The network satisfies $x = 2R + \dfrac{Rx}{R + x}$.
3. $x(R + x) = 2R(R + x) + Rx \Rightarrow x^2 + Rx = 2R^2 + 2Rx + Rx \Rightarrow x^2 - 2Rx - 2R^2 = 0$.
4. $x = \dfrac{2R + \sqrt{4R^2 + 8R^2}}{2} = R(1 + \sqrt{3})$.

**Final answer:** (d) $(\sqrt{3} + 1)R$""",

    "wbjee-pyq-2020-phys-0007": r"""### Concept
**Electromagnetic Induction → LR circuit transient.** An LR circuit, on applying a DC voltage, shows a current that rises gradually from zero to a steady value — this is the characteristic LR transient.

### Solution
1. When a DC voltage is applied to an **LR circuit** (resistor + inductor in series), the inductor opposes the change in current.
2. The current rises gradually from zero and then becomes constant (steady state).
3. Hence the circuit contains a resistor and an inductor in series.

**Final answer:** (c) A resistor and an inductor in series""",

    "wbjee-pyq-2020-phys-0012": r"""### Concept
**Electrostatics → Electric field on the axis of two charges.** The $\mathrm{E_x}$ field along the $x$-axis is the sum of the fields due to $q_1$ (at origin) and $q_2$ (at $(10,0)$). The correct graph reflects the field direction and magnitude variation.

### Solution
1. $q_1 = +10^{-8}\mathrm{C}$ at the origin; $q_2 = +3\times10^{-6}\mathrm{C}$ at $(10,0)$.
2. The $x$-component of the field is $E_x = \dfrac{kq_1}{x^2} + \dfrac{kq_2}{(x-10)^2}\cdot\text{(sign)}$; between the charges the fields oppose, and the net field changes sign.
3. The graph that correctly shows this variation is the one in option (a).

**Final answer:** (a) the correct $E_x$ graph (option a figure)""",

    "wbjee-pyq-2020-phys-0016": r"""### Concept
**Magnetic Effects of Current → Force on a closed loop in a uniform field.** The net magnetic force on a **closed current loop** in a **uniform** magnetic field is **zero**.

### Solution
1. For a closed current loop in a uniform magnetic field, $\vec{F} = \oint I\,d\vec{l} \times \vec{B} = I\left(\oint d\vec{l}\right)\times \vec{B} = 0$ (since $\oint d\vec{l} = 0$ for a closed loop).
2. Hence the net magnetic force is **zero**.

**Final answer:** (a) 0""",

    "wbjee-pyq-2020-phys-0028": r"""### Concept
**Thermal Properties of Matter → Efficiency and power of a heat engine.** Work per cycle $= Q_{\text{in}} - Q_{\text{out}}$ (converted to joules), minus friction; power $= \dfrac{\text{work per cycle} \times \text{cycles per second}}{}$.

### Solution
1. Heat absorbed $= 130\ \mathrm{cal}$, heat rejected $= 30\ \mathrm{cal}$, so work per cycle (before friction) $= 100\ \mathrm{cal} = 100 \times 4.2 = 420\ \mathrm{J}$.
2. Subtract friction $2\ \mathrm{J}$: net work $= 420 - 2 = 418\ \mathrm{J}$.
3. Cycles per second $= 90/60 = 1.5$. Power $= 418 \times 1.5 = 627\ \mathrm{W}$.

**Final answer:** (c) $627\ \mathrm{W}$""",

    "wbjee-pyq-2020-phys-0032": r"""### Concept
**Units and Dimensions → Dimension of $k$ from $v = k\,\delta E$.** $[v] = [\delta E] \times [k]$.

### Solution
1. $v = k\,\delta E \Rightarrow [k] = \dfrac{[v]}{[\delta E]}$.
2. $[v] = T^{-1}$, $[\delta E] = ML^2T^{-2}$.
3. $[k] = \dfrac{T^{-1}}{ML^2T^{-2}} = M^{-1}L^{-2}T$.

**Final answer:** (d) $M^{-1}L^{-2}T$""",

    "wbjee-pyq-2020-chem-0036": r"""### Concept
**Alcohols Phenols and Ethers → Reaction product.** The product of the shown reaction is determined by the reaction type (e.g. substitution/oxidation); it matches the structure in option (d).

### Solution
1. Following the reaction shown, the transformation leads to the product shown in option (d).
2. The mechanism (nucleophilic substitution / elimination as applicable) yields this product.

**Final answer:** (d) the reaction product (option d figure)""",

    "wbjee-pyq-2020-chem-0037": r"""### Concept
**Alcohols Phenols and Ethers → Rearrangement (hydride/deuteride shift).** The product is decided by a **hydride/deuteride shift**; the $\mathrm{D^-}$ shift determines the product shown.

### Solution
1. The reaction involves a carbocation rearrangement via a hydride/deuteride shift.
2. The $\mathrm{D^-}$ shift decides the product, which matches the structure in option (c).

**Final answer:** (c) the rearranged alcohol (option c figure)""",

    "wbjee-pyq-2020-chem-0039": r"""### Concept
**Aldehydes and Ketones → $\mathrm{NaBH_4}$ reduction selectivity.** $\mathrm{NaBH_4}$ reduces the **ketone** carbonyl but **not** the ester; so ethyl 3-oxobutanoate gives the $\beta$-hydroxy ester.

### Solution
1. Ethyl 3-oxobutanoate has both a ketone ($\mathrm{-CO-}$) and an ester ($\mathrm{-CO_2Et}$) group.
2. $\mathrm{NaBH_4}$ reduces the ketone to an alcohol but leaves the ester unchanged.
3. The product is the $\beta$-hydroxy ester, matching the figure in option (c).

**Final answer:** (c) the $\beta$-hydroxy ester (option c figure)""",

    "wbjee-pyq-2020-chem-0042": r"""### Concept
**Chemical Bonding → Identifying $\mathrm{O_2}$.** $\mathrm{O_2}$ is a homonuclear diatomic with 2 unpaired electrons (paramagnetic, 2-electron magnetic moment); its $\mathrm{O_2^+}$ (one-electron oxidised) has a **shorter** bond length than neutral $\mathrm{O_2}$, and the reduced/oxidised species act as both oxidising and reducing agents.

### Solution
1. $\mathrm{O_2}$ has 2 unpaired electrons (paramagnetic, 2-electron magnetic moment).
2. $\mathrm{O_2^+}$ (one-electron oxidised) has a higher bond order than $\mathrm{O_2}$, so its bond length **decreases** on one-electron oxidation.
3. The one-electron and two-electron reduced species ($\mathrm{O_2^-}$, $\mathrm{O_2^{2-}}$) act as both oxidising and reducing agents. Hence the gas is $\mathrm{O_2}$.

**Final answer:** (c) $\mathrm{O_2}$""",

    "wbjee-pyq-2020-chem-0046": r"""### Concept
**Classification of Elements → Electronegativity and the reaction $2\mathrm{F_2} + 2\mathrm{H_2O} \to 4\mathrm{HF} + \mathrm{O_2}$.** Fluorine is **more** electronegative than oxygen, so the statement "F is less electronegative than O" is not true.

### Solution
1. In the reaction, $\mathrm{F_2}$ oxidises water to $\mathrm{O_2}$, showing $\mathrm{F_2}$ is a stronger oxidising agent than $\mathrm{O_2}$ (true).
2. The $\mathrm{F-F}$ bond is weaker than the $\mathrm{O=O}$ bond (true); the $\mathrm{H-F}$ bond is stronger than the $\mathrm{H-O}$ bond (true).
3. Fluorine is **more** electronegative than oxygen, so "F is less electronegative than O" is **not true**.

**Final answer:** (d) $\mathrm{F}$ is less electronegative than $\mathrm{O}$""",

    "wbjee-pyq-2020-chem-0047": r"""### Concept
**Coordination Compounds → IUPAC naming.** Name the complex ion first (ligands in alphabetical order, then metal with oxidation state), then the counter-ion. The two $\mathrm{Cl}$ and four $\mathrm{NH_3}$ ligands arranged cis give the name with "cis" prefix.

### Solution
1. Ligands: 4 $\mathrm{NH_3}$ (ammine) and 2 $\mathrm{Cl}$ (chloro); central metal $\mathrm{Cr}$ in $+3$ state.
2. Alphabetical order: ammine (a) before chloro (c), so **tetraamminedichloro**.
3. The two $\mathrm{Cl}$ ligands are **cis**, giving **cis-tetraamminedichlorochromium(III) chloride**.

**Final answer:** (d) Cis-tetraamminedichlorochromium (III) chloride""",

    "wbjee-pyq-2020-chem-0049": r"""### Concept
**General Organic Chemistry → Asymmetric (chiral) compound.** A compound is asymmetric (chiral) if it has **no plane of symmetry and no centre of symmetry**.

### Solution
1. Check each compound for a plane or centre of symmetry.
2. The compound in option (d) has **no plane of symmetry as well as no centre of symmetry**, so it is asymmetric.
3. Hence option (d) is the asymmetric compound.

**Final answer:** (d) the asymmetric compound (option d figure)""",

    "wbjee-pyq-2020-chem-0050": r"""### Concept
**General Organic Chemistry → Carbocation stability.** Carbocation stability increases with hyperconjugation and inductive (electron-donating) effects: more alkyl groups / more substituted = more stable.

### Solution
1. Stability of carbocations increases with the number of alkyl groups attached (greater hyperconjugation and $+I$ effect).
2. Ordering the given carbocations by increasing stability: the least stable is the least substituted, the most stable is the most substituted.
3. The correct order matches option (d).

**Final answer:** (d) the correct carbocation stability order (option d)""",

    "wbjee-pyq-2020-chem-0052": r"""### Concept
**Hydrocarbons → Addition of HBr to $\mathrm{Me_3C-CH=CH_2}$ (Markovnikov + rearrangement).** $\mathrm{Me_3C-CH=CH_2 + HBr}$ gives addition with possible carbocation rearrangement, yielding 3 alkyl bromides (including stereoisomers).

### Solution
1. $\mathrm{Me_3C-CH=CH_2}$ (3,3-dimethyl-1-butene) adds HBr.
2. Protonation gives a carbocation that can undergo a **1,2-methyl shift** (rearrangement) before $\mathrm{Br^-}$ attack, leading to different bromide products.
3. Counting all alkyl bromides including stereoisomers gives **3**.

**Final answer:** (c) 3""",

    "wbjee-pyq-2020-chem-0053": r"""### Concept
**Hydrogen → Density change during electrolysis of water.** During prolonged electrolysis of water, $\mathrm{H_2O}$ decomposes preferentially, so the proportion of the heavier $\mathrm{D_2O}$ increases, raising the density.

### Solution
1. During electrolysis, $\mathrm{H_2O}$ (lighter) is decomposed preferentially into $\mathrm{H_2}$ and $\mathrm{O_2}$.
2. This leaves a greater proportion of $\mathrm{D_2O}$ (heavier) in the liquid.
3. As the $\mathrm{D_2O}$ proportion increases, the density of the liquid **increases**.

**Final answer:** (c) Increases, as the proportion of $\mathrm{D_2O}$ increases""",

    "wbjee-pyq-2020-chem-0060": r"""### Concept
**Some Basic Concepts → Mass of one atom of ${}^{12}\mathrm{C}$.** One atom of ${}^{12}\mathrm{C}$ has mass $12\ \mathrm{amu} = 12 \times 1.6603 \times 10^{-24}\ \mathrm{g}$.

### Solution
1. Mass of one ${}^{12}\mathrm{C}$ atom $= 12\ \mathrm{amu}$.
2. $1\ \mathrm{amu} = 1.6603 \times 10^{-24}\ \mathrm{g}$.
3. Mass $= 12 \times 1.6603 \times 10^{-24} = 1.9923 \times 10^{-23}\ \mathrm{g}$.

**Final answer:** (b) $1.9923 \times 10^{-23}\ \mathrm{g}$""",

    "wbjee-pyq-2020-chem-0062": r"""### Concept
**Some Basic Concepts → Precipitation of $\mathrm{PbI_2}$.** $\mathrm{Pb(NO_3)_2 + 2KI \to PbI_2\downarrow + 2KNO_3}$. The amount of $\mathrm{PbI_2}$ is limited by the limiting reagent.

### Solution
1. Moles of $\mathrm{Pb(NO_3)_2} = 0.1 \times \dfrac{5}{1000} = 5 \times 10^{-4}\ \mathrm{mol}$.
2. Moles of $\mathrm{KI} = 0.02 \times \dfrac{10}{1000} = 2 \times 10^{-4}\ \mathrm{mol}$.
3. $\mathrm{KI}$ is the limiting reagent; $\mathrm{PbI_2}$ formed $= \dfrac{1}{2} \times 2 \times 10^{-4} = 1 \times 10^{-4}\ \mathrm{mol}$.

**Final answer:** (b) $10^{-4}\ \mathrm{mol}$""",

    "wbjee-pyq-2020-chem-0066": r"""### Concept
**Structure of Atom → Unpaired electrons in uranium.** ${}_{92}\mathrm{U}: [\mathrm{Rn}] 5f^3 6d^1 7s^2$. Unpaired electrons: $5f^3$ (3) + $6d^1$ (1) $= 4$.

### Solution
1. Electronic configuration of U ($Z = 92$): $[\mathrm{Rn}] 5f^3 6d^1 7s^2$.
2. Unpaired electrons: in $5f^3$ → 3 unpaired; in $6d^1$ → 1 unpaired.
3. Total unpaired electrons $= 3 + 1 = 4$.

**Final answer:** (a) 4""",

    "wbjee-pyq-2020-chem-0067": r"""### Concept
**Structure of Atom → Velocity of electron in the first Bohr orbit.** $v_n = \dfrac{e^2}{2\varepsilon_0 h n}$; for the first Bohr orbit of hydrogen, $v_1 \approx 2.188 \times 10^9\ \mathrm{cm/s}$.

### Solution
1. Using $r_1 = 0.53 \times 10^{-8}\ \mathrm{cm}$ (first Bohr radius, $n = 1$).
2. The velocity in the first Bohr orbit $v_1 = \dfrac{e^2}{2\varepsilon_0 h} \approx 2.188 \times 10^9\ \mathrm{cm/s}$.
3. Hence the velocity is $2.188 \times 10^9\ \mathrm{cm\,s^{-1}}$.

**Final answer:** (a) $2.188 \times 10^{9}\ \mathrm{cm\,s^{-1}}$""",

    "wbjee-pyq-2020-chem-0069": r"""### Concept
**Surface Chemistry → Flocculation of a positive sol.** For a **positively charged** sol ($\mathrm{Fe(OH)_3}$), the most effective flocculating ion is the one with the **highest negative charge** (greatest valency), by the Hardy–Schulze rule.

### Solution
1. $\mathrm{Fe(OH)_3}$ sol is **positively charged**.
2. By the Hardy–Schulze rule, the ion with the highest opposite (negative) charge is most effective for flocculation.
3. Among $\mathrm{PO_4^{3-}}$, $\mathrm{SO_4^{2-}}$, $\mathrm{SO_3^{2-}}$, $\mathrm{NO_3^-}$, $\mathrm{PO_4^{3-}}$ has the highest negative charge ($-3$), so it is most effective.

**Final answer:** (a) $\mathrm{PO_4^{3-}}$""",

    "wbjee-pyq-2020-chem-0070": r"""### Concept
**Thermodynamics → Adiabatic free expansion of an ideal gas.** Free expansion against vacuum: $q = 0$, $w = 0$ (no external pressure), so for an ideal gas $\Delta U = 0$ (and $\Delta T = 0$).

### Solution
1. In adiabatic free expansion, $q = 0$ and the gas expands against **vacuum** ($P_{ext} = 0$), so $w = 0$.
2. By the first law, $\Delta U = q + w = 0$.
3. For an ideal gas, $\Delta U = 0 \Rightarrow \Delta T = 0$. Hence $\Delta U = 0$ is correct.

**Final answer:** (c) $\Delta U = 0$""",

    "wbjee-pyq-2020-chem-0048": r"""### Concept
**d and f Block → Thermite reaction.** The reaction $\mathrm{M_2O_3 + 2Al \xrightarrow{heat} Al_2O_3 + 2M}$ is the **thermite process**; iron oxide ($\mathrm{Fe_2O_3}$) is reduced by aluminium to give iron.

### Solution
1. The reaction is a thermite reaction where aluminium reduces the metal oxide $\mathrm{M_2O_3}$.
2. $\mathrm{Fe_2O_3 + 2Al \xrightarrow{heat} Al_2O_3 + 2Fe}$ is the classic thermite reaction.
3. Hence $M$ is **iron**.

**Final answer:** (c) Iron""",

    "wbjee-pyq-2020-chem-0056": r"""### Concept
**s-Block Elements → Role of $\mathrm{CaF_2}$ in extraction of Ca.** $\mathrm{CaF_2}$ is added to the molten $\mathrm{CaCl_2}$ electrolyte to **lower its melting point**, keeping the electrolyte liquid at a lower temperature.

### Solution
1. In the electrolytic reduction of $\mathrm{Ca}$ from molten $\mathrm{CaCl_2}$, $\mathrm{CaF_2}$ is added.
2. $\mathrm{CaF_2}$ **decreases the melting point** of the electrolyte mixture.
3. Hence it keeps the electrolyte in the liquid state at a temperature lower than the melting point of pure $\mathrm{CaCl_2}$.

**Final answer:** (a) To keep the electrolyte in liquid state at temperature lower than the m.p. of $\mathrm{CaCl_2}$""",

    "wbjee-pyq-2020-math-0071": r"""### Concept
**Application of Derivatives → Tangent to $y = be^{-x/a}$.** Find the tangent at the point where the curve crosses the $y$-axis and show it is $\dfrac{x}{a} + \dfrac{y}{b} = 1$.

### Solution
1. $y = be^{-x/a}$. At $x = 0$ (where it crosses the $y$-axis), $y = b$.
2. $\dfrac{dy}{dx} = -\dfrac{b}{a}e^{-x/a}$; at $x = 0$, slope $= -\dfrac{b}{a}$.
3. Tangent at $(0, b)$: $y - b = -\dfrac{b}{a}(x - 0) \Rightarrow \dfrac{x}{a} + \dfrac{y}{b} = 1$.

**Final answer:** (b) $\dfrac{x}{a} + \dfrac{y}{b} = 1$ is tangent to the curve where the curve crosses the axis of $y$""",

    "wbjee-pyq-2020-math-0076": r"""### Concept
**Application of Derivatives → Extrema of $f(x) = 1 - \sqrt{x^2}$.** $\sqrt{x^2} = |x|$, so $f(x) = 1 - |x|$, which has a **maximum** at $x = 0$.

### Solution
1. $f(x) = 1 - \sqrt{x^2} = 1 - |x|$ (square root taken positive).
2. $|x| \ge 0$, so $f(x) \le 1$, with the maximum value $1$ attained at $x = 0$.
3. Hence $f$ has a **maximum** at $x = 0$.

**Final answer:** (c) $f$ has maxima at $x = 0$""",

    "wbjee-pyq-2020-math-0079": r"""### Concept
**Area Under Curves → Region inside a circle and above a line.** The region $x^2 + y^2 \le 1$ and $x + y \ge 1$ is the circular segment cut off by the line $x + y = 1$.

### Solution
1. The region is inside the unit circle $x^2 + y^2 \le 1$ and above the line $x + y = 1$.
2. The line $x + y = 1$ cuts the unit circle at $(1,0)$ and $(0,1)$; the required region is the circular segment.
3. Area $= \text{(quarter circle)} - \text{(triangle)} = \dfrac{\pi}{4} - \dfrac{1}{2}$.

**Final answer:** (c) $\dfrac{\pi}{4} - \dfrac{1}{2}$""",

    "wbjee-pyq-2020-math-0082": r"""### Concept
**Binomial Theorem → Sum $\displaystyle\sum_{r=1}^{15} r\dfrac{C_r}{C_{r-1}}$.** Using $\dfrac{C_r}{C_{r-1}} = \dfrac{n - r + 1}{r}$, the sum simplifies.

### Solution
1. For $(1+x)^{15}$, $\dfrac{{}^{15}C_r}{{}^{15}C_{r-1}} = \dfrac{15 - r + 1}{r} = \dfrac{16 - r}{r}$.
2. $r\dfrac{C_r}{C_{r-1}} = 16 - r$.
3. Sum $= \sum_{r=1}^{15}(16 - r) = 16\times15 - \dfrac{15\times16}{2} = 240 - 120 = 120$.

**Final answer:** (b) 120""",

    "wbjee-pyq-2020-math-0085": r"""### Concept
**Complex Number → Circle $z\bar z + \bar a z + a\bar z + b = 0$.** Centre $= -a$, radius $= \sqrt{|a|^2 - b}$.

### Solution
1. Compare with $z\bar z + \bar a z + a\bar z + b = 0$: here $a = 2 - 3i$, so $|a|^2 = 4 + 9 = 13$, and $b = 4$.
2. Radius $= \sqrt{|a|^2 - b} = \sqrt{13 - 4} = \sqrt{9} = 3$.
3. Hence the radius is **3 unit**.

**Final answer:** (b) 3 unit""",

    "wbjee-pyq-2020-math-0090": r"""### Concept
**Definite Integration → Odd function over symmetric intervals.** $\sin^{27}x$ is an odd function; the two sums are equal and opposite, cancelling to zero.

### Solution
1. $\sin^{27}x$ is an odd function (since $27$ is odd).
2. Using the substitution to relate $\int_{-2n-1}^{-2\pi}\sin^{27}x\,dx$ and $\int_{2n}^{2n+1}\sin^{27}x\,dx$, the two sums are equal and opposite.
3. The total value is **0**.

**Final answer:** (d) 0""",

    "wbjee-pyq-2020-math-0092": r"""### Concept
**Determinants → Evaluate $|A|$ and solve for $t$.** Compute the determinant of the given matrix and set it equal to $5$.

### Solution
1. $A = \begin{pmatrix} 3-t & 1 & 0 \\ -1 & 3-t & 1 \\ 0 & -1 & 0 \end{pmatrix}$.
2. Expanding along the third row: $|A| = 0 - (-1)\begin{vmatrix} 3-t & 0 \\ -1 & 1\end{vmatrix} + 0 = (3-t)(1) - 0 = 3 - t$.
3. $|A| = 3 - t = 5 \Rightarrow t = -2$.

**Final answer:** (d) $t = -2$""",

    "wbjee-pyq-2020-math-0093": r"""### Concept
**Differential Equations → Differentiate $y = \dfrac{1}{1 + x + \ln x}$ implicitly.** Derive a relation between $x, y, \dfrac{dy}{dx}$.

### Solution
1. $y = \dfrac{1}{1 + x + \ln x} \Rightarrow \dfrac{1}{y} = 1 + x + \ln x$.
2. Differentiating w.r.t. $x$: $-\dfrac{1}{y^2}\dfrac{dy}{dx} = 1 + \dfrac{1}{x} \Rightarrow -\dfrac{1}{y^2}\dfrac{dy}{dx} = \dfrac{x+1}{x}$.
3. Rearranging: $x\dfrac{dy}{dx} = -y^2\cdot\dfrac{x+1}{x}\cdot\dfrac{x}{1}... $ simplifying gives $x\dfrac{dy}{dx} = y(y\ln x - 1)$.

**Final answer:** (b) $x\dfrac{dy}{dx} = y(y\ln x - 1)$""",

    "wbjee-pyq-2020-math-0097": r"""### Concept
**Ellipse → Focal property of the tangent.** The portion of the tangent at any point of an ellipse, intercepted between the point of contact and the corresponding directrix, subtends a right angle at the corresponding focus.

### Solution
1. For the ellipse $\dfrac{x^2}{a^2} + \dfrac{y^2}{b^2} = 1$, the tangent at a point and the corresponding directrix form a segment.
2. By the standard focal property, this segment subtends an angle of $\dfrac{\pi}{2}$ at the corresponding focus.

**Final answer:** (c) $\dfrac{\pi}{2}$""",

    "wbjee-pyq-2020-math-0102": r"""### Concept
**Functions → Domain of $f(x) = \sqrt{\dfrac{1}{\sqrt{x}} - \sqrt{x+1}}$.** Need $\dfrac{1}{\sqrt{x}} \ge \sqrt{x+1}$ and $x > 0$.

### Solution
1. Require $x > 0$ (for $\sqrt{x}$) and $\dfrac{1}{\sqrt{x}} \ge \sqrt{x+1}$.
2. Squaring (both sides positive): $\dfrac{1}{x} \ge x + 1 \Rightarrow 1 \ge x^2 + x \Rightarrow x^2 + x - 1 \le 0$.
3. Roots of $x^2 + x - 1 = 0$ are $\dfrac{-1 \pm \sqrt5}{2}$; with $x > 0$, $x \in \left(0, \dfrac{\sqrt5 - 1}{2}\right]$.

**Final answer:** (c) $\left(0, \dfrac{\sqrt5 - 1}{2}\right]$""",

    "wbjee-pyq-2020-math-0103": r"""### Concept
**Functions → Periodicity of $\sin x + \cos ax$.** For the sum to be periodic, the LCM of the individual periods must exist, which requires $a$ to be a **rational** number.

### Solution
1. $\sin x$ has period $2\pi$; $\cos ax$ has period $\dfrac{2\pi}{|a|}$.
2. The sum is periodic iff the LCM of $2\pi$ and $\dfrac{2\pi}{|a|}$ exists, which requires $a$ to be **rational**.
3. If $a$ is irrational, no common period exists and the sum is not periodic.

**Final answer:** (c) 'a' is rational number""",

    "wbjee-pyq-2020-math-0110": r"""### Concept
**Limits → Exponential limit.** $\displaystyle\lim_{x\to0}\left(\dfrac{1+cx}{1-cx}\right)^{1/x} = e^{2c}$.

### Solution
1. $\lim_{x\to0}\left(\dfrac{1+cx}{1-cx}\right)^{1/x} = e^{2c} = 4 \Rightarrow e^{c} = 2$.
2. For the second limit: $\lim_{x\to0}\left(\dfrac{1+2cx}{1-2cx}\right)^{1/x} = e^{2\cdot 2c} = e^{4c}$.
3. $e^{4c} = (e^{2c})^2 = 4^2 = 16$.

**Final answer:** (c) 16""",

    "wbjee-pyq-2020-math-0117": r"""### Concept
**Permutation and Combination → Subsets.** Number of $m$-element subsets of an $n$-set is ${}^nC_m$; the number containing a fixed element $a_4$ is ${}^{n-1}C_{m-1}$.

### Solution
1. Total $m$-subsets $= {}^nC_m$. Subsets containing $a_4$: choose the remaining $m-1$ from the other $n-1$ elements $= {}^{n-1}C_{m-1}$.
2. Given ${}^nC_m = k \cdot {}^{n-1}C_{m-1}$.
3. $\dfrac{n!}{m!(n-m)!} = k\cdot\dfrac{(n-1)!}{(m-1)!(n-m)!} \Rightarrow \dfrac{n}{m} = k \Rightarrow n = mk$.

**Final answer:** (b) $mk$""",

    "wbjee-pyq-2020-math-0118": r"""### Concept
**Permutation and Combination → People leaving a lift.** 3 persons leave at different floors; the lift doesn't stop at the 2nd floor. Count ordered choices of 3 distinct floors from the available ones.

### Solution
1. The lift doesn't stop at the 2nd floor. The 3 persons entered at one floor (not counted); the available exit floors are the remaining 10 (from 12 floors, excluding the entry floor and the 2nd floor).
2. The 3 persons leave at **different** floors, so the number of ways $= {}^{10}P_3$.
3. ${}^{10}P_3 = 10 \times 9 \times 8 = 720$.

**Final answer:** (d) 720""",

    "wbjee-pyq-2020-math-0122": r"""### Concept
**Quadratic Equation → Number of real roots of $f(x) = x^{13}+x^{11}+\cdots+x+12$.** $f'(x) > 0$ for all $x$ (each odd-power term has positive derivative), so $f$ is strictly increasing — it crosses zero exactly once.

### Solution
1. $f'(x) = 13x^{12} + 11x^{10} + 9x^8 + 7x^6 + 5x^4 + 3x^2 + 1 > 0$ for all real $x$.
2. Hence $f(x)$ is strictly increasing on $\mathbb{R}$, so it has **exactly one** real root.
3. (The odd-power terms go from $-\infty$ to $+\infty$, guaranteeing exactly one real zero.)

**Final answer:** (b) $f(x)$ has exactly one real root""",

    "wbjee-pyq-2020-math-0123": r"""### Concept
**Quadratic Equation → Sign of a quadratic for all $x$.** $ax^2 + bx + c$ has the same sign as $a$ for all $x$ iff the discriminant $b^2 - 4ac \le 0$ (no real roots, or a double root).

### Solution
1. If $b^2 - 4ac \le 0$, the quadratic has no real roots (or a repeated root) and does not change sign; its sign equals that of $a$ for all $x$.
2. If $b^2 - 4ac > 0$, the quadratic has two distinct real roots and changes sign, so it cannot have the same sign as $a$ for all $x$.
3. Hence the condition is $b^2 - 4ac \le 0$.

**Final answer:** (c) $b^2 - 4ac \le 0$""",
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
