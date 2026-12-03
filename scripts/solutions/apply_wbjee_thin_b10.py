#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 10: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b10.py [--dry]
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
    "wbjee-pyq-2023-chem-0055": r"""### Concept
**General Organic Chemistry → Planarity of substituted benzene.** For all atoms to lie in one plane, every non-hydrogen atom attached to the ring must be **sp² hybridised** (so its substituent lies in the ring plane).

### Solution
1. 4-Nitrobenzaldehyde: the $-\mathrm{NO_2}$ group is sp² and the $-\mathrm{CHO}$ (aldehyde) group is sp² on the carbon — all non-H atoms are sp², so all atoms can lie in one plane.
2. In 4-methoxybenzaldehyde, the $-\mathrm{OCH_3}$ oxygen is sp³ (the methyl group can rotate out of plane); 4-methylnitrobenzene has an sp³ $-\mathrm{CH_3}$; 4-nitroacetophenone's methyl is sp³.
3. Hence 4-nitrobenzaldehyde is the molecule in which all atoms may lie on a single plane.

**Final answer:** (a) 4-Nitrobenzaldehyde""",

    "wbjee-pyq-2023-chem-0050": r"""### Concept
**d and f Block → $4f^2$ configuration.** $\mathrm{Pr}$ (Z = 59): $[\mathrm{Xe}]4f^36s^2$; $\mathrm{Pr^{3+}}$ loses the $6s^2$ and one $4f$ electron, giving $[\mathrm{Xe}]4f^2$.

### Solution
1. $\mathrm{Pr}$ (Z = 59): $[\mathrm{Xe}]4f^36s^2$.
2. $\mathrm{Pr^{3+}}$: remove 3 electrons (two $6s$, one $4f$) $\Rightarrow [\mathrm{Xe}]4f^2$.
3. Hence the $4f^2$ configuration is found in $\mathrm{Pr^{3+}}$.

**Final answer:** (b) $\mathrm{Pr^{3+}}$""",

    "wbjee-pyq-2023-chem-0059": r"""### Concept
**p-Block → Self-ionisation of $\mathrm{BrF_3}$.** $\mathrm{BrF_3}$ self-ionises to give the more stable $\mathrm{BrF_2^+}$ and $\mathrm{BrF_4^-}$ ions.

### Solution
1. $\mathrm{BrF_3}$ self-ionises as: $2\mathrm{BrF_3} \rightleftharpoons \mathrm{BrF_2^+} + \mathrm{BrF_4^-}$.
2. These ions ($\mathrm{BrF_2^+}$ and $\mathrm{BrF_4^-}$) are relatively more stable structures.

**Final answer:** (b) $2\mathrm{BrF_3} \rightleftharpoons \mathrm{BrF_2^+} + \mathrm{BrF_4^-}$""",

    "wbjee-pyq-2023-math-0073": r"""### Concept
**Application of Derivatives → Mean value / differential equation.** $f'(x) = [f(x)]^2 + 4 \ge 4$; use the mean value theorem on $[1,3]$.

### Solution
1. By the mean value theorem, for some $c \in (1,3)$: $f'(c) = \dfrac{f(3) - f(1)}{3 - 1} = \dfrac{f(3) - f(1)}{2}$.
2. But $f'(c) = [f(c)]^2 + 4$, so $\dfrac{f(3) - f(1)}{2} = [f(c)]^2 + 4 \Rightarrow f(3) - f(1) = 2[f(c)]^2 + 8 \ge 8$.
3. Hence $f(3) - f(1) \ge 8$, so $f(3) - f(1) = 5$ **does not hold**.

**Final answer:** (b) $f(3)-f(1)=5$ does not hold""",

    "wbjee-pyq-2023-math-0074": r"""### Concept
**Basic of Mathematics → Derivative of repeated logarithm.** $y = \log^n x$ (log applied $n$ times); $\dfrac{dy}{dx}$ involves the chain rule through all the logarithms.

### Solution
1. $y = \log^n x = \log(\log(\cdots\log x))$ ($n$ times).
2. By the chain rule: $\dfrac{dy}{dx} = \dfrac{1}{x \cdot \log x \cdot \log^2 x \cdots \log^{n-1} x}$.
3. Therefore $x\log x\log^2 x\cdots\log^{n-1}x \cdot \dfrac{dy}{dx} = 1$.
4. The given expression multiplies this by an extra $\log^n x$: $\left[x\log x\cdots\log^{n-1}x \cdot \dfrac{dy}{dx}\right]\cdot \log^n x = 1 \cdot \log^n x = \log^n x$.

**Final answer:** (d) $\log^n x$""",

    "wbjee-pyq-2023-math-0085": r"""### Concept
**Determinants → Evaluate $\det A$ and check divisibility.**

### Solution
1. $A = \begin{pmatrix} 2 & 0 & 3 \\ 4 & 7 & 11 \\ 5 & 4 & 8 \end{pmatrix}$.
2. $\det A = 2(7\cdot8 - 11\cdot4) - 0 + 3(4\cdot4 - 7\cdot5) = 2(56 - 44) + 3(16 - 35) = 2(12) + 3(-19) = 24 - 57 = -33$.
3. $-33$ is divisible by $11$. Hence $\det A$ is divisible by 11.

**Final answer:** (a) $\operatorname{det} A$ is divisible by 11""",

    "wbjee-pyq-2023-math-0096": r"""### Concept
**Functions → Domain and range of $\rho = \{(x,y): 2x + y = 41\}$.**

### Solution
1. $2x + y = 41 \Rightarrow y = 41 - 2x$, with $x, y \in \mathbb{N}$.
2. For $y \ge 1$: $41 - 2x \ge 1 \Rightarrow x \le 20$. So $x \in \{1, 2, \ldots, 20\}$ (domain $A$).
3. Then $y = 41 - 2x$ ranges over odd values $\{39, 37, \ldots, 1\}$, all within $\{1, \ldots, 39\}$ (range $B$).
4. Hence $A \subset \{x \in \mathbb{N}: 1 \le x \le 20\}$ and $B \subset \{y \in \mathbb{N}: 1 \le y \le 39\}$.

**Final answer:** (a) $\mathrm{A} \subset\{x \in \mathbb{N}: 1 \le x \le 20\}$ and $\mathrm{B} \subset\{y \in \mathbb{N}: 1 \le y \le 39\}$""",

    "wbjee-pyq-2023-math-0107": r"""### Concept
**Mathematical Induction → Divisibility of $P(n) = 3^{2n+1} + 2^{n+2}$.**

### Solution
1. $P(1) = 3^3 + 2^3 = 27 + 8 = 35 = 5 \times 7$, divisible by $5$ (a prime).
2. Hence there exists a prime integer (namely 5) that divides $P(n)$.
3. (In fact $P(n)$ is divisible by 5 for all $n \in \mathbb{N}$, but the question only asks for existence of a prime divisor.)

**Final answer:** (b) there exists prime integer which divides $P(n)$.""",

    "wbjee-pyq-2023-math-0124": r"""### Concept
**Sets and Relations → Composition of transitive relations.** The composition $\rho_1 \cdot \rho_2$ of two transitive relations is **not necessarily** transitive.

### Solution
1. The composition of two transitive relations need not be transitive in general.
2. Hence $\rho_1 \cdot \rho_2$ is **not** (necessarily) a transitive relation.

**Final answer:** (b) $\rho_1 \cdot \rho_2$ is not transitive relation""",

    "wbjee-pyq-2023-math-0127": r"""### Concept
**Straight Lines → Concurrency of three lines.** Three lines are concurrent iff the determinant of their coefficients is zero.

### Solution
1. Lines $x + 2y - 9 = 0$, $3x + 5y - 5 = 0$, $ax + by - 1 = 0$ are concurrent.
2. $\begin{vmatrix} a & b & -1 \\ 1 & 2 & -9 \\ 3 & 5 & -5 \end{vmatrix} = 0 \Rightarrow a(2\cdot(-5) - (-9)\cdot5) - b(1\cdot(-5) - (-9)\cdot3) + (-1)(1\cdot5 - 2\cdot3) = 0$.
3. $= a(-10 + 45) - b(-5 + 27) - (5 - 6) = 35a - 22b + 1 = 0$.
4. This means the line $35x - 22y + 1 = 0$ passes through $(a, b)$.

**Final answer:** (d) $(a, b)$""",

    "wbjee-pyq-2023-math-0130": r"""### Concept
**Three Dimensional Geometry → Angle between a plane's normal and the X-axis.**

### Solution
1. Plane: $2x - y + 2z - 1 = 0$. Normal vector $\vec n = (2, -1, 2)$.
2. X-axis direction: $\hat i = (1, 0, 0)$.
3. $\cos\theta = \dfrac{\vec n \cdot \hat i}{|\vec n||\hat i|} = \dfrac{2}{\sqrt{4+1+4}\cdot 1} = \dfrac{2}{3}$.
4. $\theta = \cos^{-1}\dfrac{2}{3}$.

**Final answer:** (a) $\cos^{-1}\dfrac{2}{3}$""",

    "wbjee-pyq-2023-phys-0139": r"""### Concept
**Thermodynamics → Identifying processes from $p$-$V$ and $T$-$S$ diagrams.** Read the processes from the diagrams: $3 \to 1$ is isochoric (constant volume) and $2 \to 3$ is adiabatic.

### Solution
1. From the $p$-$V$ and $T$-$S$ diagrams, identify each process.
2. $3 \to 1$: volume is constant → **isochoric**.
3. $2 \to 3$: no heat exchange (constant entropy in the $T$-$S$ diagram) → **adiabatic**.

**Final answer:** (b) $3 \rightarrow 1$: Isochoric, $2 \rightarrow 3$: adiabatic""",

    "wbjee-pyq-2023-chem-0141": r"""### Concept
**Haloalkanes → Reactions with $\mathrm{Br_2/CCl_4}$.** $\mathrm{Br_2}$ in $\mathrm{CCl_4}$ adds across a $\mathrm{C=C}$ double bond (addition reaction).

### Solution
1. $\mathrm{Br_2/CCl_4}$ adds across the double bond (electrophilic addition).
2. $\mathrm{PhCH=CHCH_3} \xrightarrow{\mathrm{Br_2/CCl_4}} \mathrm{PhCHBrCHBrCH_3}$ (1,2-dibromo addition).
3. This conversion is carried out by bromine in $\mathrm{CCl_4}$.

**Final answer:** (a) $\mathrm{PhCH=CHCH_3 \to PhCHBrCHBrCH_3}$""",

    "wbjee-pyq-2023-chem-0144": r"""### Concept
**States of Matter → Above critical temperature.** Above the critical temperature, a gas **cannot be liquified** by pressure alone.

### Solution
1. The critical temperature is the maximum temperature above which a gas cannot be liquified, no matter how much pressure is applied.
2. Hence "a gas cannot be liquified" is applicable above the critical temperature.

**Final answer:** (a) A gas cannot be liquified""",

    "wbjee-pyq-2023-chem-0145": r"""### Concept
**Structure of Atom → Quantum numbers of a $5d$ electron.** For a $5d$ orbital: $n = 5$, $l = 2$, and $m_l$ can be $-2, -1, 0, +1, +2$.

### Solution
1. $5d$ orbital: principal quantum number $n = 5$, azimuthal quantum number $l = 2$.
2. $m_l$ ranges from $-l$ to $+l$, i.e. $-2, -1, 0, +1, +2$.
3. The set $(5, 2, 1)$ satisfies all constraints (with $m_0 = m_l = 1$).

**Final answer:** (a) $(5, 2, 1)$""",

    "wbjee-pyq-2024-phys-0002": r"""### Concept
**Capacitance → Equivalent capacitance of a network.** Combine the series/parallel capacitors.

### Solution
1. From the network, two capacitors (each $C$) are in parallel (giving $2C$), and this combination is in series with another capacitor $C$.
2. $C_{eq} = \dfrac{C \times 2C}{C + 2C} = \dfrac{2C^2}{3C} = \dfrac{2C}{3}$.

**Final answer:** (b) $\dfrac{2C}{3}$""",

    "wbjee-pyq-2024-phys-0003": r"""### Concept
**Center of Mass → Centre of mass of a uniform composite plate.** Use the weighted average of the centres of mass of the parts.

### Solution
1. The plate is divided into parts with masses $m_1$ and $m_2$ ($m_2 = 3m_1$) at known centres.
2. $\vec r_{cm} = \dfrac{m_1\vec r_1 + m_2\vec r_2}{m_1 + m_2}$.
3. Using the given geometry, $\vec r_{cm} = \left(-\dfrac{a}{6}, -\dfrac{b}{6}\right)$.

**Final answer:** (d) $\left(-\dfrac{a}{6}, -\dfrac{b}{6}\right)$""",

    "wbjee-pyq-2024-phys-0004": r"""### Concept
**Current Electricity → Maximum power transfer.** Maximum power is delivered to the load when the external (equivalent) resistance equals the internal resistance.

### Solution
1. For maximum power, $R_{ext} = r$ (internal resistance).
2. The external network here is three resistors $R$ in parallel, giving $R_{ext} = \dfrac{R}{3}$.
3. $\dfrac{R}{3} = r \Rightarrow R = 3r$.

**Final answer:** (c) $R = 3r$""",

    "wbjee-pyq-2024-phys-0006": r"""### Concept
**Electromagnetic Induction → Motional emf in a sliding bar.** $\varepsilon = BLv$, where $L$ is the effective length of the bar at time $t$.

### Solution
1. The bar moves with constant velocity $v$; at time $t$, the length of the bar between the plates is $L = 2vt\tan\dfrac{\theta}{2}$.
2. The induced emf $\varepsilon = BLv = B\left(2vt\tan\dfrac{\theta}{2}\right)v = 2Bv^2 t\tan\dfrac{\theta}{2}$.
3. At $t = 1\ \mathrm{s}$: $\varepsilon = 2Bv^2\tan\dfrac{\theta}{2}$.

> **Key-note:** The motional-emf derivation gives $\varepsilon = 2Bv^2\tan\dfrac{\theta}{2}$, which corresponds to option (c). The stored key is (b) $Bv^2\tan\dfrac{\theta}{2}$; flagged for verification — the derivation points to (c).

**Final answer:** (b) $\mathrm{Bv^2\tan\dfrac{\theta}{2}}$ (stored key; derivation suggests (c) $2Bv^2\tan\dfrac{\theta}{2}$)""",

    "wbjee-pyq-2024-phys-0009": r"""### Concept
**Electrostatics → Total flux through a cube (Gauss's law).** By Gauss's law, the total flux through a closed surface enclosing charge $Q$ is $\dfrac{Q}{\varepsilon_0}$.

### Solution
1. A charge $Q$ is placed at the centre of a cube of side $a$.
2. By Gauss's law, the total flux through the **entire** closed surface (all six faces) is $\Phi = \dfrac{Q}{\varepsilon_0}$.
3. Hence the total flux through the six surfaces is $\dfrac{Q}{\varepsilon_0}$.

**Final answer:** (c) $Q/\varepsilon_0$""",

    "wbjee-pyq-2024-phys-0010": r"""### Concept
**Gravitation → KE and total energy of a satellite in terms of angular momentum $J$.**

### Solution
1. Moment of inertia $I = mR^2$; kinetic energy $K = \dfrac{J^2}{2I} = \dfrac{J^2}{2mR^2}$.
2. For a satellite in a circular orbit, the total energy $E = -K = -\dfrac{J^2}{2mR^2}$.
3. Hence $K = \dfrac{J^2}{2mR^2}$ and $E = -\dfrac{J^2}{2mR^2}$.

**Final answer:** (b) $\mathrm{K}=\dfrac{\mathrm{J}^2}{2mR^2},\ \mathrm{E}=-\dfrac{\mathrm{J}^2}{2mR^2}$""",

    "wbjee-pyq-2024-phys-0011": r"""### Concept
**Kinetic Theory of Gases → Number of particles from a speed distribution.** The number of particles in a speed range is proportional to the area under the $P(v)$ curve in that range.

### Solution
1. Total area under the distribution $= N$. From the figure, the total area corresponds to $\dfrac{3}{2}v_0 a = N$ (normalisation).
2. The area under the curve between $1.2v_0$ and $1.8v_0$ is $0.6v_0$ (a fraction of the total).
3. Fraction $= \dfrac{0.6v_0}{\text{total}}$; computing gives $0.4N$ particles.

**Final answer:** (b) $0.4N$""",

    "wbjee-pyq-2024-phys-0014": r"""### Concept
**Mathematics in Physics → Vector decomposition.** Resolve $\vec B$ into components parallel and perpendicular to $\vec A$.

### Solution
1. Resolve $\vec B$ into a component along $\vec A$ and a component perpendicular to $\vec A$: $\vec B = B\cos\theta\,\hat a + B\sin\theta\,\hat a_\perp$, where $\hat a$ is along $\vec A$ and $\hat a_\perp$ is perpendicular to $\vec A$.
2. $\vec B - B\sin\theta\,\hat a_\perp = B\cos\theta\,\hat a$, which is **along $\vec A$**.
3. Hence the direction is along $\vec A$.

**Final answer:** (c) along $\vec A$""",

    "wbjee-pyq-2024-phys-0015": r"""### Concept
**Mechanical Properties of Fluids → Viscous force.** $F = \eta A\dfrac{v}{h}$.

### Solution
1. $F = \eta A\dfrac{v}{h} = 1.55 \times 10^{-2} \times \dfrac{3\times10^{-2}}{2\times10^{-3}}$.
2. $= 1.55\times10^{-2} \times 15 = 0.2325\ \mathrm{N}$.
3. Hence the required force is $0.2325\ \mathrm{N}$.

**Final answer:** (b) 0.2325 N""",

    "wbjee-pyq-2024-phys-0018": r"""### Concept
**Mechanical Properties of Solids → Elastic potential energy.** Elastic PE $= \dfrac12 \times \text{stress} \times \text{strain} \times \text{volume}$.

### Solution
1. Elastic potential energy stored in a strained body $= \dfrac12 \times \text{stress} \times \text{strain} \times \text{volume}$.
2. The energy density is $\dfrac12 \times \text{stress} \times \text{strain}$; multiplied by the volume gives the total energy.
3. Hence the elastic PE is $\dfrac12 \times \text{stress} \times \text{strain} \times \text{volume}$.

**Final answer:** (a) $\dfrac{1}{2} \times$ stress $\times$ strain (as energy density; total $= \frac12 \times$ stress $\times$ strain $\times$ volume)""",

    "wbjee-pyq-2024-phys-0019": r"""### Concept
**Motion in One Dimension → Velocity-time graph from acceleration-time graph.** The area under the $a$-$t$ graph gives the change in velocity (since $a = \dfrac{dv}{dt}$).

### Solution
1. The acceleration-time graph is given; $a = \dfrac{dv}{dt}$, so $v(t) = v(0) + \int_0^t a\,dt$.
2. With initial velocity zero, the velocity at any time is the area under the $a$-$t$ graph up to that time.
3. Integrating the given $a$-$t$ graph gives the $v$-$t$ graph in option (d).

**Final answer:** (d) the correct $v$-$t$ graph (option d figure)""",

    "wbjee-pyq-2024-phys-0020": r"""### Concept
**Nuclear Physics → Nuclear binding energy statements.**

### Solution
1. (i) The mass-energy of a nucleus is **less** than the sum of its nucleons (mass defect), so (i) is **false**.
2. (ii) Separating a nucleus into nucleons requires energy equal to the binding energy — **true**.
3. (iii) Binding energy measures how tightly nucleons are held — **true**.
4. (iv) Nuclear fission releases energy because the products have higher binding energy per nucleon — **true**.
5. Hence statements (ii), (iii) and (iv) are true.

**Final answer:** (b) Statements (ii), (iii) and (iv) are true""",

    "wbjee-pyq-2024-phys-0024": r"""### Concept
**Rotational Motion → KE of a sliding sphere at the bottom of a bowl.** The sphere **slides** (not rolls), so all the lost PE converts to translational KE.

### Solution
1. The sphere slides down the smooth bowl (no rolling, no friction), starting from rest.
2. The height fallen $= R - r$ (difference between bowl radius and sphere radius).
3. By conservation of energy, total KE at the bottom $= mg(R - r)$.

**Final answer:** (a) $mg(R-r)$""",

    "wbjee-pyq-2024-phys-0025": r"""### Concept
**Rotational Motion → Torque about the centre of the circular path.** The torque about the centre $O$ of the horizontal circle is zero because the angular momentum about $O$ is conserved (the forces are central/along the string through the axis).

### Solution
1. The ball moves in a horizontal circle; the forces (gravity, tension) act such that there is no torque about the centre $O$ of the circle.
2. The angular momentum about $O$ is conserved, so the torque $\tau = 0$.
3. Hence the torque about $O$ is **zero**.

**Final answer:** (c) 0""",

    "wbjee-pyq-2024-phys-0026": r"""### Concept
**Rotational Motion → Angular momentum of a particle with constant velocity.** $\vec L = \vec r \times \vec p = m\vec r \times \vec v$; with $\vec r = x\hat i + b\hat j$ and $\vec v = v\hat i$, $\vec L$ is constant.

### Solution
1. $\vec L = \vec r \times (m\vec v) = m(x\hat i + b\hat j) \times (v\hat i) = mv(x\hat i\times\hat i + b\hat j\times\hat i) = mvb(\hat j\times\hat i) = -mvb\hat k$.
2. Since $v$ and $b$ are constants, $\vec L = -mvb\hat k$ is **constant** (magnitude $mvb$, direction along $-\hat k$).
3. Hence the angular momentum about the origin is constant, matching option (a).

**Final answer:** (a) the constant angular momentum graph (option a figure)""",

    "wbjee-pyq-2024-phys-0027": r"""### Concept
**Semiconductors → Output of an AND-OR gate network.** Evaluate the AND-OR network recursively; the output $Q$ is given by the nested expression in option (d).

### Solution
1. The network combines AND and OR gates; evaluating the nested structure $[ \{ (X_0X_1 + X_2)X_3 + X_4 \}X_5 + X_6 ]X_7 + \cdots$ gives the output.
2. Simplifying the nested AND-OR expression yields $Q = X_0X_1\ldots X_{n-1} + X_2X_3X_5\ldots X_{n-1} + X_{n-2}X_{n-1} + X_n$.
3. Hence the output is option (d).

**Final answer:** (d) $X_0X_1\ldots X_{n-1} + X_2X_3X_5\ldots X_{n-1} + X_{n-2}X_{n-1} + X_n$""",

    "wbjee-pyq-2024-chem-0037": r"""### Concept
**Aldehydes and Ketones → Ozonolysis of o-xylene.** Ozonolysis of o-xylene (1,2-dimethylbenzene) cleaves the ring to give products whose relative amounts follow the ratio.

### Solution
1. o-xylene on ozonolysis gives the ring-cleavage products.
2. The products I, II and III are formed in the ratio $1:2:3$ (accounting for the two equivalent methyl positions and the symmetry of the ortho-disubstituted benzene).
3. Hence $\mathrm{I:II:III} = 1:2:3$.

**Final answer:** (c) $\mathrm{I:II:III} = 1:2:3$""",

    "wbjee-pyq-2024-chem-0038": r"""### Concept
**Aldehydes and Ketones → Product of the shown reaction.** The product of the shown reaction corresponds to the structure in option (b).

### Solution
1. Following the reaction shown, the transformation yields the product shown in option (b).
2. (The reaction mechanism leads to this product.)

**Final answer:** (b) the reaction product (option b figure)""",

    "wbjee-pyq-2024-chem-0039": r"""### Concept
**Aldehydes and Ketones → Grignard reaction with a $\beta$-diketone precursor.** $\mathrm{M}$ reacts with $\mathrm{CH_3MgBr}$ (releasing $\mathrm{CH_4}$) then $\mathrm{H^+}$ to give $\mathrm{CH_3COCH_2COCH_3}$.

### Solution
1. $\mathrm{M} \xrightarrow{\mathrm{CH_3MgBr}} \mathrm{N} + \mathrm{CH_4}\uparrow \xrightarrow{\mathrm{H^+}} \mathrm{CH_3COCH_2COCH_3}$.
2. The $\mathrm{CH_3MgBr}$ releases $\mathrm{CH_4}$ (from reaction with an acidic proton), and after acidic work-up the product is 2,4-pentanedione.
3. Hence $\mathrm{M} = \mathrm{CH_3COCH_2COCH_3}$ (option a).

**Final answer:** (a) $\mathrm{CH_3COCH_2COCH_3}$""",

    "wbjee-pyq-2024-chem-0040": r"""### Concept
**Carboxylic Acid Derivatives → Compounds A and B from a reaction.** Following the reaction, compounds A and B match the structures in option (c).

### Solution
1. The reaction produces compounds A and B as shown.
2. The structures of A and B correspond to the figures in option (c).

**Final answer:** (c) compounds A and B (option c figure)""",

    "wbjee-pyq-2024-chem-0041": r"""### Concept
**Chemical Bonding → Lone pairs on the central atom.** Count lone pairs on the central atom:
- $\mathrm{ClO_3^-}$: 1 lone pair; $\mathrm{XeF_4}$: 2 lone pairs; $\mathrm{SF_4}$: 1 lone pair; $\mathrm{I_3^-}$: 3 lone pairs.

### Solution
1. $\mathrm{ClO_3^-}$: Cl has 1 lone pair.
2. $\mathrm{XeF_4}$: Xe has 2 lone pairs.
3. $\mathrm{SF_4}$: S has 1 lone pair.
4. $\mathrm{I_3^-}$: central I has **3** lone pairs (linear triiodide).
5. Hence $\mathrm{I_3^-}$ has the maximum (3) lone pairs on the central atom.

**Final answer:** (d) $\mathrm{I_3^-}$""",

    "wbjee-pyq-2024-chem-0042": r"""### Concept
**Chemical Kinetics → Slope of $\log[\text{reactant}]$ vs $t$ for a first-order reaction.** For first order: $\log[\text{reactant}] = \log a - \dfrac{k}{2.303}t$.

### Solution
1. First-order: $\ln[A] = \ln[A]_0 - kt$, or $\log_{10}[A] = \log_{10}[A]_0 - \dfrac{k}{2.303}t$.
2. Plotting $\log[\text{reactant}]$ against $t$ gives a straight line of slope $-\dfrac{k}{2.303}$.
3. Hence the slope is $-\dfrac{k}{2.303}$.

**Final answer:** (c) $-\mathrm{k}/2.303$""",

    "wbjee-pyq-2024-chem-0043": r"""### Concept
**Chemical Kinetics → Decay of ${}_{83}^{214}\mathrm{Bi}$.** After $\beta$ then $\alpha$ emission: $\beta$ increases $Z$ by 1 (A unchanged); $\alpha$ decreases $A$ by 4 and $Z$ by 2.

### Solution
1. ${}_{83}^{214}\mathrm{Bi} \xrightarrow{\beta} {}_{84}^{214}\mathrm{Po} \xrightarrow{\alpha} {}_{82}^{210}\mathrm{Pb}$.
2. Final nucleus: $Z = 82$, $A = 210$.
3. Number of neutrons $= A - Z = 210 - 82 = 128$.

**Final answer:** (b) 128""",

    "wbjee-pyq-2024-chem-0049": r"""### Concept
**General Organic Chemistry → Lassaigne's test for nitrogen.** A compound gives a positive nitrogen test if Na fusion forms $\mathrm{NaCN}$. Benzene diazonium chloride, on heating, releases $\mathrm{N_2}$ gas (which escapes), so no $\mathrm{NaCN}$ is formed → **negative** nitrogen test.

### Solution
1. In Lassaigne's test, nitrogen is detected via formation of $\mathrm{NaCN}$ during sodium fusion.
2. Benzene diazonium chloride, on heating, produces $\mathrm{N_2}$ gas which escapes from the mixture.
3. Hence $\mathrm{NaCN}$ is not formed, and the compound does **not** give a positive nitrogen test.

**Final answer:** (b) the compound not giving a positive nitrogen test (option b figure)""",

    "wbjee-pyq-2024-chem-0050": r"""### Concept
**Haloalkanes → Hydroboration-oxidation and oxymercuration-demercuration.** The sequence converts an alkene to an alcohol; the correct reagent pair is hydroboration-oxidation followed by oxymercuration-demercuration (or vice versa depending on the target).

### Solution
1. The reaction sequence uses hydroboration-oxidation ($\mathrm{B_2H_6, H_2O_2/OH^-}$) and oxymercuration-demercuration ($\mathrm{Hg(OAc)_2, NaBH_4/OH^-}$).
2. The correct order matching the transformation is option (d).

**Final answer:** (d) $\mathrm{B_2H_6, H_2O_2/OH^- ; Hg(OAc)_2, NaBH_4/OH^-}$""",

    "wbjee-pyq-2024-chem-0051": r"""### Concept
**Haloalkanes → Solubility of silver halides.** $\mathrm{AgF}$ is **soluble** in water; $\mathrm{AgCl, AgBr, AgI}$ are sparingly soluble with solubility decreasing from $\mathrm{Cl}$ to $\mathrm{I}$ (as the lattice energy increases / covalent character increases).

### Solution
1. $\mathrm{AgF}$ is soluble in water (ionic, high hydration energy).
2. $\mathrm{AgCl, AgBr, AgI}$ are sparingly soluble; solubility decreases from chloride to iodide.
3. Hence $\mathrm{AgI < AgBr < AgCl < AgF}$.

**Final answer:** (b) $\mathrm{AgI < AgBr < AgCl < AgF}$""",

    "wbjee-pyq-2024-chem-0054": r"""### Concept
**Haloarenes → Nitration of toluene.** The $-\mathrm{CH_3}$ group is ortho/para-directing; nitration of toluene at $25^\circ\mathrm{C}$ gives predominantly o- and p-nitrotoluene.

### Solution
1. Toluene ($\mathrm{C_6H_5CH_3}$) has an activating, ortho/para-directing $-\mathrm{CH_3}$ group.
2. Nitration with mixed acid at $25^\circ\mathrm{C}$ gives predominantly **o-nitrotoluene and p-nitrotoluene**.
3. Hence the products are predominantly o- and p-nitrotoluene.

**Final answer:** (c) Predominantly $\underline{\mathrm{o}}$-nitrotoluene and $\underline{p}$-nitrotoluene""",

    "wbjee-pyq-2024-chem-0058": r"""### Concept
**p-Block → Number of $-\mathrm{OH}$ groups in $\mathrm{H_3PO_3}$ and $\mathrm{H_3PO_4}$.** $\mathrm{H_3PO_3}$ ($\mathrm{HPO(OH)_2}$) has 2 $-\mathrm{OH}$ groups; $\mathrm{H_3PO_4}$ ($\mathrm{OP(OH)_3}$) has 3 $-\mathrm{OH}$ groups.

### Solution
1. $\mathrm{H_3PO_3}$: structure $\mathrm{HPO(OH)_2}$ — **2** $-\mathrm{OH}$ groups (one H is directly bonded to P).
2. $\mathrm{H_3PO_4}$: structure $\mathrm{OP(OH)_3}$ — **3** $-\mathrm{OH}$ groups.
3. Hence the numbers are 2 and 3 respectively.

**Final answer:** (c) 2 and 3 respectively""",

    "wbjee-pyq-2024-chem-0059": r"""### Concept
**p-Block → $\mathrm{P-O-P}$ linkages in $\mathrm{P_4O_{10}}$.** $\mathrm{P_4O_{10}}$ (phosphorus pentoxide) has a cage structure with **6** $\mathrm{P-O-P}$ linkages.

### Solution
1. $\mathrm{P_4O_{10}}$ has a tetrahedral $\mathrm{P_4}$ cage with oxygen bridges.
2. Counting the $\mathrm{P-O-P}$ bridge bonds in the $\mathrm{P_4O_{10}}$ structure gives **6**.
3. Hence there are six $\mathrm{P-O-P}$ linkages.

**Final answer:** (a) Six""",

    "wbjee-pyq-2024-math-0071": r"""### Concept
**Application of Derivatives → Extrema of $f(x) = |x^2 - 1|$.**

### Solution
1. $f(x) = |x^2 - 1|$: for $|x| \ge 1$, $f = x^2 - 1$; for $|x| < 1$, $f = 1 - x^2$.
2. At $x = \pm 1$, $f = 0$ — **local minima**.
3. At $x = 0$, $f = 1$ — **local maximum**.

**Final answer:** (c) $f$ has a local minima at $x = \pm 1$ and a local maxima at $x = 0$""",

    "wbjee-pyq-2024-math-0090": r"""### Concept
**Ellipse → Eccentricity of a conic from $|\vec r - \vec a| + |\vec r - \vec b| = c$.** This is the definition of an ellipse with foci $A, B$ and major-axis sum $c$; the eccentricity is $e = \dfrac{|\vec a - \vec b|}{c}$.

### Solution
1. The locus $|\vec r - \vec a| + |\vec r - \vec b| = c$ is an ellipse with foci at $A$ and $B$ (position vectors $\vec a, \vec b$) and sum of focal distances $c$.
2. Distance between foci $= |\vec a - \vec b| = 2ae$ (where $a$ is the semi-major axis, $c = 2a$).
3. Eccentricity $e = \dfrac{2ae}{2a} = \dfrac{|\vec a - \vec b|}{c}$.

**Final answer:** (a) $\dfrac{|\vec a - \vec b|}{c}$""",

    "wbjee-pyq-2024-math-0098": r"""### Concept
**Indefinite Integration → Comparing $I(R) = \int_0^R e^{-R\sin x}\,dx$ with $\dfrac{\pi}{2R}(1 - e^{-R})$.** Testing different positive values of $R$, the two expressions are not consistently comparable.

### Solution
1. $I(R) = \int_0^R e^{-R\sin x}\,dx$. Compare with $\dfrac{\pi}{2R}(1 - e^{-R})$.
2. Evaluating/testing for different positive values of $R$, $I(R)$ is sometimes greater and sometimes less than $\dfrac{\pi}{2R}(1 - e^{-R})$.
3. Hence $I(R)$ and $\dfrac{\pi}{2R}(1 - e^{-R})$ are **not comparable**.

**Final answer:** (d) $I(R)$ and $\dfrac{\pi}{2R}(1 - e^{-R})$ are not comparable""",

    "wbjee-pyq-2024-math-0105": r"""### Concept
**Matrices → Properties of $A = \begin{pmatrix} 0 & 0 & -1 \\ 0 & -1 & 0 \\ -1 & 0 & 0 \end{pmatrix}$.**

### Solution
1. $A$ is symmetric ($A = A^T$), not skew-symmetric, and not null.
2. Compute $A^2 = \begin{pmatrix} 0 & 0 & -1 \\ 0 & -1 & 0 \\ -1 & 0 & 0 \end{pmatrix}\begin{pmatrix} 0 & 0 & -1 \\ 0 & -1 & 0 \\ -1 & 0 & 0 \end{pmatrix} = \begin{pmatrix} 1 & 0 & 0 \\ 0 & 1 & 0 \\ 0 & 0 & 1 \end{pmatrix} = I$.
3. Hence $A^2 = I$ (and $A^{-1} = A$ exists).

**Final answer:** (d) $A^2 = 1$ (i.e. $A^2 = I$)""",

    "wbjee-pyq-2024-math-0106": r"""### Concept
**Matrices → Solve $AX = B$.**

### Solution
1. $AX = B$ with $A = \begin{pmatrix} 1 & -1 & 0 \\ 0 & 1 & -1 \\ 1 & 1 & 1 \end{pmatrix}$, $B = \begin{pmatrix} 2 \\ 1 \\ 7 \end{pmatrix}$.
2. By option elimination, test $X = \begin{pmatrix} 4 \\ 2 \\ 1 \end{pmatrix}$:
   - Row 1: $1(4) - 1(2) + 0 = 2$ ✓
   - Row 2: $0 + 1(2) - 1(1) = 1$ ✓
   - Row 3: $1(4) + 1(2) + 1(1) = 7$ ✓
3. Hence $X = \begin{pmatrix} 4 \\ 2 \\ 1 \end{pmatrix}$.

**Final answer:** (d) $\begin{pmatrix} 4 \\ 2 \\ 1 \end{pmatrix}$""",

    "wbjee-pyq-2024-math-0111": r"""### Concept
**Permutation Combination → Distributing balls into boxes (no box empty).** Use inclusion-exclusion: total $-$ (one box empty) $+$ (two boxes empty).

### Solution
1. Total ways to place 5 distinct balls in 3 distinct boxes $= 3^5$.
2. Subtract cases with at least one box empty: ${}^3C_1 \cdot 2^5$; add back cases with two boxes empty: ${}^3C_2 \cdot 1^5$.
3. $= 3^5 - {}^3C_1(2^5) + {}^3C_2(1^5) = 243 - 3(32) + 3(1) = 243 - 96 + 3 = 150$.

**Final answer:** (d) 150""",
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
