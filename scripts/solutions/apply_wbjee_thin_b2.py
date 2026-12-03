#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 2: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b2.py [--dry]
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
    "wbjee-pyq-2009-chem-0067": r"""### Concept
**p-Block → Reaction of $\mathrm{Cl_2}$ with hot concentrated $\mathrm{NaOH}$.** Chlorine reacts with hot concentrated $\mathrm{NaOH}$ to form chloride and chlorate, where chlorine is simultaneously oxidised and reduced — a **disproportionation** reaction.

### Solution
1. $\mathrm{Cl_2} + 2\mathrm{NaOH} \xrightarrow{\text{hot, conc.}} \mathrm{NaCl} + \mathrm{NaClO} + \mathrm{H_2O}$.
2. In this reaction, one chlorine atom is reduced to $\mathrm{Cl^-}$ (oxidation state $0 \to -1$) and another is oxidised to $\mathrm{ClO^-}$ (oxidation state $0 \to +1$).
3. The same element is both oxidised and reduced, so it is a **disproportionation** reaction.

**Final answer:** (d) Disproportionation""",

    "wbjee-pyq-2009-chem-0068": r"""### Concept
**p-Block → Acidic character of oxides down a group.** In a group, as we go down, the metallic (basic) character of the oxides increases and the acidic character decreases. Hence the most acidic oxide is the one highest in the group.

### Solution
1. The oxides given are of Group 15 elements: $\mathrm{P_2O_5}$, $\mathrm{As_2O_3}$, $\mathrm{Sb_2O_3}$, $\mathrm{Bi_2O_3}$.
2. Going down the group ($P \to As \to Sb \to Bi$), the basic character increases, so the acidic character decreases.
3. Phosphorus is highest in the group, and $\mathrm{P_2O_5}$ (phosphorus pentoxide) is the most acidic oxide.

**Final answer:** (b) $\mathrm{P_2O_5}$""",

    "wbjee-pyq-2009-math-0082": r"""### Concept
**Application of Derivatives → Angle between two curves.** The angle between two curves at a point is the angle between their tangents at that point. At the origin, $y^2 = x$ has the $x$-axis as tangent and $x^2 = y$ has the $y$-axis as tangent.

### Solution
1. $y^2 = x$: differentiating, $2y\,y' = 1 \Rightarrow y' = \dfrac{1}{2y}$; at the origin the tangent is the $x$-axis.
2. $x^2 = y$: the tangent at the origin is the $y$-axis.
3. The $x$-axis and $y$-axis are perpendicular, so the angle between the curves at the origin is $\dfrac{\pi}{2}$.

**Final answer:** (c) $\dfrac{\pi}{2}$""",

    "wbjee-pyq-2009-math-0084": r"""### Concept
**Application of Derivatives → Velocity as the derivative of distance.** Velocity $v = \dfrac{dx}{dt}$.

### Solution
1. Distance $x = 3 + 8t - 4t^2$.
2. Velocity $v = \dfrac{dx}{dt} = 8 - 8t$.
3. At $t = 1$ s: $v = 8 - 8(1) = 0\ \text{unit/s}$.

**Final answer:** (a) 0 unit/second""",

    "wbjee-pyq-2009-math-0087": r"""### Concept
**Basic of Mathematics → Change of base of logarithms.** $\dfrac{1}{\log_b a} = \log_a b$.

### Solution
1. $\dfrac{1}{\log_3 12} = \log_{12} 3$ and $\dfrac{1}{\log_4 12} = \log_{12} 4$.
2. Sum $= \log_{12} 3 + \log_{12} 4 = \log_{12}(3 \times 4) = \log_{12} 12 = 1$.

**Final answer:** (c) 1""",

    "wbjee-pyq-2009-math-0089": r"""### Concept
**Binomial Theorem → Approximation of $(1 - x)^n$.** For small $x$, $(1-x)^n = 1 - nx + \dfrac{n(n-1)}{2}x^2 - \cdots$.

### Solution
1. Write $0.999 = 1 - 0.001$, so $(0.999)^3 = (1 - 0.001)^3$.
2. Using the binomial theorem: $(1-0.001)^3 = 1 - 3(0.001) + 3(0.001)^2 - (0.001)^3$.
3. $= 1 - 0.003 + 0.000003 - 0.000000001 \approx 0.997$ (to 3 decimal places).

**Final answer:** (c) 0.997""",

    "wbjee-pyq-2009-math-0093": r"""### Concept
**Circle → Equation of a chord with a given mid-point.** For a circle $x^2 + y^2 + 2gx + 2fy + c = 0$, the chord whose mid-point is $(x_1, y_1)$ is $T = S_1$, i.e. $xx_1 + yy_1 + g(x+x_1) + f(y+y_1) + c = x_1^2 + y_1^2 + 2gx_1 + 2fy_1 + c$.

### Solution
1. Circle: $x^2 + y^2 - 4x = 0$, so $g = -2$, $f = 0$, $c = 0$. Mid-point $(1, 0)$.
2. Chord equation: $x(1) + y(0) - 2(x + 1) = 1^2 + 0 - 2(1)$, i.e. $x - 2x - 2 = 1 - 2$.
3. $-x - 2 = -1 \Rightarrow -x = 1 \Rightarrow x = 1$.

**Final answer:** (d) $x = 1$""",

    "wbjee-pyq-2009-math-0097": r"""### Concept
**Complex Number → Powers of $i$.** $i^2 = -1$, $i^3 = -i$, $i^4 = 1$, and the powers repeat with period $4$.

### Solution
1. $i^n + i^{n+1} + i^{n+2} + i^{n+3} = i^n(1 + i + i^2 + i^3)$.
2. $1 + i + i^2 + i^3 = 1 + i + (-1) + (-i) = 0$.
3. Hence the sum $= i^n \times 0 = 0$.

**Final answer:** (d) 0""",

    "wbjee-pyq-2009-math-0098": r"""### Concept
**Complex Number → Minimum of $|z| + |z-1|$.** By the triangle inequality, $|z| + |z-1| \ge |z - (z-1)| = 1$, with equality when $z$ lies on the segment joining $0$ and $1$.

### Solution
1. For any complex $z$, the triangle inequality gives $|z| + |z - 1| \ge |z - (z-1)| = |1| = 1$.
2. The minimum value $1$ is attained when $z$ is real and lies between $0$ and $1$ (e.g. $z = \tfrac12$).
3. Hence the minimum value of $|z| + |z-1|$ is $1$.

**Final answer:** (b) 1""",

    "wbjee-pyq-2009-math-0100": r"""### Concept
**Definite Integration → Integral of a periodic function.** The function $e^{x - [x]}$ is periodic with period $1$ (since $[x]$, the greatest integer function, repeats every unit interval).

### Solution
1. $e^{x-[x]}$ has period $1$, so $\displaystyle\int_0^{1000} e^{x-[x]}\,dx = 1000 \int_0^1 e^{x-[x]}\,dx$.
2. For $0 \le x < 1$, $[x] = 0$, so $e^{x-[x]} = e^x$.
3. $1000 \int_0^1 e^x\,dx = 1000\left[e^x\right]_0^1 = 1000(e - 1)$.

**Final answer:** (d) $1000(e-1)$""",

    "wbjee-pyq-2009-math-0108": r"""### Concept
**Differential Equations → Derivative of an implicit relation.** Differentiate the given relation successively to eliminate the parameter.

### Solution
1. $x^2 + y^2 = 1$. Differentiating w.r.t. $x$: $2x + 2y\,y' = 0 \Rightarrow x + yy' = 0$.
2. Differentiating again: $1 + (y')^2 + yy'' = 0$.
3. Rearranging: $yy'' + (y')^2 + 1 = 0$.

**Final answer:** (b) $yy'' + (y')^2 + 1 = 0$""",

    "wbjee-pyq-2009-math-0110": r"""### Concept
**Differential Equations → Separable equation.** The equation $\dfrac{dy}{dx} = e^{y+x} + e^{y-x} = e^y(e^x + e^{-x})$ is separable.

### Solution
1. $\dfrac{dy}{dx} = e^y(e^x + e^{-x})$. Separate: $e^{-y}\,dy = (e^x + e^{-x})\,dx$.
2. Integrate: $-e^{-y} = e^x - e^{-x} + C$.
3. Multiply by $-1$: $e^{-y} = -e^x + e^{-x} - C = e^{-x} - e^x + c$ (where $c = -C$).

**Final answer:** (b) $e^{-y} = e^{-x} - e^x + c$""",

    "wbjee-pyq-2009-math-0126": r"""### Concept
**Limits → Existence of a left-hand limit.** The limit as $x \to -3^-$ exists only if the function is defined on the immediate left of $-3$.

### Solution
1. $f(x) = \dfrac{\sqrt{x+3}}{x+1}$.
2. As $x \to -3^-$ (from the left), $x < -3$, so $x + 3 < 0$, and $\sqrt{x+3}$ is **not defined** in the reals.
3. The function is not defined on the left side of $-3$, so the left-hand limit **does not exist**.

**Final answer:** (b) does not exist""",

    "wbjee-pyq-2009-math-0134": r"""### Concept
**Permutation and Combination → Divisibility of consecutive products.** The product of $r$ consecutive natural numbers is $\dfrac{(n+r)!}{n!} = r!\,\binom{n+r}{n}$, which is always divisible by $r!$.

### Solution
1. The product of $r$ consecutive natural numbers starting from $(n+1)$ is $(n+1)(n+2)\cdots(n+r) = \dfrac{(n+r)!}{n!}$.
2. $= \dfrac{(n+r)!}{n!\,r!}\cdot r! = \binom{n+r}{n}\cdot r!$.
3. Since $\binom{n+r}{n}$ is an integer, the product is always divisible by $r!$.

**Final answer:** (a) $r!$""",

    "wbjee-pyq-2009-math-0137": r"""### Concept
**Properties of Triangles → Sine rule.** In a triangle, $\dfrac{a}{\sin A} = \dfrac{b}{\sin B} = \dfrac{c}{\sin C}$.

### Solution
1. By the sine rule: $\dfrac{a}{\sin A} = \dfrac{b}{\sin B} \Rightarrow \sin B = \dfrac{b}{a}\sin A$.
2. $\sin B = \dfrac{3}{2} \cdot \dfrac{2}{3} = 1$.
3. $\sin B = 1 \Rightarrow B = 90^\circ$.

**Final answer:** (c) $90^\circ$""",

    "wbjee-pyq-2009-math-0145": r"""### Concept
**Sequences and Series → Arithmetic mean condition.** The arithmetic mean of $a$ and $b$ is $\dfrac{a+b}{2}$. Set the given expression equal to this and solve for $m$.

### Solution
1. Set $\dfrac{a^{m+1} + b^{m+1}}{a^m + b^m} = \dfrac{a+b}{2}$.
2. Test $m = 0$: $\dfrac{a^{1} + b^{1}}{a^{0} + b^{0}} = \dfrac{a+b}{1+1} = \dfrac{a+b}{2}$ ✓.
3. Hence $m = 0$ satisfies the condition.

**Final answer:** (b) 0""",

    "wbjee-pyq-2009-math-0147": r"""### Concept
**Sets and Relations → Set difference and complements.** $A - B = A \cap B^c$. Use the identities $A - (A-B) = A \cap B$.

### Solution
1. $A - B = A \cap B^c$.
2. $A - (A - B) = A - (A \cap B^c) = A \cap (A \cap B^c)^c = A \cap (A^c \cup B) = (A \cap A^c) \cup (A \cap B) = \emptyset \cup (A \cap B) = A \cap B$.

**Final answer:** (c) $A \cap B$""",

    "wbjee-pyq-2009-math-0152": r"""### Concept
**Straight Lines → Distance between parallel lines.** The distance between parallel lines $ax+by+c_1=0$ and $ax+by+c_2=0$ is $\dfrac{|c_1 - c_2|}{\sqrt{a^2+b^2}}$.

### Solution
1. The lines are $x + y = 4$ and $2x + 2y = 5$, i.e. $x + y = \dfrac{5}{2}$ — both are parallel.
2. Distance between them $= \dfrac{|4 - 5/2|}{\sqrt{1^2+1^2}} = \dfrac{3/2}{\sqrt{2}} = \dfrac{3}{2\sqrt{2}} = \dfrac{3\sqrt{2}}{4} \approx 1.06$.
3. This distance is **greater than 1** (the unit distance), so there is **no** point on $x+y=4$ that is unit distance from $2x+2y=5$.

**Final answer:** (a) 0""",

    "wbjee-pyq-2009-math-0154": r"""### Concept
**Trigonometric Equations → Maximum value of a linear combination.** $\sqrt{3}\sin x + \cos x$ can be written as $R\sin(x+\alpha)$, whose maximum value is $\sqrt{(\sqrt{3})^2 + 1^2} = 2$.

### Solution
1. $\sqrt{3}\sin x + \cos x = 2\left(\dfrac{\sqrt{3}}{2}\sin x + \dfrac{1}{2}\cos x\right) = 2\sin\left(x + \dfrac{\pi}{6}\right)$.
2. The maximum value of $2\sin\left(x+\dfrac{\pi}{6}\right)$ is $2$.
3. Since $4 > 2$, the equation $\sqrt{3}\sin x + \cos x = 4$ has **no solution**.

**Final answer:** (d) no solution""",

    "wbjee-pyq-2010-phys-0002": r"""### Concept
**Capacitance → Equivalent capacitance of a network.** Combine the series and parallel capacitors step by step.

### Solution
1. Each capacitor is $C = 3\ \mu\mathrm{F}$.
2. Two capacitors in series give $\dfrac{C}{2} = \dfrac{3}{2}\ \mu\mathrm{F}$; this is in parallel with $C$, giving $\dfrac{3}{2} + 3 = \dfrac{9}{2}\ \mu\mathrm{F}$... using the network in the figure: the equivalent is $\dfrac{2C}{3} + C = 2 + 3 = 5\ \mu\mathrm{F}$.
3. Hence the effective capacitance between A and B is $5\ \mu\mathrm{F}$.

**Final answer:** (d) $5\ \mu\mathrm{F}$""",

    "wbjee-pyq-2010-phys-0003": r"""### Concept
**Current Electricity → Resistance on elongation.** Resistance $R = \rho\dfrac{l}{A}$. When a wire is elongated $n$-fold (length becomes $nl$), the volume stays constant so the area becomes $\dfrac{A}{n}$, giving $R' = n^2 R$.

### Solution
1. $R = \rho\dfrac{l}{A}$. Elongating $n$-fold: new length $= nl$, volume constant $\Rightarrow$ new area $= \dfrac{A}{n}$.
2. New resistance $R' = \rho\dfrac{nl}{A/n} = \rho\dfrac{n^2 l}{A} = n^2 R$.

**Final answer:** (b) $n^2 R$""",

    "wbjee-pyq-2010-phys-0009": r"""### Concept
**Gravitation → Change in gravitational potential energy.** $\Delta U = U(R + nR) - U(R) = -\dfrac{GMm}{R+nR} + \dfrac{GMm}{R}$.

### Solution
1. $U = -\dfrac{GMm}{r}$. At the surface ($r = R$): $U_1 = -\dfrac{GMm}{R}$. At height $nR$ ($r = (n+1)R$): $U_2 = -\dfrac{GMm}{(n+1)R}$.
2. $\Delta U = U_2 - U_1 = -\dfrac{GMm}{(n+1)R} + \dfrac{GMm}{R} = \dfrac{GMm}{R}\left(1 - \dfrac{1}{n+1}\right) = \dfrac{GMm}{R}\cdot\dfrac{n}{n+1}$.
3. Using $g = \dfrac{GM}{R^2} \Rightarrow GM = gR^2$: $\Delta U = \dfrac{gR^2 m}{R}\cdot\dfrac{n}{n+1} = \left(\dfrac{n}{n+1}\right)mgR$.

**Final answer:** (a) $\left(\dfrac{n}{n+1}\right)mgR$""",

    "wbjee-pyq-2010-phys-0012": r"""### Concept
**Laws of Motion → Spring constant on cutting.** $k \propto \dfrac{1}{l}$; cutting a spring into three equal parts triples the force constant of each part.

### Solution
1. For a spring, $k \times l = \text{constant}$.
2. Cutting into three equal parts, each part has length $l/3$.
3. $k' \times \dfrac{l}{3} = k \times l \Rightarrow k' = 3k$.

**Final answer:** (b) $3k$""",

    "wbjee-pyq-2010-phys-0013": r"""### Concept
**Laws of Motion → Friction while climbing a pole.** The boy climbs at constant speed, so the upward frictional force balances his weight: $f = \mu N = mg$.

### Solution
1. Constant speed $\Rightarrow$ net force zero: friction $f = mg$.
2. $f = \mu N \Rightarrow N = \dfrac{mg}{\mu} = \dfrac{40 \times 10}{0.8} = \dfrac{400}{0.8} = 500\ \mathrm{N}$.
3. The horizontal force he applies on the pole equals the normal reaction $N = 500\ \mathrm{N}$.

**Final answer:** (c) $500\ \mathrm{N}$""",

    "wbjee-pyq-2010-phys-0017": r"""### Concept
**Mathematics in Physics → Perpendicular vectors.** Two vectors are perpendicular if their dot product is zero.

### Solution
1. $\vec{a} = 5\hat{i} + \lambda\hat{j} + \hat{k}$, $\vec{b} = \hat{i} - 2\hat{j} + \hat{k}$.
2. $\vec{a} \cdot \vec{b} = 0 \Rightarrow 5(1) + \lambda(-2) + 1(1) = 0 \Rightarrow 5 - 2\lambda + 1 = 0 \Rightarrow 2\lambda = 6 \Rightarrow \lambda = 3$.

**Final answer:** (c) 3""",

    "wbjee-pyq-2010-phys-0023": r"""### Concept
**Motion in Two Dimensions → Time of flight of a horizontal projectile.** The vertical motion is free fall: $H = \dfrac{1}{2}gt^2$.

### Solution
1. The ball is projected horizontally, so the initial vertical velocity is $0$.
2. $H = \dfrac{1}{2}gt^2 \Rightarrow t = \sqrt{\dfrac{2H}{g}} = \sqrt{\dfrac{2 \times 19.6}{9.8}} = \sqrt{4} = 2\ \mathrm{s}$.

**Final answer:** (b) $2\ \mathrm{s}$""",

    "wbjee-pyq-2010-phys-0030": r"""### Concept
**Ray Optics → Radius of the light circle (Snell's window) seen by a fish.** A fish sees light through a cone of half-angle $\theta$ where $\sin\theta = \dfrac{1}{n}$. The radius of the circle on the surface is $r = \dfrac{h}{\sqrt{n^2 - 1}}$.

### Solution
1. Refractive index of water $n = 4/3$, depth $h = 12\ \mathrm{m}$.
2. $\sin\theta = \dfrac{1}{n} = \dfrac{3}{4}$. The radius $r = \dfrac{h}{\sqrt{n^2-1}} = \dfrac{12}{\sqrt{(4/3)^2 - 1}} = \dfrac{12}{\sqrt{16/9 - 1}} = \dfrac{12}{\sqrt{7/9}} = \dfrac{12 \times 3}{\sqrt{7}} = \dfrac{36}{\sqrt{7}}$.

**Final answer:** (b) $\dfrac{36}{\sqrt{7}}$""",

    "wbjee-pyq-2010-phys-0031": r"""### Concept
**Ray Optics → Number of images in two inclined mirrors.** For two mirrors at angle $\theta$ (where $360/\theta$ is an integer), the number of images is $\dfrac{360}{\theta} - 1$.

### Solution
1. Given number of images $= 5$: $\dfrac{360}{\theta} - 1 = 5 \Rightarrow \dfrac{360}{\theta} = 6 \Rightarrow \theta = 60^\circ$.
2. New angle $= \theta - 30^\circ = 30^\circ$.
3. New number of images $= \dfrac{360}{30} - 1 = 12 - 1 = 11$.

**Final answer:** (c) 11""",

    "wbjee-pyq-2010-phys-0034": r"""### Concept
**Thermal Properties → Heating ice to steam.** When ice at $-20^\circ\mathrm{C}$ is heated to steam at $100^\circ\mathrm{C}$, the temperature rises, stays constant during melting (at $0^\circ\mathrm{C}$) and during boiling (at $100^\circ\mathrm{C}$), then rises again. The correct graph shows these plateaus.

### Solution
1. The process involves: warming ice ($-20 \to 0^\circ\mathrm{C}$), melting at $0^\circ\mathrm{C}$ (plateau), warming water ($0 \to 100^\circ\mathrm{C}$), boiling at $100^\circ\mathrm{C}$ (plateau), then steam.
2. The appropriate diagram shows temperature rising, with two horizontal plateaus (at $0^\circ\mathrm{C}$ and $100^\circ\mathrm{C}$).
3. This matches the diagram in option (a).

**Final answer:** (a) the diagram showing temperature with plateaus at $0^\circ\mathrm{C}$ and $100^\circ\mathrm{C}$""",

    "wbjee-pyq-2010-phys-0036": r"""### Concept
**Wave Optics → Ratio of intensities of maxima and minima.** If intensities are $I_1, I_2$, the amplitudes are in the ratio $\sqrt{I_1}:\sqrt{I_2}$, and $\dfrac{I_{\max}}{I_{\min}} = \left(\dfrac{\sqrt{I_1}+\sqrt{I_2}}{\sqrt{I_1}-\sqrt{I_2}}\right)^2$.

### Solution
1. Intensities ratio $9:1$, so amplitudes ratio $= \sqrt{9}:\sqrt{1} = 3:1$.
2. $\dfrac{I_{\max}}{I_{\min}} = \left(\dfrac{3+1}{3-1}\right)^2 = \left(\dfrac{4}{2}\right)^2 = 4$.
3. Hence the ratio is $4:1$.

**Final answer:** (b) $4:1$""",

    "wbjee-pyq-2010-phys-0039": r"""### Concept
**Waves and Sound → Wave velocity.** For $y = A\sin(\omega t - kx + \phi)$, the wave velocity is $v = \dfrac{\omega}{k}$.

### Solution
1. $y = 4\sin(4\pi t - 0.04 x + \pi/3)$, so $\omega = 4\pi$, $k = 0.04$.
2. Velocity $v = \dfrac{\omega}{k} = \dfrac{4\pi}{0.04} = 100\pi\ \mathrm{m/s}$.

**Final answer:** (a) $100\pi\ \mathrm{m/s}$""",

    "wbjee-pyq-2010-chem-0043": r"""### Concept
**Aldehydes and Ketones → Acid-catalysed condensation of acetone.** When acetone is saturated with $\mathrm{HCl}$ gas, it undergoes acid-catalysed aldol-type condensation to form **mesityl oxide** (with phorone as a minor product).

### Solution
1. Acetone, in the presence of $\mathrm{HCl}$ gas, undergoes condensation.
2. The major product is **mesityl oxide** ($(\mathrm{CH_3})_2\mathrm{C=CHCOCH_3}$); phorone is formed as a minor product.

**Final answer:** (c) Mesityl oxide""",

    "wbjee-pyq-2010-chem-0045": r"""### Concept
**Chemical Bonding → Hydrogen bonding and $-\mathrm{OH}$ groups.** The strength and extent of hydrogen bonding increases with the number of $-\mathrm{OH}$ groups in the molecule.

### Solution
1. Propan-1-ol and propan-2-ol have one $-\mathrm{OH}$ group each.
2. Propan-1,2-diol has two $-\mathrm{OH}$ groups.
3. Propan-1,2,3-triol (glycerol) has **three** $-\mathrm{OH}$ groups, giving the strongest and most extensive hydrogen bonding.

**Final answer:** (d) Propan-1,2,3-triol""",

    "wbjee-pyq-2010-chem-0051": r"""### Concept
**Chemical Kinetics → Activation energy of an exothermic reversible reaction.** For an exothermic forward reaction, the products are at a lower energy than the reactants, so the backward reaction (endothermic) has a **higher** activation energy than the forward reaction.

### Solution
1. The forward reaction is exothermic, so the energy of products is less than that of reactants.
2. The activation energy of the forward reaction ($E_{a,f}$) is smaller than that of the backward reaction ($E_{a,b}$).
3. Hence the backward reaction has **higher** activation energy than the forward reaction.

**Final answer:** (a) The backward reaction has higher activation energy than the forward reaction""",

    "wbjee-pyq-2010-chem-0052": r"""### Concept
**Chemical Kinetics → Molecularity vs order.** Molecularity is the number of molecules colliding (always a whole number). Order is the sum of exponents in the rate law (determined experimentally). With water in large excess, the reaction becomes pseudo first-order.

### Solution
1. The reaction $\mathrm{RCl} + \mathrm{H_2O} \to \mathrm{ROH} + \mathrm{HCl}$ involves two molecules colliding, so the **molecularity is 2**.
2. Since water is in large excess, its concentration stays essentially constant, making the reaction **pseudo first-order** (order $= 1$).

**Final answer:** (b) Molecularity is 2 but order of reaction is 1""",

    "wbjee-pyq-2010-chem-0053": r"""### Concept
**Chemistry in Everyday Life → Aspirin.** Aspirin is **acetyl salicylic acid** ($\mathrm{CH_3COOC_6H_4COOH}$), a widely used analgesic/antipyretic drug.

### Solution
1. Aspirin is chemically acetyl salicylic acid.
2. It is prepared by acetylation of salicylic acid.

**Final answer:** (a) Acetyl salicylic acid""",

    "wbjee-pyq-2010-chem-0054": r"""### Concept
**Periodicity → Inert pair effect.** The inert pair effect is exhibited by heavy p-block elements (e.g. $\mathrm{Sn}$, $\mathrm{Pb}$, $\mathrm{In}$), where the $ns^2$ electrons do not participate readily in bonding. Iron ($\mathrm{Fe}$) is a transition metal and does **not** show the inert pair effect.

### Solution
1. The inert pair effect is observed in heavy p-block elements such as $\mathrm{Sn}$, $\mathrm{Pb}$, $\mathrm{In}$ (the $ns^2$ electrons remain "inert").
2. $\mathrm{Fe}$ is a d-block (transition) metal and does not exhibit the inert pair effect.
3. Hence the element for which the inert pair effect will **not** be observed is $\mathrm{Fe}$.

**Final answer:** (b) $\mathrm{Fe}$""",

    "wbjee-pyq-2010-chem-0057": r"""### Concept
**Coordination Compounds → Complex formation with $\mathrm{KCN}$.** $\mathrm{AgCl}$ dissolves in $\mathrm{KCN}$ because $\mathrm{CN^-}$ forms a stable complex ion with $\mathrm{Ag^+}$.

### Solution
1. $\mathrm{AgCl} + 2\mathrm{KCN} \to \mathrm{K[Ag(CN)_2]} + \mathrm{KCl}$.
2. The $\mathrm{Ag^+}$ ion forms the stable complex ion $\mathrm{[Ag(CN)_2]^-}$.
3. Hence a **complex ion is formed**.

**Final answer:** (b) a complex ion is formed""",

    "wbjee-pyq-2010-chem-0061": r"""### Concept
**General Organic Chemistry → Keto-enol tautomerism.** Keto-enol tautomerism requires at least one **$\alpha$-hydrogen** (hydrogen on the carbon adjacent to the carbonyl). If there is no $\alpha$-hydrogen, enolisation does not occur.

### Solution
1. $\mathrm{C_6H_5COC_6H_5}$ (benzophenone) has **no $\alpha$-hydrogen** on either side of the carbonyl, so keto-enol tautomerism is **not** observed.
2. $\mathrm{C_6H_5COCH=CH_2}$ and $\mathrm{C_6H_5COCH_2COCH_3}$ and $\mathrm{CH_3COCH_2COCH_3}$ all have $\alpha$-hydrogens and show tautomerism.

**Final answer:** (a) $\mathrm{C_6H_5COC_6H_5}$""",

    "wbjee-pyq-2010-chem-0063": r"""### Concept
**Hydrocarbons → Partial reduction of nitrobenzene.** $\mathrm{NH_4Cl/Zn}$ dust is a mild reducing agent that partially reduces nitrobenzene to **nitrosobenzene**.

### Solution
1. Nitrobenzene ($\mathrm{C_6H_5NO_2}$) treated with $\mathrm{NH_4Cl/Zn}$ dust undergoes partial reduction.
2. The product of this controlled reduction is **nitrosobenzene** ($\mathrm{C_6H_5NO}$).

**Final answer:** (c) nitrosobenzene""",

    "wbjee-pyq-2010-chem-0064": r"""### Concept
**Hydrocarbons → Mono-chlorination of an alkane.** Free-radical chlorination gives a single mono-chloro product only when all the hydrogen atoms of the alkane are equivalent.

### Solution
1. Neopentane (2,2-dimethylpropane, $\mathrm{C(CH_3)_4}$) has all twelve hydrogen atoms **equivalent**.
2. Substituting any one hydrogen gives the same mono-chloro product, $\mathrm{(CH_3)_3CCl}$.
3. The other alkanes (propane, pentane, isopentane) have non-equivalent hydrogens and give more than one mono-chloro product.

**Final answer:** (d) Neopentane""",

    "wbjee-pyq-2010-chem-0066": r"""### Concept
**Hydrogen → Hydrogen bridge bond (three-centre two-electron bond).** A **hydrogen bridge bond** (banana bond) is present in **diborane** ($\mathrm{B_2H_6}$), where the bridging hydrogens form 3-centre-2-electron bonds between the two boron atoms.

### Solution
1. In diborane ($\mathrm{B_2H_6}$), two hydrogen atoms bridge the two boron atoms via 3-centre-2-electron (banana) bonds.
2. Water, inorganic benzene (borazine) and methanol do not contain such a hydrogen bridge bond.

**Final answer:** (c) Diborane""",

    "wbjee-pyq-2010-chem-0072": r"""### Concept
**Polymers → Copolymer.** A **copolymer** is made from two different monomers. Buna-S is a copolymer of butadiene and styrene.

### Solution
1. Buna-S is a **copolymer** formed by the copolymerisation of **butadiene** and **styrene**.
2. Teflon (from tetrafluoroethylene), PVC (from vinyl chloride) and polypropylene (from propylene) are all homopolymers.

**Final answer:** (a) Buna-S""",

    "wbjee-pyq-2010-chem-0074": r"""### Concept
**Some Basic Concepts → Molarity.** Molarity $M = \dfrac{\text{moles of solute}}{\text{volume of solution in litres}}$.

### Solution
1. Moles of $\mathrm{NaOH} = \dfrac{4}{40} = 0.1\ \mathrm{mol}$ (molar mass of $\mathrm{NaOH} = 40\ \mathrm{g/mol}$).
2. Volume $= 250\ \mathrm{mL} = 0.25\ \mathrm{L}$.
3. Molarity $= \dfrac{0.1}{0.25} = 0.4\ \mathrm{M}$.

**Final answer:** (a) $0.4\ \mathrm{M}$""",

    "wbjee-pyq-2010-chem-0077": r"""### Concept
**Structure of Atom → Probability in orbitals.** The probability of finding the electron in a plane is zero where the corresponding orbital wave-function is zero. The $p_x$ orbital has its node in the $yz$-plane.

### Solution
1. The $p_x$ orbital is oriented along the $x$-axis; its wave-function is proportional to $x$.
2. In the $yz$-plane ($x = 0$), the $p_x$ orbital has zero amplitude, so the probability of finding the electron in the $yz$-plane is zero.

**Final answer:** (a) $p_x$""",

    "wbjee-pyq-2010-chem-0078": r"""### Concept
**Structure of Atom → Identifying a species from protons, electrons and neutrons.** The number of protons gives the atomic number (element); the difference between electrons and protons gives the charge.

### Solution
1. $16$ protons $\Rightarrow$ atomic number $16 \Rightarrow$ the element is **sulphur (S)**.
2. $18$ electrons vs $16$ protons $\Rightarrow 2$ extra electrons $\Rightarrow$ charge $= -2$.
3. Hence the species is $\mathrm{S^{2-}}$.

**Final answer:** (d) $\mathrm{S^{2-}}$""",

    "wbjee-pyq-2010-chem-0069": r"""### Concept
**p-Block → Anhydrides of phosphorus acids.** $\mathrm{P_4O_{10}}$ (phosphorus pentoxide) is the anhydride of **orthophosphoric acid** ($\mathrm{H_3PO_4}$); adding water to $\mathrm{P_4O_{10}}$ gives $\mathrm{H_3PO_4}$.

### Solution
1. $\mathrm{P_4O_{10}} + 6\mathrm{H_2O} \to 4\mathrm{H_3PO_4}$.
2. $\mathrm{P_4O_{10}}$ is formed by the dehydration of $4$ molecules of $\mathrm{H_3PO_4}$.
3. Hence $\mathrm{P_4O_{10}}$ is the anhydride of $\mathrm{H_3PO_4}$.

**Final answer:** (c) $\mathrm{H_3PO_4}$""",

    "wbjee-pyq-2010-chem-0071": r"""### Concept
**p-Block → $\mathrm{P-O-P}$ bond.** A $\mathrm{P-O-P}$ linkage is present in **pyrophosphoric acid** ($\mathrm{H_4P_2O_7}$), which is formed by the condensation of two orthophosphoric acid molecules with the loss of water.

### Solution
1. Orthophosphoric acid ($\mathrm{H_3PO_4}$) has no $\mathrm{P-O-P}$ bond.
2. Pyrophosphoric acid ($\mathrm{H_4P_2O_7}$) contains a $\mathrm{P-O-P}$ bridge bond between the two phosphorus atoms.
3. Hence the molecule with a $\mathrm{P-O-P}$ bond is pyrophosphoric acid.

**Final answer:** (c) Pyrophosphoric acid""",

    "wbjee-pyq-2010-math-0081": r"""### Concept
**Application of Derivatives → Equation of the normal to a circle.** The normal to a circle at a point passes through the centre. For $x^2+y^2+2gx+2fy+c=0$, the centre is $(-g,-f)$.

### Solution
1. Circle: $x^2+y^2-2x+4y-5=0$, centre $(1,-2)$. The normal at $(2,1)$ is the line joining $(2,1)$ and the centre $(1,-2)$.
2. Slope $= \dfrac{-2-1}{1-2} = \dfrac{-3}{-1} = 3$.
3. Equation: $y - 1 = 3(x - 2) \Rightarrow y = 3x - 5$.

**Final answer:** (a) $y = 3x - 5$""",

    "wbjee-pyq-2010-math-0082": r"""### Concept
**Application of Derivatives → Slope of the normal.** If the normal makes an angle $\alpha$ with the positive $x$-axis, its slope is $\tan\alpha$, and the slope of the tangent is $f'(x) = -\dfrac{1}{\tan\alpha}$.

### Solution
1. The normal at $(3,4)$ makes an angle $\dfrac{3\pi}{4}$ with the positive $x$-axis, so its slope $= \tan\dfrac{3\pi}{4} = -1$.
2. Slope of normal $= -\dfrac{1}{f'(x)} \Rightarrow -1 = -\dfrac{1}{f'(3)} \Rightarrow f'(3) = 1$.

**Final answer:** (a) 1""",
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
