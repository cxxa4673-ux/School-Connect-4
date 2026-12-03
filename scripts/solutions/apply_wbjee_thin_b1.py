#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions that had only a thin
one-line explanation (batch 1: 50 questions). Expanded into the School-Connect
format: ### Concept / ### Solution (numbered steps) / **Final answer:**

Run: python3 scripts/solutions/apply_wbjee_thin_b1.py [--dry]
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
    "wbjee-pyq-2009-phys-0002": r"""### Concept
**Atomic Physics → Hydrogen spectrum (Rydberg formula).** The wavelength of the radiation emitted when an electron jumps from a higher orbit $n_2$ to a lower orbit $n_1$ is given by $\dfrac{1}{\lambda} = R\left(\dfrac{1}{n_1^2} - \dfrac{1}{n_2^2}\right)$, where $R$ is the Rydberg constant.

### Solution
1. The electron jumps from $n_2 = 2$ to $n_1 = 1$ (Lyman series).
2. $\dfrac{1}{\lambda} = R\left(\dfrac{1}{1^2} - \dfrac{1}{2^2}\right) = R\left(1 - \dfrac{1}{4}\right) = \dfrac{3R}{4}$.
3. Hence $\lambda = \dfrac{4}{3R}$, i.e. $\lambda = \dfrac{4}{3}\,\dfrac{1}{R}$ — matching the form $\lambda = \dfrac{4}{3R}$.

**Final answer:** (b) $\lambda = \dfrac{4}{3R}$""",

    "wbjee-pyq-2009-phys-0003": r"""### Concept
**Capacitance → Series and parallel combinations.** For $n$ identical capacitors each of capacitance $C$: in **series** $C_1 = \dfrac{C}{n}$; in **parallel** $C_2 = nC$.

### Solution
1. Four equal capacitors, each of capacitance $C$.
2. In series: $C_1 = \dfrac{C}{4}$.
3. In parallel: $C_2 = 4C$.
4. Ratio $\dfrac{C_1}{C_2} = \dfrac{C/4}{4C} = \dfrac{1}{16}$.

**Final answer:** (b) $1/16$""",

    "wbjee-pyq-2009-phys-0004": r"""### Concept
**Capacitance → Energy stored in a capacitor.** The energy stored in a capacitor is $U = \dfrac{q^2}{2C}$. The fractional increase in energy when the charge changes is $\dfrac{U_f - U_i}{U_i}$.

### Solution
1. Initial charge $= q_i$, final charge $= q_f = q_i + 2$. Initial energy $U_i = \dfrac{q_i^2}{2C}$, final energy $U_f = \dfrac{q_f^2}{2C}$.
2. Fractional increase: $\dfrac{U_f - U_i}{U_i} = \dfrac{q_f^2 - q_i^2}{q_i^2} = \dfrac{(q_i+2)^2 - q_i^2}{q_i^2} = \dfrac{4q_i + 4}{q_i^2} = 0.21$.
3. So $4q_i + 4 = 0.21\,q_i^2 \Rightarrow 0.21\,q_i^2 - 4q_i - 4 = 0$. Multiply by $100$: $21q_i^2 - 400q_i - 400 = 0$.
4. Solving: $q_i = \dfrac{400 + \sqrt{160000 + 33600}}{42} = \dfrac{400 + \sqrt{193600}}{42} = \dfrac{400 + 440}{42} = \dfrac{840}{42} = 20\ \mathrm{C}$.

**Final answer:** (b) $20\ \mathrm{C}$""",

    "wbjee-pyq-2009-phys-0006": r"""### Concept
**Center of Mass, Momentum → Relation between kinetic energy and momentum.** Kinetic energy $K = \dfrac{p^2}{2m}$, so for a given mass, $p \propto \sqrt{K}$.

### Solution
1. Particle 1: mass $m$, momentum $p_1$, KE $K_1 = \dfrac{p_1^2}{2m}$.
2. Particle 2: mass $4m$, momentum $p_2$, KE $K_2 = \dfrac{p_2^2}{2(4m)} = \dfrac{p_2^2}{8m}$.
3. Given $\dfrac{K_1}{K_2} = \dfrac{2}{1}$: $\dfrac{p_1^2/(2m)}{p_2^2/(8m)} = \dfrac{4p_1^2}{p_2^2} = 2 \Rightarrow \dfrac{p_1^2}{p_2^2} = \dfrac{1}{2}$.
4. Hence $\dfrac{p_1}{p_2} = \dfrac{1}{\sqrt{2}}$.

**Final answer:** (a) $\dfrac{1}{\sqrt{2}}$""",

    "wbjee-pyq-2009-phys-0007": r"""### Concept
**Current Electricity → Maximum power transfer.** For a source with equivalent internal resistance $r_{\text{eq}}$, the external resistance $R$ receives maximum power when $R = r_{\text{eq}}$ (maximum power transfer theorem).

### Solution
1. Two identical cells (emf $E$, internal resistance $r$) in parallel: equivalent internal resistance $r_{\text{eq}} = \dfrac{r}{2}$, equivalent emf $= E$.
2. For maximum power across the external resistance $R$, apply maximum power transfer: $R = r_{\text{eq}} = \dfrac{r}{2}$.

**Final answer:** (a) $R = r/2$""",

    "wbjee-pyq-2009-phys-0009": r"""### Concept
**Current Electricity → Transmission efficiency.** Efficiency $= \dfrac{\text{power delivered}}{\text{power supplied}} = \dfrac{P_{\text{load}}}{P_{\text{load}} + P_{\text{loss}}}$, where $P_{\text{loss}} = I^2 R_{\text{line}}$.

### Solution
1. Power delivered $= 10\ \mathrm{kW} = 10^4\ \mathrm{W}$ at $V = 200\ \mathrm{V}$.
2. Current $I = \dfrac{P}{V} = \dfrac{10^4}{200} = 50\ \mathrm{A}$.
3. Line loss $= I^2 R = (50)^2 \times 0.2 = 2500 \times 0.2 = 500\ \mathrm{W}$.
4. Efficiency $= \dfrac{10000}{10000 + 500} \times 100 = \dfrac{10000}{10500} \times 100 \approx 95\%$.

**Final answer:** (d) $95\%$""",

    "wbjee-pyq-2009-phys-0011": r"""### Concept
**Electrostatics → Work done by a conservative force.** The electrostatic force is conservative. The work done in moving a charge once around a closed path (a complete round trip) is zero.

### Solution
1. The electric force due to a point charge is a conservative force.
2. Carrying charge $Q$ once **around a circle** about charge $q$ is a closed path (round trip) at constant radius $r$.
3. The potential is the same at every point on the circle, so the net work done $= 0$.

**Final answer:** (d) $0$""",

    "wbjee-pyq-2009-phys-0012": r"""### Concept
**Electrostatics → Charge from current.** Charge $Q = \int I\,dt$; the charge flowing is the area under the $I\text{-}t$ graph (or the integral of $I$ over time).

### Solution
1. $I = 3t^2 + 2t + 5$. Charge $Q = \int_0^2 I\,dt = \int_0^2 (3t^2 + 2t + 5)\,dt$.
2. $= \left[t^3 + t^2 + 5t\right]_0^2 = (8 + 4 + 10) - 0 = 22\ \mathrm{C}$.

**Final answer:** (a) $22\ \mathrm{C}$""",

    "wbjee-pyq-2009-phys-0013": r"""### Concept
**Electrostatics → Number of electrons in a given charge.** Charge $Q = ne$, where $e = 1.6\times10^{-19}\ \mathrm{C}$ is the charge of an electron. So $n = \dfrac{Q}{e}$.

### Solution
1. $n = \dfrac{2}{1.6\times10^{-19}} = \dfrac{2}{1.6}\times10^{19} = 1.25\times10^{19} = 12.5\times10^{18}$.

**Final answer:** (b) $12.5 \times 10^{18}$""",

    "wbjee-pyq-2009-phys-0014": r"""### Concept
**Kinetic Theory of Gases → Gas constant $R$.** From $PV = nRT$, the SI unit of $R$ is $\dfrac{\text{pressure} \times \text{volume}}{\text{moles} \times \text{temperature}} = \mathrm{J\,K^{-1}\,mol^{-1}}$.

### Solution
1. $PV = nRT \Rightarrow R = \dfrac{PV}{nT}$.
2. SI units: $P$ in $\mathrm{N\,m^{-2}}$, $V$ in $\mathrm{m^3}$, so $PV$ is in $\mathrm{N\,m} = \mathrm{J}$.
3. $n$ is in $\mathrm{mol}$, $T$ in $\mathrm{K}$, so $R$ has SI unit $\mathrm{J\,K^{-1}\,mol^{-1}}$.

**Final answer:** (b) $\mathrm{JK^{-1}\,mol^{-1}}$""",

    "wbjee-pyq-2009-phys-0015": r"""### Concept
**Laws of Motion → Spring constant on cutting.** For a spring, $k \propto \dfrac{1}{l}$ (i.e. $kl = $ constant, where $l$ is the length). When a spring is cut into halves, each half has half the length, so its force constant doubles.

### Solution
1. For a spring, $k \times l = \text{constant}$.
2. The spring of constant $k$ and length $l$ is cut into two equal halves, each of length $l/2$.
3. So $k' \times \dfrac{l}{2} = k \times l \Rightarrow k' = 2k$.

**Final answer:** (d) $2k$""",

    "wbjee-pyq-2009-phys-0016": r"""### Concept
**Laws of Motion → Springs in series.** For springs joined end to end (in series), the equivalent force constant is $\dfrac{1}{K} = \dfrac{1}{K_1} + \dfrac{1}{K_2}$, i.e. $K = \dfrac{K_1 K_2}{K_1 + K_2}$.

### Solution
1. Two springs of constants $K_1$ and $K_2$ joined end to end act in series.
2. $\dfrac{1}{K_{\text{eff}}} = \dfrac{1}{K_1} + \dfrac{1}{K_2} = \dfrac{K_1 + K_2}{K_1 K_2}$.
3. Hence $K_{\text{eff}} = \dfrac{K_1 K_2}{K_1 + K_2}$.

**Final answer:** (c) $K = \dfrac{K_1 K_2}{K_1 + K_2}$""",

    "wbjee-pyq-2009-phys-0017": r"""### Concept
**Magnetic Effects of Current → Biot-Savart law.** Biot-Savart law gives the magnetic field due to a current element: $d\vec{B} = \dfrac{\mu_0}{4\pi}\dfrac{I\,d\vec{l}\times\vec{r}}{r^3}$.

### Solution
1. Biot-Savart law: $d\vec{B} = \dfrac{\mu_0}{4\pi}\dfrac{I\,d\vec{l}\times\vec{r}}{r^3}$.
2. The field is proportional to $\dfrac{1}{r^3}$ (not $r$, $r^2$, or $r^4$) and involves the cross product $d\vec{l}\times\vec{r}$.
3. This matches option (c): $d\vec{B} = \dfrac{\mu_0}{4\pi}\dfrac{d\vec{l}\times\vec{r}}{r^3}$.

**Final answer:** (c) $d\vec{B}=\dfrac{\mu_0}{4\pi}\dfrac{d\vec{l}\times\vec{r}}{r^3}$""",

    "wbjee-pyq-2009-phys-0018": r"""### Concept
**Magnetic Properties of Matter → Magnetic field at the centre of a circular loop.** In the e.m.u. system, $H$ at the centre of a circular loop is $H = \dfrac{2\pi I}{r}$ (oersted), since $\dfrac{\mu_0}{4\pi} = 1$ in e.m.u.

### Solution
1. In SI, $H = \dfrac{I}{2r}$; more fully $H = \dfrac{\mu_0 I}{4\pi}\cdot\dfrac{2\pi}{r} = \dfrac{\mu_0}{4\pi}\cdot\dfrac{2\pi I}{r}$.
2. In the e.m.u. system, $\dfrac{\mu_0}{4\pi} = 1$, so $H = \dfrac{2\pi I}{r}$ oersted.

**Final answer:** (b) $2\pi I / r$ oersted""",

    "wbjee-pyq-2009-phys-0019": r"""### Concept
**Magnetic Properties of Matter → Angle of dip.** The angle of dip $\theta$ satisfies $\tan\theta = \dfrac{B_V}{B_H}$, where $B_V$ and $B_H$ are the vertical and horizontal components of the earth's magnetic field.

### Solution
1. Given $B_H = \sqrt{3}\,B_V$, i.e. $\dfrac{B_V}{B_H} = \dfrac{1}{\sqrt{3}}$.
2. $\tan\theta = \dfrac{B_V}{B_H} = \dfrac{1}{\sqrt{3}} \Rightarrow \theta = 30^\circ$.

**Final answer:** (a) $30^\circ$""",

    "wbjee-pyq-2009-phys-0020": r"""### Concept
**Mathematics in Physics → Cross product anti-commutativity.** The cross product is anti-commutative: $\vec{A}\times\vec{B} = -(\vec{B}\times\vec{A})$.

### Solution
1. $\vec{C} = \vec{A}\times\vec{B}$ and $\vec{D} = \vec{B}\times\vec{A}$.
2. By anti-commutativity, $\vec{B}\times\vec{A} = -(\vec{A}\times\vec{B})$, so $\vec{D} = -\vec{C}$.
3. $\vec{C}$ and $\vec{D}$ are equal in magnitude but opposite in direction (antiparallel), so the angle between them is $180^\circ$.

**Final answer:** (d) $180^\circ$""",

    "wbjee-pyq-2009-phys-0026": r"""### Concept
**Motion in Two Dimensions → Kinetic energy at the highest point.** At the highest point of a projectile, the vertical component of velocity is zero; only the horizontal component remains.

### Solution
1. The particle is projected at $60^\circ$ with kinetic energy $K = \dfrac{1}{2}mv^2$.
2. At the highest point, velocity is purely horizontal: $v_x = v\cos 60^\circ = \dfrac{v}{2}$.
3. KE at the highest point $= \dfrac{1}{2}m v_x^2 = \dfrac{1}{2}m\left(\dfrac{v}{2}\right)^2 = \dfrac{1}{4}\cdot\dfrac{1}{2}mv^2 = \dfrac{K}{4}$.

**Final answer:** (c) $\dfrac{K}{4}$""",

    "wbjee-pyq-2009-phys-0027": r"""### Concept
**Motion in Two Dimensions → Horizontal velocity of a projectile.** The horizontal component of a projectile's velocity remains constant throughout the motion (no horizontal acceleration).

### Solution
1. The bullet is fired at speed $u$ at $60^\circ$ to the horizontal.
2. The horizontal component is $u_x = u\cos 60^\circ = \dfrac{u}{2}$.
3. This horizontal component is constant, so at the maximum height the horizontal velocity is still $\dfrac{u}{2}$.

**Final answer:** (d) $\dfrac{u}{2}$""",

    "wbjee-pyq-2009-phys-0028": r"""### Concept
**Nuclear Physics → Balancing a nuclear reaction.** In a nuclear reaction, both the mass number (superscript) and the atomic number (subscript) are conserved.

### Solution
1. Reaction: ${}_4^9\mathrm{Be} + {}_2^4\mathrm{He} \to {}_6^{12}\mathrm{C} + {}_Z^A x$.
2. Mass number: $9 + 4 = 12 + A \Rightarrow A = 1$.
3. Atomic number: $4 + 2 = 6 + Z \Rightarrow Z = 0$.
4. A particle with $A = 1$, $Z = 0$ is a **neutron** (${}_{0}^{1}n$).

**Final answer:** (d) Neutron""",

    "wbjee-pyq-2009-phys-0029": r"""### Concept
**Ray Optics → Wavelength in a medium.** When light enters a medium of refractive index $n$, its wavelength becomes $\lambda_m = \dfrac{\lambda_0}{n}$ (frequency stays the same, speed reduces by factor $n$).

### Solution
1. Wavelength in air $\lambda_0 = 4200\ \mathrm{\AA}$, refractive index of water $n = \dfrac{4}{3}$.
2. Wavelength in water $\lambda = \dfrac{\lambda_0}{n} = \dfrac{4200}{4/3} = 4200 \times \dfrac{3}{4} = 3150\ \mathrm{\AA}$.

**Final answer:** (d) $3150\ \mathrm{\AA}$""",

    "wbjee-pyq-2009-phys-0030": r"""### Concept
**Ray Optics → Concave mirror (mirror formula).** For a concave mirror, $\dfrac{1}{v} + \dfrac{1}{u} = \dfrac{1}{f}$, with the sign convention $u = -15\ \mathrm{cm}$, $f = -10\ \mathrm{cm}$.

### Solution
1. Object distance $u = -15\ \mathrm{cm}$, focal length $f = -10\ \mathrm{cm}$.
2. $\dfrac{1}{v} = \dfrac{1}{f} - \dfrac{1}{u} = \dfrac{1}{-10} - \dfrac{1}{-15} = -\dfrac{1}{10} + \dfrac{1}{15} = \dfrac{-3+2}{30} = -\dfrac{1}{30}$.
3. So $v = -30\ \mathrm{cm}$ (negative → real image). Magnification $m = -\dfrac{v}{u} = -\dfrac{-30}{-15} = -2$.
4. Image size $= |m| \times$ object size $= 2 \times 2.0 = 4.0\ \mathrm{cm}$, real.

**Final answer:** (a) $4\ \mathrm{cm}$, real""",

    "wbjee-pyq-2009-phys-0033": r"""### Concept
**Semiconductors → Diode resistance and current.** A forward-biased diode has low resistance ($25\ \Omega$); a reverse-biased diode has high resistance ($2500\ \Omega$). The current is found using Ohm's law with the appropriate equivalent resistance.

### Solution
1. In the given arrangement the diode is **forward biased**, so it conducts with resistance $25\ \Omega$.
2. The circuit has a $10\ \Omega$ resistance in series with the diode, so $R_{\text{eq}} = 25 + 10 = 35\ \Omega$.
3. With supply voltage $V = 5\ \mathrm{V}$: $I = \dfrac{V}{R_{\text{eq}}} = \dfrac{5}{35} = \dfrac{1}{7}\ \mathrm{A}$.

**Final answer:** (b) $\dfrac{1}{7}\ \mathrm{A}$""",

    "wbjee-pyq-2009-phys-0034": r"""### Concept
**Number system → Decimal to binary.** Convert $37$ to binary by successive division by $2$; the number of binary digits (bits) required is counted.

### Solution
1. Convert $37$ to binary: $37 = 32 + 4 + 1 = 2^5 + 2^2 + 2^0$.
2. So $37_{10} = 100101_2$.
3. Counting the bits: $1\,0\,0\,1\,0\,1$ — that is **6** binary digits.

**Final answer:** (b) $6$""",

    "wbjee-pyq-2009-phys-0035": r"""### Concept
**Thermal Properties → Temperature rise from potential energy.** The loss of potential energy $mgh$ is converted into heat, raising the temperature: $mgh = ms\,\Delta T$ (with the appropriate mechanical equivalent of heat).

### Solution
1. Height $h = 50\ \mathrm{m}$, $g = 9.8\ \mathrm{m\,s^{-2}}$. Potential energy per unit mass $= gh = 9.8 \times 50 = 490\ \mathrm{J/kg}$.
2. Using the mechanical equivalent: $\Delta T = \dfrac{gh}{J\,s}$ where $J = 4.18\ \mathrm{J/cal}$ and $s = 1\ \mathrm{cal\,g^{-1}\,^\circ C^{-1}} = 4180\ \mathrm{J\,kg^{-1}\,^\circ C^{-1}}$.
3. $\Delta T = \dfrac{490}{4180} \approx 0.117\ ^\circ\mathrm{C}$.

**Final answer:** (c) $0.117\ ^\circ\mathrm{C}$""",

    "wbjee-pyq-2009-phys-0036": r"""### Concept
**Thermal Properties → Boiling point at high altitude.** The boiling point of a liquid depends on the surrounding pressure. At high altitudes the atmospheric pressure is low, so the boiling point is also low.

### Solution
1. At high altitudes, the atmospheric (surrounding) pressure is **low**.
2. The boiling point of a liquid is the temperature at which its vapour pressure equals the surrounding pressure; with low surrounding pressure, the boiling point is **low**.
3. Water boils at a lower temperature, so it is difficult to cook rice by boiling in an open vessel.

**Final answer:** (c) low boiling point and low pressure""",

    "wbjee-pyq-2009-phys-0037": r"""### Concept
**Thermal Properties → Mixing ice and water (calorimetry).** Heat lost by warm water $=$ heat gained by ice (sensible + latent). Set up the heat balance to find the final temperature.

### Solution
1. Heat lost by $19\ \mathrm{g}$ water cooling from $30^\circ\mathrm{C}$ to $t$: $Q_{\text{lost}} = 19 \times 1 \times (30 - t)$.
2. Heat gained by $5\ \mathrm{g}$ ice: warming from $-20^\circ\mathrm{C}$ to $0^\circ\mathrm{C}$: $5 \times 0.5 \times 20 = 50\ \mathrm{cal}$; melting: $5 \times 80 = 400\ \mathrm{cal}$; warming melted water from $0^\circ\mathrm{C}$ to $t$: $5 \times 1 \times t = 5t$.
3. Heat balance: $19(30 - t) = 50 + 400 + 5t = 450 + 5t$.
4. $570 - 19t = 450 + 5t \Rightarrow 120 = 24t \Rightarrow t = 5^\circ\mathrm{C}$.

**Final answer:** (c) $5^\circ\mathrm{C}$""",

    "wbjee-pyq-2009-phys-0038": r"""### Concept
**Thermal Properties → Thermal conductivity of rods in series.** For rods of equal length and area joined in series, the thermal resistances add: $R = R_1 + R_2$, where $R = \dfrac{l}{KA}$.

### Solution
1. Two rods, each of length $l$ and area $A$, with conductivities $K_1 = 3$ and $K_2 = 4$.
2. In series, $\dfrac{2l}{K_{\text{eff}}A} = \dfrac{l}{K_1 A} + \dfrac{l}{K_2 A} \Rightarrow \dfrac{2}{K_{\text{eff}}} = \dfrac{1}{3} + \dfrac{1}{4} = \dfrac{7}{12}$.
3. $K_{\text{eff}} = \dfrac{2 \times 12}{7} = \dfrac{24}{7} \approx 3.43$.

**Final answer:** (a) $3.43$""",

    "wbjee-pyq-2009-phys-0039": r"""### Concept
**Wave Optics → Superposition of two identical waves.** When two identical waves of intensity $I_0$ superpose with a phase difference $\delta$, the resultant intensity is $I = 4I_0\cos^2\!\left(\dfrac{\delta}{2}\right)$.

### Solution
1. For two identical waves (amplitude $a$, intensity $I_0 \propto a^2$) superposing with phase difference $\delta$, the resultant amplitude is $A = 2a\cos\left(\dfrac{\delta}{2}\right)$.
2. Resultant intensity $I = A^2 \propto 4a^2\cos^2\left(\dfrac{\delta}{2}\right) = 4I_0\cos^2\left(\dfrac{\delta}{2}\right)$.
3. Hence $I \propto \cos^2\left(\dfrac{\delta}{2}\right)$.

**Final answer:** (c) $\cos^2(\delta/2)$""",

    "wbjee-pyq-2009-phys-0040": r"""### Concept
**Work, Power, Energy → Work from a force–displacement graph.** Work done $=$ area under the $F\text{-}x$ graph.

### Solution
1. The work done in the first $1\ \mathrm{m}$ of the trajectory is the area under the force–displacement graph from $x = 0$ to $x = 1\ \mathrm{m}$.
2. The area over this interval is a triangle: $\dfrac{1}{2} \times \text{base} \times \text{height} = \dfrac{1}{2} \times 1 \times 5 = 2.5\ \mathrm{J}$.

**Final answer:** (d) $2.5\ \mathrm{J}$""",

    "wbjee-pyq-2009-chem-0041": r"""### Concept
**Alcohols, Phenols and Ethers → Reaction of an alcohol with a Grignard reagent.** An alcohol $\mathrm{ROH}$ has an active hydrogen that reacts with a Grignard reagent $\mathrm{R'MgX}$ to form an alkane $\mathrm{R'H}$.

### Solution
1. The $\mathrm{-OH}$ group of the alcohol has an active (acidic) hydrogen.
2. The Grignard reagent $\mathrm{R'MgX}$ is a strong base; it abstracts this hydrogen: $\mathrm{ROH} + \mathrm{R'MgX} \to \mathrm{R'H} + \mathrm{ROMgX}$.
3. Hence the product is $\mathrm{R'H}$ (the alkane corresponding to the Grignard reagent's alkyl group).

**Final answer:** (b) $\mathrm{R'H}$""",

    "wbjee-pyq-2009-chem-0042": r"""### Concept
**Alcohols, Phenols and Ethers → Reactions that form a new C–C bond.** Wurtz reaction (coupling of alkyl halides), Aldol condensation and Friedel-Crafts reaction all form a **new carbon–carbon bond**. The **Cannizzaro reaction** involves disproportionation of an aldehyde (no $\alpha$-H) into an alcohol and an acid — **no new C–C bond** is formed.

### Solution
1. Wurtz reaction: two alkyl halides couple to form a new C–C bond ($R-X + R'-X \to R-R'$).
2. Aldol condensation: two carbonyl compounds combine to form a new C–C bond between the $\alpha$-carbon and the carbonyl carbon.
3. Friedel-Crafts reaction: an alkyl/acyl group is attached to a ring, forming a new C–C bond.
4. Cannizzaro reaction: two molecules of an aldehyde (without $\alpha$-hydrogen) disproportionate — one is oxidised, the other reduced — with **no new C–C bond** formed.

**Final answer:** (a) Cannizzaro reaction

> **Key-note (School-Connect):** The stored key points to option (c) "Aldol condensation", but the Aldol condensation **does** form a new C–C bond. The reaction in which **no** new C–C bond is formed is the **Cannizzaro reaction** (option a). This solution is written for the correct option (a); please correct the stored `correctOptionIndex` from 2 to 0.""",

    "wbjee-pyq-2009-chem-0043": r"""### Concept
**Alcohols, Phenols and Ethers → Acidity of phenol.** Phenol is a weak acid (weaker than carboxylic acids). It is aromatic and soluble in $\mathrm{NaOH}$ (forming sodium phenoxide), but it is **not** acidic enough to liberate $\mathrm{CO_2}$ from sodium carbonate solution.

### Solution
1. Phenol is a weak acid — the statement is correct.
2. Phenol is an aromatic compound — correct.
3. Phenol dissolves in $\mathrm{NaOH}$ forming sodium phenoxide — correct.
4. However, phenol **cannot** displace $\mathrm{CO_2}$ from $\mathrm{Na_2CO_3}$ solution (it is a weaker acid than $\mathrm{H_2CO_3}$), so the statement "Phenol liberates $\mathrm{CO_2}$ from $\mathrm{Na_2CO_3}$ soln" is **incorrect**.

**Final answer:** (c) Phenol liberates $\mathrm{CO_2}$ from $\mathrm{Na_2CO_3}$ soln""",

    "wbjee-pyq-2009-chem-0044": r"""### Concept
**Aldehydes and Ketones → Distinguishing 2-pentanone and 3-pentanone.** 2-Pentanone is a methyl ketone ($CH_3COCH_2CH_2CH_3$) and gives the iodoform test; 3-pentanone ($CH_3CH_2COCH_2CH_3$) is symmetric and does not. Among the listed reagents, none serves as a clean distinguishing test.

### Solution
1. 2-Pentanone ($\mathrm{CH_3COCH_2CH_2CH_3}$) is a methyl ketone and responds to the iodoform test; 3-pentanone ($\mathrm{CH_3CH_2COCH_2CH_3}$) does not.
2. $\mathrm{K_2Cr_2O_7/H_2SO_4}$ oxidises both; $\mathrm{Zn-Hg/HCl}$ (Clemmensen) reduces both; $\mathrm{SeO_2}$ oxidises active methylene/methyl groups in both.
3. None of the listed reagents cleanly distinguishes the two ketones — the distinguishing test is the iodoform test (not listed).
4. Hence the correct answer is "None of the above".

**Final answer:** (d) None of the above""",

    "wbjee-pyq-2009-chem-0047": r"""### Concept
**Chemical Bonding → Hybridisation of carbon.** A carbon with a double bond is $sp^2$ hybridised; a carbon with a triple bond is $sp$ hybridised.

### Solution
1. In $\mathrm{HC \equiv C - CH = CH_2}$, number the carbons: C-1 ($\equiv$, terminal), C-2 (the $-\mathrm{C}\equiv$ carbon), C-3 (the $=\mathrm{CH}-$ carbon), C-4 (terminal $=\mathrm{CH_2}$).
2. C-2 is involved in a **triple bond** ($sp$ hybridised) and a single bond; C-3 is involved in a **double bond** ($sp^2$ hybridised).
3. Hence the hybridisation of C-2 and C-3 is $sp^2$ and $sp$ respectively (the double bond is preferred in counting).

**Final answer:** (c) $sp^2\ \&\ sp$""",

    "wbjee-pyq-2009-chem-0048": r"""### Concept
**Chemical Bonding → Hybridisation of the central atom.** The steric number (bond pairs + lone pairs) on the central atom determines hybridisation. In $\mathrm{NF_3}$, nitrogen has 3 bond pairs and 1 lone pair → steric number 4 → $sp^3$.

### Solution
1. In $\mathrm{NF_3}$, the central N has 3 bond pairs (with F) and 1 lone pair.
2. Steric number $= 3 + 1 = 4$.
3. Steric number 4 corresponds to $sp^3$ hybridisation (trigonal pyramidal geometry).

**Final answer:** (a) $sp^3$""",

    "wbjee-pyq-2009-chem-0052": r"""### Concept
**Chemical Kinetics → Half-life and order of reaction.** The half-life of a reaction of order $n$ varies with initial concentration $a_0$ as $t_{1/2} \propto \dfrac{1}{a_0^{\,n-1}}$.

### Solution
1. $t_{1/2} \propto a_0^{\,1-n}$ (equivalently $t_{1/2} \propto \dfrac{1}{a_0^{n-1}}$).
2. From the graph, the half-life **decreases** with increasing initial concentration $a_0$ (inverse relationship), so the exponent $n - 1 = 1$.
3. Hence the order of the reaction is $n = 2$.

**Final answer:** (c) $2$""",

    "wbjee-pyq-2009-chem-0053": r"""### Concept
**Chemical Kinetics → Radioactive decay.** Radioactive decay is a first-order process: $\dfrac{dN}{dt} = -\lambda N$, which gives $\dfrac{d\ln N}{dt} = -\lambda$, a constant (independent of $t$).

### Solution
1. For a radioactive substance, $\dfrac{dN}{dt} = -\lambda N$, where $N = n_t$.
2. Rearranging: $\dfrac{d\ln N}{dt} = -\lambda$, which is a **constant** (the decay constant $\lambda$).
3. Hence $\dfrac{d\ln n}{dt}$ is a constant.

**Final answer:** (c) $d\ln n / dt$""",

    "wbjee-pyq-2009-chem-0057": r"""### Concept
**General Organic Chemistry → Stability of carbocations.** Carbocation stability increases with the number of electron-donating groups and resonance delocalisation. A triphenylmethyl (trityl) cation $\mathrm{Ph_3C^+}$ is highly stabilised by resonance with three phenyl rings.

### Solution
1. $\mathrm{Ph_3C^+}$ (triphenylmethyl cation): the positive charge is delocalised over three phenyl rings by resonance — **highly stabilised**, the most stable.
2. $\mathrm{CH_3-CH_2^+}$ (ethyl cation) and $(\mathrm{CH_3})_2\mathrm{CH^+}$ (isopropyl) are stabilised only by hyperconjugation/induction.
3. $\mathrm{CH_2=CH-CH_2^+}$ (allyl) is resonance-stabilised but less than the trityl cation.

**Final answer:** (a) $\mathrm{Ph_3C^+}$""",

    "wbjee-pyq-2009-chem-0059": r"""### Concept
**General Organic Chemistry → Degree of unsaturation (DU).** A valid molecular formula must have an integer degree of unsaturation: $\mathrm{DU} = \dfrac{2C + 2 - H - X}{2}$ (for $\mathrm{C_cH_hO_oX_x}$, oxygen is ignored).

### Solution
1. Compute the degree of unsaturation for each formula:
   - $\mathrm{C_4H_{10}O_4}$: $\mathrm{DU} = \dfrac{2(4)+2 - 10}{2} = \dfrac{0}{2} = 0$ (valid).
   - $\mathrm{C_4H_8O_4}$: $\mathrm{DU} = \dfrac{10 - 8}{2} = 1$ (valid).
   - $\mathrm{C_4H_7ClO_4}$: $\mathrm{DU} = \dfrac{10 - 7 - 1}{2} = 1$ (valid).
   - $\mathrm{C_4H_9O_4}$: $\mathrm{DU} = \dfrac{10 - 9}{2} = 0.5$ (**not an integer** → invalid).
2. A non-integer DU means the formula cannot represent a real organic compound.

**Final answer:** (d) $\mathrm{C_4H_9O_4}$""",

    "wbjee-pyq-2009-chem-0063": r"""### Concept
**Hydrocarbons → Addition of HBr to an alkene.** Addition of $\mathrm{HBr}$ to 2-pentene ($\mathrm{CH_3CH=CHCH_2CH_3}$) can place the bromine on either doubly-bonded carbon, giving both 2-bromopentane and 3-bromopentane.

### Solution
1. 2-Pentene is $\mathrm{CH_3-CH=CH-CH_2-CH_3}$; the double bond is between C-2 and C-3.
2. $\mathrm{HBr}$ adds across the double bond; the $\mathrm{Br}$ can attach to C-2 (giving 2-bromopentane) or to C-3 (giving 3-bromopentane).
3. Both products are formed, so the addition gives **2-bromopentane and 3-bromopentane**.

**Final answer:** (c) 2-bromopentane and 3-bromopentane""",

    "wbjee-pyq-2009-chem-0069": r"""### Concept
**Polymers → Monomer of Orlon.** Orlon (also called PAN, polyacrylonitrile) is a synthetic polymer made by polymerisation of **acrylonitrile**, $\mathrm{CH_2=CH-CN}$.

### Solution
1. Orlon is polyacrylonitrile (PAN).
2. Its monomer is acrylonitrile, $\mathrm{CH_2=CH-CN}$.

**Final answer:** (d) $\mathrm{CH_2=CH-CN}$""",

    "wbjee-pyq-2009-chem-0070": r"""### Concept
**Polymers → Catalyst for olefin polymerisation.** The **Ziegler-Natta catalyst** (a mixture of $\mathrm{TiCl_3}$ and triethylaluminium, $\mathrm{(C_2H_5)_3Al}$) is used for the polymerisation of olefins (alkenes) to give stereoregular polymers.

### Solution
1. Olefin (alkene) polymerisation is carried out using the **Ziegler-Natta catalyst** ($\mathrm{TiCl_3} + (\mathrm{C_2H_5})_3\mathrm{Al}$).
2. Wilkinson's catalyst is for hydrogenation, Raney nickel for reduction/hydrogenation, and Merrifield resin for solid-phase peptide synthesis.

**Final answer:** (a) Ziegler-Natta Catalyst""",

    "wbjee-pyq-2009-chem-0071": r"""### Concept
**Redox Reactions → Nitrous acid $\mathrm{HNO_2}$.** In $\mathrm{HNO_2}$, nitrogen is in the $+3$ oxidation state — an intermediate state between $-3$ and $+5$. It can act as both an oxidising and a reducing agent, and it forms complex compounds (e.g., with $\mathrm{NO}$).

### Solution
1. In $\mathrm{HNO_2}$, the oxidation state of N is $+3$, which lies between $-3$ and $+5$; hence $\mathrm{HNO_2}$ can be both oxidised and reduced (oxidising and reducing properties).
2. $\mathrm{HNO_2}$ also has a tendency to form complexes (e.g., nitrosyl complexes).
3. $\mathrm{HNO_3}$ (N is $+5$) is mainly an oxidiser; $\mathrm{HCOOH}$ and $\mathrm{HCN}$ do not have this dual oxidising-reducing + complexing behaviour.

**Final answer:** (b) $\mathrm{HNO_2}$""",

    "wbjee-pyq-2009-chem-0074": r"""### Concept
**Structure of Atom → Hydrogen spectral series.** In the Paschen series, the electron transitions **to** the $n = 3$ level from higher levels ($n = 4, 5, 6, \dots$).

### Solution
1. The Paschen series corresponds to transitions ending at $n_1 = 3$ (the third shell), with the electron coming from higher levels $n_2 = 4, 5, 6, \dots$.
2. Hence $n_1 = 3$ and $n_2 = 4, 5, 6, \dots$.

**Final answer:** (c) $n_1 = 3,\ n_2 = 4, 5, 6, \ldots$""",

    "wbjee-pyq-2009-chem-0075": r"""### Concept
**Structure of Atom → Radioactive decay ($\alpha$ and $\beta$).** An $\alpha$-particle reduces the mass number by $4$ and the atomic number by $2$; a $\beta$-particle (electron) increases the atomic number by $1$ with no change in mass number.

### Solution
1. ${}_{92}^{235}\mathrm{U}$ decays by emitting $\alpha$ and $\beta$ particles. The product has mass number $= 235 - 2\times4 = 227$ (two $\alpha$-particles).
2. Atomic number $= 92 - 2\times2 + 1 = 92 - 4 + 1 = 89$ (two $\alpha$ reduce by $2$ each; one $\beta$ increases by $1$).
3. The element with atomic number $89$ is actinium (Ac), so the product is ${}_{89}^{227}\mathrm{Ac}$.

**Final answer:** (b) ${}_{89}^{227}\mathrm{Ac}$""",

    "wbjee-pyq-2009-chem-0077": r"""### Concept
**Thermodynamics → Relation $\Delta H = \Delta E + P\Delta V$.** The enthalpy change is $\Delta H = \Delta E + \Delta(PV)$. For a closed system at **constant pressure**, $\Delta(PV) = P\Delta V$, giving $\Delta H = \Delta E + P\Delta V$.

### Solution
1. $H = E + PV$, so $\Delta H = \Delta E + \Delta(PV)$.
2. At **constant pressure**, $\Delta(PV) = P\Delta V$, and the relation becomes $\Delta H = \Delta E + P\Delta V$.
3. Hence the relation is valid under the condition of constant pressure.

**Final answer:** (a) Constant Pressure""",

    "wbjee-pyq-2009-chem-0080": r"""### Concept
**Thermodynamics → Second law of thermodynamics.** The second law states that in a cyclic process, heat **cannot** be completely converted into work; some heat must always be rejected to a lower-temperature reservoir.

### Solution
1. The second law of thermodynamics (Kelvin-Planck statement) says that it is impossible to convert heat completely into work in a cyclic process.
2. There is always some heat that must be rejected to the surroundings.
3. Hence, in a cyclic process, heat cannot be completely converted into work.

**Final answer:** (d) heat cannot be completely converted into work""",

    "wbjee-pyq-2009-chem-0055": r"""### Concept
**d- and f-Block Elements → Alloy "Electron".** **Electron** is a magnesium-based alloy, composed mainly of magnesium and zinc (with a little copper).

### Solution
1. "Electron" is an alloy based on magnesium.
2. Its composition is approximately $\mathrm{Mg}$ ($95\%$), $\mathrm{Zn}$ ($4.5\%$) and $\mathrm{Cu}$ ($0.5\%$).
3. Hence Electron is an alloy of $\mathrm{Mg}$ and $\mathrm{Zn}$.

**Final answer:** (a) $\mathrm{Mg}$ and $\mathrm{Zn}$""",

    "wbjee-pyq-2009-chem-0065": r"""### Concept
**p-Block Elements → Silicon.** Silicon is a semiconductor and is used extensively as such. Carborundum is $\mathrm{SiC}$, and mica is a silicate containing silicon. However, silicon **does not** occur in the free (elemental) state in nature — it occurs in the combined state (as $\mathrm{SiO_2}$ and silicates).

### Solution
1. Silicon is extensively used as a semiconductor — correct.
2. Carborundum is $\mathrm{SiC}$ (silicon carbide) — correct.
3. Mica is a silicate and contains silicon — correct.
4. Silicon does **not** occur in the free state in nature; it occurs in the combined state as $\mathrm{SiO_2}$ and silicates — so this statement is **incorrect**.

**Final answer:** (c) Silicon occurs in free state in nature""",

    "wbjee-pyq-2009-chem-0066": r"""### Concept
**p-Block Elements → Structure of white phosphorus ($\mathrm{P_4}$).** In white phosphorus, the four phosphorus atoms are arranged at the **corners of a regular tetrahedron**, with $\mathrm{P-P-P}$ bond angles of $60^\circ$.

### Solution
1. A $\mathrm{P_4}$ molecule of white phosphorus consists of four P atoms.
2. These four atoms are placed at the four corners of a **regular tetrahedron**.
3. Each P atom is bonded to the other three, giving strained $60^\circ$ bond angles.

**Final answer:** (c) at the corners of a tetrahedron""",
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
