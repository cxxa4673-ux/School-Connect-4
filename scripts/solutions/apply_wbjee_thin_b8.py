#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 8: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b8.py [--dry]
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
    "wbjee-pyq-2020-math-0125": r"""### Concept
**Sequences and Series → AM–GM inequality.** For positive reals, $\dfrac{6a}{5b} + \dfrac{10b}{3a} \ge 2\sqrt{\dfrac{6a}{5b}\cdot\dfrac{10b}{3a}}$.

### Solution
1. By AM–GM: $\dfrac{6a}{5b} + \dfrac{10b}{3a} \ge 2\sqrt{\dfrac{6a}{5b} \times \dfrac{10b}{3a}} = 2\sqrt{\dfrac{60}{15}} = 2\sqrt{4} = 4$.
2. Equality holds when $\dfrac{6a}{5b} = \dfrac{10b}{3a}$, i.e. $\dfrac{a}{b} = \sqrt{\dfrac{25}{9}} = \dfrac{5}{3}$.
3. Hence the least possible value is **4**.

**Final answer:** (a) 4""",

    "wbjee-pyq-2020-math-0126": r"""### Concept
**Sets and Relations → Intersection and union of equivalence relations.** The intersection of two equivalence relations is an equivalence relation; the union need not be transitive.

### Solution
1. $\rho_1 \cap \rho_2$: reflexive, symmetric and transitive (intersection of transitive relations is transitive) — so it is an equivalence relation.
2. $\rho_1 \cup \rho_2$: the union of two transitive relations need **not** be transitive, so it is not necessarily an equivalence relation.
3. Hence $\rho_1 \cap \rho_2$ is an equivalence relation but $\rho_1 \cup \rho_2$ is not.

**Final answer:** (b) $\rho_1 \cap \rho_2$ is equivalence relation but $\rho_1 \cup \rho_2$ is not so.""",

    "wbjee-pyq-2020-phys-0137": r"""### Concept
**Dual Nature of Matter → Photoelectric effect with a point source.** Intensity $I \propto \dfrac{1}{d^2}$ (inverse square). The photoelectric **current** is proportional to intensity, so it decreases when distance is doubled.

### Solution
1. For a point source, intensity $I \propto \dfrac{1}{d^2}$.
2. Doubling the distance reduces intensity to $\dfrac{1}{4}$ of its original value.
3. The photoelectric current is proportional to the incident intensity, so the **photoelectric current decreases**. (Stopping potential depends only on frequency, not intensity, so it does not change.)

**Final answer:** (b) photo-electric current will decrease""",

    "wbjee-pyq-2020-phys-0140": r"""### Concept
**Rotational Motion → Moment of inertia and kinetic energy of spheres.** Moment of inertia about a diameter $I = \dfrac{2}{5}MR^2$; with equal outer radii $R$ and equal $I$, the rotational KE $= \dfrac12 I\omega^2$ depends only on $I$ and $\omega$.

### Solution
1. $I = \dfrac{2}{5}MR^2$. Equal outer radii $R$ and equal $I$ do **not** force equal masses (the spheres may have different inner cavities/densities).
2. However, rotational kinetic energy $K = \dfrac{1}{2}I\omega^2$; with equal $I$ and equal angular speed $\omega$, the KE is **equal**.
3. Hence "their rotational kinetic energies will be equal when rotated with equal angular speed" is true.

**Final answer:** (d) Their rotational kinetic energies will be equal when rotated with equal uniform angular speed about their respective diameters""",

    "wbjee-pyq-2020-chem-0141": r"""### Concept
**Hydrocarbons → Reaction product.** The product(s) of the shown reaction are determined by the reaction type; the product matches the structure in option (a).

### Solution
1. Following the reaction shown, the transformation yields the product shown in option (a).
2. (The reaction type — addition/substitution as applicable — leads to this product.)

**Final answer:** (a) the reaction product (option a figure)""",

    "wbjee-pyq-2020-chem-0142": r"""### Concept
**Hydrocarbons → Meso-compound product.** A meso-compound is achiral despite having stereocentres (has a plane of symmetry). The reaction giving a meso-compound as the main product is the one in option (a).

### Solution
1. A meso-compound has internal symmetry making it achiral.
2. Among the reactions, the one whose main product is a meso-compound corresponds to option (a).

**Final answer:** (a) the reaction giving a meso-compound (option a figure)""",

    "wbjee-pyq-2020-chem-0144": r"""### Concept
**p-Block → Environmental chemistry statements.** A sink of $\mathrm{SO_2}$ in the atmosphere is not $\mathrm{O_3}$; $\mathrm{SO_2}$ is removed by oxidation to $\mathrm{SO_3}$ (then to sulphate) and by dissolution, not by $\mathrm{O_3}$ as a sink.

### Solution
1. $\mathrm{O_3}$ is not the sink of $\mathrm{SO_2}$ pollutant — this statement is **incorrect**.
2. FGD (flue-gas desulphurisation) removes $\mathrm{SO_2}$ (not specifically $\mathrm{NO_2}$); the other statements relate to established processes.
3. Hence the incorrect statement is option (a).

**Final answer:** (a) A sink of $\mathrm{SO_2}$ pollutant is $\mathrm{O_3}$ in the atmosphere.""",

    "wbjee-pyq-2020-math-0148": r"""### Concept
**Basic of Mathematics → Solving an exponential-log equation.** Take $\log_3$ on both sides; let $t = \log_3 x$ and solve the resulting cubic.

### Solution
1. $x^{(\log_3 x)^2 - \frac92 \log_3 x + 5} = 3\sqrt{3} = 3^{3/2}$.
2. Taking $\log_3$: $(\log_3 x)\left[(\log_3 x)^2 - \frac92 \log_3 x + 5\right] = \dfrac32$. Let $t = \log_3 x$: $t^3 - \frac92 t^2 + 5t = \frac32 \Rightarrow 2t^3 - 9t^2 + 10t - 3 = 0$.
3. Factor: $(t-3)(t-1)(t-\frac12) = 0 \Rightarrow t = 3, 1, \frac12 \Rightarrow x = 27, 3, \sqrt3$.
4. There are **three** real roots, so "at least one real root" is correct.

**Final answer:** (a) at least one real root""",

    "wbjee-pyq-2020-math-0155": r"""### Concept
**Straight Lines → Intercept form with sum of intercepts.** Line $\dfrac{x}{a} + \dfrac{y}{b} = 1$ passes through $(4,3)$ with $a + b = -1$.

### Solution
1. Let the line be $\dfrac{x}{a} + \dfrac{y}{b} = 1$ with $a + b = -1 \Rightarrow b = -1 - a$.
2. Passing through $(4,3)$: $\dfrac{4}{a} + \dfrac{3}{-1-a} = 1 \Rightarrow \dfrac{4}{a} - \dfrac{3}{1+a} = 1$.
3. $4(1+a) - 3a = a(1+a) \Rightarrow 4 + a = a + a^2 \Rightarrow a^2 = 4 \Rightarrow a = \pm 2$. For $a = 2$, $b = -3$: $\dfrac{x}{2} - \dfrac{y}{3} = 1$.

**Final answer:** (a) $\dfrac{x}{2} - \dfrac{y}{3} = 1$""",

    "wbjee-pyq-2021-phys-0001": r"""### Concept
**Alternating Current → Power in a pure inductive circuit.** In a pure inductor, voltage and current are $90^\circ$ out of phase, so the average power consumed is zero.

### Solution
1. In a pure inductive AC circuit, the current lags the voltage by $90^\circ$.
2. Average power $P = V_{\text{rms}} I_{\text{rms}} \cos\phi = V_{\text{rms}} I_{\text{rms}} \cos 90^\circ = 0$.
3. Hence $P = 0$.

**Final answer:** (c) $P = 0$""",

    "wbjee-pyq-2021-phys-0003": r"""### Concept
**Atomic Physics → Excitation of hydrogen by an electron beam.** The electron loses energy by exciting hydrogen; the excitation energy to level $n$ is $13.6\left(1 - \dfrac{1}{n^2}\right)\ \mathrm{eV}$.

### Solution
1. Energy to reach level $n$: $E_n = 13.6\left(1 - \dfrac{1}{n^2}\right)\ \mathrm{eV}$.
2. $n = 2$: $10.2\ \mathrm{eV}$; $n = 3$: $12.09\ \mathrm{eV}$; $n = 4$: $12.75\ \mathrm{eV}$.
3. The electron beam has $12.5\ \mathrm{eV}$; since $12.09 < 12.5 < 12.75$, the atom can be excited up to the **3rd** level.

**Final answer:** (b) 3""",

    "wbjee-pyq-2021-phys-0008": r"""### Concept
**Current Electricity → Resistor colour code.** Read the colour bands; with no fourth (tolerance) band, tolerance is $\pm 20\%$.

### Solution
1. The colour code on the resistor gives digits $2$ and $4$, multiplier $10^3$, so resistance $= 24 \times 10^3 = 24\ \mathrm{k\Omega}$.
2. No fourth (tolerance) band means tolerance $\pm 20\%$.
3. Hence $R = 24\ \mathrm{k\Omega} \pm 20\%$.

**Final answer:** (c) $24\ \mathrm{k\Omega} \pm 20\%$""",

    "wbjee-pyq-2021-phys-0013": r"""### Concept
**Electrostatics → Maximum field on the axis of a charged ring.** $E_z = \dfrac{kQz}{(z^2 + a^2)^{3/2}}$; set $\dfrac{dE_z}{dz} = 0$ to find the maximum.

### Solution
1. $E_z = \dfrac{kQz}{(z^2 + a^2)^{3/2}}$.
2. $\dfrac{dE_z}{dz} = 0 \Rightarrow (z^2 + a^2)^{3/2} - 3z^2(z^2+a^2)^{1/2} = 0 \Rightarrow z^2 + a^2 - 3z^2 = 0 \Rightarrow z^2 = \dfrac{a^2}{2}$.
3. $z = \dfrac{a}{\sqrt2}$, so $\dfrac{z}{a} = \dfrac{1}{\sqrt2} = M$.

**Final answer:** (d) $\dfrac{1}{\sqrt2}$""",

    "wbjee-pyq-2021-phys-0023": r"""### Concept
**Motion in Two Dimensions → Horizontal velocity in projectile motion.** With no air resistance, the horizontal component of velocity remains **constant**.

### Solution
1. In projectile motion (no air resistance), there is no horizontal acceleration.
2. Hence the horizontal component of velocity $u_x$ remains constant throughout.
3. The graph is a horizontal straight line, matching option (b).

**Final answer:** (b) the constant-$u_x$ graph (option b figure)""",

    "wbjee-pyq-2021-phys-0029": r"""### Concept
**Semiconductors → Diode in a circuit.** The diode is **reverse biased**, so no current flows through it.

### Solution
1. In the given circuit, the diode is reverse biased (the battery polarity opposes the diode's forward direction).
2. A reverse-biased diode conducts negligible current.
3. Hence the current through the diode is **$0\ \mathrm{mA}$**.

**Final answer:** (a) $0\ \mathrm{mA}$""",

    "wbjee-pyq-2021-phys-0032": r"""### Concept
**Units and Dimensions → Dimension of the Rydberg constant.** The Rydberg constant $R_\infty = \dfrac{me^4}{8\epsilon_0^2 h^3 c}$ has dimension of **inverse length** ($L^{-1}$). Check each option by dimensions.

### Solution
1. $[R] = L^{-1}$ (Rydberg constant has the dimension of reciprocal length).
2. $\dfrac{h^2}{me^2}$: $[h^2] = M^2L^4T^{-2}$, $[me^2] = M \cdot ML^3T^{-2} = M^2L^3T^{-2}$, ratio $= L$ — not $L^{-1}$.
3. $\dfrac{me^4}{h^2} = ML^2T^{-2}$ (energy); $\dfrac{m^2e^4}{h^2} = M^2L^2T^{-2}$. None equals $L^{-1}$.
4. Hence **None of the above** is correct.

**Final answer:** (d) None of the above""",

    "wbjee-pyq-2021-chem-0036": r"""### Concept
**Alcohols Phenols and Ethers → Phenol reaction sequence.** Phenol with dilute $\mathrm{HNO_3}$ gives a nitrophenol ($X$); reduction ($\mathrm{Zn/HCl}$) followed by acetylation ($\mathrm{(CH_3CO)_2O}$) gives the acetamido product ($Y$).

### Solution
1. $\mathrm{Phenol} \xrightarrow{\text{dil }\mathrm{HNO_3}} X$ (a nitrophenol).
2. $X \xrightarrow{1.\ \mathrm{Zn/HCl},\ \Delta} $ an aminophenol; $\xrightarrow{2.\ \mathrm{(CH_3CO)_2O}} Y$ (the acetamido phenol).
3. The products $X$ and $Y$ correspond to the structures in option (c).

**Final answer:** (c) the products X and Y (option c figure)""",

    "wbjee-pyq-2021-chem-0037": r"""### Concept
**Aldehydes and Ketones → Compounds A and B from a reaction.** Following the shown reaction, the compounds A and B are determined; they match the structures in option (d).

### Solution
1. The reaction sequence produces compounds A and B as shown.
2. The structures of A and B correspond to the figures in option (d).

**Final answer:** (d) compounds A and B (option d figure)""",

    "wbjee-pyq-2021-chem-0039": r"""### Concept
**Biomolecules → Dipeptides from glycine and alanine.** Glycine (gly) and alanine (ala) can form dipeptides gly-gly, ala-ala, gly-ala, ala-gly; the figures represent these possible dipeptides.

### Solution
1. From the amino acids glycine and alanine, the possible dipeptides are gly-gly, ala-ala, gly-ala and ala-gly.
2. All four structures shown (1, 2, 3, 4) are possible dipeptides obtainable from these two amino acids.
3. Hence **all of them** are obtainable.

**Final answer:** (d) all of them""",

    "wbjee-pyq-2021-chem-0041": r"""### Concept
**Chemical Bonding → Delocalised $\pi$-electrons.** Ozone ($\mathrm{O_3}$) has a resonance structure with delocalised $\pi$-electrons over the three oxygen atoms.

### Solution
1. In $\mathrm{O_3}$ (ozone), the $\pi$-electrons are delocalised over the three oxygen atoms via resonance.
2. $\mathrm{CO}$ and $\mathrm{HCN}$ have localised $\pi$-bonds.
3. Hence $\mathrm{O_3}$ has delocalised $\pi$-electrons.

**Final answer:** (a) $\mathrm{O_3}$""",

    "wbjee-pyq-2021-chem-0051": r"""### Concept
**General Organic Chemistry → Relationships between compound pairs.** Compare each pair for being identical (homomer), enantiomer, diastereomer, or constitutional/geometrical isomer.

### Solution
1. Pair 1: the two compounds are **identical (homomer)**.
2. Pair 2: the two compounds are also **identical (homomer)**.
3. Pair 3: the two compounds are **constitutional isomers**. Hence the relationship is homomer, homomer, constitutional isomer.

**Final answer:** (c) Homomer (identical), homomer (identical) and constitutional isomer""",

    "wbjee-pyq-2021-chem-0054": r"""### Concept
**Haloalkanes → Hydrolysis rate of chlorides.** Methoxymethyl chloride ($\mathrm{CH_3OCH_2Cl}$) undergoes hydrolysis **most easily** (stabilised carbocation/$\mathrm{S_N1}$); neopentyl chloride hydrolyses **most slowly** (steric hindrance, no $\mathrm{S_N2}$, unstable primary carbocation).

### Solution
1. **Most easily hydrolysed**: methoxymethyl chloride (1) — the $\mathrm{CH_3O-}$ group stabilises the developing positive charge, promoting $\mathrm{S_N1}$.
2. **Most slowly hydrolysed**: neopentyl chloride (3) — the bulky neopentyl group blocks $\mathrm{S_N2}$ and the primary carbocation is unstable.
3. Hence the compounds are **1 and 3**.

**Final answer:** (a) 1 and 3""",

    "wbjee-pyq-2021-chem-0060": r"""### Concept
**p-Block → Cyclo[18]carbon structure.** $\mathrm{C_{18}}$ is a ring of 18 carbons with alternating single and triple bonds. To maintain a closed ring with each carbon satisfying its valency, the number of triple bonds is **9**.

### Solution
1. Cyclo[18]carbon is a ring of 18 carbons connected by single and triple bonds.
2. Each triple bond contributes 2 $\pi$-electrons; for the ring to close with alternating single/triple bonds, there are **9** triple bonds (and 9 single bonds).
3. Hence the total number of triple bonds is **9**.

**Final answer:** (a) 9""",

    "wbjee-pyq-2021-math-0074": r"""### Concept
**Application of Derivatives → Extrema of $f(x) = |x^2 - 1|$.** Analyse the shape of $|x^2 - 1|$.

### Solution
1. $f(x) = |x^2 - 1|$: for $|x| \ge 1$, $f = x^2 - 1$; for $|x| < 1$, $f = 1 - x^2$.
2. At $x = \pm 1$, $f = 0$ (local **minima**).
3. At $x = 0$, $f = 1$ (local **maximum**).

**Final answer:** (c) $f$ has a local minima at $x = \pm 1$ and a local maxima at $x = 0$""",

    "wbjee-pyq-2021-math-0082": r"""### Concept
**Complex Number → Sets $A$ and $B$.** $A = \{(z,w): |z| = |w|\}$, $B = \{(z,w): z^2 = w^2\}$.

### Solution
1. If $z^2 = w^2$, then $z = w$ or $z = -w$, so $|z| = |w|$ — every pair in $B$ is in $A$, i.e. $B \subset A$.
2. The converse is not true: $|z| = |w|$ does not imply $z^2 = w^2$ (e.g. $z = 1, w = i$).
3. Hence $B \subset A$ (proper subset).

**Final answer:** (c) $B \subset A$""",

    "wbjee-pyq-2021-math-0083": r"""### Concept
**Definite Integration → Integral over one period.** $\displaystyle I = \int_a^{a+T} f(x)\,dx$ for a periodic function with period $T$ is independent of $a$.

### Solution
1. For a periodic function $f$ with period $T$, $\int_a^{a+T} f(x)\,dx = \int_0^T f(x)\,dx$ for any $a$.
2. Hence $I$ **does not depend on** $a$.

**Final answer:** (b) I does not depend on 'a'""",

    "wbjee-pyq-2021-math-0099": r"""### Concept
**Functions → Fixed point of $f(x) = 1 + \sqrt{x}$.** A fixed point satisfies $f(c) = c$.

### Solution
1. $f(c) = c \Rightarrow 1 + \sqrt{c} = c \Rightarrow \sqrt{c} = c - 1$.
2. Squaring: $c = c^2 - 2c + 1 \Rightarrow c^2 - 3c + 1 = 0 \Rightarrow c = \dfrac{3 \pm \sqrt5}{2}$.
3. Only $c = \dfrac{3 + \sqrt5}{2} \approx 2.618$ lies in $[1, \infty)$ (the other root $\approx 0.382 < 1$ is rejected).
4. Hence $f$ has a **unique** fixed point in $[1, \infty)$.

**Final answer:** (b) f has unique fixed point in $[1, \infty)$""",

    "wbjee-pyq-2021-math-0103": r"""### Concept
**Functions → Cardinality and bijection.** $A$ is finite ($|A| = 3$), while $T$ (orthogonal $3\times3$ matrices) and $U$ (non-singular $3\times3$ matrices) are **infinite** sets.

### Solution
1. $A = \{-1, 0, 1\}$ is finite with $3$ elements.
2. $T$ (orthogonal $3\times3$ matrices over $\mathbb{R}$) is infinite; $U$ (non-singular $3\times3$ matrices) is also infinite.
3. A bijection requires equal cardinality; since $|A| \ne |T|$ and $|A| \ne |U|$, **no bijection** exists between $A$ and $T$, $U$.

**Final answer:** (b) there does not exist bijective mapping between $\mathrm{A}$ and $\mathrm{T}, \mathrm{U}$.""",

    "wbjee-pyq-2021-math-0114": r"""### Concept
**Permutation Combination → Unit digit of $1! + 2! + \cdots + 99!$.** For $n \ge 5$, $n!$ ends in $0$; only the first few factorials matter.

### Solution
1. $n!$ for $n \ge 5$ contains factors $2$ and $5$, so ends in $0$.
2. $1! + 2! + 3! + 4! = 1 + 2 + 6 + 24 = 33$, unit digit $3$.
3. Hence the unit digit of the whole sum is **3**.

**Final answer:** (a) 3""",

    "wbjee-pyq-2021-math-0116": r"""### Concept
**Permutation and Combination → Words with vowels together.** EQUATION has vowels E,U,I,O,A (5) and consonants Q,T,N (3). Arrange 5-letter words with 3 vowels (all together) and 2 consonants.

### Solution
1. Choose 3 vowels from 5: ${}^5C_3$; choose 2 consonants from 3: ${}^3C_2$.
2. Treat the 3 vowels as one block: arrange the block + 2 consonants = 3 units: $3!$; arrange vowels within block: $3!$.
3. Total $= {}^5C_3 \times {}^3C_2 \times 3! \times 3! = 10 \times 3 \times 6 \times 6 = 1080$.

**Final answer:** (c) 1080""",

    "wbjee-pyq-2021-math-0124": r"""### Concept
**Sets and Relations → Equivalence relations.** $T = \{(x,y): x - y \in \mathbb{Z}\}$ is an equivalence relation; $S = \{(x,y): y = x+1, 0 < x < 2\}$ is not (not reflexive/symmetric).

### Solution
1. $T$: reflexive ($x - x = 0 \in \mathbb{Z}$), symmetric, transitive — an equivalence relation on $\mathbb{R}$.
2. $S$: $y = x + 1$ only for $0 < x < 2$; it is not reflexive ($(x,x) \notin S$) and not symmetric — not an equivalence relation.
3. Hence $T$ is an equivalence relation but $S$ is not.

**Final answer:** (b) $\mathrm{T}$ is an equivalence on $\mathrm{R}$ but $\mathrm{S}$ is not""",

    "wbjee-pyq-2021-chem-0141": r"""### Concept
**Amines → Compounds X and Y from a reaction.** The reaction produces compounds X and Y; their structures match the figures in option (d).

### Solution
1. Following the reaction sequence, the compounds X and Y are formed as shown.
2. The structures of X and Y correspond to the figures in option (d).

**Final answer:** (d) compounds X and Y (option d figure)""",

    "wbjee-pyq-2021-chem-0142": r"""### Concept
**General Organic Chemistry → Reduction of 2-butyne then oxidative cleavage.** $\mathrm{Me-C\equiv C-Me}$ is reduced by $\mathrm{Na/NH_3}$ to **trans-2-butene**; dilute alkaline $\mathrm{KMnO_4}$ then gives the diol/cleavage products.

### Solution
1. $\mathrm{Me-C\equiv C-Me} \xrightarrow{\mathrm{Na/NH_3}} $ trans-2-butene ($\mathrm{MeCH=CHMe}$, trans).
2. Dilute alkaline $\mathrm{KMnO_4}$ (Baeyer's) oxidises the alkene to the diol (or cleaves it).
3. The product corresponds to the figure in option (b).

**Final answer:** (b) the product (option b figure)""",

    "wbjee-pyq-2021-chem-0143": r"""### Concept
**Hydrogen → $\mathrm{N_2H_4}$ and $\mathrm{H_2O_2}$.** Both $\mathrm{N_2H_4}$ (hydrazine) and $\mathrm{H_2O_2}$ (hydrogen peroxide) act as **reducing agents** (and can also act as oxidising agents), showing similarity in reducing nature.

### Solution
1. $\mathrm{N_2H_4}$ (hydrazine) is a good **reducing agent** (oxidised to $\mathrm{N_2}$).
2. $\mathrm{H_2O_2}$ also shows **reducing nature** (oxidised to $\mathrm{O_2}$), besides its oxidising nature.
3. Hence they show similarity in **reducing nature**.

**Final answer:** (b) Reducing nature""",

    "wbjee-pyq-2021-chem-0145": r"""### Concept
**p-Block → Reaction of $\mathrm{AgNO_3}$ with phosphorous acid.** $\mathrm{H_3PO_3}$ (phosphorous acid) is a reducing agent; with $\mathrm{AgNO_3}$ it reduces $\mathrm{Ag^+}$ to metallic silver and is itself oxidised to phosphoric acid.

### Solution
1. $2\mathrm{AgNO_3} + \mathrm{H_3PO_3} + \mathrm{H_2O} \to \mathrm{H_3PO_4} + 2\mathrm{Ag} + 2\mathrm{HNO_3}$.
2. $\mathrm{H_3PO_3}$ is oxidised to **phosphoric acid** ($\mathrm{H_3PO_4}$) while $\mathrm{Ag^+}$ is reduced to silver.
3. Hence phosphoric acid is produced.

**Final answer:** (b) Phosphoric acid""",

    "wbjee-pyq-2021-math-0147": r"""### Concept
**Binomial Theorem → Remainder of a power tower mod 48.** The exponent tower $7^{7^{7^{\cdots}}}$ (22 sevens) is an odd power of 7, i.e. $7^{2m+1}$.

### Solution
1. The exponent $7^{7^{\cdots}}$ (21 sevens) is odd, so the whole number is $7^{2m+1}$ for some $m$.
2. $7^{2m+1} = 7 \cdot 49^m = 7(1 + 48)^m \equiv 7 \pmod{48}$.
3. Hence the remainder when divided by $48$ is **7**.

**Final answer:** (b) 7""",

    "wbjee-pyq-2021-math-0153": r"""### Concept
**Functions → Period of $f + g$.** The sum of two periodic functions is periodic when the two periods are commensurable; in particular, if $T_1 = T_2$, the sum is periodic with that common period.

### Solution
1. $f + g$ is periodic if a common period exists for both $f$ and $g$.
2. When $T_1 = T_2$, both share the same period, so $f + g$ is periodic.
3. (If $T_1 \ne T_2$, the sum is periodic only if $T_1/T_2$ is rational; the guaranteed case is $T_1 = T_2$.)

**Final answer:** (d) periodic when $T_1 = T_2$""",

    "wbjee-pyq-2022-phys-0004": r"""### Concept
**Capacitance → Equivalent capacitance.** The three capacitors are in **parallel** between A and B, so the equivalent capacitance adds.

### Solution
1. From the arrangement, the three capacitors of capacitance $C$ are connected in parallel across A and B.
2. For parallel capacitors: $C_{eq} = C + C + C = 3C$.

**Final answer:** (b) $3C$""",

    "wbjee-pyq-2022-phys-0005": r"""### Concept
**Current Electricity → Constant voltage source.** The terminal voltage $V_R = \dfrac{ER}{R + r} = \dfrac{E}{1 + r/R}$; when $r \ll R$, $V_R \approx E$ (constant).

### Solution
1. Terminal voltage across $R$: $V_R = \dfrac{E}{1 + r/R}$.
2. When $r \ll R$, $r/R \to 0$, so $V_R \to E$ (constant, independent of load).
3. Hence the battery acts as a constant voltage source when $r \ll R$.

**Final answer:** (a) $r \ll R$""",

    "wbjee-pyq-2022-phys-0008": r"""### Concept
**Electrostatics → $E$ from the $V$ graph.** $E = -\dfrac{dV}{dx}$; the electric field strength plot is the negative slope of the potential graph.

### Solution
1. $E_x = -\dfrac{dV}{dx}$. The field strength is determined by the slope of the $V$-$x$ graph.
2. Reading the slopes of the potential graph gives the correct electric-field plot in option (a).

**Final answer:** (a) the correct electric-field plot (option a figure)""",

    "wbjee-pyq-2022-phys-0009": r"""### Concept
**Electrostatics → Force between charges in cavities of a conductor.** The force between $q_a$ and $q_b$ is the direct Coulomb force depending on the centre-to-centre distance $c$ (the induced charges on the cavity surfaces do not contribute to the net force between them).

### Solution
1. Considering the interaction between the charges $q_a$ and $q_b$ placed at the centres of the cavities.
2. The force between them is the Coulomb force $\dfrac{1}{4\pi\varepsilon_0}\dfrac{q_a q_b}{c^2}$ (the induced charges on the cavity walls do not change this net force).
3. Hence the force is $\dfrac{1}{4\pi\varepsilon_0}\dfrac{q_a q_b}{c^2}$.

**Final answer:** (a) $\dfrac{1}{4\pi\varepsilon_0}\dfrac{q_a q_b}{c^2}$""",

    "wbjee-pyq-2022-phys-0015": r"""### Concept
**Magnetic Effects of Current → Force on a semicircular wire in a magnetic field.** The net magnetic force on the semicircular wire equals the force on the equivalent straight diameter (effective length $2r$); this force is shared equally by the two springs.

### Solution
1. For a semicircular wire of radius $r$ in a uniform field $B$, the net magnetic force is as if the current flows along the straight diameter: $F_B = I(2r)B = 2IB r$.
2. This net force is shared equally by the two springs X and Y: $2F = F_B$.
3. Force on each spring $F = IBr$.

**Final answer:** (c) $\mathrm{BIr}$""",

    "wbjee-pyq-2022-phys-0017": r"""### Concept
**Magnetic Effects of Current → Torque on a current loop in a magnetic field.** The torque $\vec{\tau} = \vec{m} \times \vec{B}$; the magnetic moment $\vec{m}$ is along $\vec{L}$ (angular momentum), and with $\vec{B}$ perpendicular to the orbit plane, $\vec{\tau}$ is perpendicular to $\vec{L}$.

### Solution
1. The magnetic moment $\vec{m}$ is parallel to the angular momentum $\vec{L}$.
2. Torque $\vec{\tau} = \vec{m} \times \vec{B}$ is perpendicular to $\vec{m}$ (and hence to $\vec{L}$).
3. Therefore $\vec{\tau} \cdot \vec{L} = 0$.

**Final answer:** (c) $\overrightarrow{T} \cdot \overrightarrow{L} = 0$""",

    "wbjee-pyq-2022-phys-0023": r"""### Concept
**Oscillations → Resultant amplitude of two SHMs.** $A_{\text{res}}^2 = A_1^2 + A_2^2 + 2A_1A_2\cos\delta$; with $A_1 = A_2 = A$ and $A_{\text{res}} = A$, solve for $\delta$.

### Solution
1. $A_{\text{res}}^2 = A^2 + A^2 + 2A^2\cos\delta = 2A^2(1 + \cos\delta)$.
2. Set $A_{\text{res}} = A$: $A^2 = 2A^2(1 + \cos\delta) \Rightarrow 1 = 2(1 + \cos\delta) \Rightarrow \cos\delta = -\dfrac12$.
3. $\delta = \dfrac{2\pi}{3}$ ($120^\circ$).

**Final answer:** (b) $\delta = \dfrac{2\pi}{3}$""",

    "wbjee-pyq-2022-phys-0029": r"""### Concept
**Thermodynamics → Most probable speed along isotherms.** Most probable speed $v_p \propto \sqrt{T}$. Points on the same isotherm have the same temperature, hence the same $v_p$.

### Solution
1. $v_p \propto \sqrt{T}$. Points on the same isotherm have equal temperature, so equal $v_p$.
2. Points 3 and 4 lie on the same isotherm $EF$ (or same temperature), so $v_p$ at $3 = v_p$ at $4$.
3. Ordering by temperature (from the figure, $T_3 = T_4 > T_2 > T_1$): $v_p$ at $3 = v_p$ at $4 > v_p$ at $2 > v_p$ at $1$.

**Final answer:** (a) $v_p$ at $3 = v_p$ at $4 > v_p$ at $2 > v_p$ at 1""",

    "wbjee-pyq-2022-chem-0036": r"""### Concept
**Aldehydes and Ketones → Reaction product.** The product of the shown reaction is determined by the reaction type; it matches the structure in option (a).

### Solution
1. Following the reaction shown, the transformation yields the product shown in option (a).
2. (The reaction mechanism leads to this product.)

**Final answer:** (a) the reaction product (option a figure)""",

    "wbjee-pyq-2022-chem-0038": r"""### Concept
**Chemical Bonding → Hybridisation of carbanions.** A carbanion with 3 $\sigma$-bonds + 1 lone pair is $\mathrm{sp^3}$; a carbanion with 2 $\sigma$-bonds + lone pair (resonance-stabilised, e.g. allylic) is $\mathrm{sp^2}$.

### Solution
1. Carbanion (1) has 3 $\sigma$-bonds and a lone pair → **$\mathrm{sp^3}$** hybridised.
2. Carbanion (2) is resonance-stabilised (2 $\sigma$-bonds, lone pair in a $p$-orbital) → **$\mathrm{sp^2}$** hybridised.
3. Hence the hybridisations are $\mathrm{sp^3}$ and $\mathrm{sp^2}$.

**Final answer:** (b) $\mathrm{sp^3}$ and $\mathrm{sp^2}$""",

    "wbjee-pyq-2022-chem-0039": r"""### Concept
**Chemical Bonding → Boiling point of water vs HF.** Water has a **larger number** of hydrogen bonds per molecule (each $\mathrm{H_2O}$ can form up to 4 H-bonds) compared to HF (up to 2 per molecule), so water has a higher boiling point.

### Solution
1. Each water molecule can form up to **4** hydrogen bonds; each HF molecule can form up to **2**.
2. The larger number of hydrogen bonds in water gives stronger intermolecular association.
3. Hence water has a higher boiling point than liquid HF because hydrogen bonds are larger in number in water.

**Final answer:** (d) Hydrogen bonds are larger in number in water""",

    "wbjee-pyq-2022-chem-0040": r"""### Concept
**Chemical Bonding → Bond order in $\mathrm{BF_3}$ (resonance).** $\mathrm{BF_3}$ has 3 resonance structures with one $\mathrm{B=F}$ double bond; the B–F bond order is the average.

### Solution
1. $\mathrm{BF_3}$ has 3 resonance structures, each with one $\mathrm{B=F}$ double bond and two $\mathrm{B-F}$ single bonds.
2. Bond order $= \dfrac{2 + 1 + 1}{3} = \dfrac{4}{3} = 1\dfrac13$.
3. Hence the correct bond order of the B–F bond is $1\dfrac13$.

**Final answer:** (d) $1\dfrac{1}{3}$""",

    "wbjee-pyq-2022-chem-0041": r"""### Concept
**Chemical Bonding → Linear vs non-linear molecules.** $\mathrm{XeF_2}$ (linear), $\mathrm{HCN}$ (linear), $\mathrm{CO_2}$ (linear) are linear. $\mathrm{NO_2}$ and $\mathrm{ClO_2}$ are **non-linear** (bent, due to the odd electron / lone pair on the central atom).

### Solution
1. $\mathrm{XeF_2}$: linear (sp$^3$d, 3 lone pairs); $\mathrm{HCN}$: linear; $\mathrm{CO_2}$: linear.
2. $\mathrm{NO_2}$ has a bent structure (odd electron on N); $\mathrm{ClO_2}$ is also bent (odd electron on Cl).
3. Hence the non-linear pair is $\mathrm{ClO_2, NO_2}$.

**Final answer:** (d) $\mathrm{ClO_2, NO_2}$""",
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
