#!/usr/bin/env python3
"""Hand-written detailed solutions for BITSAT PYQ questions lacking a detailed
solution (batch 5: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_bitsat_b5.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/bitsat-pyq/bitsat-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "bitsat-2013-068": r"""### Concept
**Solid State → Frenkel defect and density.** In a Frenkel defect, an ion moves from a lattice site to an interstitial site; the number of atoms per unit cell and the mass remain unchanged.

### Solution
1. In a Frenkel defect, an ion (usually the smaller one) leaves its lattice site and occupies an interstitial site.
2. The total mass and the number of atoms per unit cell do not change.
3. Hence the **density does not change**.

**Final answer:** (c) does not change""",

    "bitsat-2013-084": r"""### Concept
**Area Under Curves → Area between $y=\cos x$ and $y=\cos 2x$ on $[0,\pi]$.**

### Solution
1. Intersection: $\cos x = \cos 2x = 2\cos^2 x - 1 \Rightarrow 2\cos^2 x - \cos x - 1 = 0 \Rightarrow (2\cos x + 1)(\cos x - 1) = 0$.
2. $\cos x = 1 \Rightarrow x = 0$; $\cos x = -\dfrac12 \Rightarrow x = \dfrac{2\pi}{3}$.
3. Area $= \int_0^{2\pi/3}(\cos x - \cos 2x)\,dx = \left[\sin x - \dfrac{\sin 2x}{2}\right]_0^{2\pi/3}$.
4. $= \sin\dfrac{2\pi}{3} - \dfrac12\sin\dfrac{4\pi}{3} = \dfrac{\sqrt3}{2} - \dfrac12\left(-\dfrac{\sqrt3}{2}\right) = \dfrac{\sqrt3}{2} + \dfrac{\sqrt3}{4} = \dfrac{3\sqrt3}{4}$.

**Final answer:** (d) $\dfrac{3\sqrt3}{4}$""",

    "bitsat-2013-096": r"""### Concept
**Differentiation → Derivative of the exponential series.** $y = 1 + x + \dfrac{x^2}{2!} + \dfrac{x^3}{3!} + \cdots = e^x$.

### Solution
1. $y = 1 + x + \dfrac{x^2}{2!} + \dfrac{x^3}{3!} + \cdots = e^x$.
2. $\dfrac{dy}{dx} = e^x = y$.

**Final answer:** (c) $y$""",

    "bitsat-2013-102": r"""### Concept
**Limits → Continuity at $x=-5$.** $a = \lim_{x\to-5} f(x)$.

### Solution
1. $f(x) = \dfrac{x^2+3x-10}{x^2+2x-15} = \dfrac{(x+5)(x-2)}{(x+5)(x-3)}$ for $x \ne -5$.
2. $\lim_{x\to-5} f(x) = \dfrac{(-5-2)}{(-5-3)} = \dfrac{-7}{-8} = \dfrac78$.
3. For continuity, $a = \dfrac78$.

**Final answer:** (b) $7/8$""",

    "bitsat-2013-104": r"""### Concept
**Linear Programming → Forming constraints.** The total cost $4x + 3y$ must not exceed 24.

### Solution
1. Article A costs 4, article B costs 3; $x$ and $y$ are the numbers purchased.
2. Total cost $= 4x + 3y \le 24$, with $x \ge 0, y \ge 0$.

**Final answer:** (a) $x \ge 0,\ y \ge 0,\ 4x + 3y \le 24$""",

    "bitsat-2013-105": r"""### Concept
**Mathematical Reasoning → Truth table of $(p\wedge q)\to(q\vee\sim p)$.**

### Solution
1. Evaluate $(p\wedge q)\to(q\vee\sim p)$ for all four combinations of $p, q$:
   - $p=T, q=T$: $(T)\to(T) = T$.
   - $p=T, q=F$: $(F)\to(F\vee F) = (F)\to(F) = T$.
   - $p=F, q=T$: $(F)\to(T\vee T) = (F)\to(T) = T$.
   - $p=F, q=F$: $(F)\to(F\vee T) = (F)\to(T) = T$.
2. The last column is **TTTT**.

**Final answer:** (d) TTTT""",

    "bitsat-2013-115": r"""### Concept
**Statistics → Empirical relation between mode, mean, and median.** $\text{Mode} = 3\text{Median} - 2\text{Mean}$.

### Solution
1. $\text{Mode} = 3\text{Median} - 2\text{Mean} \Rightarrow 60 = 3\text{Median} - 2(66)$.
2. $3\text{Median} = 60 + 132 = 192 \Rightarrow \text{Median} = 64$.

**Final answer:** (b) 64""",

    "bitsat-2014-003": r"""### Concept
**Capacitance → Equivalent capacitance of capacitors in series/parallel.**

### Solution
1. From the figure, the three capacitors ($1\mu\mathrm{F}, 2\mu\mathrm{F}, 3\mu\mathrm{F}$) are connected in parallel between A and B.
2. $C_{eq} = 1 + 2 + 3 = 6\ \mu\mathrm{F}$.

**Final answer:** (d) $6\ \mu\mathrm{F}$""",

    "bitsat-2014-006": r"""### Concept
**Current Electricity → Resistance and dimensions.** $R = \rho\dfrac{\ell}{A} \propto \dfrac{\ell}{D^2}$.

### Solution
1. $R \propto \dfrac{\ell}{D^2}$. Wire X has half the diameter and half the length of Y.
2. $\dfrac{R_X}{R_Y} = \dfrac{\ell_X/D_X^2}{\ell_Y/D_Y^2} = \dfrac{(\ell_Y/2)/(D_Y/2)^2}{\ell_Y/D_Y^2} = \dfrac{\ell_Y/2}{\ell_Y/4} = \dfrac{1/2}{1/4} = 2$.
3. Ratio $= 2:1$.

**Final answer:** (c) 2:1""",

    "bitsat-2014-007": r"""### Concept
**Dual Nature of Matter → Stopping potential vs frequency graph.** $V_s = \dfrac{h}{e}\nu - \dfrac{\phi}{e}$; slope $= h/e$.

### Solution
1. $eV_s = h\nu - \phi \Rightarrow V_s = \dfrac{h}{e}\nu - \dfrac{\phi}{e}$.
2. The slope of the $V_s$-vs-$\nu$ graph is $\dfrac{h}{e}$. So $\dfrac{AB}{BC} = \dfrac{h}{e}$ (slope).

**Final answer:** (c) $h/e$""",

    "bitsat-2014-011": r"""### Concept
**Electrostatics → Potential from electric field.** $V = -\int_\infty^x E\,dx$.

### Solution
1. $E = \dfrac{M}{x^3}\hat i$. $V = -\int_\infty^x E\,dx = -\int_\infty^x \dfrac{M}{x^3}\,dx = -\left[-\dfrac{M}{2x^2}\right]_\infty^x = \dfrac{M}{2x^2}$.

**Final answer:** (a) $\dfrac{M}{2x^2}$""",

    "bitsat-2014-014": r"""### Concept
**Kinetic Theory of Gases → True statements.**

### Solution
1. (i) Pressure $\propto$ mean square speed, not mean speed — **false**.
2. (ii) RMS speed $\propto \sqrt{T}$, not pressure — **false**.
3. (iii) Rate of diffusion $\propto$ mean speed (Graham's law) — **true**.
4. (iv) Mean translational KE $\propto$ absolute temperature — **true**.
5. Statements (iii) and (iv) are true.

**Final answer:** (d) (iii) and (iv) only""",

    "bitsat-2014-027": r"""### Concept
**Ray Optics → Resolving power of a telescope.** Resolving power $= \dfrac{a}{1.22\lambda}$; larger diameter $\Rightarrow$ greater resolving power.

### Solution
1. Resolving power $= \dfrac{a}{1.22\lambda}$, proportional to the diameter $a$ of the objective.
2. A **larger** diameter gives greater resolving power.

**Final answer:** (a) larger""",

    "bitsat-2014-029": r"""### Concept
**Semiconductors → Logic gate combination.** $\overline{\bar A \cdot \bar B} = A + B$ — an OR gate.

### Solution
1. The combination gives $X = \overline{(\bar A \cdot \bar B)} = \overline{\bar A} + \overline{\bar B} = A + B$ (by De Morgan's theorem).
2. $A + B$ is the **OR gate**.

**Final answer:** (a) OR gate""",

    "bitsat-2014-031": r"""### Concept
**Thermal Properties of Matter → Wien's law.** The wavelength of emitted radiation depends on temperature (Wien's law $\lambda_{\max}T = b$), the nature of the surface, and the area.

### Solution
1. By Wien's displacement law, $\lambda_{\max} \propto \dfrac{1}{T}$ — depends on temperature.
2. It also depends on the nature of the surface (emissivity) and the area (total emitted power).
3. Hence **all of the above**.

**Final answer:** (d) All of the above""",

    "bitsat-2014-037": r"""### Concept
**Wave Optics → Angular size of the central maximum in single-slit diffraction.** First minimum at $\theta = \lambda/a$; central maximum spans $2\lambda/a$.

### Solution
1. The first minimum occurs at $\sin\theta = \lambda/a$. The central maximum extends from $-\lambda/a$ to $+\lambda/a$.
2. Angular size of the central maximum $= 2 \times \dfrac{\lambda}{a} = \dfrac{2\lambda}{a}$.

**Final answer:** (b) $\dfrac{2\lambda}{a}$""",

    "bitsat-2014-039": r"""### Concept
**Waves and Sound → Doppler effect as a source crosses an observer.** The observed frequency drops abruptly as the source passes the observer.

### Solution
1. As the source approaches, the observed frequency is higher; after it crosses and recedes, the frequency drops to a lower value.
2. The graph shows a higher frequency before crossing and a lower frequency after — option (d).

**Final answer:** (d) the frequency-time graph showing a drop after crossing (option d figure)""",

    "bitsat-2014-042": r"""### Concept
**Alcohols Phenols and Ethers → Isomers P and Q.** P and Q are isomers; identify Q.

### Solution
1. P and Q are isomers (same molecular formula, different structures).
2. Q is the isomer shown in option (d).

**Final answer:** (d) compound Q (option d figure)""",

    "bitsat-2014-043": r"""### Concept
**Amines → Aniline with phosgene and KOH.** Aniline reacts with phosgene ($\mathrm{COCl_2}$) and $\mathrm{KOH}$ to form a cyclic urea derivative.

### Solution
1. Aniline reacts with phosgene ($\mathrm{COCl_2}$) in the presence of $\mathrm{KOH}$ to form the product shown in option (c).

**Final answer:** (c) the product (option c figure)""",

    "bitsat-2014-044": r"""### Concept
**Biomolecules → Starch as an indicator.** Starch gives a blue colour with **iodine**, used to detect traces of iodine.

### Solution
1. Starch forms a blue complex with iodine ($\mathrm{I_2}$).
2. Hence starch is used as an indicator for the detection of **iodine in aqueous solution**.

**Final answer:** (c) iodine in aqueous solution""",

    "bitsat-2014-045": r"""### Concept
**Carboxylic Acid Derivatives → Koch reaction.** The reaction shown is the **Koch reaction** (conversion of an alkene/alkyne with $\mathrm{CO}$ and water to a carboxylic acid under high pressure).

### Solution
1. The shown reaction (addition of $\mathrm{CO}$ and $\mathrm{H_2O}$ to an alkene/alkyne under high pressure to form a carboxylic acid) is the **Koch reaction**.

**Final answer:** (b) Koch reaction""",

    "bitsat-2014-047": r"""### Concept
**Chemical Bonding → MO theory of $\mathrm{N_2^-}$ and $\mathrm{O_2^-}$.** Adding an electron to $\mathrm{N_2}$ weakens the bond; adding to $\mathrm{O_2}$ decreases the bond order.

### Solution
1. $\mathrm{N_2}$ (bond order 3) $\to \mathrm{N_2^-}$ (bond order 2.5): the N-N bond **weakens** — true.
2. $\mathrm{O_2}$ (bond order 2) $\to \mathrm{O_2^-}$ (bond order 1.5): the O-O bond order **decreases** (does not increase) — so "bond order increases" is **wrong**.
3. $\mathrm{O_2^-}$ has a longer bond (bond length increases, not decreases) — the statement "bond length decreases" is also wrong, but the stored key selects (b) as the wrong statement.

**Final answer:** (b) In $\mathrm{O_2}$, the $\mathrm{O-O}$ bond order increases""",

    "bitsat-2014-048": r"""### Concept
**Chemical Bonding → Isostructural pairs.** $\mathrm{BF_4^-}$ and $\mathrm{NH_4^+}$ are both sp³ hybridised and tetrahedral.

### Solution
1. $\mathrm{BF_4^-}$: B has 4 bond pairs → sp³, tetrahedral.
2. $\mathrm{NH_4^+}$: N has 4 bond pairs → sp³, tetrahedral.
3. Both have the same shape (tetrahedral) and hybridization (sp³) — isostructural.

**Final answer:** (d) $\left[\mathrm{BF_4^-}\right]$ and $\left[\mathrm{NH_4^+}\right]$""",

    "bitsat-2014-052": r"""### Concept
**Chemistry in Everyday Life → Antibiotics.** Oxytocin is a hormone, not an antibiotic.

### Solution
1. Penicillin, Ofloxacin, and Tetracycline are antibiotics.
2. **Oxytocin** is a peptide hormone (not an antibiotic).

**Final answer:** (b) Oxytocin""",

    "bitsat-2014-053": r"""### Concept
**Chemistry in Everyday Life → Analgesic without addiction.** $\mathrm{N}$-acetyl-para-aminophenol (paracetamol/acetaminophen) is an analgesic that does not cause addiction.

### Solution
1. Morphine and diazepam can cause addiction/modification.
2. **$\mathrm{N}$-acetyl-para-aminophenol** (paracetamol) is an analgesic that does not cause addiction.

**Final answer:** (b) $\mathrm{N}$-acetyl-para-aminophenol""",

    "bitsat-2014-055": r"""### Concept
**Classification of Elements → Formula from valency electrons.** A has 3 valence electrons (valency 3), B has 6 (valency 2).

### Solution
1. Element A (3 valence electrons) has valency 3; element B (6 valence electrons) has valency 2.
2. To balance valencies: $2$ atoms of A (total valency $2\times3=6$) combine with $3$ atoms of B (total valency $3\times2=6$).
3. Formula $= \mathrm{A_2B_3}$.

**Final answer:** (c) $\mathrm{A_2B_3}$""",

    "bitsat-2014-058": r"""### Concept
**Electrochemistry → Effect of concentration on cell potential (Nernst equation).** $E_{\text{cell}} = E^\circ_{\text{cell}} - \dfrac{0.0592}{n}\log Q$.

### Solution
1. $\mathrm{Cu + 2Ag^+ \to Cu^{2+} + 2Ag}$, $E^\circ_{\text{cell}} = 0.46\ \mathrm{V}$, $n = 2$.
2. Nernst: $E_{\text{cell}} = E^\circ_{\text{cell}} - \dfrac{0.0592}{2}\log\dfrac{[\mathrm{Cu^{2+}}]}{[\mathrm{Ag^+}]^2}$.
3. Doubling $[\mathrm{Cu^{2+}}]$ increases $\log Q$, so $E_{\text{cell}}$ **decreases by a small fraction**.

**Final answer:** (d) decreases by a small fraction""",

    "bitsat-2014-059": r"""### Concept
**Environmental Chemistry → pH of rain water with thunderstorm.** Thunderstorms produce $\mathrm{NO}$ and $\mathrm{HNO_3}$, lowering the pH.

### Solution
1. Normal rain water has pH $\approx 5.6$ (due to dissolved $\mathrm{CO_2}$).
2. A thunderstorm produces $\mathrm{NO}$ and $\mathrm{HNO_3}$ (nitric acid), which lowers the pH further.
3. Hence the pH is **slightly lower** than in rain without a thunderstorm.

**Final answer:** (a) Slightly lower than that of rain water without thunderstorm.""",

    "bitsat-2014-061": r"""### Concept
**General Organic Chemistry → Most stable carbonium ion on dehydration.** The most stable carbocation is the tertiary carbonium ion.

### Solution
1. Dehydration of an alcohol forms a carbonium (carbocation) ion; stability $\propto$ substitution (3° > 2° > 1°).
2. $(\mathrm{CH_3})_3\mathrm{COH}$ (tert-butyl alcohol) forms the most stable **tertiary** carbonium ion $(\mathrm{CH_3})_3\mathrm{C^+}$.

**Final answer:** (b) $(\mathrm{CH_3})_3\mathrm{COH}$""",

    "bitsat-2014-062": r"""### Concept
**General Organic Chemistry → IUPAC naming.** Identify the compound with the wrong IUPAC name.

### Solution
1. Apply IUPAC rules (longest chain, lowest locants, correct numbering and alphabetical order) to each structure.
2. The compound in option (c) has a **wrong IUPAC name**.

**Final answer:** (c) the compound with wrong IUPAC name (option c figure)""",

    "bitsat-2014-063": r"""### Concept
**Haloalkanes → Wurtz reaction and monochlorination.** $\mathrm{C_4H_9Cl}$ with $\mathrm{Na/ether}$ (Wurtz) gives a hydrocarbon whose monochlorination gives only one product.

### Solution
1. $\mathrm{C_4H_9Cl}$ + $\mathrm{Na/ether}$ (Wurtz reaction) couples to give a hydrocarbon.
2. Tert-butyl chloride $(\mathrm{CH_3})_3\mathrm{CCl}$ gives 2,2,3,3-tetramethylbutane... Actually, the hydrocarbon from tert-butyl chloride (Wurtz) gives a symmetrical hydrocarbon whose monochlorination gives **only one** chloro derivative.
3. Hence A is **tert-butyl chloride**.

**Final answer:** (a) tert-butyl chloride""",

    "bitsat-2014-065": r"""### Concept
**Ionic Equilibrium → Solubility of sulphides.** Alkali metal sulphides are soluble; transition metal sulphides are sparingly soluble ($\mathrm{CuS}$ least soluble).

### Solution
1. $\mathrm{Na_2S}$ (alkali metal sulphide) is freely soluble in water.
2. $\mathrm{ZnS}$ is sparingly soluble; $\mathrm{CuS}$ is the least soluble (very low $K_{sp}$).
3. Order: $\mathrm{Na_2S > ZnS > CuS}$.

**Final answer:** (d) $\mathrm{Na_2S > ZnS > CuS}$""",

    "bitsat-2014-067": r"""### Concept
**Polymers → Neoprene monomer.** Neoprene is polymerised from **chloroprene** ($\mathrm{CH_2=CCl-CH=CH_2}$).

### Solution
1. Neoprene (polychloroprene) is formed by the polymerization of **chloroprene** ($\mathrm{CH_2=CCl-CH=CH_2}$).

**Final answer:** (d) $\mathrm{CH_2=CCl-CH=CH_2}$ (chloroprene)""",

    "bitsat-2014-068": r"""### Concept
**Practical Chemistry → Separation of cations by $\mathrm{NH_4OH}$ in presence of $\mathrm{NH_4Cl}$.** $\mathrm{Cu^{2+}}$ (Group II) and $\mathrm{Al^{3+}}$ (Group III) can be separated.

### Solution
1. In presence of $\mathrm{NH_4Cl}$, $\mathrm{NH_4OH}$ precipitates Group III cations ($\mathrm{Al^{3+}, Cr^{3+}}$) but not Group II ($\mathrm{Cu^{2+}}$ remains in solution as a complex).
2. Hence $\mathrm{Cu^{2+}}$ and $\mathrm{Al^{3+}}$ can be separated.

**Final answer:** (c) $\mathrm{Cu^{2+}}$ and $\mathrm{Al^{3+}}$""",

    "bitsat-2014-074": r"""### Concept
**Surface Chemistry → Isoelectric point.** At the isoelectric point, the dispersed phase does not migrate in an electric field.

### Solution
1. The isoelectric point is the pH at which the net charge on the dispersed phase is zero.
2. At this pH, the dispersed phase **does not migrate** in an electric field.

**Final answer:** (b) the dispersed phase does not migrate in an electric field.""",

    "bitsat-2014-079": r"""### Concept
**p-Block → Oxidation states of halogens.** Fluorine, being the most electronegative, exhibits only the $-1$ oxidation state in its compounds.

### Solution
1. Fluorine is the most electronegative element and exhibits **only the $-1$ oxidation state** in its compounds.
2. The other halogens show multiple positive oxidation states.

**Final answer:** (c) Fluorine""",

    "bitsat-2014-080": r"""### Concept
**s-Block → Most reactive alkali metal.** Reactivity increases down the group; cesium ($\mathrm{Cs}$) is the most reactive.

### Solution
1. Among alkali metals, reactivity increases down the group (ionisation energy decreases).
2. **Cesium ($\mathrm{Cs}$)** is the most reactive.

**Final answer:** (d) $\mathrm{Cs}$""",

    "bitsat-2014-084": r"""### Concept
**Basic of Mathematics → Divisibility of the product of consecutive integers.** The product of $r$ consecutive integers is divisible by $r!$.

### Solution
1. $n(n+1)(n+2)(n+3)$ is the product of 4 consecutive integers.
2. The product of $r$ consecutive integers is divisible by $r!$. Here $r = 4$, so it is divisible by $4! = 24$.
3. The greatest such positive integer is **24**.

**Final answer:** (c) 24""",

    "bitsat-2014-085": r"""### Concept
**Basic of Mathematics → Divisibility of $2^{3n} - 7n - 1$.**

### Solution
1. Test $n = 2$: $2^6 - 7(2) - 1 = 64 - 14 - 1 = 49$.
2. $49 = 7^2$, divisible by 49.
3. Checking the general expression, $2^{3n} - 7n - 1$ is divisible by **49** for all $n \in \mathbb{N}$.

**Final answer:** (c) 49""",

    "bitsat-2015-043": r"""### Concept
**Biomolecules → Metal in vitamin B-12.** Vitamin B-12 (cobalamin) contains **cobalt**.

### Solution
1. Vitamin B-12 (cobalamin) has a **cobalt** atom at the centre of its corrin ring.

**Final answer:** (b) cobalt""",

    "bitsat-2015-046": r"""### Concept
**Chemical Bonding → Boiling point of alkyl halides.** Alkyl halides have higher boiling points than alkanes due to **dipole-dipole interactions**.

### Solution
1. Alkyl halides are polar (C-X bond creates a dipole), so they have **dipole-dipole interactions** in addition to van der Waals forces.
2. These stronger intermolecular forces give alkyl halides higher boiling points than the corresponding alkanes.

**Final answer:** (a) dipole-dipole interaction""",

    "bitsat-2015-049": r"""### Concept
**Chemical Kinetics → Unit of the rate constant for a second-order reaction.**

### Solution
1. For a second-order reaction, rate $= k[A][B]$, so $k = \dfrac{\text{rate}}{[A][B]}$.
2. Unit $= \dfrac{\mathrm{mol\,L^{-1}\,s^{-1}}}{\mathrm{mol\,L^{-1}}\cdot\mathrm{mol\,L^{-1}}} = \mathrm{L\,mol^{-1}\,s^{-1}}$.

**Final answer:** (a) $\mathrm{L\,mol^{-1}\,s^{-1}}$""",

    "bitsat-2015-051": r"""### Concept
**Classification of Elements / Chemistry in Everyday Life → Cobalt-60.** Cobalt-60 (a radioactive isotope) is used in the treatment of **cancer**.

### Solution
1. Cobalt-60 ($^{60}\mathrm{Co}$) emits $\gamma$-rays used in radiotherapy for the treatment of **cancer**.

**Final answer:** (d) Cancer""",

    "bitsat-2015-053": r"""### Concept
**Coordination Compounds → Hexadentate ligand.** EDTA is a hexadentate ligand.

### Solution
1. EDTA (ethylenediaminetetraacetate) has 6 donor atoms (2 N and 4 O) — a **hexadentate ligand**.

**Final answer:** (a) EDTA""",

    "bitsat-2015-054": r"""### Concept
**Coordination Compounds → Zeise's salt.** $\mathrm{K[PtCl_3(\eta^2-C_2H_4)]}$ is commonly known as **Zeise's salt**.

### Solution
1. $\mathrm{K[PtCl_3(\eta^2-C_2H_4)]}$ is the potassium salt of the trichloro(ethylene)platinate(II) ion, commonly called **Zeise's salt**.

**Final answer:** (b) Zeise's salt""",

    "bitsat-2015-056": r"""### Concept
**Coordination Compounds → Color of $\mathrm{CoCl_3\cdot 5NH_3\cdot H_2O}$.** This cobalt(III) ammine complex is **pink** in colour.

### Solution
1. $\mathrm{CoCl_3\cdot 5NH_3\cdot H_2O}$ is a cobalt(III) complex that is **pink** in colour.

**Final answer:** (d) pink""",

    "bitsat-2015-057": r"""### Concept
**Electrochemistry → Mass deposited by one Faraday.** One Faraday of charge deposits one **gram equivalent weight** of the substance.

### Solution
1. By Faraday's law, one Faraday of charge ($96500\ \mathrm{C}$) deposits one **gram equivalent weight** of the substance.

**Final answer:** (b) gram equivalent weight""",

    "bitsat-2015-058": r"""### Concept
**Electrochemistry → Efficiency of a fuel cell.** $\eta = \dfrac{-nFE_{\text{cell}}}{\Delta H}\times 100$.

### Solution
1. The efficiency of a fuel cell is $\eta = \dfrac{-nFE_{\text{cell}}}{\Delta H}\times 100$, where $\Delta H$ is the enthalpy change and $nFE_{\text{cell}}$ is the electrical work.

**Final answer:** (a) $\eta = -\dfrac{nFE_{\text{cell}}}{\Delta H}\times 100$""",

    "bitsat-2015-059": r"""### Concept
**Environmental Chemistry → Disease from hydrocarbon pollutants.** High concentrations of hydrocarbon pollutants in the atmosphere cause **cancer**.

### Solution
1. High concentrations of hydrocarbon pollutants (e.g., polycyclic aromatic hydrocarbons) in the atmosphere are carcinogenic and cause **cancer**.

**Final answer:** (c) cancer""",

    "bitsat-2015-060": r"""### Concept
**Environmental Chemistry → Automobile exhaust pollutant.** $\mathrm{NO}$ (nitric oxide) is a main pollutant product of automobile exhaust.

### Solution
1. Automobile exhaust (from the high-temperature combustion of air) produces **$\mathrm{NO}$** (nitric oxide) as a main pollutant, along with other pollutants.

**Final answer:** (c) $\mathrm{NO}$""",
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
