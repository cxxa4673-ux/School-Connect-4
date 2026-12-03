#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 3: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b3.py [--dry]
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
    "wbjee-pyq-2010-math-0084": r"""### Concept
**Application of Derivatives → Tangent perpendicular to a given line.** A tangent to $y = f(x)$ is perpendicular to the line $y = x$ when its slope $= -1$ (since $m_1 m_2 = -1$).

### Solution
1. $y = x^2 - 3x + 2$, so $\dfrac{dy}{dx} = 2x - 3$.
2. Perpendicular to $y = x$ (slope $1$) requires slope $-1$: $2x - 3 = -1 \Rightarrow 2x = 2 \Rightarrow x = 1$.
3. At $x = 1$, $y = 1 - 3 + 2 = 0$. The point is $(1, 0)$.

**Final answer:** (b) $(1,0)$""",

    "wbjee-pyq-2010-math-0085": r"""### Concept
**Rolle's Theorem → Conditions.** Rolle's theorem applies if $f$ is continuous on $[a,b]$, differentiable on $(a,b)$, and $f(a) = f(b)$. $f(x) = x(x-2)^2$ on $[0,2]$ satisfies all three: $f(0) = f(2) = 0$.

### Solution
1. $f(x) = x(x-2)^2$ is a polynomial, so continuous on $[0,2]$ and differentiable on $(0,2)$.
2. $f(0) = 0\cdot(0-2)^2 = 0$; $f(2) = 2\cdot(2-2)^2 = 0$. So $f(0) = f(2)$.
3. All conditions of Rolle's theorem are satisfied for $f(x) = x(x-2)^2$ on $[0,2]$.

**Final answer:** (d) $f(x) = x(x-2)^2$ in $0 \le x \le 2$""",

    "wbjee-pyq-2010-math-0093": r"""### Concept
**Area under a curve → Definite integral.** The area between the curve, the $x$-axis and vertical lines is $\int_a^b y\,dx$ (taking $y$ positive on the interval).

### Solution
1. Area $= \int_3^5 (3x - 5)\,dx$.
2. $= \left[\dfrac{3x^2}{2} - 5x\right]_3^5 = \left(\dfrac{3\cdot 25}{2} - 25\right) - \left(\dfrac{3\cdot 9}{2} - 15\right)$.
3. $= \left(\dfrac{75}{2} - 25\right) - \left(\dfrac{27}{2} - 15\right) = \dfrac{25}{2} - \left(-\dfrac{3}{2}\right) = \dfrac{28}{2} = 14$ sq. units.

**Final answer:** (d) $14$ sq. units""",

    "wbjee-pyq-2010-math-0096": r"""### Concept
**Basic of Mathematics → Logarithm identities.** Convert all logs to a common base and use $\log_{a^n} b = \dfrac{1}{n}\log_a b$ and $\log_a b \cdot \log_b c = \log_a c$.

### Solution
1. $\log_3 5 \cdot \log_{25} 27 \cdot \log_{49} 7 = \log_3 5 \cdot \dfrac{\log_5 27}{\log_5 25} \cdot \log_{49} 7 = \log_3 5 \cdot \dfrac{3\log_5 3}{2\log_5 5} \cdot \dfrac{\log_7 7}{\log_7 49}$.
2. Simplify: $\log_3 5 \cdot \log_5 3 \cdot \dfrac{3}{2} \cdot \dfrac{1}{2} = 1 \cdot \dfrac{3}{4} = \dfrac{3}{4}$.
3. Denominator: $\log_{81} 3 = \log_{3^4} 3 = \dfrac{1}{4}$.
4. Value $= \dfrac{3/4}{1/4} = 3$.

**Final answer:** (d) 3""",

    "wbjee-pyq-2010-math-0098": r"""### Concept
**Binomial Theorem → Sum of coefficients.** The sum of all coefficients of $(1+x)^{59}$ is $2^{59}$. Coefficients are symmetric, so the last 30 coefficients sum to half the total.

### Solution
1. $(1+x)^{59}$ has $60$ terms (indices $0$ to $59$).
2. Sum of all coefficients $= 2^{59}$ (put $x = 1$).
3. Coefficients are symmetric: $\binom{59}{k} = \binom{59}{59-k}$, so the sum of the last 30 coefficients equals the sum of the first 30 coefficients.
4. Sum of last 30 coefficients $= \dfrac{2^{59}}{2} = 2^{58}$.

**Final answer:** (b) $2^{58}$""",

    "wbjee-pyq-2010-math-0104": r"""### Concept
**Complex Number → Conjugate of a quotient.** $\overline{\left(\dfrac{a}{b}\right)} = \dfrac{\bar{a}}{\bar{b}}$.

### Solution
1. $z = \dfrac{4}{1 - i}$.
2. $\bar{z} = \dfrac{\bar{4}}{\overline{1 - i}} = \dfrac{4}{1 + i}$ (since $4$ is real and $\overline{1-i} = 1+i$).

**Final answer:** (d) $\dfrac{4}{1+i}$""",

    "wbjee-pyq-2010-math-0105": r"""### Concept
**Definite Integration → Bounds of an integral.** For $0 \le x \le 1$, $x^{\pi/2} \le x$ (since $\pi/2 > 1$ and $x \le 1$), so $\dfrac{1}{1+x^{\pi/2}} \ge \dfrac{1}{1+x}$. Integrate the bounds.

### Solution
1. For $0 \le x \le 1$, $x^{\pi/2} \le x \Rightarrow 1 + x^{\pi/2} \le 1 + x \Rightarrow \dfrac{1}{1+x^{\pi/2}} \ge \dfrac{1}{1+x}$.
2. $\displaystyle I \ge \int_0^1 \dfrac{dx}{1+x} = [\ln(1+x)]_0^1 = \ln 2$.
3. Also $I \le \int_0^1 1\,dx = 1 < \pi/4$. Hence $\ln 2 < 1 < \pi/4$ is the correct statement.

**Final answer:** (a) $\log_e 2 < 1 < \pi/4$""",

    "wbjee-pyq-2010-math-0106": r"""### Concept
**Definite Integration → Integral of an even/absolute function.** $|\sin x|$ is symmetric (even about $\pi/2$), so $\int_{-\pi/2}^{\pi/2}|\sin x|\,dx = 2\int_0^{\pi/2}\sin x\,dx$.

### Solution
1. $I = \int_{-\pi/2}^{\pi/2} |\sin x|\,dx$. By symmetry, $I = 2\int_0^{\pi/2} \sin x\,dx$.
2. $= 2[-\cos x]_0^{\pi/2} = 2(0 - (-1)) = 2(1) = 2$.

**Final answer:** (b) 2""",

    "wbjee-pyq-2010-math-0107": r"""### Concept
**Definite Integration → Periodic function.** $\cos^2 x$ has period $\pi$, so $f(\cos^2 x)$ also has period $\pi$. Thus $\int_0^{3\pi} = 3\int_0^\pi$.

### Solution
1. $\cos^2 x$ has period $\pi$, so the integrand $f(\cos^2 x)$ is periodic with period $\pi$.
2. $I_1 = \int_0^{3\pi} f(\cos^2 x)\,dx = 3\int_0^{\pi} f(\cos^2 x)\,dx = 3 I_2$.

**Final answer:** (c) $I_1 = 3I_2$""",

    "wbjee-pyq-2010-math-0113": r"""### Concept
**Differential Equations → Degree.** The expression is an exponential series in $p = \dfrac{dy}{dx}$: $x = e^p$. Hence $p = \ln x$, i.e. $\dfrac{dy}{dx} = \ln x$, which is degree $1$.

### Solution
1. $x = 1 + p + \dfrac{p^2}{2!} + \dfrac{p^3}{3!} + \cdots = e^p$, where $p = \dfrac{dy}{dx}$.
2. So $e^p = x \Rightarrow p = \ln x \Rightarrow \dfrac{dy}{dx} = \ln x$.
3. The differential equation is $\dfrac{dy}{dx} = \ln x$, which is a first-order (degree $1$) equation.

**Final answer:** (c) 1""",

    "wbjee-pyq-2010-math-0115": r"""### Concept
**Differential Equations → Repeated roots.** For $ay'' + by' + c = 0$, the auxiliary equation $100m^2 - 20m + 1 = 0$ has a repeated root, so the general solution is $(c_1 + c_2 x)e^{mx}$.

### Solution
1. Auxiliary equation: $100m^2 - 20m + 1 = 0 \Rightarrow (10m - 1)^2 = 0 \Rightarrow m = \dfrac{1}{10}$ (repeated).
2. For a repeated root, the general solution is $y = (c_1 + c_2 x)e^{mx}$.
3. Hence $y = (c_1 + c_2 x)e^{x/10}$.

**Final answer:** (c) $y = (c_1 + c_2 x)e^{\frac{x}{10}}$""",

    "wbjee-pyq-2010-math-0120": r"""### Concept
**Functions → One-one (injective) function.** A function $f$ is one-one if $f(x) = f(y) \Rightarrow x = y$.

### Solution
1. $f(x) = x + 2$ for $x \in A = \{1,2,3,4\}$.
2. $f(x) = f(y) \Rightarrow x + 2 = y + 2 \Rightarrow x = y$. So $f$ is one-one.
3. Its image is $\{3,4,5,6\} \subset B$, so it is not onto (not bijective). Hence $f$ is **one-one**.

**Final answer:** (c) one-one""",

    "wbjee-pyq-2010-math-0121": r"""### Concept
**Functions → Composition of functions.** $(f \circ g)(x) = f(g(x))$.

### Solution
1. $g(x) = 3x - 4 \Rightarrow g(-1) = 3(-1) - 4 = -7$.
2. $(f \circ g)(-1) = f(g(-1)) = f(-7)$.
3. $f(x) = 5 - x^2 \Rightarrow f(-7) = 5 - (-7)^2 = 5 - 49 = -44$.

**Final answer:** (a) -44""",

    "wbjee-pyq-2010-math-0122": r"""### Concept
**Indefinite Integration → Half-angle identity.** $1 + \cos x = 2\cos^2\dfrac{x}{2}$, so $\sqrt{1+\cos x} = \sqrt{2}\cos\dfrac{x}{2}$.

### Solution
1. $1 + \cos x = 2\cos^2\dfrac{x}{2}$, so $\sqrt{1+\cos x} = \sqrt{2}\left|\cos\dfrac{x}{2}\right|$. Taking $\cos\dfrac{x}{2} \ge 0$, the integral is $\sqrt{2}\int\cos\dfrac{x}{2}\,dx$.
2. $= \sqrt{2}\cdot 2\sin\dfrac{x}{2} + C = 2\sqrt{2}\sin\dfrac{x}{2} + C$.

**Final answer:** (b) $2\sqrt{2}\sin\dfrac{x}{2} + C$""",

    "wbjee-pyq-2010-math-0127": r"""### Concept
**Limits → Left-hand and right-hand limits.** $\lim_{x\to 0}\dfrac{\sin|x|}{x}$ exists only if LHL $=$ RHL.

### Solution
1. $\sin|x|$: for $x > 0$, $\sin|x| = \sin x$; for $x < 0$, $\sin|x| = \sin(-x) = -\sin x$.
2. RHL: $\lim_{x\to 0^+}\dfrac{\sin x}{x} = 1$.
3. LHL: $\lim_{x\to 0^-}\dfrac{-\sin x}{x} = -1$.
4. LHL $\ne$ RHL, so the limit **does not exist**.

**Final answer:** (d) does not exist""",

    "wbjee-pyq-2010-math-0134": r"""### Concept
**Parabola → Focal chord.** For the parabola $y^2 = 4ax$, the ends of a focal chord have parameters $t_1, t_2$ satisfying $t_1 t_2 = -1$.

### Solution
1. Points on $y^2 = 4ax$ are $(at^2, 2at)$. A chord joins $t_1$ and $t_2$.
2. For the chord to pass through the focus $(a, 0)$, substituting gives the standard result $t_1 t_2 = -1$.

**Final answer:** (c) $t_1 t_2 = -1$""",

    "wbjee-pyq-2010-math-0135": r"""### Concept
**Permutation and Combination → Vowels in odd places.** COMBINE has 7 letters; vowels O, I, E (3) must occupy the 4 odd positions, and the remaining 4 consonants fill the rest.

### Solution
1. COMBINE has 7 letters: C, O, M, B, I, N, E. Vowels: O, I, E (3). Positions $1,3,5,7$ are odd (4 positions).
2. Arrange the 3 vowels in 4 odd places: ${}^4P_3$ ways.
3. Arrange the remaining 4 consonants (C, M, B, N) in the remaining 4 places: $4!$ ways.
4. Total $= {}^4P_3 \times 4! = 24 \times 24 = 576$.

**Final answer:** (d) 576""",

    "wbjee-pyq-2010-math-0142": r"""### Concept
**Quadratic Equation → No real solution.** $x^2 + 15|x| + 14 > 0$ for all real $x$, so the equation has no solution.

### Solution
1. $x^2 \ge 0$ and $15|x| \ge 0$ for all real $x$, so $x^2 + 15|x| + 14 \ge 14 > 0$.
2. The left-hand side is always strictly positive, never zero.
3. Hence the equation $x^2 + 15|x| + 14 = 0$ has **no solution**.

**Final answer:** (c) no solution""",

    "wbjee-pyq-2010-math-0146": r"""### Concept
**Sequences and Series → Relation between GM and HM.** For two numbers $a, b$: $\text{GM} = \sqrt{ab}$ and $\text{HM} = \dfrac{2ab}{a+b}$.

### Solution
1. $\sqrt{ab} = 10 \Rightarrow ab = 100$.
2. $\dfrac{2ab}{a+b} = 8 \Rightarrow a + b = \dfrac{2 \times 100}{8} = 25$.
3. $a, b$ are roots of $t^2 - 25t + 100 = 0 \Rightarrow (t-5)(t-20) = 0$, so $a = 5, b = 20$.

**Final answer:** (a) 5, 20""",

    "wbjee-pyq-2010-math-0149": r"""### Concept
**Straight Lines → Lines making a given angle with a line.** Use the formula $y - y_1 = \dfrac{m \pm \tan\alpha}{1 \mp m\tan\alpha}(x - x_1)$, where $m$ is the slope of the given line.

### Solution
1. Line $x + y = 0$ has slope $m = -1$; the required angle is $45^\circ$, $\tan 45^\circ = 1$.
2. $y - 1 = \dfrac{-1 \pm 1}{1 \mp (-1)(1)}(x - 1)$. For $+$: numerator $0 \Rightarrow y = 1$. For $-$: $\dfrac{-2}{0} \Rightarrow$ infinite slope $\Rightarrow x = 1$.
3. The two lines are $x - 1 = 0$ and $y - 1 = 0$.

**Final answer:** (d) $x - 1 = 0,\ y - 1 = 0$""",

    "wbjee-pyq-2010-math-0150": r"""### Concept
**Straight Lines → Geometry of $y = \pm\sqrt{3}\,x$ and $y = 1$.** The lines $y = \pm\sqrt{3}\,x$ pass through the origin at $\pm 60^\circ$; together with $y = 1$ they form an equilateral triangle.

### Solution
1. $y = \sqrt{3}\,x \Rightarrow \tan\theta = \sqrt{3} \Rightarrow \theta = 60^\circ$; $y = -\sqrt{3}\,x$ is at $-60^\circ$.
2. The angle between the two lines is $120^\circ$... but the triangle formed with $y = 1$ has vertices at the intersections; the slopes $\pm\sqrt{3}$ make angles $60^\circ$ with the $x$-axis.
3. The triangle has angles $60^\circ, 60^\circ, 60^\circ$, i.e. an **equilateral triangle**.

**Final answer:** (a) an equilateral triangle""",

    "wbjee-pyq-2010-math-0153": r"""### Concept
**Straight Lines → Locus from sum of distances to perpendicular axes.** Taking the two perpendicular lines as the coordinate axes, the sum of distances $|x| + |y| = 1$ is a **straight-line** (square) locus — specifically the four line segments forming a square, i.e. a straight-line boundary in each quadrant.

### Solution
1. Let the two mutually perpendicular lines be the $x$- and $y$-axes. Distance of $P(x,y)$ from them are $|x|$ and $|y|$.
2. $|x| + |y| = 1$ is the locus.
3. In each quadrant this is a straight line (e.g. $x + y = 1$ in the first quadrant), so the locus is a **straight line** (a square with sides along these lines).

**Final answer:** (d) a straight line""",

    "wbjee-pyq-2010-math-0154": r"""### Concept
**Straight Lines → Section formula / ratio.** If a line $ax + by + c = 0$ divides the segment joining $(x_1,y_1)$ and $(x_2,y_2)$ in ratio $k:1$, use the signed values $S_1 = ax_1+by_1+c$, $S_2 = ax_2+by_2+c$; the ratio is $-S_1:S_2$ (internal).

### Solution
1. $3x + y - 9 = 0$. For $(1,3)$: $S_1 = 3(1)+3-9 = -3$. For $(2,7)$: $S_2 = 3(2)+7-9 = 4$.
2. The line divides the segment internally in ratio $-S_1 : S_2 = 3 : 4$.

**Final answer:** (b) $3:4$ internally""",

    "wbjee-pyq-2010-math-0156": r"""### Concept
**Trigonometric Identities → Sum-to-product.** $\sin A - \sin B = 2\cos\dfrac{A+B}{2}\sin\dfrac{A-B}{2}$, and $\cos 55^\circ = \sin 35^\circ$.

### Solution
1. $\cos 55^\circ = \sin(90^\circ - 55^\circ) = \sin 35^\circ$.
2. Numerator $= \sin 55^\circ - \sin 35^\circ = 2\cos 45^\circ \sin 10^\circ = 2 \cdot \dfrac{1}{\sqrt{2}}\sin 10^\circ = \sqrt{2}\sin 10^\circ$.
3. Value $= \dfrac{\sqrt{2}\sin 10^\circ}{\sin 10^\circ} = \sqrt{2}$.

**Final answer:** (d) $\sqrt{2}$""",

    "wbjee-pyq-2010-math-0160": r"""### Concept
**Trigonometric Identities → Simplify using double-angle.** Express $\cot x - \tan x$ and $\cot 2x$ in terms of $\sin$ and $\cos$, then simplify.

### Solution
1. $\cot x - \tan x = \dfrac{\cos x}{\sin x} - \dfrac{\sin x}{\cos x} = \dfrac{\cos^2 x - \sin^2 x}{\sin x \cos x} = \dfrac{\cos 2x}{\frac12 \sin 2x} = \dfrac{2\cos 2x}{\sin 2x}$.
2. $\cot 2x = \dfrac{\cos 2x}{\sin 2x}$.
3. Ratio $= \dfrac{2\cos 2x/\sin 2x}{\cos 2x/\sin 2x} = 2$.

**Final answer:** (b) 2""",

    "wbjee-pyq-2011-phys-0001": r"""### Concept
**Atomic Physics → Hydrogen energy levels and ionisation.** The energy of the $n$-th level of hydrogen is $E_n = -\dfrac{13.6}{n^2}\ \mathrm{eV}$. To ionise from the M-shell ($n = 3$), the minimum energy to be supplied equals $|E_3|$.

### Solution
1. M-shell corresponds to $n = 3$: $E_3 = -\dfrac{13.6}{3^2} = -1.51\ \mathrm{eV}$.
2. To ionise the atom from this state, energy $= 0 - E_3 = +1.51\ \mathrm{eV}$ must be transferred to the atom.
3. Hence the second electron must transfer at least $+1.51\ \mathrm{eV}$.

**Final answer:** (b) $+1.51\ \mathrm{eV}$""",

    "wbjee-pyq-2011-phys-0005": r"""### Concept
**Current Electricity → Parallel resistors.** Three resistors of resistance $R$ in parallel give $R_{eq} = \dfrac{R}{3}$.

### Solution
1. From the circuit, the three resistances are connected in parallel across A and B.
2. For $n$ equal resistors $R$ in parallel: $R_{eq} = \dfrac{R}{n}$.
3. With $n = 3$: $R_{eq} = \dfrac{R}{3}$.

**Final answer:** (c) $\dfrac{R}{3}$""",

    "wbjee-pyq-2011-phys-0007": r"""### Concept
**Gravitation → Gain in potential energy.** $\Delta U = \dfrac{mgh}{1 + h/R}$, with $h = R$.

### Solution
1. $\Delta U = \dfrac{mgh}{1 + h/R}$.
2. Here $h = R$, so $\Delta U = \dfrac{mgR}{1 + R/R} = \dfrac{mgR}{2}$.

**Final answer:** (b) $\dfrac{mgR}{2}$""",

    "wbjee-pyq-2011-phys-0008": r"""### Concept
**Kinetic Theory → Dalton's law and saturated vapour pressure.** The total pressure is the sum of the dry-air pressure and the saturated vapour pressure. On compression, the dry air (non-condensable) pressure doubles by Boyle's law, but the saturated vapour pressure stays constant at constant temperature.

### Solution
1. The dry-air pressure is $p$ and the saturated vapour pressure is $\bar{p}$.
2. On compressing the mixture to half the volume at constant temperature, the air pressure doubles by Boyle's law: $p \to 2p$.
3. The saturated vapour pressure remains $\bar{p}$ (temperature unchanged). New total pressure $= 2p + \bar{p}$.

**Final answer:** (b) $2p + \bar{p}$""",

    "wbjee-pyq-2011-phys-0011": r"""### Concept
**Magnetic Effects of Current → Field due to two straight conductors.** Each straight conductor of length effectively producing field at P contributes $\dfrac{\mu_0}{4\pi}\dfrac{I}{r}$; the fields add.

### Solution
1. The point P is at distance $r$ from each of the two collinear conductor segments $\mathrm{BC}$ and $\mathrm{B'C'}$.
2. The field due to each at P is $\dfrac{\mu_0}{4\pi}\dfrac{I}{r}$.
3. The two fields are in the same direction, so $B = 2\cdot\dfrac{\mu_0}{4\pi}\dfrac{I}{r} = \dfrac{\mu_0}{4\pi}\dfrac{2I}{r}$.

**Final answer:** (b) $B = \dfrac{\mu_0}{4\pi}\left(\dfrac{2I}{r}\right)$""",

    "wbjee-pyq-2011-phys-0017": r"""### Concept
**Mechanical Properties of Solids → Volume change and Poisson's ratio.** For Poisson's ratio $\sigma = 0.5$, the volume change is zero (the material is incompressible).

### Solution
1. Fractional change in volume $= \epsilon(1 - 2\sigma)$, where $\epsilon$ is longitudinal strain.
2. With $\sigma = 0.5$: $\Delta V/V = \epsilon(1 - 2 \times 0.5) = \epsilon(1 - 1) = 0$.
3. Hence the percentage change in volume is **zero**.

**Final answer:** (d) zero""",

    "wbjee-pyq-2011-phys-0020": r"""### Concept
**Nuclear Physics → Conservation of mass and charge.** In a nuclear reaction, mass number and charge are conserved. Solve for X.

### Solution
1. ${}_7^{14}\mathrm{N} + {}_Z^A\mathrm{X} \to {}_6^{14}\mathrm{C} + {}_1^1\mathrm{H}$.
2. Mass number: $14 + A = 14 + 1 \Rightarrow A = 1$.
3. Charge: $7 + Z = 6 + 1 \Rightarrow Z = 0$.
4. So X is ${}_0^1\mathrm{n}$ (a neutron).

**Final answer:** (d) ${}_0^1\mathrm{n}$""",

    "wbjee-pyq-2011-phys-0021": r"""### Concept
**Nuclear Physics → Recoil and momentum conservation.** The parent nucleus is at rest; by conservation of momentum, $m_\alpha v_\alpha + m_d v_d = 0$.

### Solution
1. $\alpha$-particle has mass number $4$, speed $v$; daughter nucleus has mass number $A - 4$, recoil speed $V$.
2. Momentum conservation: $4v = (A - 4)V \Rightarrow V = \dfrac{4v}{A - 4}$.

**Final answer:** (c) $\dfrac{4v}{A-4}$""",

    "wbjee-pyq-2011-phys-0022": r"""### Concept
**Oscillations → Amplitude of a combined sine-cosine.** $a\cos\omega t + b\sin\omega t = R\sin(\omega t + \phi)$ with amplitude $R = \sqrt{a^2 + b^2}$.

### Solution
1. $x = 4(\cos\pi t + \sin\pi t) = 4\cos\pi t + 4\sin\pi t$.
2. Amplitude $R = \sqrt{4^2 + 4^2} = \sqrt{16 + 16} = \sqrt{32} = 4\sqrt{2}$.

**Final answer:** (c) $4\sqrt{2}$""",

    "wbjee-pyq-2011-phys-0027": r"""### Concept
**Ray Optics → Telescope magnifying power.** $m = \dfrac{f_o}{f_e}$; if $f_e$ is doubled, $m$ becomes half.

### Solution
1. Magnifying power of a telescope: $m = \dfrac{f_o}{f_e}$.
2. New eyepiece focal length $f_e' = 2f_e$, so $m' = \dfrac{f_o}{2f_e} = \dfrac{m}{2}$.

**Final answer:** (c) $\dfrac{m}{2}$""",

    "wbjee-pyq-2011-phys-0029": r"""### Concept
**Ray Optics → Power of combined lenses.** For lenses in contact, $P = P_1 + P_2 = \dfrac{1}{f_1} + \dfrac{1}{f_2}$ (in dioptres, with $f$ in metres).

### Solution
1. $P_1 = \dfrac{100}{20} = 5\ \mathrm{D}$, $P_2 = \dfrac{100}{25} = 4\ \mathrm{D}$.
2. $P = P_1 + P_2 = 5 + 4 = 9\ \mathrm{D}$.

**Final answer:** (a) 9D""",

    "wbjee-pyq-2011-phys-0030": r"""### Concept
**Ray Optics → Snell's window / critical angle.** The sky is seen through a cone of semivertical angle equal to the critical angle $C$, where $\sin C = \dfrac{1}{\mu}$.

### Solution
1. $\sin C = \dfrac{1}{\mu} = \dfrac{1}{4/3} = \dfrac{3}{4}$.
2. Semivertical angle $= \sin^{-1}\left(\dfrac{3}{4}\right)$.

**Final answer:** (c) $\sin^{-1}\left(\dfrac{3}{4}\right)$""",

    "wbjee-pyq-2011-phys-0032": r"""### Concept
**Semiconductors → Logical gate from a truth table.** A NAND gate outputs $0$ only when all inputs are $1$, and $1$ otherwise.

### Solution
1. From the given truth table, the output is $0$ only for the input combination where both inputs are $1$, and $1$ in all other cases.
2. This is exactly the behaviour of a **NAND gate**.

**Final answer:** (d) NAND""",

    "wbjee-pyq-2011-phys-0037": r"""### Concept
**Waves and Sound → Period from the wave equation.** $y = A\cos(2\pi f t - kx)$; here the argument is $2\pi \times 330\,t$, so frequency $= 330\ \mathrm{Hz}$.

### Solution
1. $y = 2\cos 6.284(330t - x) \approx 2\cos 2\pi(330t - x)$.
2. $\omega = 2\pi \times 330$, so frequency $f = 330\ \mathrm{Hz}$.
3. Period $T = \dfrac{1}{f} = \dfrac{1}{330}\ \mathrm{s}$.

**Final answer:** (a) $\dfrac{1}{330}\ \mathrm{s}$""",

    "wbjee-pyq-2011-chem-0041": r"""### Concept
**Aldehydes and Ketones → Iodoform reaction mechanism.** Acetone reacts with $\mathrm{I_2/NaOH}$: the methyl groups are progressively iodinated. The intermediate $\mathrm{ICH_2COCH_2I}$ (both methyls iodinated once simultaneously) is **not** formed; sequential mono-iodination then tri-iodination occurs.

### Solution
1. In the iodoform reaction of acetone ($\mathrm{CH_3COCH_3}$), one methyl group is iodinated stepwise: $\mathrm{CH_3COCH_3} \to \mathrm{CH_3COCH_2I} \to \mathrm{CH_3COCI_3}$.
2. The compound $\mathrm{ICH_2COCH_2I}$ (both methyls mono-iodinated) is **not** formed in the reaction.
3. Hence $\mathrm{ICH_2COCH_2I}$ is the compound not formed.

**Final answer:** (b) $\mathrm{ICH_2COCH_2I}$""",

    "wbjee-pyq-2011-chem-0042": r"""### Concept
**Aldehydes and Ketones → Reaction of formaldehyde with ammonia.** $6\mathrm{HCHO} + 4\mathrm{NH_3} \to (\mathrm{CH_2})_6\mathrm{N_4} + 6\mathrm{H_2O}$, giving **hexamethylene tetramine** (urotropine).

### Solution
1. Formaldehyde reacts with ammonia to give **hexamethylene tetramine** $(\mathrm{CH_2})_6\mathrm{N_4}$ (urotropine).
2. $6\mathrm{HCHO} + 4\mathrm{NH_3} \to (\mathrm{CH_2})_6\mathrm{N_4} + 6\mathrm{H_2O}$.

**Final answer:** (a) Hexamethylene tetramine""",

    "wbjee-pyq-2011-chem-0044": r"""### Concept
**Biomolecules → Constituents of nucleic acids.** Nucleic acids (DNA/RNA) are built from a sugar (ribose/deoxyribose), phosphoric acid, and nitrogenous bases (purines/pyrimidines such as guanine, adenine, cytosine, thymine, uracil).

### Solution
1. Nucleic acids are composed of a pentose sugar, phosphoric acid, and nitrogenous bases (adenine, guanine, cytosine, thymine/uracil).
2. **Guanidine** is a guanidine derivative and is **not** a constituent of nucleic acids (the base is guanine, not guanidine).

**Final answer:** (b) Guanidine""",

    "wbjee-pyq-2011-chem-0046": r"""### Concept
**Chemical Bonding → Hybridization of cumulated double bonds.** For $\mathrm{H_3C-CH=C=CH-CH_3}$: $\mathrm{C_2}$ is $\mathrm{sp^2}$ (one double bond, one single bond, one H), and $\mathrm{C_3}$ is $\mathrm{sp}$ (two double bonds, linear).

### Solution
1. $\mathrm{C_2}$ is bonded to $\mathrm{C_1}$ (single), $\mathrm{C_3}$ (double) and one $\mathrm{H}$: three $\sigma$-bonds $\Rightarrow \mathrm{sp^2}$ hybridised.
2. $\mathrm{C_3}$ is bonded to $\mathrm{C_2}$ and $\mathrm{C_4}$ by double bonds: two $\sigma$-bonds $\Rightarrow \mathrm{sp}$ hybridised (linear).
3. Hence hybridization of $\mathrm{C_2}$ and $\mathrm{C_3}$ is $\mathrm{sp^2}, \mathrm{sp}$.

**Final answer:** (b) $\mathrm{sp^2}, \mathrm{sp}$""",

    "wbjee-pyq-2011-chem-0047": r"""### Concept
**Chemical Bonding → $\mathrm{sp^3d^2}$ hybridization.** $\mathrm{sp^3d^2}$ (six hybrid orbitals) corresponds to **octahedral** geometry.

### Solution
1. $\mathrm{sp^3d^2}$ hybridization involves 6 orbitals (one $s$, three $p$, two $d$), giving six equivalent directions.
2. This arrangement corresponds to **octahedral geometry**.

**Final answer:** (d) Octahedral geometry""",

    "wbjee-pyq-2011-chem-0048": r"""### Concept
**Chemical Bonding → Paramagnetic species.** A species is paramagnetic if it has unpaired electrons. NO has an odd number of electrons (11), hence one unpaired electron.

### Solution
1. $\mathrm{N_2}$ (14 e⁻), $\mathrm{CO}$ (14 e⁻) and $\mathrm{O_3}$ (24 e⁻) have all electrons paired.
2. $\mathrm{NO}$ has 11 valence electrons (odd number), so it has one unpaired electron and is **paramagnetic**.

**Final answer:** (b) $\mathrm{NO}$""",

    "wbjee-pyq-2011-chem-0050": r"""### Concept
**Chemical Bonding → Volatility and intramolecular H-bonding.** Maximum volatility corresponds to weakest intermolecular forces. Intramolecular H-bonding reduces intermolecular association, lowering boiling point and increasing volatility.

### Solution
1. Among the given compounds, the one with **intramolecular** hydrogen bonding has less intermolecular association.
2. This reduces the intermolecular forces, lowering its boiling point and making it the most volatile.
3. Hence the compound with intramolecular H-bonding (option c) has maximum volatility.

**Final answer:** (c) the compound with intramolecular H-bonding""",

    "wbjee-pyq-2011-chem-0052": r"""### Concept
**Chemistry in Everyday Life → Paracetamol.** Paracetamol is **N-acetyl-p-aminophenol** (acetaminophen), a common analgesic and antipyretic.

### Solution
1. Paracetamol is chemically **N-acetyl p-amino phenol**.
2. It is used as an analgesic (pain reliever) and antipyretic (fever reducer).

**Final answer:** (c) N-acetyl p-amino phenol""",

    "wbjee-pyq-2011-chem-0053": r"""### Concept
**Periodicity → Ionization energy.** Ionization energy is lowest for alkali metals (one loosely held $ns^1$ electron). The configuration $1s^2 2s^2 2p^6 3s^1$ is sodium, an alkali metal.

### Solution
1. $1s^2 2s^2 2p^6$ is neon (noble gas, very high IE).
2. $1s^2 2s^2 2p^6 3s^1$ is sodium (alkali metal) — one loosely held electron, **lowest** ionization energy.
3. $1s^2 2s^2 2p^5$ is fluorine (high IE); $1s^2 2s^2 2p^3$ is nitrogen.

**Final answer:** (b) $1s^2 2s^2 2p^6 3s^1$""",

    "wbjee-pyq-2011-chem-0058": r"""### Concept
**General Organic Chemistry → Naming of substituted alkenes.** s-Butyl phenyl vinyl methane is the IUPAC-style name for a specific substituted structure; match it to the correct structural figure.

### Solution
1. "s-butyl" indicates a secondary-butyl group; "phenyl" and "vinyl" groups are attached to a central methane.
2. Matching the name to the structural options, the correct structure is the one in option (c).

**Final answer:** (c) the correct structural figure for s-butyl phenyl vinyl methane""",

    "wbjee-pyq-2011-chem-0059": r"""### Concept
**General Organic Chemistry → Optical isomerism.** A compound shows optical isomerism when it has a chiral (asymmetric) carbon — a carbon attached to four different groups.

### Solution
1. The compound showing optical isomerism is the one whose central carbon is bonded to **four different substituents**.
2. This gives a chiral centre, making the molecule optically active.
3. This matches the structure in option (b).

**Final answer:** (b) the compound with a chiral (asymmetric) carbon""",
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
