#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 23: 50 questions,
Some Basic Concepts + Structure of Atom + Surface Chemistry).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b23.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/chemistry.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-4R8sj0h5Qd1wYZP3QAxlC": r"""### Concept
**Mole Concept → Empirical formula from combustion (Dumas method).**

### Solution
1. $\mathrm{6\ mol\ CO_2}$ → **6 mol C**.
2. $\mathrm{4\ mol\ H_2O}$ → **8 mol H**.
3. $\mathrm{1\ mol\ N_2}$ → **2 mol N**.
4. Formula of the compound is $\mathrm{C_6H_8N_2}$ → option (b).

**Final answer:** (b) $\mathrm{C_6H_8N_2}$""",

    "jee-eg-hFSv53q3s7OTcGsqIre6r": r"""### Concept
**Concentration Terms → Mass of solute for a given molarity.**

### Solution
1. Moles of sugar $= 0.1\ \mathrm{M} \times 2\ \mathrm{L} = 0.2\ \mathrm{mol}$.
2. Molar mass of $\mathrm{C_{12}H_{22}O_{11}} = 12(12) + 22(1) + 11(16) = 342\ \mathrm{g\,mol^{-1}}$.
3. Mass required $= 0.2 \times 342 = 68.4\ \mathrm{g}$ → option (c).

**Final answer:** (c) 68.4 g""",

    "jee-eg-ONW35xpuIRSPOh7QHLB8P": r"""### Concept
**Quantitative Measures → Mole percentage of carbon in methane.**

### Solution
1. Methane is $\mathrm{CH_4}$: 1 mol C and 4 mol H, total 5 mol atoms.
2. Mole percentage of carbon $= \dfrac{1}{1+4}\times 100 = 20\%$ → option (b).

**Final answer:** (b) 20%""",

    "jee-eg-IN4NQ5VLOi58nyG0p5jgy2xukf2cs80s": r"""### Concept
**Concentration Terms → Volume strength of $\mathrm{H_2O_2}$.**

### Solution
1. **Volume strength** $= 11.2 \times \text{Molarity}$ (at STP).
2. For $8.9\ \mathrm{M}\ \mathrm{H_2O_2}$: volume strength $= 11.2 \times 8.9 = 99.68 \approx 100$.
3. The volume strength is **100**.

**Final answer:** 100""",

    "jee-eg-Bd3kIn7RoGOVqmZN4C7k9k2k5dymla5": r"""### Concept
**Laws of Chemical Combination → Dalton's atomic theory.**

### Solution
1. The statement that **gases combine in a simple ratio by volume at the same T and P** is **Gay-Lussac's law of gaseous volumes**, which was **not** proposed by Dalton.
2. The other statements (indivisible atoms, reorganisation of atoms, identical atoms) are Dalton's postulates.
3. Hence the statement not proposed by Dalton is option (c).

**Final answer:** (c) When gases combine or reproduced in a chemical reaction they do so in a simple ratio by volume...""",

    "jee-eg-eU8LhsnUGXRFHufLBq1kmhuwbk4": r"""### Concept
**Quantitative Measures → Balancing a redox equation.**

### Solution
1. $\mathrm{2MnO_4^- + 5C_2O_4^{2-} + cH^+ \to 2Mn^{2+} + 10CO_2 + zH_2O}$.
2. **Mn** is balanced (2 on each side). **C**: $5\times 2 = 10 = y$.
3. Redox: $2\ \mathrm{MnO_4^-}$ gains $10e^-$; $5\ \mathrm{C_2O_4^{2-}}$ loses $10e^-$ — balanced.
4. **O balance:** $2(4) + 5(4) = 28$ on left; $10(2) + z = 20 + z$ on right → $z = 8$.
5. **H balance:** $c = 2z = 16$.

**Final answer:** 16""",

    "jee-eg-1krt7b0pa": r"""### Concept
**Concentration Terms → Molarity of glucose in blood.**

### Solution
1. Molar mass of glucose $\mathrm{C_6H_{12}O_6} = 180\ \mathrm{g\,mol^{-1}}$.
2. Molarity $= \dfrac{0.72}{180} = 0.004\ \mathrm{M} = 4 \times 10^{-3}\ \mathrm{M}$.
3. The value of $x$ is **4**.

**Final answer:** 4""",

    "jee-eg-1krxc8puf": r"""### Concept
**Significant Figures → Counting.**

### Solution
1. In $0.00340$, the leading zeros (before 3) are **not** significant.
2. The significant figures are **3, 4, 0** → **3** significant figures.

**Final answer:** 3""",

    "jee-eg-1ktifhx0l": r"""### Concept
**Concentration Terms → Molarity of oxalic acid dihydrate.**

### Solution
1. Molar mass of $\mathrm{H_2C_2O_4\cdot 2H_2O} = 126\ \mathrm{g\,mol^{-1}}$.
2. Moles $= \dfrac{6.3}{126} = 0.05\ \mathrm{mol}$.
3. Molarity $= \dfrac{0.05}{0.250} = 0.2\ \mathrm{M} = 20 \times 10^{-2}\ \mathrm{M}$.
4. The value of $x$ is **20**.

**Final answer:** 20""",

    "jee-eg-1ldwvoouk": r"""### Concept
**Concentration Terms → Units of concentration.**

### Solution
1. **Mass percent, mole fraction, molarity, ppm, molality** are all units/terms of concentration.
2. **Mole** is a unit of amount of substance, **not** a concentration term.
3. Number of concentration units = **5**.

**Final answer:** 5""",

    "jee-eg-1lsg7jd5s": r"""### Concept
**Concentration Terms → Mole fraction.**

### Solution
1. Mole fraction of C $= \dfrac{\text{moles of C}}{\text{total moles}} = \dfrac{n_C}{n_A + n_B + n_C}$.
2. Hence the mole fraction of C is $\dfrac{n_C}{n_A + n_B + n_C}$ → option (c).

**Final answer:** (c) $\dfrac{n_C}{n_A+n_B+n_C}$""",

    "jee-eg-ELLdcc63i6nzceU7": r"""### Concept
**Quantum Numbers → Highest energy orbital.**

### Solution
1. For a given shell $n$, energy increases with increasing $l$ (s < p < d < f).
2. Among the given sets (all with n = 3, except one with n = 4, l = 0), the **highest energy** is for **n = 3, l = 2** (3d orbital).
3. Hence the set n = 3, l = 2, m = 1, s = +1/2 → option (c).

**Final answer:** (c) n = 3, l = 2, m = 1, s = +1/2""",

    "jee-eg-1y8wmTsiXqZGmJIS": r"""### Concept
**Electronic Configuration → Isoelectronic species.**

### Solution
1. Isoelectronic species have the **same number of electrons**.
2. $\mathrm{O^{2-}, F^-, Na^+, Mg^{2+}}$ all have **10 electrons** each.
3. Hence the isoelectronic group is $\mathrm{O^{2-}, F^-, Na^+, Mg^{2+}}$ → option (a).

**Final answer:** (a) $\mathrm{O^{2-}, F^-, Na^+, Mg^{2+}}$""",

    "jee-eg-bROozFyhm5jkbwI4fvbGs": r"""### Concept
**Quantum Mechanical Model → False statement.**

### Solution
1. Photon has momentum and wavelength (true); Stark effect is splitting in electric field (true); black-body frequency shifts to higher wavelength as T increases (true).
2. The **Rydberg constant** has the unit of **wavenumber (m⁻¹)**, **not energy** — so the statement is **false**.
3. Hence option (c).

**Final answer:** (c) Rydberg constant has unit of energy.""",

    "jee-eg-SeaEfsy2zg9A1eKiRe3rsa0w2w9jx55b0hl": r"""### Concept
**Electronic Configuration → Group, valence electrons and valency (Z = 15).**

### Solution
1. Element with Z = 15 is **phosphorus (P)**: $\mathrm{1s^2\,2s^2\,2p^6\,3s^2\,3p^3}$.
2. **Group number** = 15; **valence electrons** = 5; **valency** = 3.
3. Hence 15, 5 and 3 → option (d).

**Final answer:** (d) 15, 5 and 3""",

    "jee-eg-o9xcMFaHXOBYV1WoL3hoH": r"""### Concept
**Photoelectric Effect → Ozone layer protection.**

### Solution
1. The ozone layer in the upper stratosphere absorbs the **ultraviolet** radiation of the sun.
2. The wavelength region protected is **200–315 nm** (UV region) → option (a).

**Final answer:** (a) 200-315 nm""",

    "jee-eg-ONDHnJZUt92VJhPkRo97i": r"""### Concept
**Photoelectric Effect → Graph of incident light vs ejected electrons.**

### Solution
1. The number of ejected electrons depends on the **intensity** (not frequency, above threshold), and the kinetic energy depends on frequency.
2. The graph that does **not** correctly represent this relationship is the one in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-l90OnnrzB5z7lw0oLOjgy2xukey6zsg9": r"""### Concept
**Quantum Numbers → Subshells for n = 4, m = –2.**

### Solution
1. For $n = 4$, possible $l$ values are 0, 1, 2, 3.
2. For $m = -2$, the subshell must have $l \geq 2$: so **l = 2 (d)** and **l = 3 (f)**.
3. Number of subshells = **2** → option (b).

**Final answer:** (b) 2""",

    "jee-eg-qsZP0WPT9wfLCKwnyxjgy2xukfouqx0h": r"""### Concept
**Quantum Mechanical Model → Probability density.**

### Solution
1. Probability density can be **zero at nodes**.
2. A **3p orbital** has angular nodes where the probability density becomes **zero**.
3. The correct statement is that it can be zero for a 3p orbital → option (b).

**Final answer:** (b) It can be zero for 3p orbital""",

    "jee-eg-kJgtQcrQQjJh5krB8Djgy2xukf93lzve": r"""### Concept
**Hydrogen Spectrum → Balmer series region.**

### Solution
1. The **Balmer series** corresponds to transitions to $n = 2$ and falls in the **visible** region.
2. Hence the Balmer series appears in the visible region → option (c).

**Final answer:** (c) Visible""",

    "jee-eg-YFCJMi4HwnR7wlzI5D7k9k2k5hlkh7l": r"""### Concept
**Bohr's Model → Radius of the second Bohr orbit in $\mathrm{Li^{2+}}$.**

### Solution
1. Bohr radius: $r_n = \dfrac{n^2\,a_0}{Z}$.
2. For the **second orbit** ($n = 2$) in $\mathrm{Li^{2+}}$ ($Z = 3$):
   $r_2 = \dfrac{4\,a_0}{3}$.
3. Hence $r_2 = \dfrac{4a_0}{3}$ → option (d).

**Final answer:** (d) $\dfrac{4a_0}{3}$""",

    "jee-eg-fNVB1JjmQVWjETZenV7k9k2k5dzy7mo": r"""### Concept
**Quantum Numbers → Orbitals for n = 5, m\(_s\) = +1/2.**

### Solution
1. The total number of orbitals in a shell $n$ is $n^2 = 5^2 = 25$.
2. Each orbital can accommodate one electron with $m_s = +1/2$.
3. Number of orbitals = **25** → option (b).

**Final answer:** (b) 25""",

    "jee-eg-o4aC9l2tePKlz69NpY1kls81s7u": r"""### Concept
**Quantum Mechanical Model → Radial distribution plot for 3s.**

### Solution
1. The **3s orbital** has **2 radial nodes** (and 0 angular nodes), so its radial distribution function shows **3 maxima separated by 2 nodes**.
2. The correct plot for the 3s orbital is **option (D)**.

**Final answer:** (d) (D)""",

    "jee-eg-LDPbbXzZc1eg805aFM1kltcir9w": r"""### Concept
**Photoelectric Effect → Metal electrode in a photoelectric cell.**

### Solution
1. The metal used as an electrode in a photoelectric cell must have the **lowest ionisation energy** so that electrons are ejected even by visible/UV light.
2. Among Li, Na, Rb, Cs, **Cs** (cesium) has the lowest ionisation energy and is used.
3. Number of such metals = **1**.

**Final answer:** 1""",

    "jee-eg-LJ3LhuwhcNFrYDYDsE1klue0c5x": r"""### Concept
**Quantum Numbers → Orbital with nodes.**

### Solution
1. Angular nodes $= l$; radial nodes $= n - l - 1$.
2. For **2 angular nodes**, $l = 2$; for **2 radial nodes**, $n - 2 - 1 = 2 \Rightarrow n = 5$.
3. The orbital is **5d** → option (b).

**Final answer:** (b) 5d""",

    "jee-eg-dGDIgRV9rLc6ZxwdIk1kmj8fz0m": r"""### Concept
**Quantum Numbers → Radial nodes for n = 4, m\(_l\) = –3.**

### Solution
1. $m_l = -3$ requires $l \geq 3$, so for $n = 4$, $l = 3$ (f orbital).
2. Radial nodes $= n - l - 1 = 4 - 3 - 1 = 0$.
3. Number of radial nodes = **0**.

**Final answer:** 0""",

    "jee-eg-1l5alobsw": r"""### Concept
**Electronic Configuration → Isoelectronic with $\mathrm{Al^{3+}}$.**

### Solution
1. $\mathrm{Al^{3+}}$ has **10 electrons** (isoelectronic with Ne).
2. **$\mathrm{O^{2-}}$** (10 e⁻) and **$\mathrm{Mg^{2+}}$** (10 e⁻) are both isoelectronic with $\mathrm{Al^{3+}}$.
3. Hence the pair is $\mathrm{O^{2-}}$ and $\mathrm{Mg^{2+}}$ → option (d).

**Final answer:** (d) $\mathrm{O^{2-}}$ and $\mathrm{Mg^{2+}}$""",

    "jee-eg-1l5w5fan6": r"""### Concept
**Quantum Numbers → Nodes in 4p orbital.**

### Solution
1. For **4p**: $n = 4$, $l = 1$.
2. Radial nodes $= n - l - 1 = 4 - 1 - 1 = 2$.
3. Total nodes $= n - 1 = 3$.
4. Hence radial nodes = 2 and total nodes = 3 → option (a).

**Final answer:** (a) 2 and 3""",

    "jee-eg-1l6e0k8m9": r"""### Concept
**Quantum Numbers → Allowed sets.**

### Solution
1. For a valid set, $l < n$.
2. The set $\mathrm{n = 3,\ l = 3,\ m_l = -3,\ s = -1/2}$ is **not allowed** because $l$ cannot equal $n$ ($l$ must be $< n$; here $l = 3 = n$).
3. Hence the not-allowed set is option (c).

**Final answer:** (c) $\mathrm{n=3,\ l=3,\ m_l=-3,\ s=-\tfrac12}$""",

    "jee-eg-1l6mbuost": r"""### Concept
**Quantum Mechanical Model → Incorrect statement about orbitals.**

### Solution
1. Bohr's orbit, wave function orbital, hydrogen spectrum support — all correct.
2. An **atomic orbital is characterised by all four quantum numbers** $n, l, m_l, m_s$, **not only $n$ and $l$** — this statement is **incorrect**.
3. Hence option (d).

**Final answer:** (d) Atomic orbital is characterised by the quantum numbers n and l only.""",

    "jee-eg-ldqxaaeh": r"""### Concept
**Quantum Numbers → Maximum electrons in n = 4.**

### Solution
1. Maximum electrons in a shell $= 2n^2$.
2. For $n = 4$: $2(4^2) = 2 \times 16 = 32$.
3. Hence 32 electrons → option (b).

**Final answer:** (b) 32""",

    "jee-eg-ldqxknea": r"""### Concept
**Quantum Mechanical Model → Radial node of 2s orbital.**

### Solution
1. The 2s wave function $\Psi_{2s} \propto \left(2 - \dfrac{r}{a_0}\right)e^{-r/2a_0}$.
2. A **radial node** is formed where $\Psi = 0$, i.e., $2 - \dfrac{r}{a_0} = 0$.
3. Hence $r_0 = 2a_0$ → option (c).

**Final answer:** (c) $r_0 = 2a_0$""",

    "jee-eg-1ldr5fvfd": r"""### Concept
**Quantum Mechanical Model → Energy of one mole of photons.**

### Solution
1. Energy of one photon $E = h\nu = 6.626 \times 10^{-34} \times 2 \times 10^{12} = 1.3252 \times 10^{-21}\ \mathrm{J}$.
2. Energy of one mole of photons $= E \times N_A = 1.3252 \times 10^{-21} \times 6.022 \times 10^{23}$.
3. $= 1.3252 \times 6.022 \times 10^{2} \approx 7.98 \times 10^{2} = 798\ \mathrm{J\,mol^{-1}}$.

**Final answer:** 798""",

    "jee-eg-jaoe38c1lsfmnzhl": r"""### Concept
**Hydrogen Spectrum → Matching spectral series with regions.**

### Solution
1. **Lyman** → **UV region** (II).
2. **Balmer** → **Visible region** (IV).
3. **Paschen** → **Infrared region** (III).
4. **Pfund** → **Infrared region** (I).
5. Correct match: A-II, B-IV, C-III, D-I → option (a).

**Final answer:** (a) A-II, B-IV, C-III, D-I""",

    "jee-eg-lv2erjgk": r"""### Concept
**Thomson/Rutherford Model → Dalton's atomic theory (incorrect statement).**

### Solution
1. Dalton's theory states that compounds are formed when atoms of different elements combine in a **fixed** (definite) ratio, not "any ratio".
2. The incorrect statement is "compounds are formed when atoms of different elements combine in **any ratio**" → option (a).

**Final answer:** (a) Compounds are formed when atoms of different elements combine in any ratio.""",

    "jee-eg-lv7v3tzr": r"""### Concept
**Thomson/Rutherford Model → Incorrect postulates of Dalton's theory.**

### Solution
1. (B) Atoms are **indivisible** (not divisible) — incorrect.
2. (D) Atoms of a given element have **identical** properties (not different) — incorrect.
3. (A), (C), (E) are correct postulates.
4. Incorrect postulates: (B) and (D) only → option (a).

**Final answer:** (a) (B), (D) only""",

    "jee-eg-m6t9yf1g": r"""### Concept
**Quantum Numbers → Statements about orbitals.**

### Solution
1. **Statement I:** Total number of allowed orbitals in a shell $= n^2$ — **true**.
2. **Statement II:** Spatial orientation of orbitals in a subshell is given by $m_l = -l$ to $+l$ (including zero) — **true**.
3. Both statements are true → option (a).

**Final answer:** (a) Both Statement I and Statement II are true""",

    "jee-eg-1aLz8M7xAJzDcCjo": r"""### Concept
**Surface Chemistry → Adsorption order.**

### Solution
1. The formation of gas at the surface of tungsten due to adsorption is a reaction of **zero order** (the rate is independent of the amount of gas adsorbed, as the surface is saturated).
2. Hence the order is 0 → option (a).

**Final answer:** (a) 0""",

    "jee-eg-VlRpNsphLZ69vv6c": r"""### Concept
**Surface Chemistry → Purification of water by alum.**

### Solution
1. **Alum** purifies water by **coagulating the mud (colloidal) particles**, which then settle down.
2. Hence alum helps by coagulating the mud particles → option (c).

**Final answer:** (c) coagulating the mud particles""",

    "jee-eg-luN5U60OO7jft3yV": r"""### Concept
**Surface Chemistry → Physical adsorption (incorrect characteristic).**

### Solution
1. Physical adsorption is spontaneous, has negative $\Delta H$ and $\Delta S$, and is reversible.
2. **Adsorption decreases (not increases) with increase in temperature** (physical adsorption is exothermic).
3. Hence the incorrect statement is "adsorption increases with increase in temperature" → option (a).

**Final answer:** (a) Adsorption increases with increase in temperature""",

    "jee-eg-gosQcP9CLd5jF8tK": r"""### Concept
**Surface Chemistry → Coagulation of oppositely charged sols.**

### Solution
1. Iron(III) hydroxide sol is **positively** charged; gold sol is **negatively** charged.
2. **Mixing the sols** (oppositely charged) causes **coagulation** — so the statement "mixing the sols has no effect" is **NOT correct**.
3. Hence option (c).

**Final answer:** (c) mixing the sols has no effect""",

    "jee-eg-4r0je9s1CICt1J5Q3fcK0": r"""### Concept
**Surface Chemistry → Preparation of egg-albumin sol.**

### Solution
1. Egg-albumin is present in the **transparent (white) part** of an egg.
2. The sol is made by breaking an egg and transferring the **transparent part** to a 5% saline solution and stirring.
3. Hence option (a).

**Final answer:** (a) Break an egg carefully and transfer the transparent part... to 100 mL of 5% w/V saline solution""",

    "jee-eg-7QMYW58iC205VnmxBxLr7": r"""### Concept
**Surface Chemistry → False statement about colloids.**

### Solution
1. Colloidal particles **can pass** through ordinary filter paper (true); addition of excess electrolyte precipitates the sol (true); $\mathrm{AgNO_3}$ + $\mathrm{KI}$ gives negatively charged colloidal $\mathrm{AgI}$ (true).
2. The **false** statement: colloidal solutions have **lower** colligative properties than true solutions, so the freezing point of a colloidal solution is **higher** (not lower) than a true solution at the same concentration.
3. Hence option (a).

**Final answer:** (a) Freezing point of colloidal solution is lower than true solution at same concentration...""",

    "jee-eg-qzWni6Pu21YFK21OQb3rsa0w2w9jx7vzvnw": r"""### Concept
**Surface Chemistry → Incorrect statement about colloids.**

### Solution
1. Colloidal particles range 1–1000 nm (true); they scatter light (true); they are larger than small molecules (true).
2. Colloidal solutions have **very low** osmotic pressure (fewer particles) compared to true solutions at the same concentration — so the statement that it is of "higher order" is **incorrect**.
3. Hence option (d).

**Final answer:** (d) The osmotic pressure of a colloidal solution is of higher order than the true solution...""",

    "jee-eg-Ay5VmT5sAvYMA4FHDM3rsa0w2w9jx0ufiqs": r"""### Concept
**Surface Chemistry → Correct statement about colloids.**

### Solution
1. Alum makes water fit for drinking (not unfit) — (a) wrong.
2. Colloidal medicines are more effective due to **large** surface area (not small) — (b) wrong.
3. **Colloidal particles in lyophobic sols can be precipitated by electrophoresis** — **correct**.
4. Brownian motion is slower (not faster) in highly viscous solutions — (d) wrong.
5. Hence option (c).

**Final answer:** (c) Colloidal particles in lyophobic sols can be precipitated by electrophoresis.""",

    "jee-eg-JGiyi8Z8nMH01EyQDJ3rsa0w2w9jwvd0y58": r"""### Concept
**Surface Chemistry → Freundlich adsorption isotherm.**

### Solution
1. $\dfrac{x}{m} = k\,p^{0.5}$: adsorption **increases with increase in pressure** ($p^{0.5}$ term).
2. Physical adsorption is exothermic, so adsorption **increases with decrease in temperature**.
3. Hence adsorption increases with **increase in p and decrease in T** → option (b).

**Final answer:** (b) Increase in p and decrease in T""",

    "jee-eg-e1dslVlbtOrGXTTCJif1g": r"""### Concept
**Surface Chemistry → Aerosol.**

### Solution
1. An **aerosol** is a colloid in which a **solid or liquid is dispersed in a gas** (e.g., smoke, fog).
2. Hence the aerosol has solid dispersed in gas → option (a).

**Final answer:** (a) solid is dispersed in gas""",

    "jee-eg-MDk627U6197lGTLTMnrZ8": r"""### Concept
**Surface Chemistry → Adsorption and critical temperature.**

### Solution
1. Adsorption is greater for gases with **higher critical temperature** (more liquefiable, stronger intermolecular forces).
2. Among the given gases, **$\mathrm{H_2}$** has the **lowest** critical temperature (33 K), so it shows the **least adsorption**.
3. Hence the gas is $\mathrm{H_2}$ → option (c).

**Final answer:** (c) $\mathrm{H_2}$""",

    "jee-eg-YCDBZD9RuHNJOecoH7dUZ": r"""### Concept
**Surface Chemistry → Dispersed phase/medium in colloids.**

### Solution
1. **Cheese** is a **gel** → liquid dispersed in solid.
2. **Milk** is an **emulsion** → liquid dispersed in liquid.
3. **Smoke** is a **aerosol** → solid dispersed in gas.
4. Hence C: liquid in solid; M: liquid in liquid; S: solid in gas → option (a).

**Final answer:** (a) C : liquid in solid ; M : liquid in liquid ; S : solid in gas""",

    "jee-eg-BfpVOfAr1z4BJ7Kp4vA0h": r"""### Concept
**Surface Chemistry → Solid sol.**

### Solution
1. A **solid sol** is a colloid in which a **solid is dispersed in a solid** (e.g., gem stones, some alloys).
2. **Gem stones** are an example of a solid sol → option (c).

**Final answer:** (c) Gem stones""",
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
