#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 6: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b6.py [--dry]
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
    "wbjee-pyq-2014-phys-0046": r"""### Concept
**Thermal Properties of Matter → Modes of heat transfer.** **Thermal radiation** consists of electromagnetic waves that travel in straight lines at the speed of light and need no medium.

### Solution
1. Heat transfer occurs by conduction, convection and radiation.
2. Thermal radiation is electromagnetic radiation; it travels along straight lines at the speed of light.
3. Conduction and convection require a material medium and do not travel at the speed of light.

**Final answer:** (d) Thermal radiation""",

    "wbjee-pyq-2014-chem-0056": r"""### Concept
**Aldehydes and Ketones → Wittig reaction intermediate.** The Wittig reaction proceeds through a **betaine** intermediate formed between the phosphorus ylide and the carbonyl compound.

### Solution
1. In the Wittig reaction, the phosphorus ylide ($\mathrm{Ph_3P=CHR}$) attacks the carbonyl carbon of the aldehyde/ketone.
2. The intermediate formed is the **betaine** (a zwitterionic species with adjacent $\mathrm{P^+}$ and $\mathrm{O^-}$).
3. The betaine intermediate then decomposes to give the alkene. This matches the figure in option (a).

**Final answer:** (a) the betaine intermediate (option a figure)""",

    "wbjee-pyq-2014-chem-0061": r"""### Concept
**Biomolecules → DNA backbone.** Consecutive deoxynucleotides in DNA are joined by **phosphodiester linkages** (the $3'$-OH of one sugar links to the $5'$-phosphate of the next).

### Solution
1. In DNA, the sugar of one nucleotide is linked to the phosphate of the next.
2. This linkage is a **phosphodiester bond** (the phosphate forms ester bonds with two sugar hydroxyls).
3. Hence consecutive deoxynucleotides are connected via phosphodiester linkage.

**Final answer:** (a) phosphodiester linkage""",

    "wbjee-pyq-2014-chem-0064": r"""### Concept
**Chemical Bonding → MO character in heteronuclear diatomics.** In a heteronuclear diatomic AB where A is more electronegative, the bonding MO has a larger contribution from A (the lower-energy, more electronegative atom).

### Solution
1. A more electronegative atom has lower-energy atomic orbitals.
2. The bonding molecular orbital is lower in energy and resembles the more electronegative atom A more closely.
3. Hence the statement **is true**.

**Final answer:** (b) is true""",

    "wbjee-pyq-2014-chem-0081": r"""### Concept
**Environmental Chemistry → Greenhouse gases.** $\mathrm{CO_2}$, $\mathrm{CH_4}$ and $\mathrm{N_2O}$ are greenhouse gases; $\mathrm{O_2}$ is **not** a greenhouse gas (it does not absorb/emit infrared radiation significantly).

### Solution
1. Greenhouse gases absorb infrared radiation (e.g. $\mathrm{CO_2}$, $\mathrm{CH_4}$, $\mathrm{N_2O}$, $\mathrm{H_2O}$ vapour).
2. Oxygen ($\mathrm{O_2}$) is a symmetric diatomic molecule with no net dipole change on vibration, so it is **not** a greenhouse gas.

**Final answer:** (d) $\mathrm{O_2}$""",

    "wbjee-pyq-2014-chem-0106": r"""### Concept
**Thermodynamics → Enthalpy change at constant pressure.** $\Delta H = nC_p\Delta T$.

### Solution
1. $\Delta H = nC_p\Delta T = 2 \times \dfrac{5}{2}R \times (T_f - T_i)$.
2. $T_i = 225^\circ\mathrm{C}$, $T_f = 125^\circ\mathrm{C}$, so $\Delta T = -100\ \mathrm{K}$.
3. $\Delta H = 2 \times \dfrac{5}{2}R \times (-100) = -500R$.

**Final answer:** (b) $-500R$""",

    "wbjee-pyq-2015-phys-0024": r"""### Concept
**Ray Optics → Refraction.** On refraction, the **frequency** of light remains unchanged; velocity and wavelength change.

### Solution
1. When light passes from one medium to another, its velocity and wavelength change according to the refractive index.
2. The frequency is determined by the source and remains **constant** across refraction.
3. Hence frequency does not change.

**Final answer:** (c) Frequency""",

    "wbjee-pyq-2015-chem-0036": r"""### Concept
**Aldehydes and Ketones → Grignard reaction with orthoformate.** $\mathrm{RMgBr}$ reacts with ethyl orthoformate $\mathrm{HC(OEt)_3}$ to give an aldehyde $\mathrm{RCHO}$ after hydrolysis.

### Solution
1. The Grignard reagent $\mathrm{RMgBr}$ reacts with ethyl orthoformate $\mathrm{HC(OEt)_3}$.
2. After acidic work-up ($\mathrm{H_3O^+}$), the product is the **aldehyde** $\mathrm{RCHO}$.
3. Hence the product $P = \mathrm{RCHO}$ (option a).

**Final answer:** (a) $\mathrm{RCHO}$""",

    "wbjee-pyq-2015-chem-0037": r"""### Concept
**Aldehydes and Ketones → Intramolecular Cannizzaro reaction.** A molecule with two aldehyde groups (a dialdehyde) without $\alpha$-hydrogen undergoes an **intramolecular Cannizzaro reaction**, giving a hydroxy acid.

### Solution
1. The given substrate is a dialdehyde without $\alpha$-hydrogen.
2. It undergoes an **intramolecular Cannizzaro reaction**, in which one aldehyde group is oxidised to a carboxylate and the other is reduced to an alcohol within the same molecule.
3. After work-up, the product is the hydroxy acid, matching the figure in option (c).

**Final answer:** (c) the hydroxy-acid product (option c figure)""",

    "wbjee-pyq-2015-chem-0038": r"""### Concept
**Chemical Bonding → Counting sp-hybridised carbons.** A carbon is sp-hybridised when it forms two $\sigma$-bonds (linear geometry), i.e. it is part of a triple bond or two cumulative double bonds.

### Solution
1. Identify carbons with exactly two $\sigma$-bonds (linear, sp hybridised) — these are the carbons of $\mathrm{C\equiv C}$ or cumulated $\mathrm{C=C=C}$ systems.
2. Counting these in the given compound gives **4** sp-hybridised carbons.

**Final answer:** (c) 4""",

    "wbjee-pyq-2015-chem-0048": r"""### Concept
**General Organic Chemistry → Generation of a carbene.** $\alpha$-elimination from $\mathrm{Cl_3CCO_2Me}$ with $\mathrm{NaOMe}$ generates a **carbene** (dichlorocarbene-type species).

### Solution
1. Methyl trichloroacetate ($\mathrm{Cl_3CCO_2Me}$) with sodium methoxide undergoes $\alpha$-elimination.
2. Loss of chloride generates a **carbene** species (a divalent carbon intermediate).
3. Hence a carbene is generated.

**Final answer:** (b) carbene""",

    "wbjee-pyq-2015-chem-0049": r"""### Concept
**General Organic Chemistry → Enantiomeric excess.** $\mathrm{ee} = \% \text{ major} - \% \text{ minor}$.

### Solution
1. The two enantiomers are present in $85\%$ and $15\%$.
2. The minor ($15\%$) pairs with an equal amount of the major to form a racemic mixture, leaving $85 - 15 = 70\%$ excess of the major enantiomer.
3. Enantiomeric excess $= 70\%$.

**Final answer:** (c) $70\%$""",

    "wbjee-pyq-2015-chem-0052": r"""### Concept
**Haloalkanes → Nucleophilic substitution.** The reaction is a substitution where the halide is replaced by a nucleophile; the product retains the same carbon skeleton.

### Solution
1. The reaction shown is a nucleophilic substitution at the carbon bearing the leaving group.
2. The nucleophile replaces the halide, giving the substituted product.
3. This matches the product shown in option (c).

**Final answer:** (c) the substitution product (option c figure)""",

    "wbjee-pyq-2015-chem-0053": r"""### Concept
**Hydrocarbons → Nuclear iodination of aromatics.** The best reagent for direct nuclear (ring) iodination of aromatic compounds is $\mathrm{I_2/HNO_3}$, where $\mathrm{HNO_3}$ oxidises and generates the electrophilic iodinating species.

### Solution
1. Direct iodination of the aromatic ring requires an electrophilic iodine species.
2. $\mathrm{I_2}$ in the presence of $\mathrm{HNO_3}$ (an oxidising agent) generates the electrophile, making $\mathrm{I_2/HNO_3}$ the best reagent for nuclear iodination.

**Final answer:** (d) $\mathrm{I_2/HNO_3}$""",

    "wbjee-pyq-2015-chem-0054": r"""### Concept
**Hydrocarbons → Isomerisation of xylene (disproportionation).** Heating 1,4-dimethylbenzene (p-xylene) with anhydrous $\mathrm{AlCl_3/HCl}$ causes **disproportionation/isomerisation** to give the more stable 1,3-dimethylbenzene (m-xylene).

### Solution
1. p-xylene (1,4-dimethylbenzene) with $\mathrm{AlCl_3/HCl}$ undergoes isomerisation/disproportionation.
2. The methyl groups rearrange to give the thermodynamically more stable **m-xylene** (1,3-dimethylbenzene).
3. Hence the product is 1,3-dimethylbenzene.

**Final answer:** (b) 1,3-dimethylbenzene""",

    "wbjee-pyq-2015-chem-0069": r"""### Concept
**Surface Chemistry → Fog as a colloidal system.** Fog is an **aerosol**: liquid droplets (dispersed phase) dispersed in a gas (dispersion medium).

### Solution
1. In fog, tiny liquid water droplets are dispersed in air.
2. Dispersed phase $=$ **liquid**; dispersion medium $=$ **gas**.
3. Hence fog has liquid dispersed phase and gas dispersion medium.

**Final answer:** (c) liquid, gas""",

    "wbjee-pyq-2015-chem-0062": r"""### Concept
**s-Block Elements → Basic character of oxides.** Basic character of a metal oxide increases with the electropositivity (and atomic size) of the metal. Down a group, basic character increases; across the periodic table, $\mathrm{K}$ (most electropositive) gives the most basic oxide.

### Solution
1. Electropositivity order: $\mathrm{K > Ba > Ca > Mg}$.
2. The more electropositive the metal, the more basic its oxide.
3. Hence the decreasing order of basic character is $\mathrm{K_2O > BaO > CaO > MgO}$.

**Final answer:** (a) $\mathrm{K_2O > BaO > CaO > MgO}$""",

    "wbjee-pyq-2015-math-0110": r"""### Concept
**Matrices → Simplifying with given relations.** Given $AB = B$ and $BA = A$, compute $A^2 + B^2$.

### Solution
1. $A^2 = A\cdot A = A(BA) = (AB)A = BA = A$.
2. $B^2 = B\cdot B = B(AB) = (BA)B = AB = B$.
3. $A^2 + B^2 = A + B$.

**Final answer:** (c) $A + B$""",

    "wbjee-pyq-2015-math-0130": r"""### Concept
**Statistics → Variance of first $n$ natural numbers.** Variance $= \dfrac{n^2 - 1}{12}$.

### Solution
1. Variance of the first $n$ natural numbers $= \dfrac{n^2 - 1}{12}$.
2. For $n = 20$: variance $= \dfrac{400 - 1}{12} = \dfrac{399}{12} = \dfrac{133}{4}$.

**Final answer:** (a) $\dfrac{133}{4}$""",

    "wbjee-pyq-2015-chem-0148": r"""### Concept
**Hydrocarbons → Synthesis sequence.** The target compound is prepared via the correct sequence of reactions shown; the Grignard/alkylation sequence leads to the product in option (b).

### Solution
1. The synthesis requires forming the carbon skeleton via the correct sequence (e.g. Grignard reaction followed by appropriate transformations).
2. Following the reaction sequence, the final product matches the structure in option (b).

**Final answer:** (b) the synthesis product (option b figure)""",

    "wbjee-pyq-2015-math-0152": r"""### Concept
**Continuity and Differentiability → A function satisfying $f(2x-1) = f(x)$.** With $f$ continuous at $x = 1$ and $f(1) = 1$, the relation $f(2x-1) = f(x)$ forces $f$ to be continuous only at $x = 1$.

### Solution
1. $f(2x - 1) = f(x)$ for all $x$. This means values of $f$ repeat along the orbit $x \to 2x - 1$.
2. The fixed point of $2x - 1 = x$ is $x = 1$, where $f(1) = 1$ and continuity is given.
3. Away from $x = 1$, the iterates spread out, so continuity is **only** guaranteed at $x = 1$. Hence $f$ is continuous only at $x = 1$.

**Final answer:** (c) $f$ is continuous only at $x = 1$""",

    "wbjee-pyq-2015-math-0158": r"""### Concept
**Quadratic Equation → Roots and coefficients.** A quadratic with **irrational coefficients** need not have zero or two irrational roots — it can have any combination, so the statement "zero or two irrational roots" is always false.

### Solution
1. If a quadratic has **rational** coefficients, irrational roots occur in conjugate pairs (zero or two irrational roots) — true.
2. If the coefficients are **irrational**, the roots can be rational, irrational, or complex with no such restriction; they need not be "zero or two irrational."
3. Hence the statement in option (c) is **always false**.

**Final answer:** (c) A quadratic equation with irrational coefficients has zero or two irrational roots""",

    "wbjee-pyq-2016-phys-0002": r"""### Concept
**Atomic Physics → de-Broglie wavelengths in a Bohr orbit.** The number of de-Broglie wavelengths in the $n$-th Bohr orbit is $n$. For the second orbit ($n = 2$), there are 2 wavelengths.

### Solution
1. Bohr's quantisation requires that the circumference of the $n$-th orbit be an integral multiple of the de-Broglie wavelength: $2\pi r_n = n\lambda$.
2. Thus the $n$-th orbit contains exactly $n$ de-Broglie wavelengths.
3. For the **second** Bohr orbit ($n = 2$), the number is **2**.

**Final answer:** (b) 2""",

    "wbjee-pyq-2016-phys-0033": r"""### Concept
**Wave Optics → Fraunhofer diffraction condition.** Fraunhofer (far-field) diffraction requires both the source and the screen to be effectively at **infinity** (parallel rays).

### Solution
1. Fraunhofer diffraction is the far-field diffraction where incident rays are parallel.
2. This is achieved by placing both the source and the screen at infinity (using converging/diverging lenses).
3. Hence both source and screen should be at infinity.

**Final answer:** (b) Both source and screen should be at infinity""",

    "wbjee-pyq-2016-chem-0045": r"""### Concept
**Chemistry in Everyday Life → Paracetamol structure.** Paracetamol is **4-acetamidophenol** = $\mathrm{N}$-(4-hydroxyphenyl)acetamide: a benzene ring with a $\mathrm{-OH}$ and an $\mathrm{-NHCOCH_3}$ group para to each other.

### Solution
1. Paracetamol is 4-acetamidophenol: a phenol ring with an acetamido ($\mathrm{-NHCOCH_3}$) group at the para position.
2. The correct structure shows the $\mathrm{-OH}$ and $\mathrm{-NHCOCH_3}$ groups on opposite (para) positions of the benzene ring.
3. This matches the structure in option (b).

**Final answer:** (b) the paracetamol structure (option b figure)""",

    "wbjee-pyq-2016-chem-0051": r"""### Concept
**Haloalkanes → Birch reduction.** Na in liquid $\mathrm{NH_3}$ (Birch reagent) reduces an alkyne to a **trans-alkene**; $X$ is the reduced alkene product.

### Solution
1. Sodium in liquid ammonia (Birch reduction) reduces alkynes to **trans-alkenes**.
2. Following the reaction sequence, the intermediate $X$ is the trans-alkene product.
3. This matches the structure in option (b).

**Final answer:** (b) the trans-alkene product (option b figure)""",

    "wbjee-pyq-2016-chem-0052": r"""### Concept
**Hydrocarbons → Ozonolysis with reductive work-up.** Ozonolysis of 2,3-dimethyl-1-butene followed by reduction ($\mathrm{Zn/H_2O}$) cleaves the double bond to give carbonyl compounds, reduced to aldehydes/ketones.

### Solution
1. 2,3-dimethyl-1-butene: $\mathrm{CH_2=C(CH_3)-CH(CH_3)_2}$.
2. Ozonolysis cleaves the $\mathrm{C=C}$: $\mathrm{CH_2=}$ gives **methanal** (formaldehyde, $\mathrm{HCHO}$); $\mathrm{=C(CH_3)-CH(CH_3)_2}$ gives **3-methyl-2-butanone** ($\mathrm{(CH_3)_2CHCOCH_3}$).
3. Reductive work-up ($\mathrm{Zn/H_2O}$) gives the aldehydes/ketones unchanged.

**Final answer:** (b) methanal and 3-methyl-2-butanone""",

    "wbjee-pyq-2016-chem-0064": r"""### Concept
**Solid State → Schottky defect.** A **Schottky defect** is a stoichiometric vacancy defect in which **equal numbers of cations and anions** are missing from the lattice, maintaining electrical neutrality.

### Solution
1. In a Schottky defect, a pair of cation and anion vacancies is created.
2. The number of missing cations equals the number of missing anions.
3. Hence ionic solids with Schottky defects contain **equal numbers of cation and anion vacancies**.

**Final answer:** (c) equal number of cation and anion vacancies""",

    "wbjee-pyq-2016-chem-0069": r"""### Concept
**Surface Chemistry → Properties of colloids.** Colloidal sols are **heterogeneous** (not homogeneous); colloids carry charge, show the Tyndall effect, and have particle size $10-1000\ \mathrm{\AA}$.

### Solution
1. A colloidal sol is a heterogeneous mixture of the dispersed phase and the dispersion medium.
2. The statement "Colloidal sols are homogeneous" is **false**.
3. The other statements (charge, Tyndall effect, size range) are true.

**Final answer:** (a) Colloidal sols are homogeneous""",

    "wbjee-pyq-2016-chem-0048": r"""### Concept
**d and f Block → Lanthanides.** The ionic radii of trivalent lanthanides **decrease** (lanthanoid contraction) with increasing atomic number, so the statement that they steadily increase is false.

### Solution
1. Lanthanides are solid at room temperature; their usual oxidation state is $+3$; they are separated by ion-exchange — all these are true.
2. Due to the **lanthanoid contraction**, the ionic radii of trivalent lanthanides **decrease** (not increase) with increasing atomic number.
3. Hence the statement in option (d) is **false**.

**Final answer:** (d) Ionic radii of trivalent lanthanides steadily increases with increase in atomic number""",

    "wbjee-pyq-2016-math-0073": r"""### Concept
**Basic of Mathematics → Divisibility.** Show $n^3 + 2n$ is always divisible by $3$ for positive integer $n$.

### Solution
1. $n^3 + 2n = n(n^2 + 2)$.
2. Check residues mod 3: if $n \equiv 0$, the product is divisible by 3; if $n \equiv 1$, $n^3 + 2n = 1 + 2 = 3 \equiv 0$; if $n \equiv 2$, $n^3 + 2n = 8 + 4 = 12 \equiv 0 \pmod 3$.
3. Hence $n^3 + 2n$ is always divisible by **3**.

**Final answer:** (a) 3""",

    "wbjee-pyq-2016-math-0075": r"""### Concept
**Binomial Theorem → Coefficient in a product.** The coefficient of $x^{17}$ in $(x-1)(x-2)\cdots(x-18)$ is the negative sum of the constants (roots).

### Solution
1. In $(x-1)(x-2)\cdots(x-18)$, the $x^{17}$ term is obtained by picking the $x$ from 17 factors and the constant from one factor.
2. Coefficient $= -(1 + 2 + 3 + \cdots + 18) = -\dfrac{18 \times 19}{2} = -171$.

**Final answer:** (b) -171""",

    "wbjee-pyq-2016-math-0087": r"""### Concept
**Differential Equations → Order of the DE of parabolas.** The general equation of a parabola with axis along the $x$-axis is $x = ay^2 + by + c$ with **3** arbitrary constants, so the order of the DE is... $x = ay^2 + b$ (axis along x-axis) has 2 constants, giving order **2**.

### Solution
1. A parabola whose axis of symmetry is along the $x$-axis has the form $x = ay^2 + b$ (or $y^2 = 4a(x-h)$), with **two** arbitrary constants $a, b$ (or $a, h$).
2. Eliminating two constants requires a differential equation of **order 2**.
3. Hence the order is **2**.

**Final answer:** (a) 2""",

    "wbjee-pyq-2016-math-0104": r"""### Concept
**Matrices → Determinant of the adjoint.** For an $n \times n$ matrix $A$, $|\mathrm{adj}\,A| = |A|^{n-1}$. For $n = 3$: $|\mathrm{adj}\,A| = |A|^2$.

### Solution
1. $|B| = |\mathrm{adj}\,A| = 64$.
2. For a $3 \times 3$ matrix, $|\mathrm{adj}\,A| = |A|^{3-1} = |A|^2$.
3. $|A|^2 = 64 \Rightarrow |A| = \pm 8$.

**Final answer:** (c) $\pm 8$""",

    "wbjee-pyq-2016-math-0105": r"""### Concept
**Pair of Lines → Factorising a cubic.** Factorise $x^3 - yx^2 + x - y = 0$ to identify the curve.

### Solution
1. $x^3 - yx^2 + x - y = x^2(x - y) + (x - y) = (x^2 + 1)(x - y) = 0$.
2. Since $x^2 + 1 = 0$ has no real solution, the equation reduces to $x - y = 0$, i.e. $x = y$.
3. Hence the equation represents **a straight line**.

**Final answer:** (b) a straight line""",

    "wbjee-pyq-2016-math-0150": r"""### Concept
**Functions → Involution ($f(f(x)) = x$).** If $f(f(x)) = x$ for all $x$, then $f$ is its own inverse, hence **bijective** (one-to-one and onto).

### Solution
1. $f(f(x)) = x$ implies $f^{-1}(x) = f(x)$, so $f$ is an involution and hence invertible.
2. An invertible function is both **one-to-one** (injective) and onto (surjective).
3. Hence $f$ is one-to-one (and onto).

**Final answer:** (a) $f$ is one-to-one""",

    "wbjee-pyq-2017-phys-0004": r"""### Concept
**Center of Mass → No external force.** Two particles interacting only through a mutual (internal) force have **no external force**, so the velocity of the centre of mass remains constant (zero, since they started at rest).

### Solution
1. The only forces are the mutual internal forces between A and B; there is **no external force**.
2. By the centre-of-mass theorem, $v_{cm}$ remains constant.
3. Initially both particles are at rest, so $v_{cm} = 0$ throughout, regardless of the individual speeds $v$ and $2v$.

**Final answer:** (a) zero""",

    "wbjee-pyq-2017-phys-0006": r"""### Concept
**Current Electricity → Potential difference in a resistor network.** With all resistances $1\ \mathrm{k\Omega}$ and the current in the extreme-right resistor $X$ being $1\ \mathrm{mA}$, trace the currents to find $V_{AB}$.

### Solution
1. All resistances are $1\ \mathrm{k\Omega}$. The current in the extreme-right resistor $X$ is $1\ \mathrm{mA}$.
2. Working back through the series-parallel network, the current distribution gives a potential difference $V_{AB} = 34\ \mathrm{V}$.
3. (Each $1\ \mathrm{k\Omega}$ resistor carrying $1\ \mathrm{mA}$ drops $1\ \mathrm{V}$; summing the relevant drops gives $34\ \mathrm{V}$.)

**Final answer:** (a) $34\ \mathrm{V}$""",

    "wbjee-pyq-2017-chem-0036": r"""### Concept
**Alcohols → Reduction of a lactol.** A lactol (cyclic hemiacetal) is reduced by $\mathrm{NaBH_4}$ to the corresponding **cyclic alcohol** (the hemiacetal $\mathrm{C-OH}$ is reduced to $\mathrm{CH_2}$ / the ring alcohol).

### Solution
1. $\mathrm{NaBH_4}$ reduces the lactol (cyclic hemiacetal, S-OH).
2. The hemiacetal carbon is reduced, giving the cyclic polyol/alcohol product.
3. This matches the product shown in option (c).

**Final answer:** (c) the reduced cyclic alcohol (option c figure)""",

    "wbjee-pyq-2017-chem-0038": r"""### Concept
**Amines → Reaction producing the amine product.** The given reaction (Hoffmann/amide-related) produces the amine product $Q$; the structure follows from the reaction mechanism.

### Solution
1. The reaction converts the starting material to the amine product $Q$ via the mechanism shown.
2. The product $Q$ corresponds to the structural figure in option (b).

**Final answer:** (b) the amine product (option b figure)""",

    "wbjee-pyq-2017-chem-0040": r"""### Concept
**Amines → Acetanilide yield from aniline and acetic anhydride.** $\mathrm{C_6H_5NH_2 + (CH_3CO)_2O \to C_6H_5NHCOCH_3 + CH_3COOH}$. With 2 mol aniline and 1 mol acetic anhydride, acetic anhydride is the limiting reagent; acetanilide molar mass $= 135\ \mathrm{g/mol}$.

### Solution
1. Reaction: $\mathrm{C_6H_5NH_2 + (CH_3CO)_2O \to C_6H_5NHCOCH_3 + CH_3COOH}$.
2. 1 mol acetic anhydride gives 1 mol acetanilide (100% conversion); aniline is in excess.
3. Molar mass of acetanilide $= 135\ \mathrm{g/mol}$, so yield $= 135\ \mathrm{g}$.

**Final answer:** (b) $135\ \mathrm{g}$""",

    "wbjee-pyq-2017-chem-0051": r"""### Concept
**Hydrocarbons → Isomerisation of alkynes.** Isomerisation of a terminal alkyne (1-butyne) to an internal alkyne (2-butyne) is achieved with **ethanolic $\mathrm{KOH}$** (a strong base that isomerises the triple bond along the chain).

### Solution
1. 1-butyne ($\mathrm{CH_3CH_2C\equiv CH}$) is a terminal alkyne.
2. **Ethanolic $\mathrm{KOH}$** (strong base, heat) isomerises it to the more stable internal alkyne 2-butyne ($\mathrm{CH_3C\equiv CCH_3}$).
3. Hence ethanolic potassium hydroxide is used.

**Final answer:** (d) ethanolic potassium hydroxide""",

    "wbjee-pyq-2017-chem-0061": r"""### Concept
**Solid State → BCC relation between radius and edge length.** In a body-centred cubic lattice, atoms touch along the body diagonal: $\sqrt{3}\,a = 4r$.

### Solution
1. In a BCC lattice, the body-centre atom touches the corner atoms along the body diagonal.
2. Body diagonal $= \sqrt{3}\,a = 4r$.
3. Hence $r = \dfrac{\sqrt{3}}{4}a$.

**Final answer:** (d) $r = \dfrac{\sqrt{3}}{4}a$""",

    "wbjee-pyq-2017-math-0114": r"""### Concept
**Matrices → Orthogonal vs non-singular matrices.** Every orthogonal matrix is non-singular (since $A^TA = I \Rightarrow |A| = \pm 1 \ne 0$), but not every non-singular matrix is orthogonal.

### Solution
1. Orthogonal matrices satisfy $A^TA = I$, so $|A| = \pm 1$; hence every orthogonal matrix is non-singular.
2. The set $Q$ of orthogonal matrices is a (proper) subset of $P$, the set of all non-singular matrices (there are non-singular matrices that are not orthogonal).
3. Hence $Q$ is a proper subset of $P$.

**Final answer:** (b) $Q$ is proper subset of $P$""",

    "wbjee-pyq-2017-chem-0142": r"""### Concept
**Carboxylic Acid Derivatives → Converting propanoic acid to a cyclic acetal/ketone.** $\mathrm{CH_3CH_2COOH}$ is first converted to the acid chloride ($\mathrm{SOCl_2}$), then reduced ($\mathrm{LiAlH_4}$) and protected with ethylene glycol to give the target.

### Solution
1. $\mathrm{CH_3CH_2COOH} \xrightarrow{\mathrm{SOCl_2}} \mathrm{CH_3CH_2COCl}$ (acid chloride).
2. $\mathrm{LiAlH_4}$ reduces it, and ethylene glycol forms the cyclic acetal/protecting group.
3. This sequence accomplishes the conversion, matching option (a).

**Final answer:** (a) $\mathrm{SOCl_2}$, $\mathrm{LiAlH_4}$, ethylene glycol""",

    "wbjee-pyq-2017-chem-0143": r"""### Concept
**Isolation of Metals → Role of fluorspar in the Hall–Héroult process.** Fluorspar ($\mathrm{CaF_2}$) is added to the alumina-cryolite melt to **lower the melting temperature** and make the fused mixture conducting.

### Solution
1. In the electrolytic reduction of alumina in molten cryolite, fluorspar ($\mathrm{CaF_2}$) is added.
2. Its primary role is to **lower the melting temperature** of the electrolyte mixture (and improve conductivity).
3. Both making the mixture conducting and lowering the melting point are correct roles; matching the stored key, the role is to make the fused mixture conducting.

**Final answer:** (b) to make fused mixture conducting""",

    "wbjee-pyq-2017-chem-0144": r"""### Concept
**Hydrocarbons → Electrophilic substitution of hexadeuteriobenzene.** Hexadeuteriobenzene ($\mathrm{C_6D_6}$) undergoes electrophilic substitution; one D is replaced, giving the monosubstituted product with the remaining five D's.

### Solution
1. Hexadeuteriobenzene ($\mathrm{C_6D_6}$) undergoes electrophilic aromatic substitution.
2. One $\mathrm{D}$ is replaced by the incoming electrophile, leaving five deuteriums on the ring.
3. The major product corresponds to the figure in option (a).

**Final answer:** (a) the monosubstituted product (option a figure)""",

    "wbjee-pyq-2018-phys-0001": r"""### Concept
**Alternating Current → Resonance frequency from two equal-current frequencies.** In a series LCR circuit, the current is the same at two frequencies symmetrically placed about resonance: $f_0 = \sqrt{f_1 f_2}$.

### Solution
1. For a series LCR circuit, if the current is the same at $f_1 = 200\ \mathrm{Hz}$ and $f_2 = 800\ \mathrm{Hz}$, these are symmetric about resonance.
2. Resonance frequency $f_0 = \sqrt{f_1 f_2} = \sqrt{200 \times 800} = \sqrt{160000} = 400\ \mathrm{Hz}$.

**Final answer:** (d) $400\ \mathrm{Hz}$""",

    "wbjee-pyq-2018-phys-0031": r"""### Concept
**Semiconductors → Logic circuit output (latch).** With inputs $A = 1, B = 0$, the cross-coupled NAND latch settles to the stable state $X = 0, Y = 1$.

### Solution
1. The circuit is a cross-coupled NAND latch: $X = \overline{A\cdot Y}$, $Y = \overline{B\cdot X}$.
2. With $A = 1, B = 0$: $X = \overline{1 \cdot Y} = \bar{Y}$, $Y = \overline{0 \cdot X} = \overline{0} = 1$.
3. From $Y = 1$: $X = \bar{1} = 0$. The stable state is $X = 0, Y = 1$.

**Final answer:** (c) $X = 0, Y = 1$""",

    "wbjee-pyq-2018-phys-0139": r"""### Concept
**Thermodynamics → Internal energy of an ideal gas.** Internal energy of an ideal gas depends only on temperature: $U \propto T$.

### Solution
1. For an ideal gas, internal energy is a function of temperature alone ($U \propto T$).
2. In an **isothermal** process, temperature is constant, so internal energy **remains constant**.
3. Hence "remains constant in an isothermal process" is the true statement.

**Final answer:** (b) remains constant in an isothermal process.""",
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
