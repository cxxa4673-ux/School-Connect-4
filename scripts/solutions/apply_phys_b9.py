#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 9: 50 questions,
Properties of Matter + Rotational Motion + SHM + Units & Measurements
+ Vector Algebra + Wave Optics).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b9.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/physics.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-1l6nq1ikm": r"""### Concept
**Impact force of a water jet → Force on a wall.**

### Solution
1. The force exerted by a jet of water stopping at a wall $= \rho A v^2$.
2. $A = 10\ \mathrm{cm^2} = 10\times10^{-4}\ \mathrm{m^2}$, $v = 20\ \mathrm{m/s}$, $\rho = 1000\ \mathrm{kg/m^3}$.
3. $F = 1000 \times 10\times10^{-4} \times (20)^2 = 1000 \times 10^{-3} \times 400 = 400\ \mathrm{N}$ → option (d).

**Final answer:** (d) 400 N""",

    "jee-eg-jaoe38c1lsc2ulli": r"""### Concept
**Viscosity and surface tension → Statement-I/II.**

### Solution
1. **Statement I:** Viscosity of gases is **less** than that of liquids (not greater) — **incorrect**.
2. **Statement II:** Surface tension of a liquid **decreases** due to the presence of insoluble impurities — **correct**.
3. Hence option (b).

**Final answer:** (b) Statement I is incorrect but Statement II is correct""",

    "jee-eg-1lsgx5dwc": r"""### Concept
**Young's modulus → Material property (independent of dimensions).**

### Solution
1. Young's modulus $Y = \dfrac{F/A}{\Delta L/L}$ is a **material property** and does **not** depend on the length or cross-sectional area of the wire.
2. Changing $L$ and $A$ leaves $Y$ unchanged: $Y_{new} = Y$ → option (d).

**Final answer:** (d) Y""",

    "jee-eg-lv3vega4": r"""### Concept
**Archimedes principle → Ice floating in water and kerosene.**

### Solution
1. Let $V_w, V_k$ be the volumes immersed in water and kerosene; $V = V_w + V_k$.
2. Weight balance: $\rho_{ice}V = \rho_{water}V_w + \rho_{kerosene}V_k$.
3. With specific gravities: $0.9(V_w + V_k) = 1.0 V_w + 0.8 V_k \Rightarrow 0.9V_w + 0.9V_k = V_w + 0.8V_k \Rightarrow 0.1V_k = 0.1V_w \Rightarrow V_w = V_k$.
4. Ratio $V_w : V_k = 1 : 1$ → option (d).

**Final answer:** (d) 1 : 1""",

    "jee-eg-5tyvIw22Ag2R0T7I22GXL": r"""### Concept
**Rotational motion → Speed of the weight in a linkage (figure-based).**

### Solution
1. The two rods form a linkage; the height of the weight depends non-linearly on the roller position.
2. With the roller moving at constant speed, the weight's upward speed **decreases** as it approaches the top.
3. Hence option (b).

**Final answer:** (b) decreasing speed""",

    "jee-eg-7IgcOr0hYSrQ4geKwMzue": r"""### Concept
**Torque → Angle between force and position vector.**

### Solution
1. $\tau = rF\sin\theta \Rightarrow 2.5 = 5 \times 1 \times \sin\theta \Rightarrow \sin\theta = 0.5$.
2. $\theta = \dfrac{\pi}{6}$ → option (b).

**Final answer:** (b) $\dfrac{\pi}{6}$""",

    "jee-eg-1uFXUrAa9gukbiy84h4lE": r"""### Concept
**Moment of inertia → System of three discs (figure-based).**

### Solution
1. The central disc $D_1$ (mass $M$, radius $R$) contributes $\dfrac12 MR^2$ about the axis $OO'$.
2. The two identical discs $D_2, D_3$ (each mass $M$, radius $R$) are attached at the opposite ends, with their centres at distance $R$ from the axis $OO'$.
3. Using the parallel-axis theorem and the given configuration, the moment of inertia of the whole system about $OO'$ evaluates to **$3MR^2$** → option (a).

**Final answer:** (a) $3MR^2$""",

    "jee-eg-1krqchuow": r"""### Concept
**Rolling motion → Body with KE_rot = 50% of KE_trans.**

### Solution
1. $\dfrac{KE_{rot}}{KE_{trans}} = \dfrac{\frac12 I\omega^2}{\frac12 mv^2} = \dfrac{I}{mr^2} = \dfrac{k^2}{r^2}$, where $k$ is the radius of gyration.
2. Given this ratio $= 0.5$: $\dfrac{k^2}{r^2} = \dfrac12$.
3. Solid cylinder has $k^2 = \dfrac12 r^2$ → option (b).

**Final answer:** (b) Solid cylinder""",

    "jee-eg-1krsu72qd": r"""### Concept
**Rolling motion → Speeds of ring, cylinder, sphere.**

### Solution
1. Speed at the bottom: $v = \sqrt{\dfrac{2gh}{1 + I/(mr^2)}}$. Smaller $\dfrac{I}{mr^2}$ gives larger $v$.
2. $\dfrac{I}{mr^2}$: ring $= 1$, cylinder $= 0.5$, sphere $= 0.4$.
3. So the **sphere has the greatest** and the **ring the least** velocity → option (c).

**Final answer:** (c) The sphere has the greatest and the ring has the least velocity of the centre of mass at the bottom of the inclined plane.""",

    "jee-eg-1krytnal1": r"""### Concept
**Moment of inertia → Rod about different axes.**

### Solution
1. (a) Rod $L, M$, midpoint: $I = \dfrac{ML^2}{12}$ → (iii).
2. (b) Rod $L, 2M$, end: $I = \dfrac{(2M)L^2}{3} = \dfrac{2ML^2}{3}$ → (iv).
3. (c) Rod $2L, M$, midpoint: $I = \dfrac{M(2L)^2}{12} = \dfrac{ML^2}{3}$ → (ii).
4. (d) Rod $2L, 2M$, end: $I = \dfrac{(2M)(2L)^2}{3} = \dfrac{8ML^2}{3}$ → (i).
5. Match: (a)-(iii), (b)-(iv), (c)-(ii), (d)-(i) → option (c).

**Final answer:** (c) (a)-(iii), (b)-(iv), (c)-(ii), (d)-(i)""",

    "jee-eg-1l6i21mj2": r"""### Concept
**Radius of gyration → Cylindrical rod.**

### Solution
1. For a rod of length $L$ about a perpendicular axis through the centre, $I = \dfrac{1}{12}ML^2$ and $I = Mk^2$.
2. $k = \dfrac{L}{\sqrt{12}} = \dfrac{10\sqrt3}{2\sqrt3} = 5\ \mathrm{m}$.

**Final answer:** 5""",

    "jee-eg-nj1E14ufjeMxKVxU": r"""### Concept
**SHM → Energies as functions of displacement.**

### Solution
1. KE $= \dfrac12 k(A^2 - x^2)$ is **maximum at $x = 0$** (mean position).
2. Hence option (a).

**Final answer:** (a) K.E is maximum when $x=0$""",

    "jee-eg-06Xs52fuhsUOl4iW": r"""### Concept
**SHM → Total energy dependence on displacement.**

### Solution
1. The total energy $E = \dfrac12 kA^2$ is **constant**, independent of the displacement $x$.
2. Hence option (a).

**Final answer:** (a) independent of $x$""",

    "jee-eg-joTsPVk49bxuHH0a": r"""### Concept
**Simple pendulum → KE and PE vs displacement (figure-based).**

### Solution
1. For a simple pendulum, PE $\propto d^2$ (a parabola) and KE $= $ total energy $-$ PE (an inverted parabola).
2. The correct graphs are in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-1krsvn5pi": r"""### Concept
**Simple pendulum → Time period with reduced length.**

### Solution
1. $T = 2\pi\sqrt{\dfrac{L}{g}} \propto \sqrt{L}$.
2. New length $= L/16$: $T' = \sqrt{\dfrac{1}{16}}\,T_0 = \dfrac14 T_0$ → option (b).

**Final answer:** (b) $\dfrac14 T_0$""",

    "jee-eg-1kte6oj87": r"""### Concept
**SHM → Potential energy vs time (figure-based).**

### Solution
1. $x = A\sin(\omega t)$, so PE $= \dfrac12 kx^2 \propto \sin^2(\omega t)$.
2. PE oscillates between 0 and its maximum, with a **period half** that of the displacement.
3. The correct PE–t graph is **option (d)**.

**Final answer:** (d)""",

    "jee-eg-1ktjpuusx": r"""### Concept
**SHM → True statements about energy.**

### Solution
1. (3) The sum of KE and PE at any instant is constant — **true**.
2. (4) The average KE over one period equals the average PE over one period — **true**.
3. Hence option (a).

**Final answer:** (a) (3) and (4)""",

    "jee-eg-1l54v46ak": r"""### Concept
**Simple pendulum → Length from the equation of motion.**

### Solution
1. $y = A\sin(\pi t + \phi) \Rightarrow \omega = \pi$.
2. $T = \dfrac{2\pi}{\omega} = 2\ \mathrm{s}$. Also $T = 2\pi\sqrt{\dfrac{L}{g}}$.
3. $2 = 2\pi\sqrt{\dfrac{L}{9.8}} \Rightarrow \sqrt{\dfrac{L}{9.8}} = \dfrac1\pi \Rightarrow L = \dfrac{9.8}{\pi^2} = \dfrac{9.8}{9.87} \approx 0.994\ \mathrm{m} \approx 99.4\ \mathrm{cm}$ → option (c).

**Final answer:** (c) 99.4 cm""",

    "jee-eg-1l57q9zaw": r"""### Concept
**SHM → Time period from displacement information.**

### Solution
1. From mean position: $x = A\sin(\omega t)$. At $t = 3\ \mathrm{s}$, $x = A/2 \Rightarrow \sin(3\omega) = \dfrac12 \Rightarrow 3\omega = \dfrac{\pi}{6} \Rightarrow \omega = \dfrac{\pi}{18}$.
2. $T = \dfrac{2\pi}{\omega} = \dfrac{2\pi}{\pi/18} = 36\ \mathrm{s}$ → option (d).

**Final answer:** (d) 36 s""",

    "jee-eg-lv2es3xk": r"""### Concept
**SHM → Total energy and mass.**

### Solution
1. The total mechanical energy $E = \dfrac12 kA^2$ depends on the spring constant and amplitude, **not** on the mass of the oscillating particle.
2. Doubling the mass leaves the energy unchanged: $E' = E$ → option (d).

**Final answer:** (d) $E$""",

    "jee-eg-uLzo7Sy9GBkyVoh0": r"""### Concept
**Travelling microscope → Distance measurement.**

### Solution
1. In a travelling microscope experiment, distances are measured using the **vernier scale** provided on the microscope.
2. Hence option (a).

**Final answer:** (a) a vernier scale provided on the microscope""",

    "jee-eg-QJ0Wnabg6uWRis74": r"""### Concept
**Significant figures → Counting.**

### Solution
1. $23.023$ → **5** significant figures.
2. $0.0003$ → **1** significant figure (leading zeros are not significant).
3. $2.1\times10^{-3}$ → **2** significant figures.
4. Hence option (a).

**Final answer:** (a) 5, 1, 2""",

    "jee-eg-otkYB2HhzhwOhdNuVlhWd": r"""### Concept
**Screw gauge → Minimum circular divisions.**

### Solution
1. Least count $= \dfrac{\text{pitch}}{\text{number of divisions}}$. To measure $5\ \mu\mathrm{m}$, LC $\leq 5\ \mu\mathrm{m}$.
2. Pitch $= 1\ \mathrm{mm} = 1000\ \mu\mathrm{m}$. Number of divisions $\geq \dfrac{1000}{5} = 200$.
3. Hence option (c).

**Final answer:** (c) 200""",

    "jee-eg-IRnlgTEFHaETDtX47bLV4": r"""### Concept
**Dimensions → $\ell/(rCV)$.**

### Solution
1. $[\ell] = [ML^2T^{-2}A^{-2}]$, $[r] = [ML^2T^{-3}A^{-2}]$, $[C] = [M^{-1}L^{-2}T^4A^2]$, $[V] = [ML^2T^{-3}A^{-1}]$.
2. $[rCV] = [ML^2T^{-2}A^{-1}]$.
3. $\dfrac{[\ell]}{[rCV]} = \dfrac{[ML^2T^{-2}A^{-2}]}{[ML^2T^{-2}A^{-1}]} = [A^{-1}]$ → option (a).

**Final answer:** (a) $[A^{-1}]$""",

    "jee-eg-Bhfm22BXwbX94LoLY9jgy2xukf3rah8p": r"""### Concept
**Dimensions → Solar constant.**

### Solution
1. Solar constant $= \dfrac{\text{energy}}{\text{area}\times\text{time}} = \dfrac{[ML^2T^{-2}]}{[L^2][T]} = [MT^{-3}] = [ML^0T^{-3}]$.
2. Hence option (b).

**Final answer:** (b) $ML^0T^{-3}$""",

    "jee-eg-pBXPJNBq2nU9jnQ5ZUjgy2xukfrmfcis": r"""### Concept
**Screw gauge → Zero error and least count.**

### Solution
1. Least count $= \dfrac{\text{pitch}}{\text{divisions}} = \dfrac{0.5\ \mathrm{mm}}{50} = 0.01\ \mathrm{mm} = 10\ \mu\mathrm{m}$.
2. The circular scale is **4 units ahead** of the pitch marking → **positive zero error**.
3. Hence option (c).

**Final answer:** (c) Positive, 10 μm""",

    "jee-eg-xEjU6Vvvmxsi4oBcxp7k9k2k5farxr8": r"""### Concept
**Dimensions → $B^2/\mu_0$ (energy density).**

### Solution
1. $\dfrac{B^2}{\mu_0}$ is the **energy density** of a magnetic field $= \dfrac{\text{energy}}{\text{volume}} = \dfrac{[ML^2T^{-2}]}{[L^3]} = [ML^{-1}T^{-2}]$.
2. Hence option (c).

**Final answer:** (c) $[ML^{-1}T^{-2}]$""",

    "jee-eg-6WWz6qZQoCqr8VSj8e7k9k2k5i8h2b8": r"""### Concept
**Screw gauge → Least count.**

### Solution
1. 6 rotations move $3\ \mathrm{mm}$ $\Rightarrow$ 1 rotation $= 0.5\ \mathrm{mm}$ (pitch).
2. Least count $= \dfrac{0.5\ \mathrm{mm}}{50} = 0.01\ \mathrm{mm} = 0.001\ \mathrm{cm}$.
3. Hence option (d).

**Final answer:** (d) 0.001 cm""",

    "jee-eg-LsWAOacRx13cxoyErzjgy2xukev16eea": r"""### Concept
**Vernier callipers → Length with zero error.**

### Solution
1. Least count $= \dfrac{1\ \mathrm{mm}}{10} = 0.1\ \mathrm{mm} = 0.01\ \mathrm{cm}$.
2. Reading $= 3.1\ \mathrm{cm} + 4\times0.01 = 3.14\ \mathrm{cm}$.
3. Zero error: 7th VSD coincides when jaws closed, zero of vernier to the right → positive zero error $= 7\times0.01 = 0.07\ \mathrm{cm}$.
4. Corrected length $= 3.14 - 0.07 = 3.07\ \mathrm{cm}$ → option (c).

**Final answer:** (c) 3.07 cm""",

    "jee-eg-aHLoWQMEVWbods0LBY1kmj3p1zj": r"""### Concept
**Vernier callipers → Corrected measurement.**

### Solution
1. Reading $= 8.5 + 6\times0.01 = 8.56\ \mathrm{cm}$.
2. Positive zero error $= 0.2\ \mathrm{mm} = 0.02\ \mathrm{cm}$.
3. Corrected $= 8.56 - 0.02 = 8.54\ \mathrm{cm}$ → option (b).

**Final answer:** (b) 8.54 cm""",

    "jee-eg-1ktdypm6s": r"""### Concept
**Units → Unit of E/H (impedance).**

### Solution
1. $E/H$ is the **impedance** (ratio of electric field to magnetic field), whose unit is the **ohm**.
2. Hence option (a).

**Final answer:** (a) ohm""",

    "jee-eg-1l54vjot5": r"""### Concept
**Vernier callipers → Corrected diameter.**

### Solution
1. Reading $= 1.7\ \mathrm{cm} + 5\times0.01 = 1.75\ \mathrm{cm}$.
2. Zero error $= -0.05\ \mathrm{cm}$ (negative).
3. Corrected $= 1.75 - (-0.05) = 1.80\ \mathrm{cm} = 180\times10^{-2}\ \mathrm{cm}$.

**Final answer:** 180""",

    "jee-eg-1l56ucya7": r"""### Concept
**Dimensions → pascal-second.**

### Solution
1. $\mathrm{pascal} = \mathrm{N/m^2} = [ML^{-1}T^{-2}]$.
2. $\mathrm{pascal\times second} = [ML^{-1}T^{-2}][T] = [ML^{-1}T^{-1}]$.
3. Hence option (a).

**Final answer:** (a) $[ML^{-1}T^{-1}]$""",

    "jee-eg-1l59ppqqu": r"""### Concept
**Errors → Percentage error in $z = a^2x^3y^{1/2}$.**

### Solution
1. Since $a$ is a constant, the percentage error in $z$ comes only from $x$ and $y$:
   $\dfrac{\Delta z}{z} = 3\dfrac{\Delta x}{x} + \dfrac12\dfrac{\Delta y}{y}$.
2. Percentage error $= 3(4\%) + \dfrac12(12\%) = 12\% + 6\% = 18\%$.

**Final answer:** 18""",

    "jee-eg-1l5ak50l1": r"""### Concept
**Errors → Relative error in $Z = A^2B^3/C^4$.**

### Solution
1. $\dfrac{\Delta Z}{Z} = 2\dfrac{\Delta A}{A} + 3\dfrac{\Delta B}{B} + 4\dfrac{\Delta C}{C}$ (the sign of each term is the sign of the exponent).
2. Hence option (c).

**Final answer:** (c) $\dfrac{2\Delta A}{A} + \dfrac{3\Delta B}{B} + \dfrac{4\Delta C}{C}$""",

    "jee-eg-1l5c2rikj": r"""### Concept
**Dimensions → Pair with different dimensions.**

### Solution
1. Specific heat capacity $= [L^2T^{-2}K^{-1}]$; latent heat $= [L^2T^{-2}]$ — **different dimensions**.
2. The other pairs have the same dimensions.
3. Hence option (d).

**Final answer:** (d) Specific heat capacity and Latent heat""",

    "jee-eg-1l6m9lzq0": r"""### Concept
**Dimensions → $B^2/\mu_0$.**

### Solution
1. $\dfrac{B^2}{\mu_0}$ is the magnetic energy density $= \dfrac{\text{energy}}{\text{volume}} = [ML^{-1}T^{-2}]$.
2. Hence option (c).

**Final answer:** (c) $[ML^{-1}T^{-2}]$""",

    "jee-eg-1l6p5nvrr": r"""### Concept
**Screw gauge → Diameter with zero error (figure-based).**

### Solution
1. Least count $= \dfrac{0.5\ \mathrm{mm}}{50} = 0.01\ \mathrm{mm}$.
2. Reading $= 2.5 + 45\times0.01 = 2.95\ \mathrm{mm}$.
3. Zero error $= -0.03\ \mathrm{mm}$ (negative): corrected $= 2.95 - (-0.03) = 2.98\ \mathrm{mm}$ → option (c).

**Final answer:** (c) 2.98 mm""",

    "jee-eg-lv5gs2xe": r"""### Concept
**Order of magnitude → $a\times10^b$.**

### Solution
1. In the expression $a\times10^b$, **$b$ is the order of magnitude when $a \leq 5$**; for $a > 5$ the order becomes $10^{b+1}$.
2. Hence option (b).

**Final answer:** (b) $b$ is order of magnitude for $a \leq 5$""",

    "jee-eg-m6qixo6f": r"""### Concept
**Dimensions → Pair with different dimensions.**

### Solution
1. Surface tension $= [MT^{-2}]$; impulse $= [MLT^{-1}]$ — **different dimensions**.
2. The other pairs (angular momentum & Planck's constant; torque & energy; pressure & Young's modulus) have the same dimensions.
3. Hence option (c).

**Final answer:** (c) Surface tension and impulse""",

    "jee-eg-1kryvzl8h": r"""### Concept
**Vector algebra → Assertion–Reason (semi-circular arc).**

### Solution
1. **Assertion A:** The given vector relation $\overrightarrow{AB} + \overrightarrow{AC} + \overrightarrow{AD} = 4\overrightarrow{AO} + \overrightarrow{OB} + \overrightarrow{OC}$ — **correct**.
2. **Reason R:** The polygon law gives $\overrightarrow{AB} + \overrightarrow{BC} + \overrightarrow{CD} + \overrightarrow{DA} = 0$, which is **not** the relation stated in R — **R is not correct**.
3. Hence option (a).

**Final answer:** (a) A is correct but R is not correct.""",

    "jee-eg-1l5ak67ib": r"""### Concept
**Vector algebra → Cross product of a vector with itself.**

### Solution
1. $\overrightarrow{A}\times\overrightarrow{A} = 0$ (the cross product of any vector with itself is the zero vector), for $|\overrightarrow{A}| \neq 0$.
2. Hence option (c).

**Final answer:** (c) $\overrightarrow{A} \times \overrightarrow{A} = 0$""",

    "jee-eg-NcocnCNiO5P0g9Ap": r"""### Concept
**Wave optics → Wavefront shape in a medium with intensity-dependent refractive index.**

### Solution
1. The beam is **initially parallel** (cylindrical), so its **initial wavefront is planar**.
2. (As it travels, the intensity-dependent refractive index would curve it, but the *initial* shape is planar.)
3. Hence option (d).

**Final answer:** (d) planar""",

    "jee-eg-Te7hFLkPxifvIK9L": r"""### Concept
**Interference → Fringes from two coherent point sources.**

### Solution
1. Two coherent point sources produce a fringe pattern of **concentric circles** (the loci of constant path difference are circles centered between the sources).
2. Hence option (d).

**Final answer:** (d) concentric circles""",

    "jee-eg-zAAqcmyvG6YRPqcB": r"""### Concept
**Wave optics → Bending of a horizontal light beam (Huygens).**

### Solution
1. Refractive index is smallest near the ground and increases with height. Light bends **toward the region of higher refractive index** (higher altitude).
2. Hence the beam **bends upwards** → option (b).

**Final answer:** (b) bends upwards""",

    "jee-eg-td8owo16ioRFFI54fijgy2xukf3vpbie": r"""### Concept
**Interference → Phase difference from optical path difference.**

### Solution
1. The optical path lengths are $n_1L_1$ and $n_2L_2$; the optical path difference $= n_1L_1 - n_2L_2$.
2. Phase difference $= \dfrac{2\pi}{\lambda}(n_1L_1 - n_2L_2)$ → option (a).

**Final answer:** (a) $\dfrac{2\pi}{\lambda}(n_1L_1 - n_2L_2)$""",

    "jee-eg-ixUmVK4IM0Aajyr8bq7k9k2k5f7n16m": r"""### Concept
**Young's double slit → Fringe width.**

### Solution
1. Fringe width $\beta = \dfrac{\lambda D}{d} = \dfrac{(589\times10^{-9})(1.5)}{0.15\times10^{-3}} = \dfrac{8.835\times10^{-7}}{1.5\times10^{-4}} = 5.89\times10^{-3}\ \mathrm{m} \approx 5.9\ \mathrm{mm}$.
2. Hence option (b).

**Final answer:** (b) 5.9 mm""",

    "jee-eg-1ktfnfm48": r"""### Concept
**Interference → Intensity at maxima.**

### Solution
1. $I_{max} = (\sqrt{I_1} + \sqrt{I_2})^2 = (\sqrt{I_0} + \sqrt{I_0})^2 = (2\sqrt{I_0})^2 = 4I_0$.
2. Hence option (d).

**Final answer:** (d) $4I_0$""",

    "jee-eg-1l59pbrj3": r"""### Concept
**Polarisation → Light at Brewster's angle through a prism.**

### Solution
1. At Brewster's angle, the reflected and refracted rays are perpendicular; for **polarised** light incident at Brewster's angle, there is **no reflection** — the light is **totally transmitted** (refracted).
2. Hence option (d).

**Final answer:** (d) No reflection, and there will be total transmission of light.""",

    "jee-eg-1l5aksul5": r"""### Concept
**Interference → Resultant intensities at two phase differences.**

### Solution
1. $I = I_1 + I_2 + 2\sqrt{I_1 I_2}\cos\phi$. With $I_1 = I$, $I_2 = 9I$:
2. At $P$ ($\phi = \pi/2$): $I_P = I + 9I + 2\sqrt{9I^2}\cos(\pi/2) = 10I + 0 = 10I$.
3. At $Q$ ($\phi = \pi$): $I_Q = 10I + 2(3I)\cos\pi = 10I - 6I = 4I$.
4. Difference $= 10I - 4I = 6I$ → option (b).

**Final answer:** (b) 6 I""",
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
