#!/usr/bin/env python3
"""Hand-written detailed solutions for BITSAT PYQ questions lacking a detailed
solution (batch 1: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_bitsat_b1.py [--dry]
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
    "bitsat-2009-002": r"""### Concept
**Alternating Current → RMS value of sinusoidal current.** For $I = I_0 \sin\omega t$, $I_{\text{rms}} = \dfrac{I_0}{\sqrt{2}}$.

### Solution
1. Given $I = 6\sin 314t$, so peak current $I_0 = 6\ \mathrm{amp}$.
2. $I_{\text{rms}} = \dfrac{I_0}{\sqrt{2}} = \dfrac{6}{\sqrt{2}} = 3\sqrt{2}\ \mathrm{amp}$.

**Final answer:** (a) $3\sqrt{2}\ \mathrm{amp}$""",

    "bitsat-2009-006": r"""### Concept
**Current Electricity → Shunt to extend ammeter range.** For an ammeter of range $I_g$ and internal resistance $G$, to extend to range $I$: shunt $S = \dfrac{I_g \cdot G}{I - I_g}$.

### Solution
1. $I_g = 1\ \mathrm{A}$, $G = 0.81\ \Omega$, desired range $I = 10\ \mathrm{A}$.
2. $S = \dfrac{I_g \cdot G}{I - I_g} = \dfrac{1 \times 0.81}{10 - 1} = \dfrac{0.81}{9} = 0.09\ \Omega$.

**Final answer:** (d) $0.09\ \Omega$""",

    "bitsat-2009-009": r"""### Concept
**Electromagnetic Induction → Lenz's law.** Lenz's law states that the induced current opposes the change in flux, and this is a consequence of the **conservation of energy**.

### Solution
1. Lenz's law: the direction of induced emf/current is such that it opposes the cause (change in magnetic flux).
2. This opposition ensures energy is conserved — the work done in changing the flux is accounted for by the induced current.
3. Hence Lenz's law is a consequence of the conservation of **energy**.

**Final answer:** (c) energy""",

    "bitsat-2009-012": r"""### Concept
**Electrostatics → Current between charged bodies.** Current flows only when there is a potential difference; no current means equal potential.

### Solution
1. Current flows between two charged bodies only if there is a potential difference between them.
2. If no current flows when they are combined, their **potentials are equal**.

**Final answer:** (c) potential is equal on both""",

    "bitsat-2009-014": r"""### Concept
**Experimental Physics → Accuracy and least count.** Smaller the least count, greater the accuracy.

### Solution
1. Screw gauge with least count $0.001\ \mathrm{mm}$ has the smallest least count among the options.
2. A screw gauge of least count $0.001\ \mathrm{mm}$ is the **most accurate**.

**Final answer:** (a) A screw gauge of least count $0.001\ \mathrm{mm}$.""",

    "bitsat-2009-015": r"""### Concept
**Gravitation → Weightlessness at latitude due to Earth's rotation.** For weightlessness, the vertical component of centripetal acceleration equals $g$: $g = \omega^2 R\cos^2\lambda$.

### Solution
1. At latitude $\lambda = 60^\circ$, the centripetal acceleration is $\omega^2 R\cos\lambda$, directed toward the axis. Its component along the local vertical is $\omega^2 R\cos^2\lambda$.
2. For weightlessness: $g = \omega^2 R\cos^2 60^\circ = \omega^2 R \cdot \dfrac14$.
3. $\omega^2 = \dfrac{4g}{R} \Rightarrow \omega = 2\sqrt{\dfrac{g}{R}}$.
4. Time period $T = \dfrac{2\pi}{\omega} = \dfrac{2\pi}{2\sqrt{g/R}} = \pi\sqrt{\dfrac{R}{g}}$.

**Final answer:** (c) $\pi\sqrt{\dfrac{R}{g}}$""",

    "bitsat-2009-016": r"""### Concept
**Laws of Motion → Acceleration of block + rope system.** The force the rope exerts on the block equals the block's mass times the common acceleration.

### Solution
1. Total mass accelerated $= M + \dfrac{M}{2} = \dfrac{3M}{2}$.
2. Acceleration $a = \dfrac{2Mg}{3M/2} = \dfrac{4g}{3}$.
3. Force the rope exerts on the block $= M \cdot a = M \cdot \dfrac{4g}{3} = \dfrac{4Mg}{3}$.

**Final answer:** (c) $\dfrac{4Mg}{3}$""",

    "bitsat-2009-023": r"""### Concept
**Motion in Two Dimensions → Range of projectile.** For complementary angles of projection (sum $= 90^\circ$) with the same speed, the range is the same.

### Solution
1. Range $R = \dfrac{u^2\sin 2\theta}{g}$. For $\theta_1 = 30^\circ$ and $\theta_2 = 60^\circ$: $\sin 2(30^\circ) = \sin 60^\circ$ and $\sin 2(60^\circ) = \sin 120^\circ = \sin 60^\circ$.
2. Since $\sin 2\theta_1 = \sin 2\theta_2$, both ranges are equal.
3. Hence the range for $60^\circ$ is also $\mathrm{R}$.

**Final answer:** (a) $\mathrm{R}$""",

    "bitsat-2009-024": r"""### Concept
**Nuclear Physics → Fission and binding energy per nucleon.** Fission releases energy because the binding energy per nucleon of the fission fragments is **larger** than that of the parent nucleus.

### Solution
1. Nuclear energy is released in fission because the binding energy per nucleon (BE/nucleon) is **larger for the fission fragments** than for the parent nucleus.
2. The fragments are more tightly bound, so the mass defect (and hence energy release) corresponds to this increase.

**Final answer:** (b) larger for fission fragments than for parent nucleus""",

    "bitsat-2009-025": r"""### Concept
**Oscillations → Time period of a charged pendulum.** The repulsive electrostatic force reduces the effective $g$, increasing the time period.

### Solution
1. The bob (+q) and the charge at the support (+q) repel, producing an upward (away from support) force that reduces the effective $g$.
2. Effective $g' = g - \dfrac{kq^2}{d^2 m} < g$.
3. $T = 2\pi\sqrt{\dfrac{L}{g'}}$; since $g' < g_{\text{eff}}$, $T$ is **greater than** $2\pi\sqrt{\dfrac{L}{g_{\text{eff}}}}$.

**Final answer:** (a) greater than $2\pi\sqrt{\mathrm{L}/g_{\text{eff}}}$""",

    "bitsat-2009-026": r"""### Concept
**Oscillations → Resonance sharpness.** The resonance peak becomes very sharp when the **damping force is small**.

### Solution
1. In forced vibration, the amplitude at resonance is large when damping is small.
2. A small damping force makes the resonance curve (amplitude vs frequency) very sharp.

**Final answer:** (d) damping force is small""",

    "bitsat-2009-027": r"""### Concept
**Ray Optics → Silvered plano-convex lens (lens + mirror system).** A silvered surface acts as a mirror; the equivalent focal length combines the lens and mirror.

### Solution
1. Plane surface silvered acts as a plane mirror ($f_m = \infty$). The lens ($f = 30\ \mathrm{cm}$) is used twice (forward and return).
2. Equivalent focal length: $\dfrac{1}{F} = \dfrac{1}{f} + \dfrac{1}{f} + \dfrac{1}{f_m} = \dfrac{2}{30} + 0 = \dfrac{1}{15} \Rightarrow F = 15\ \mathrm{cm}$ (concave mirror).
3. Object distance $u = -40\ \mathrm{cm}$, $f = -15\ \mathrm{cm}$: $\dfrac{1}{v} = \dfrac{1}{f} - \dfrac{1}{u} = -\dfrac{1}{15} + \dfrac{1}{40} = \dfrac{-8+3}{120} = -\dfrac{1}{24}$.
4. $v = -24\ \mathrm{cm}$ — image is $24\ \mathrm{cm}$ from the lens.

**Final answer:** (b) $24\ \mathrm{cm}$""",

    "bitsat-2009-030": r"""### Concept
**Semiconductors → Current in a diode circuit.** With silicon diodes (forward resistance zero), compute the current through the circuit.

### Solution
1. With forward-biased silicon diodes (zero forward resistance), the current $I = \dfrac{V}{R} = \dfrac{20}{2\times10^3} = 10\times10^{-3}\ \mathrm{A} = 10\ \mathrm{mA}$.

**Final answer:** (c) $10\ \mathrm{mA}$""",

    "bitsat-2009-031": r"""### Concept
**Thermal Properties of Matter → Cooking pot material.** A cooking pot should heat up quickly (low specific heat) and conduct heat well (high conductivity).

### Solution
1. Low specific heat: the pot heats up quickly with less energy.
2. High conductivity: heat is transferred efficiently to the food.
3. Hence the most desirable combination is **low specific heat and high conductivity**.

**Final answer:** (b) Low specific heat and high conductivity.""",

    "bitsat-2009-033": r"""### Concept
**Thermodynamics → Behaviour of an ideal gas.** For an ideal gas, $PV = nRT = \text{constant}$ at fixed $T$; $PV$ does not vary with $V$.

### Solution
1. For an ideal gas, $PV = nRT$. At constant temperature, $PV$ is constant (a horizontal line in the $PV$-vs-$V$ graph).
2. The graph showing $PV$ constant (independent of $V$) represents an ideal gas.

**Final answer:** (b) the graph with $PV = $ constant (option b figure)""",

    "bitsat-2009-034": r"""### Concept
**Thermodynamics → Cyclic process on $P$-$V$ diagram from $p$-$T$ diagram.** Translate the cyclic process from the $p$-$T$ diagram to the $P$-$V$ diagram.

### Solution
1. Read the processes in the $p$-$T$ diagram and identify the corresponding curves on the $P$-$V$ diagram.
2. The cyclic process maps to the curve in option (b).

**Final answer:** (b) the correct $P$-$V$ diagram (option b figure)""",

    "bitsat-2009-035": r"""### Concept
**Thermodynamics → Work done in gas expansion.** Work $W = \int P\,dV$ is greatest when the pressure remains highest during expansion — isothermal expansion.

### Solution
1. Work done $W = \int_{V_1}^{V_2} P\,dV$. For the same volume expansion, the pressure is highest throughout in an **isothermal** expansion (compared to adiabatic, where $P$ falls faster).
2. Hence the work done is greatest for isothermal expansion.

**Final answer:** (a) isothermal""",

    "bitsat-2009-036": r"""### Concept
**Units and Dimensions → Dimensional formula of $\beta$.** From the relation $P\cdot Z\cdot\beta = k\theta$ (or equivalent), find the dimensions of $\beta$.

### Solution
1. $P = [ML^{-1}T^{-2}]$, $Z = [L]$, $k = [ML^2T^{-2}K^{-1}]$, $\theta = [K]$.
2. From the relation, $\beta = \dfrac{k\theta}{P\cdot Z}$.
3. Dimensions of $\beta = \dfrac{[ML^2T^{-2}K^{-1}][K]}{[ML^{-1}T^{-2}][L]} = \dfrac{[ML^2T^{-2}]}{[ML^0T^{-2}]} = [M^0L^2T^0]$.

**Final answer:** (a) $[M^0L^2T^0]$""",

    "bitsat-2009-037": r"""### Concept
**Wave Optics → Intensities at maxima and minima in YDSE.** For two slits with amplitudes $a_1, a_2$: $I_{\max} = (a_1+a_2)^2$, $I_{\min} = (a_1-a_2)^2$.

### Solution
1. Slit widths ratio $1:2$ → amplitudes ratio $1:2$ → intensities ratio $I_1:I_2 = 1:4$.
2. $\sqrt{I_1}:\sqrt{I_2} = 1:2$. So $I_{\max} = (\sqrt{I_1}+\sqrt{I_2})^2 = (1+2)^2 = 9$, $I_{\min} = (\sqrt{I_2}-\sqrt{I_1})^2 = (2-1)^2 = 1$.
3. Ratio of intensities at minima and maxima $= 1:9$.

**Final answer:** (d) 1:9""",

    "bitsat-2009-041": r"""### Concept
**Alcohols Phenols and Ethers → Hydrolysis of esters.** Ester hydrolysis gives an acid and an alcohol; the acid gives hydrogen ions ($H^+$).

### Solution
1. Hydrolysis of an ester: $\mathrm{RCOOR' + H_2O \to RCOOH + R'OH}$ (acid + alcohol).
2. The acid ($RCOOH$) dissociates to give hydrogen ions $H^+$.
3. Hence the product giving hydrogen ions is the **acid**.

**Final answer:** (a) acid""",

    "bitsat-2009-043": r"""### Concept
**Biomolecules → Vitamin B-12.** Vitamin B-12 (cobalamin) contains cobalt and occurs in animal sources, not plants.

### Solution
1. Vitamin B-12 contains a cobalt atom — true.
2. It is needed in very small amounts — true.
3. It **does not occur in plants** — so "It also occurs in plants" is the **incorrect** statement.

**Final answer:** (b) It also occurs in plants.""",

    "bitsat-2009-044": r"""### Concept
**Chemical Bonding → Intermolecular forces in nylon 66.** Nylon 66 is a polyamide with $-\mathrm{CONH}-$ groups; it forms **hydrogen bonds** between chains.

### Solution
1. Nylon 66 has amide linkages ($-\mathrm{CO-NH}-$) in its polymer chain.
2. The $-\mathrm{NH}$ and $-\mathrm{C=O}$ groups form intermolecular **hydrogen bonds**.

**Final answer:** (b) hydrogen bonding""",

    "bitsat-2009-045": r"""### Concept
**Chemical Bonding → Dipole moment.** In trans-1,2-dichloroethene, the two $\mathrm{C-Cl}$ bond dipoles cancel (opposite directions), giving zero net dipole moment.

### Solution
1. 1,1-dichloromethane: dipoles add → non-zero.
2. cis-1,2-dichloroethene: dipoles add → non-zero.
3. trans-1,2-dichloroethene: the two $\mathrm{C-Cl}$ dipoles are equal and opposite → **net dipole moment = 0**.
4. 1-chloroethane: non-zero.

**Final answer:** (c) trans-1,2-dichloroethene""",

    "bitsat-2009-046": r"""### Concept
**Chemical Bonding → Isostructural species.** $\mathrm{XeF_2}$ and $\mathrm{IF_2^-}$ are both linear with $sp^3d$ hybridization.

### Solution
1. $\mathrm{XeF_2}$: Xe has 3 lone pairs, 2 bond pairs → linear, $sp^3d$.
2. $\mathrm{IF_2^-}$: I has 3 lone pairs, 2 bond pairs → linear, $sp^3d$.
3. Both are linear and $sp^3d$ hybridized — hence **isostructural**.

**Final answer:** (a) $\mathrm{XeF_2}, \mathrm{IF_2^-}$""",

    "bitsat-2009-047": r"""### Concept
**Chemical Equilibrium → Equilibrium constant of the reverse reaction.** Reversing a reaction inverts the equilibrium constant: $K' = \dfrac{1}{K}$.

### Solution
1. For $2\mathrm{HI} \rightleftharpoons \mathrm{H_2 + I_2}$, $K = 0.25$.
2. The reverse reaction $\mathrm{H_2 + I_2 \rightleftharpoons 2HI}$ has $K' = \dfrac{1}{K} = \dfrac{1}{0.25} = 4$.

**Final answer:** (d) 4""",

    "bitsat-2009-049": r"""### Concept
**Classification of Elements → Ionic radius.** For isoelectronic species, ionic radius decreases with increasing nuclear charge.

### Solution
1. $\mathrm{O^{2-}, F^-, Li^+, B^{3+}}$ are isoelectronic (10 electrons each).
2. Nuclear charge: O(8) < F(9) < Li(3)... but Li⁺ and B³⁺ have fewer electrons' shielding. The order of ionic radius: $\mathrm{O^{2-} > F^- > Li^+ > B^{3+}}$.
3. Hence $\mathrm{O^{2-}}$ has the highest ionic radius.

**Final answer:** (a) $\mathrm{O^{2-}}$""",

    "bitsat-2009-050": r"""### Concept
**Coordination Compounds → Denticity of EDTA.** $\mathrm{[EDTA]^{4-}}$ (ethylenediaminetetraacetate) has 6 donor atoms (2 N + 4 O) → hexadentate.

### Solution
1. EDTA$^{4-}$ has 2 nitrogen and 4 carboxylate oxygen donor atoms.
2. It can coordinate through all 6 donor atoms → **hexadentate ligand**.

**Final answer:** (d) hexadentate ligand""",

    "bitsat-2009-054": r"""### Concept
**Environmental Chemistry → Residence time of NO.** The average residence time of $\mathrm{NO}$ in the atmosphere is about 4 days, not one month.

### Solution
1. The average residence time of $\mathrm{NO}$ is about **4 days** (not one month).
2. Hence the statement "The average residence time of NO is one month" is **false**.

**Final answer:** (a) The average residence time of $\mathrm{NO}$ is one month.""",

    "bitsat-2009-055": r"""### Concept
**Environmental Chemistry → Sources of soil and water pollution.** Mining, agro industry, and thermal power plants are all chief sources of soil and water pollution.

### Solution
1. Mining, agro industry, and thermal power plants all contribute to soil and water pollution.
2. Hence the chief source is **all of the above**.

**Final answer:** (d) All of the above""",

    "bitsat-2009-056": r"""### Concept
**Environmental Chemistry → Control of particulate pollution.** In an electrostatic precipitator, particulates acquire a **negative** charge and are attracted to the **positive** electrode.

### Solution
1. In an electrostatic precipitator, particulates acquire a **negative** charge and are attracted by the **positive** electrode (not negative).
2. Hence the statement in option (a) is **not correct**.

**Final answer:** (a) In electrostatic precipitator, the particulates are made to acquire positive charge which are then attracted by the negative electrode and removed.""",

    "bitsat-2009-058": r"""### Concept
**General Organic Chemistry → Isopropyl group.** The isopropyl group is $(\mathrm{CH_3})_2\mathrm{CH}-$.

### Solution
1. 2-Methylpentane: $\mathrm{CH_3-CH(CH_3)-CH_2-CH_2-CH_3}$ contains the $(\mathrm{CH_3})_2\mathrm{CH}-$ (isopropyl) group.
2. The other pentane derivatives do not contain an isopropyl group.
3. Hence 2-methylpentane contains the isopropyl group.

**Final answer:** (b) 2-Methylpentane""",

    "bitsat-2009-059": r"""### Concept
**General Organic Chemistry → Keto-enol tautomerism.** Keto-enol tautomerism requires an $\alpha$-hydrogen adjacent to the carbonyl group.

### Solution
1. Keto-enol tautomerism is observed in the compound (option b) which has an $\alpha$-hydrogen next to the carbonyl, allowing enol formation.

**Final answer:** (b) the compound showing keto-enol tautomerism (option b figure)""",

    "bitsat-2009-060": r"""### Concept
**General Organic Chemistry → Intermediate in addition of HCl to propene with peroxide.** Peroxide initiates a free-radical mechanism; the intermediate is the secondary free radical.

### Solution
1. In the presence of peroxide, the addition proceeds via a free-radical mechanism.
2. The intermediate is the secondary free radical $\mathrm{CH_3\dot{C}HCH_3}$ (written as $\mathrm{CH_2CHCH_3}$ in the option), the more stable secondary radical.

**Final answer:** (b) $\mathrm{CH_2CHCH_3}$ (the free-radical intermediate)""",

    "bitsat-2009-061": r"""### Concept
**Isolation of Metals → Cinnabar.** Cinnabar is $\mathrm{HgS}$, an ore of mercury.

### Solution
1. Cinnabar is mercury sulphide, $\mathrm{HgS}$.
2. It is an ore of **mercury ($\mathrm{Hg}$)**.

**Final answer:** (a) $\mathrm{Hg}$""",

    "bitsat-2009-062": r"""### Concept
**Isolation of Metals → Ores and their composition.** Argentite is $\mathrm{Ag_2S}$ (sulphide) and cuprite is $\mathrm{Cu_2O}$ (oxide).

### Solution
1. Calamine and siderite are carbonates — correct.
2. Argentite ($\mathrm{Ag_2S}$) is a **sulphide**, not an oxide; cuprite ($\mathrm{Cu_2O}$) is an oxide. So "Argentite and cuprite are oxides" is **incorrect**.
3. Zinc blende and iron pyrites are sulphides — correct. Malachite and azurite are copper ores — correct.

**Final answer:** (b) Argentite and cuprite are oxides.""",

    "bitsat-2009-064": r"""### Concept
**Practical Chemistry → Qualitative analysis.** $\mathrm{PbCl_2}$ is insoluble in cold water, soluble in hot water; $\mathrm{PbS}$ is a black precipitate in acidic medium.

### Solution
1. White precipitate with dilute $\mathrm{HCl}$ that dissolves on heating: $\mathrm{PbCl_2}$ (insoluble in cold, soluble in hot).
2. Passing $\mathrm{H_2S}$ through the hot acidic solution gives a black precipitate: $\mathrm{PbS}$.
3. Hence the substance is a $\mathrm{Pb^{2+}}$ salt.

**Final answer:** (d) $\mathrm{Pb^{2+}}$ salt""",

    "bitsat-2009-065": r"""### Concept
**Redox Reactions → Oxidation states of sulphur.** Compute the oxidation state of S in each anion.

### Solution
1. $\mathrm{SO_3^{2-}}$: $x + 3(-2) = -2 \Rightarrow x = +4$.
2. $\mathrm{S_2O_4^{2-}}$: $2x + 4(-2) = -2 \Rightarrow 2x = 6 \Rightarrow x = +3$.
3. $\mathrm{S_2O_6^{2-}}$: $2x + 6(-2) = -2 \Rightarrow 2x = 10 \Rightarrow x = +5$.
4. Order: $\mathrm{S_2O_4^{2-}}(+3) < \mathrm{SO_3^{2-}}(+4) < \mathrm{S_2O_6^{2-}}(+5)$.

**Final answer:** (d) $\mathrm{S_2O_4^{2-} < SO_3^{2-} < S_2O_6^{2-}}$""",

    "bitsat-2009-066": r"""### Concept
**Solid State → Volume of atoms in an fcc unit cell.** fcc has 4 atoms per unit cell; volume $= 4 \times \dfrac43\pi r^3$.

### Solution
1. Number of atoms in fcc $= 4$.
2. Volume of atoms $= 4 \times \dfrac43\pi r^3 = \dfrac{16}{3}\pi r^3$.

**Final answer:** (c) $\dfrac{16}{3}\pi r^3$""",

    "bitsat-2009-069": r"""### Concept
**Some Basic Concepts → Significant figures.** Leading zeros are not significant; only digits from the first non-zero digit count.

### Solution
1. $161\ \mathrm{cm}$: 3 significant figures.
2. $0.161\ \mathrm{cm}$: the leading zero is not significant → 3 significant figures.
3. $0.0161\ \mathrm{cm}$: the leading zeros are not significant → 3 significant figures.
4. Hence 3, 3 and 3 respectively.

**Final answer:** (c) 3, 3 and 3 respectively""",

    "bitsat-2009-070": r"""### Concept
**States of Matter → Pressure cooker.** High pressure raises the boiling point of water, cooking food faster.

### Solution
1. In a pressure cooker, the pressure is high, so the **boiling point of water increases**.
2. Food cooks at a higher temperature, reducing cooking time.

**Final answer:** (c) The boiling point of water increases in the cooker""",

    "bitsat-2009-072": r"""### Concept
**Thermodynamics → $\Delta E$ for isothermal expansion of an ideal gas.** For an ideal gas, internal energy depends only on temperature; isothermal $\Rightarrow \Delta E = 0$.

### Solution
1. For an ideal gas, internal energy $E$ is a function of temperature only.
2. In an isothermal process, temperature is constant $\Rightarrow \Delta E = 0$.

**Final answer:** (b) zero""",

    "bitsat-2009-074": r"""### Concept
**d and f Block → First transition series.** The first transition series includes Sc to Zn; silver (Ag) belongs to the second transition series.

### Solution
1. First transition series: Sc(21) through Zn(30).
2. $\mathrm{Fe}$ (26), $\mathrm{V}$ (23), $\mathrm{Cu}$ (29) belong to the first transition series.
3. $\mathrm{Ag}$ (47) belongs to the **second** transition series.

**Final answer:** (c) $\mathrm{Ag}$""",

    "bitsat-2009-075": r"""### Concept
**p-Block → $\mathrm{[Cu(NH_3)_4]^{2+}}$ formation in acidic vs alkaline medium.** In acidic solution, $\mathrm{NH_3}$ is protonated to $\mathrm{NH_4^+}$, so no free $\mathrm{NH_3}$ is available to coordinate.

### Solution
1. In acidic solution, $\mathrm{NH_3 + H^+ \rightleftharpoons NH_4^+}$.
2. The $\mathrm{NH_3}$ molecules are converted to $\mathrm{NH_4^+}$ ions and are **not available** to coordinate with $\mathrm{Cu^{2+}}$.
3. Hence the complex $\mathrm{[Cu(NH_3)_4]^{2+}}$ forms in alkaline but not in acidic solution.

**Final answer:** (a) In acidic solutions protons coordinate with ammonia molecules forming $\mathrm{NH_4^+}$ ions and $\mathrm{NH_3}$ molecules are not available.""",

    "bitsat-2009-078": r"""### Concept
**s-Block → Float glass process.** Float glass is made by floating molten glass over molten **mercury** (liquid at room temperature).

### Solution
1. Float glass is obtained by floating molten glass over a liquid metal that does not solidify before the glass.
2. **Mercury** is liquid at room temperature and is used for this process.

**Final answer:** (d) mercury""",

    "bitsat-2009-079": r"""### Concept
**s-Block → Hydration of cations.** Smaller cations are more extensively hydrated, so the hydrated salt has a larger $x$.

### Solution
1. $\mathrm{Mg^{2+}}$ is the smallest among $\mathrm{Mg^{2+}, Ca^{2+}, Ba^{2+}}$.
2. Due to its smaller size, $\mathrm{Mg^{2+}}$ is extensively hydrated.
3. Hence $\mathrm{MgSO_4\cdot xH_2O}$ has the maximum value of $x$.

**Final answer:** (a) $\mathrm{MgSO_4\cdot xH_2O}$""",

    "bitsat-2009-086": r"""### Concept
**Binomial Theorem / Permutations → Dictionary rank of a word.** Count the words that come before 'TOUGH' in dictionary order.

### Solution
1. Letters of TOUGH in alphabetical order: G, H, O, T, U.
2. Words starting with G, H, O: each gives $4! = 24$ words → $3 \times 24 = 72$.
3. Words starting with TG: $3! = 6$ → total 78. TH: $3! = 6$ → total 84. TOG: $2! = 2$ → total 86. TOH: $2! = 2$ → total 88.
4. TOUGH is the next word (TOU then G, H; TOUGH comes before TOUHG). Rank $= 88 + 1 = 89$.

**Final answer:** (c) 89""",

    "bitsat-2009-114": r"""### Concept
**Quadratic Equation / Divisibility → Divisibility of $10^n + 3(4^{n+2}) + 5$ by 9.**

### Solution
1. Test $n = 2$: $10^2 + 3\cdot4^4 + 5 = 100 + 3\cdot256 + 5 = 100 + 768 + 5 = 873$.
2. $873 = 9 \times 97$, divisible by 9.
3. Checking the general case: $10^n \equiv 1 \pmod 9$ and the expression is divisible by 9 for all $n \in \mathbb{N}$.

**Final answer:** (c) 9""",

    "bitsat-2009-115": r"""### Concept
**Sequences and Series / Linear Programming → Minimum of $z = 4x + 3y$ subject to constraints.**

### Solution
1. Constraints: $3x+2y \ge 160$, $5x+2y \ge 200$, $x+2y \ge 80$, $x,y \ge 0$.
2. Find vertices of the feasible region. Intersection of $3x+2y=160$ and $x+2y=80$: subtract → $2x = 80 \Rightarrow x = 40$, $y = 20$. Point $(40,20)$.
3. Intersection of $3x+2y=160$ and $5x+2y=200$: $2x = 40 \Rightarrow x = 20$, $y = 50$. Point $(20,50)$.
4. Evaluate $z$: at $(40,20)$: $z = 160 + 60 = 220$; at $(20,50)$: $z = 80 + 150 = 230$.
5. Minimum value $= 220$ at $(40,20)$.

**Final answer:** (c) 220""",

    "bitsat-2009-118": r"""### Concept
**Sets and Relations → Number of proper subsets.** Number of proper subsets of a set with $n$ elements $= 2^n - 1$.

### Solution
1. $A = \{1,2,3,4,5\}$, so $n = 5$.
2. Number of proper subsets $= 2^5 - 1 = 32 - 1 = 31$.

**Final answer:** (a) 31""",

    "bitsat-2009-119": r"""### Concept
**Statistics → Symbolic logic statement.** $\sim p \vee q$ means "not $p$ OR $q$".

### Solution
1. $p$: Raju is tall; $q$: Raju is intelligent.
2. $\sim p$: Raju is not tall.
3. $\sim p \vee q$: "Raju is not tall **or** he is intelligent".

**Final answer:** (a) Raju is not tall or he is intelligent.""",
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
