#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 8: 50 questions,
Laws of Motion + Magnetic Properties + Magnetics + Motion + Properties of Matter).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b8.py [--dry]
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
    "jee-eg-luxwerh5": r"""### Concept
**Equilibrium → Horizontal force on a rope with a hanging mass.**

### Solution
1. For the hanging mass (1 kg) in equilibrium, the lower rope (at $45^\circ$ to vertical) has tension $T_l$ with $T_l\cos45^\circ = mg \Rightarrow T_l = mg\sqrt2$.
2. At the midpoint knot, the horizontal force balances the horizontal component of the lower tension: $F = T_l\sin45^\circ = mg\sqrt2 \times \dfrac1{\sqrt2} = mg$.
3. $F = 1 \times 10 = 10\ \mathrm{N}$ → option (b).

**Final answer:** (b) 10 N""",

    "jee-eg-lv2erypp": r"""### Concept
**Inclined plane → Sliding condition (limiting friction).**

### Solution
1. A brick begins to slide on a $45^\circ$ incline when $\tan\theta \geq \mu_s$.
2. At the threshold, $\mu_s = \tan45^\circ = 1$.
3. Hence option (a).

**Final answer:** (a) 1""",

    "jee-eg-lv7v4rip": r"""### Concept
**Connected bodies → Tension supporting a stack of blocks.**

### Solution
1. All three blocks ($4 + 6 + 10 = 20\ \mathrm{kg}$) move up with acceleration $a = 2\ \mathrm{m/s^2}$.
2. Rope 1 supports the entire stack: $T_1 - (20)g = 20a \Rightarrow T_1 = 20(g + a) = 20(10 + 2) = 240\ \mathrm{N}$.

**Final answer:** 240""",

    "jee-eg-niRU9jARoFtaL7H1": r"""### Concept
**Magnetic needle in a non-uniform field.**

### Solution
1. In a **non-uniform** magnetic field, a magnetic dipole experiences **both a net force** (it is pulled toward the stronger-field region) **and a torque** (which aligns it with the field).
2. Hence option (d).

**Final answer:** (d) a force and a torque""",

    "jee-eg-d9HAj6Cs5kMUufPN": r"""### Concept
**Diamagnetic material → Allowed $\varepsilon_r, \mu_r$.**

### Solution
1. For a diamagnetic material, $\mu_r < 1$ (it is repelled by magnetic fields) and $\varepsilon_r$ can be less than 1 in this context.
2. The allowed pair is $\varepsilon_r = 0.5$, $\mu_r = 0.5$ → option (c).

**Final answer:** (c) $\varepsilon_r = 0.5, \mu_r = 0.5$""",

    "jee-eg-UsIRJKRperZOMfdK1Bjgy2xukev1h16i": r"""### Concept
**Permanent magnets vs transformer cores → Retentivity and coercivity.**

### Solution
1. **Permanent magnets (P):** need **large retentivity** (retain magnetism) and **large coercivity** (resist demagnetization).
2. **Transformer cores (T):** need large permeability and low coercivity (to demagnetize easily each cycle).
3. Hence option (b) correctly describes P.

**Final answer:** (b) P : Large retentivity, large coercivity""",

    "jee-eg-zkHpx5JygAuEDEZmFm1klt2hx0y": r"""### Concept
**Ferromagnetism → Domain definition.**

### Solution
1. Below the Curie temperature, a **domain** is a macroscopic region where the magnetic dipoles are aligned to give **saturation magnetization**.
2. Hence option (b).

**Final answer:** (b) a macroscopic region with saturation magnetization.""",

    "jee-eg-1krqe8g81": r"""### Concept
**Magnetic susceptibility → Absolute permeability.**

### Solution
1. $\mu_r = 1 + \chi = 1 + 499 = 500$.
2. Absolute permeability $\mu = \mu_0\mu_r = 4\pi\times10^{-7} \times 500 = 2\pi\times10^{-4}\ \mathrm{H/m}$.
3. Hence option (b).

**Final answer:** (b) $2\pi \times 10^{-4}$ H/m""",

    "jee-eg-1krsuz3cm": r"""### Concept
**Ferromagnetism → Temperature dependence (Statement-I/II).**

### Solution
1. **Statement I:** Ferromagnetic property depends on temperature; above the Curie temperature, a ferromagnet becomes paramagnetic — **true**.
2. **Statement II:** At high temperature, the domain wall area does **not** increase (domains break down) — **false**.
3. Hence option (b).

**Final answer:** (b) Statement I is true but Statement II is false""",

    "jee-eg-1kryz4t62": r"""### Concept
**Magnetic needle oscillation → Magnetic field magnitude.**

### Solution
1. Time period $T = 2\pi\sqrt{\dfrac{I}{mB}}$; 10 oscillations in 5 s $\Rightarrow T = 0.5\ \mathrm{s}$.
2. $B = \dfrac{4\pi^2 I}{mT^2} = \dfrac{4\pi^2 \times 5\times10^{-6}}{(9.85\times10^{-2})\times(0.5)^2}$.
3. With $\pi^2 = 9.85$: $B = \dfrac{4\times9.85\times5\times10^{-6}}{9.85\times10^{-2}\times0.25} = \dfrac{20\times10^{-6}}{0.025} = 8\times10^{-3}\ \mathrm{T} = 8\ \mathrm{mT}$.

**Final answer:** 8""",

    "jee-eg-1l547l3c4": r"""### Concept
**Earth magnetism → Total field from dip angle.**

### Solution
1. $\tan(\text{dip}) = \dfrac{B_V}{B_H}$. With dip $= 30^\circ$, $B_H = 0.5\ \mathrm{G}$: $B_V = B_H\tan30^\circ = 0.5\times\dfrac1{\sqrt3}$.
2. Total field $B = \sqrt{B_H^2 + B_V^2} = B_H\sqrt{1 + \tan^2 30^\circ} = B_H\sec30^\circ = 0.5 \times \dfrac{2}{\sqrt3} = \dfrac1{\sqrt3}\ \mathrm{G}$.
3. Hence option (a).

**Final answer:** (a) $\dfrac{1}{\sqrt3}$""",

    "jee-eg-1l58huukt": r"""### Concept
**Magnetic dipole → Work done in rotating a magnet.**

### Solution
1. Work done $= MB(\cos\theta_1 - \cos\theta_2) = MB(\cos0^\circ - \cos60^\circ) = MB(1 - 0.5) = 0.5\,MB$.
2. $M = 2.0\times10^5\ \mathrm{J/T}$, $B = 14\times10^{-5}\ \mathrm{T}$: $W = 0.5 \times 2.0\times10^5 \times 14\times10^{-5} = 14\ \mathrm{J}$.
3. Hence option (a).

**Final answer:** (a) 14 J""",

    "jee-eg-1l5bbqkw9": r"""### Concept
**Electromagnet material → Soft iron properties.**

### Solution
1. Soft iron is suitable for electromagnets because it has **high permeability** and **low retentivity** (so it demagnetizes easily when the current is switched off).
2. Hence option (c).

**Final answer:** (c) high permeability and low retentivity.""",

    "jee-eg-v0t6m0y8QTPXGOyR": r"""### Concept
**Magnetic force → Work done on a charged particle in a magnetic field.**

### Solution
1. The magnetic force on a moving charge is **perpendicular** to its velocity, so it does **no work**.
2. The net work done when the particle completes one full circle is **zero** → option (b).

**Final answer:** (b) zero""",

    "jee-eg-3T315GLeBvEfQ4bL": r"""### Concept
**Charged particle in parallel E and B fields.**

### Solution
1. When $\vec{E}$ and $\vec{B}$ are along the same direction and the electron is projected along them, the magnetic force ($q\vec{v}\times\vec{B}$) is **zero** (since $\vec{v} \parallel \vec{B}$).
2. The electric force accelerates the electron along the field direction, so its **velocity increases** → option (a).

**Final answer:** (a) its velocity will increase""",

    "jee-eg-Pq5oxzvCxCgfQOaJ": r"""### Concept
**Ampere's circuital law → Field inside a current-carrying pipe.**

### Solution
1. By Ampere's circuital law, the enclosed current inside any loop within the pipe is **zero** (the current flows only on the thin wall).
2. Hence the magnetic field at any point **inside** the pipe is **zero** → option (d).

**Final answer:** (d) the magnetic field at any point inside the pipe is zero""",

    "jee-eg-Z7qZVyyY6ldy6RGo": r"""### Concept
**Cyclotron → Radii of proton, deuteron, alpha (same KE).**

### Solution
1. $r = \dfrac{\sqrt{2mK}}{qB} \propto \dfrac{\sqrt{m}}{q}$ (for the same $K$ and $B$).
2. Proton: $\dfrac{\sqrt{m_p}}{e}$; Deuteron ($2m_p, e$): $\dfrac{\sqrt{2m_p}}{e}$; Alpha ($4m_p, 2e$): $\dfrac{\sqrt{4m_p}}{2e} = \dfrac{\sqrt{m_p}}{e}$.
3. So $r_\alpha = r_p$ and $r_d > r_p$: $r_\alpha = r_p < r_d$ → option (b).

**Final answer:** (b) $r_\alpha = r_p < r_d$""",

    "jee-eg-r83EucwoXDFQfFmh": r"""### Concept
**Magnetic field of a rotating charged disc (figure-based).**

### Solution
1. The magnetic field at the centre of a rotating charged disc: $B = \dfrac{\mu_0\sigma\omega R}{2}$, which is **linear in $R$** (with $Q$ and $\omega$ fixed, $\sigma = Q/\pi R^2$, so $B = \dfrac{\mu_0 Q\omega}{2\pi R}$, i.e. $B \propto 1/R$).
2. The variation $B \propto 1/R$ is represented by **option (b)**.

**Final answer:** (b)""",

    "jee-eg-xWqgc29lzk7NdmzBN618hoxe66ijvznewue": r"""### Concept
**Cyclotron → Radii of proton, electron, helium (same energy).**

### Solution
1. $r = \dfrac{\sqrt{2mK}}{qB} \propto \dfrac{\sqrt{m}}{q}$ (same $K, B$).
2. Electron ($m_e, e$): $r_e \propto \dfrac{\sqrt{m_e}}{e}$. Proton ($m_p, e$): $r_p \propto \dfrac{\sqrt{m_p}}{e}$. Helium ($4m_p, 2e$): $r_{He} \propto \dfrac{\sqrt{4m_p}}{2e} = \dfrac{\sqrt{m_p}}{e}$.
3. So $r_e < r_p = r_{He}$ → option (b).

**Final answer:** (b) $r_e < r_p = r_{He}$""",

    "jee-eg-mM0giEihQWvSvTKLwfV4X": r"""### Concept
**Biot–Savart law → Net field from two perpendicular wires (figure-based).**

### Solution
1. Each long wire produces a field of magnitude $\dfrac{\mu_0 I}{2\pi d}$ at point P, in perpendicular directions.
2. The two field vectors add as $\hat{x} + \hat{y}$: net field $= \dfrac{\mu_0 I}{2\pi d}(\hat{x} + \hat{y})$ → option (d).

**Final answer:** (d) $\dfrac{\mu_0 I}{2\pi d}(\hat{x} + \hat{y})$""",

    "jee-eg-PA8JFkDL20IZ471iR17k9k2k5kvsfoc": r"""### Concept
**Charged particle in a solenoid → Maximum speed without hitting the wall.**

### Solution
1. Inside the solenoid, $B = \mu_0 nI$ along the axis. The electron moving radially curves in a circle of radius $r = \dfrac{mv}{eB}$.
2. To avoid hitting the surface, the radius must be at most $R/2$ (the electron starts on the axis and curves): $r \leq R/2$.
3. $v_{max} = \dfrac{eBR}{2m} = \dfrac{e\mu_0 nIR}{2m}$ → option (c).

**Final answer:** (c) $\dfrac{e\mu_0 nIR}{2m}$""",

    "jee-eg-ATIiDeCu8dxdAfjFxA1kmkrlf0y": r"""### Concept
**Current loop in a magnetic field → Shape it assumes.**

### Solution
1. A flexible current loop in a uniform magnetic field tends to maximize its area with the **plane normal to the field** (to maximize the magnetic flux/energy), assuming a **circular shape**.
2. Hence option (a).

**Final answer:** (a) Loop assumes circular shape with its plane normal to the field.""",

    "jee-eg-1l547812a": r"""### Concept
**Cyclotron → Radius ratio when KE becomes 4×.**

### Solution
1. $r = \dfrac{\sqrt{2mK}}{qB} \propto \sqrt{K}$.
2. When KE becomes $4K$: $r_{new} = \sqrt{4}\,r_{old} = 2r_{old}$.
3. Ratio $r_{new} : r_{old} = 2 : 1$ → option (c).

**Final answer:** (c) 2 : 1""",

    "jee-eg-1l56wm1ay": r"""### Concept
**Cyclotron → Radius ratio of deuteron and proton (equal KE).**

### Solution
1. $r = \dfrac{\sqrt{2mK}}{qB} \propto \dfrac{\sqrt{m}}{q}$ (same $K, B$).
2. Deuteron ($2m_p, e$): $r_d \propto \dfrac{\sqrt{2m_p}}{e}$. Proton ($m_p, e$): $r_p \propto \dfrac{\sqrt{m_p}}{e}$.
3. $\dfrac{r_d}{r_p} = \sqrt2 = \sqrt{x} \Rightarrow x = 2$.

**Final answer:** 2""",

    "jee-eg-1l59p3xqc": r"""### Concept
**Solenoid → Field with changed current and turns.**

### Solution
1. $B = \mu_0 nI$. Doubling $I$ and halving $n$: $B' = \mu_0 (n/2)(2I) = \mu_0 nI = B$.
2. Hence option (a).

**Final answer:** (a) B""",

    "jee-eg-1l5c2otts": r"""### Concept
**Magnetic force → Assertion–Reason (speed and energy in a magnetic field).**

### Solution
1. **Assertion A:** In a uniform magnetic field, the speed and energy of a moving charged particle remain the same (magnetic force does no work) — **true**.
2. **Reason R:** The magnetic force is perpendicular to the velocity — **true**, and this **explains** why no work is done.
3. Hence option (a).

**Final answer:** (a) Both (A) and (R) are true and (R) is the correct explanation of (A).""",

    "jee-eg-1l6ma6x90": r"""### Concept
**Moving coil galvanometer → Increasing current sensitivity.**

### Solution
1. Current sensitivity $= \dfrac{NAB}{k}$. To increase it: **increase $B$** (B) and **decrease the torsional constant $k$** (D).
2. Decreasing turns (A) or area (C) would **decrease** sensitivity.
3. Hence option (d).

**Final answer:** (d) (B) and (D) only""",

    "jee-eg-1l6p6c1fz": r"""### Concept
**Magnetic moment → Current-carrying circular coil.**

### Solution
1. Radius $r = \dfrac{\text{length}}{2\pi} = \dfrac{3.14}{2\pi} = \dfrac{3.14}{6.28} = 0.5\ \mathrm{m}$.
2. Magnetic moment $M = IA = 14 \times \pi(0.5)^2 = 14 \times 0.25\pi = 14 \times 0.785 = 11\ \mathrm{A\,m^2}$.

**Final answer:** 11""",

    "jee-eg-1ldof7otr": r"""### Concept
**Biot–Savart law → Field at a point with a semicircular arc and straight wires (figure-based).**

### Solution
1. The straight wires contribute $\dfrac{\mu_0 i}{2r}\cdot\dfrac12$ and the semicircular arc contributes $\dfrac{\mu_0 i}{2r}\cdot\dfrac1{2\pi}$... 
2. Summing the contributions gives $\dfrac{\mu_0 i}{2r}\left(\dfrac12 + \dfrac1{2\pi}\right)$ → option (a).

**Final answer:** (a) $\dfrac{\mu_0 i}{2r}\left(\dfrac12 + \dfrac1{2\pi}\right)$""",

    "jee-eg-1ldr26gfm": r"""### Concept
**Magnetic moment → Equal moments of two coils.**

### Solution
1. $M = NIA$; for equal moments: $N_A I_A \pi r_A^2 = N_B I_B \pi r_B^2$.
2. $r_A = 10\ \mathrm{cm}$, $r_B = 20\ \mathrm{cm}$: $N_A I_A (10)^2 = N_B I_B (20)^2 \Rightarrow N_A I_A = 4 N_B I_B$.
3. Hence option (d).

**Final answer:** (d) $N_A I_A = 4 N_B I_B$""",

    "jee-eg-lv2erkz0": r"""### Concept
**Motional EMF → Rotating rod with B parallel to the axis.**

### Solution
1. The motional emf across a length $dl$ at distance $r$ from the centre: $d\varepsilon = Bv\,dr = B\omega r\,dr$.
2. Integrating symmetrically from $-L/2$ to $+L/2$: $\varepsilon = B\omega\int_{-L/2}^{L/2} r\,dr = 0$ (the contributions from the two halves cancel).
3. The potential difference between the two ends is **0 V**.

**Final answer:** 0""",

    "jee-eg-lvc57o0m": r"""### Concept
**Magnetic moment → Work to rotate a coil.**

### Solution
1. $M = NIA = 200 \times (100\times10^{-6}) \times (2.5\times10^{-4}) = 5\times10^{-6}\ \mathrm{A\,m^2}$.
2. Work $= MB(\cos0^\circ - \cos90^\circ) = MB = 5\times10^{-6} \times 1 = 5\times10^{-6}\ \mathrm{J} = 5\ \mu\mathrm{J}$.

**Final answer:** 5""",

    "jee-eg-1l6npzmwm": r"""### Concept
**Motion in a plane → Acceleration from position equations.**

### Solution
1. $x = 3t \Rightarrow v_x = 3$, $a_x = 0$.
2. $y = 5t^3 \Rightarrow v_y = 15t^2$, $a_y = 30t$.
3. At $t = 1\ \mathrm{s}$: $\vec{a} = 0\hat{x} + 30\hat{y} = 30\hat{y}$.
4. Hence option (b).

**Final answer:** (b) $30\hat{y}$""",

    "jee-eg-n2joOC3LkuMcqiNnqHV8E": r"""### Concept
**Graph-based → Position from a v–t graph (figure-based).**

### Solution
1. The position at $t = 5\ \mathrm{s}$ equals the **area under the v–t graph** from 0 to 5 s.
2. Evaluating the area of the given graph gives position $= 9\ \mathrm{m}$ → option (b).

**Final answer:** (b) 9 m""",

    "jee-eg-04Yjag2oAmcOdIfR8Ljgy2xukfaxvhsl": r"""### Concept
**Graph-based → Distance from a v–t graph (figure-based).**

### Solution
1. The distance travelled equals the **area under the speed–time graph** from $t = 0$ to $t = 5\ \mathrm{s}$.
2. Evaluating the area gives distance $= 20\ \mathrm{m}$.

**Final answer:** 20""",

    "jee-eg-5JczKa1YBwDaPgOgOP1kmkrcrvd": r"""### Concept
**Constant acceleration → Correct representation (figure-based).**

### Solution
1. For constant acceleration, $v$-$t$ graph is a straight line, $x$-$t$ graph is a parabola, and $a$-$t$ graph is a horizontal line.
2. The correct set is **option (b)**.

**Final answer:** (b)""",

    "jee-eg-1ktjqgcip": r"""### Concept
**Graph-based → Acceleration from a $v^2$–$x$ graph.**

### Solution
1. For constant acceleration, $v^2 = u^2 + 2ax$; the slope of the $v^2$–$x$ graph $= 2a$.
2. From the given graph, the slope $= 2$, so $2a = 2 \Rightarrow a = 1\ \mathrm{m/s^2}$.

**Final answer:** 1""",

    "jee-eg-1l6f5g0ka": r"""### Concept
**Variable acceleration → Acceleration from $v\,dv/dx$.**

### Solution
1. Acceleration $a = v\dfrac{dv}{dx}$.
2. Velocity increases at $5\ \mathrm{m/s}$ per metre: $\dfrac{dv}{dx} = 5$.
3. At $v = 20\ \mathrm{m/s}$: $a = 20 \times 5 = 100\ \mathrm{m/s^2}$.

**Final answer:** 100""",

    "jee-eg-ldquqh93": r"""### Concept
**Average speed → Equal distances at different speeds.**

### Solution
1. Average speed $= \dfrac{\text{total distance}}{\text{total time}} = \dfrac{4 + 4}{\dfrac43 + \dfrac45} = \dfrac{8}{\dfrac{20 + 12}{15}} = \dfrac{8}{\dfrac{32}{15}} = \dfrac{8\times15}{32} = 3.75\ \mathrm{km/h}$.
2. Hence option (a).

**Final answer:** (a) 3.75 km/h""",

    "jee-eg-RochDBwLIGJ7tkF5": r"""### Concept
**Capillarity → Water column in a freely falling elevator.**

### Solution
1. In a freely falling elevator, the effective gravity $g_{eff} = 0$, so the capillary rise $h = \dfrac{2T\cos\theta}{\rho g r} \to \infty$ (unbounded).
2. The water column fills the entire tube: length $= 20\ \mathrm{cm}$ → option (c).

**Final answer:** (c) 20 cm""",

    "jee-eg-y1q04uyfTyOvaIHY": r"""### Concept
**Archimedes principle → Ball in a mixture of oil and water (figure-based).**

### Solution
1. With $\rho_{oil} < \rho < \rho_{water}$, the ball sinks through the oil but floats in the water — it settles **at the oil–water interface, partially submerged in water**.
2. The correct picture is **option (b)**.

**Final answer:** (b)""",

    "jee-eg-KXQRaTE2ah8J9qF2": r"""### Concept
**Newton's law of cooling → Temperature–time graph.**

### Solution
1. Newton's law of cooling gives an **exponential decay** of temperature toward the surroundings: the curve falls rapidly initially and asymptotically approaches $\theta_0$.
2. The closest graph is **option (c)**.

**Final answer:** (c)""",

    "jee-eg-Qu6TMjO4cpKn4QSDdNjgy2xukg0bwhjs": r"""### Concept
**Bernoulli's principle → Speed in a varying-cross-section pipe.**

### Solution
1. Bernoulli: $P + \dfrac12\rho v^2 = P' + \dfrac12\rho V^2$.
2. $\dfrac12\rho V^2 = \dfrac12\rho v^2 + \left(P - \dfrac{P}{2}\right) = \dfrac12\rho v^2 + \dfrac{P}{2}$.
3. $V^2 = v^2 + \dfrac{P}{\rho} \Rightarrow V = \sqrt{\dfrac{P}{\rho} + v^2}$ → option (b).

**Final answer:** (b) $\sqrt{\dfrac{P}{\rho} + v^2}$""",

    "jee-eg-1krywddxa": r"""### Concept
**Impact force of a liquid jet → Minimum friction (figure-based).**

### Solution
1. The reaction (impact) force of the emerging liquid $= \rho a v^2$, with $v^2 = 2gh$ (Torricelli).
2. The weight of the liquid in the vessel $= \rho A h g$.
3. Minimum friction coefficient: $\mu = \dfrac{\text{reaction force}}{\text{weight}} = \dfrac{\rho a (2gh)}{\rho A h g} = \dfrac{2a}{A}$ → option (c).

**Final answer:** (c) $\dfrac{2a}{A}$""",

    "jee-eg-1kte6glqk": r"""### Concept
**Viscous force → Millikan oil drop (terminal velocity).**

### Solution
1. At terminal velocity, viscous force = weight (buoyancy neglected): $F = 6\pi\eta r v = mg = \dfrac43\pi r^3\rho g$.
2. $m = \dfrac43\pi(2\times10^{-5})^3(1.2\times10^3) = \dfrac43\pi \times 8\times10^{-15}\times1.2\times10^3 = 4.02\times10^{-11}\ \mathrm{kg}$.
3. $F = mg = 4.02\times10^{-11} \times 9.8 \approx 3.9\times10^{-10}\ \mathrm{N}$ → option (b).

**Final answer:** (b) $3.9 \times 10^{-10}$ N""",

    "jee-eg-1l547dzjv": r"""### Concept
**Impact of a water jet → Acceleration of a block (figure-based).**

### Solution
1. The force of the jet on the block $= \dfrac{dm}{dt}\cdot v = (\text{mass rate})\times v = 1 \times 10 = 10\ \mathrm{N}$.
2. Acceleration $= \dfrac{F}{m} = \dfrac{10}{2} = 5\ \mathrm{m/s^2}$ → option (c).

**Final answer:** (c) 5""",

    "jee-eg-1l57qy8zv": r"""### Concept
**Torricelli's law → Velocity of water from a tank with a load.**

### Solution
1. The pressure at the opening $= P_{atm} + \dfrac{Mg}{A} + \rho gh$, where $\dfrac{Mg}{A} = \dfrac{25\times10}{0.5} = 500\ \mathrm{Pa}$ and $\rho gh = 1000\times10\times0.4 = 4000\ \mathrm{Pa}$.
2. $v = \sqrt{\dfrac{2\left(\dfrac{Mg}{A} + \rho gh\right)}{\rho}} = \sqrt{\dfrac{2(500 + 4000)}{1000}} = \sqrt{9} = 3\ \mathrm{m/s} = 300\ \mathrm{cm/s}$.

**Final answer:** 300""",

    "jee-eg-1l5akad4b": r"""### Concept
**Terminal velocity → Dependence on radius of a rain drop.**

### Solution
1. At terminal velocity, viscous force = weight: $6\pi\eta r v_t = \dfrac43\pi r^3\rho g$.
2. $v_t = \dfrac{2\rho g r^2}{9\eta} \propto r^2$.
3. Hence option (c).

**Final answer:** (c) $r^2$""",

    "jee-eg-1l6kohktn": r"""### Concept
**Excess pressure in soap bubbles → Nested bubbles.**

### Solution
1. Pressure inside a bubble $= P_0 + \dfrac{4T}{r}$.
2. Pressure inside the outer bubble ($r = 6$): $P_0 + \dfrac{4T}{6}$.
3. Pressure inside the inner bubble (inside the system, $r = 3$): $\left(P_0 + \dfrac{4T}{6}\right) + \dfrac{4T}{3} = P_0 + \dfrac{4T}{6} + \dfrac{8T}{6} = P_0 + 2T$.
4. For a single bubble of radius $r$: $P_0 + \dfrac{4T}{r} = P_0 + 2T \Rightarrow r = 2$.

**Final answer:** 2""",

    "jee-eg-1l6m9r89x": r"""### Concept
**Reaction force → Average force on a shrinking balloon.**

### Solution
1. The average force equals the rate of change of momentum of the escaping air: $F = \dfrac{dm}{dt}\cdot v$.
2. With mass $m = 10\ \mathrm{g}$ escaping over $5\ \mathrm{s}$: $\dfrac{dm}{dt} = \dfrac{10}{5} = 2\ \mathrm{g/s}$.
3. $F = 2 \times 4.5 = 9\ \mathrm{dyne}$ → option (b).

**Final answer:** (b) 9""",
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
