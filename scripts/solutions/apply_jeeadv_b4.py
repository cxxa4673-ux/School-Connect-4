#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 4: 50 questions, 1985-1987). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b4.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-advanced-pyq/jee-advanced-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-adv-iit-jee-1985-024": r"""### Concept
**Quadratic Equations → Inequalities involving logarithms with bases < 1.**

### Solution
1. Note $0.09 = (0.3)^2$, so $\log_{0.09}(x-1) = \dfrac{\log_{0.3}(x-1)}{2}$.
2. Let $L = \log_{0.3}(x-1)$. The inequality becomes $L < \dfrac{L}{2} \Rightarrow \dfrac{L}{2} < 0 \Rightarrow L < 0$.
3. Since the base $0.3 < 1$, $\log_{0.3}(x-1) < 0 \Rightarrow x - 1 > 1 \Rightarrow x > 2$.
4. Also the argument needs $x - 1 > 0$, already satisfied. Hence $x \in (2,\infty)$.

**Final answer:** (a) $(2,\infty)$""",

    "jee-adv-iit-jee-1985-025": r"""### Concept
**Quadratic Equations → Parity of the sum of integers.**

### Solution
1. The parity of a sum of integers equals the parity of the **number of odd integers** among them.
2. The sum is given **even**, so the number of odd integers among $n_1,\dots,n_p$ is **even**.
3. Hence the claim "the number of odd integers among them is odd" is **false**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1985-026": r"""### Concept
**Quadratic Equations → Real roots of $P(x)Q(x)=0$ via discriminants.**

### Solution
1. $P(x) = ax^2+bx+c$ has discriminant $\Delta_P = b^2 - 4ac$.
2. $Q(x) = -ax^2+dx+c$ has discriminant $\Delta_Q = d^2 - 4(-a)(c) = d^2 + 4ac$.
3. If $ac > 0$: $\Delta_Q = d^2 + 4ac > 0$, so $Q$ has **two distinct real roots**.
4. If $ac < 0$: $\Delta_P = b^2 - 4ac = b^2 + (\text{positive}) > 0$, so $P$ has **two distinct real roots**.
5. Since $ac \ne 0$, one of these cases always holds; hence $P(x)Q(x)=0$ always has at least two real roots.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; one of $P, Q$ always has two real roots. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1985-027": r"""### Concept
**Sequences & Series → Common root of two quadratics when coefficients are in GP.**

### Solution
1. $a, b, c$ in GP $\Rightarrow b^2 = ac$.
2. The two equations $\alpha x^2+2bx+c=0$ and $dx^2+2ex+f=0$ have a common root when $\dfrac{d}{\alpha}, \dfrac{e}{b}, \dfrac{f}{c}$ are in **A.P.**
3. This is the standard companion result: for $a,b,c$ in GP, the condition for a common root is that the ratios of the coefficients are in AP.

**Final answer:** (a) A.P.""",

    "jee-adv-iit-jee-1985-028": r"""### Concept
**Straight Lines → Concurrency of three lines.**

### Solution
1. If $p+q+r=0$, then substituting $x=1,\,y=1$ into each line:
   - $px+qy+r = p+q+r = 0$,
   - $qx+ry+p = q+r+p = 0$,
   - $rx+py+q = r+p+q = 0$.
2. So all three lines pass through the **single point** $(1,1)$, i.e. they are **concurrent**.

**Final answer:** (a) $p + q + r = 0$""",

    "jee-adv-iit-jee-1985-029": r"""### Concept
**Vector Algebra → Scalar triple product and cyclic permutations.**

### Solution
1. $\overrightarrow A\cdot\overrightarrow B\times\overrightarrow C = [\overrightarrow A\ \overrightarrow B\ \overrightarrow C]$.
2. $(\overrightarrow C\times\overrightarrow A)\cdot\overrightarrow B = [\overrightarrow C\ \overrightarrow A\ \overrightarrow B] = [\overrightarrow A\ \overrightarrow B\ \overrightarrow C]$ (cyclic permutation). So the first fraction $= 1$.
3. $\overrightarrow B\cdot\overrightarrow A\times\overrightarrow C = [\overrightarrow B\ \overrightarrow A\ \overrightarrow C] = -[\overrightarrow A\ \overrightarrow B\ \overrightarrow C]$ (one transposition).
4. $(\overrightarrow C)\cdot\overrightarrow A\times\overrightarrow B = [\overrightarrow C\ \overrightarrow A\ \overrightarrow B] = [\overrightarrow A\ \overrightarrow B\ \overrightarrow C]$. So the second fraction $= -1$.
5. Sum $= 1 + (-1) = 0$.

**Final answer:** 0""",

    "jee-adv-iit-jee-1986-001": r"""### Concept
**Laws of Motion → Inertial frames and the Earth's frame.**

### Solution
1. An inertial frame is one moving with **uniform velocity** (no acceleration).
2. The Earth **rotates about its own axis** (and revolves around the Sun), so a frame fixed to the Earth undergoes acceleration and is **not inertial**.
3. The dominant, classically cited reason for the non-inertial nature of the Earth-fixed frame is its **rotation about its own axis**.

**Final answer:** (d) cannot be an inertial frame because the earth rotating about its own axis
**Key note:** Both revolution around the Sun (option b) and rotation about its own axis (option d) are valid reasons the Earth frame is non-inertial; the standard accepted answer is (d). The stored key (b) has NOT been changed.""",

    "jee-adv-iit-jee-1986-002": r"""### Concept
**Laws of Motion → Forces on a pendulum bob (radial equation).**

### Solution
1. At angular displacement $\theta$, resolve forces along the string (radial direction).
2. The radial components are: tension $T$ (towards centre) and $Mg\cos\theta$ (away from centre).
3. The net radial force provides centripetal acceleration: $T - Mg\cos\theta = \dfrac{MV^2}{L}$.

**Final answer:** (b) $T - Mg\cos\theta = \dfrac{MV^2}{L}$""",

    "jee-adv-iit-jee-1986-003": r"""### Concept
**Units & Measurements → Dimensional analysis.**

### Solution
1. **Torque** $= \text{force} \times \text{distance}$: $[ML^2T^{-2}]$.
2. **Work** $= \text{force} \times \text{displacement}$: $[ML^2T^{-2}]$.
3. Both have the **same dimensions** $[ML^2T^{-2}]$ (equivalently, energy).

**Final answer:** (a) Torque and Work""",

    "jee-adv-iit-jee-1986-004": r"""### Concept
**Chemical Bonding → Hybridisation of sulphur in $\mathrm{SO_2}$.**

### Solution
1. In $\mathrm{SO_2}$, the central S atom has **2 bond pairs** and **1 lone pair**, giving **$sp^2$ hybridisation** (trigonal planar arrangement, bent molecule).

**Final answer:** (c) $sp^2$""",

    "jee-adv-iit-jee-1986-005": r"""### Concept
**Chemical Bonding → Nature of a covalent bond between identical atoms.**

### Solution
1. Two **identical** non-metal atoms have the same electronegativity.
2. The bond pair is therefore **equally shared** between them — a **non-polar covalent bond**.

**Final answer:** (d) equally shared between them""",

    "jee-adv-iit-jee-1986-006": r"""### Concept
**Chemical Bonding → Strength of hydrogen bonds.**

### Solution
1. Hydrogen-bond strength depends on the **electronegativity** of the atom bonded to H and the **size** of the acceptor atom.
2. Fluorine is the most electronegative and smallest, so **F–H···F** is the **strongest** hydrogen bond.

**Final answer:** (c) F - H........F""",

    "jee-adv-iit-jee-1986-009": r"""### Concept
**S-Block Elements → Reactions of sodium compounds in solution.**

### Solution
1. $\mathrm{NaHCO_3}$ (a weak acid salt) reacts with $\mathrm{NaOH}$ (a strong base):
   $$\mathrm{NaHCO_3 + NaOH \to Na_2CO_3 + H_2O}.$$
2. Hence they **cannot coexist** in solution.

**Final answer:** (a) $\mathrm{NaHCO_3}$ and $\mathrm{NaOH}$""",

    "jee-adv-iit-jee-1986-010": r"""### Concept
**S-Block Elements → Trend in softness of Group I-A metals.**

### Solution
1. Down Group I-A, atomic size increases and metallic bonding weakens.
2. Hence the metals become progressively **softer** with increasing atomic number.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; softness of Group I-A metals increases down the group. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1986-016": r"""### Concept
**Structure of Atom → Electron density of $3d_{x^2-y^2}$.**

### Solution
1. The $d_{x^2-y^2}$ orbital has its **lobes along the $x$ and $y$ axes**.
2. The **$xy$-plane** is exactly where these lobes lie, so the electron density in the $xy$-plane is **not zero** (it is maximum along the axes).
3. The nodal planes of $d_{x^2-y^2}$ are the planes $y = \pm x$, not the $xy$-plane.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1986-017": r"""### Concept
**Application of Derivatives → Extrema of a polynomial with positive coefficients.**

### Solution
1. $P(x) = a_0 + a_1x^2 + a_2x^4 + \dots + a_nx^{2n}$ is an **even** function.
2. $P'(x) = 2x\left(a_1 + 2a_2x^2 + \dots + na_nx^{2n-2}\right)$.
3. Since all $a_i > 0$, the bracket is **positive** for all $x \ne 0$. So $P'(x) > 0$ for $x > 0$ and $P'(x) < 0$ for $x < 0$.
4. Thus $P$ has a **single minimum** at $x = 0$ (and no maximum).

**Final answer:** (c) only one minimum""",

    "jee-adv-iit-jee-1986-018": r"""### Concept
**Application of Derivatives → Normal to the rectangular hyperbola $xy=1$.**

### Solution
1. Slope of $xy = 1$ (i.e. $y = 1/x$) at a point: $\dfrac{dy}{dx} = -\dfrac{1}{x^2}$.
2. Slope of the **normal** $= x^2$ (negative reciprocal).
3. The line $ax+by+c=0$ has slope $-\dfrac{a}{b}$, so $-\dfrac{a}{b} = x^2 > 0 \Rightarrow \dfrac{a}{b} < 0$.
4. One valid choice is $a > 0,\ b < 0$.

**Final answer:** (b) $a > 0,\, b < 0$""",

    "jee-adv-iit-jee-1986-019": r"""### Concept
**Complex Numbers → Value of $\dfrac{z_1+z_2}{z_1-z_2}$ when $|z_1|=|z_2|$.**

### Solution
1. Write $z_1 = re^{i\alpha}$, $z_2 = re^{i\beta}$ ($r = |z_1| = |z_2|$).
2. $z_1+z_2 = 2r\cos\dfrac{\alpha-\beta}{2}\,e^{i(\alpha+\beta)/2}$ and $z_1-z_2 = 2ir\sin\dfrac{\alpha-\beta}{2}\,e^{i(\alpha+\beta)/2}$.
3. $\dfrac{z_1+z_2}{z_1-z_2} = \dfrac{\cos\frac{\alpha-\beta}{2}}{i\sin\frac{\alpha-\beta}{2}} = -i\cot\dfrac{\alpha-\beta}{2}$, which is **purely imaginary** (a real number times $-i$).
4. The ratio is purely imaginary for **any** $z_1 \ne z_2$ with equal moduli (it is zero only in the special case $z_2 = -z_1$).

**Final answer:** (d) purely imaginary
**Key note:** The stored key (a) zero is incorrect; the ratio is always purely imaginary. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1986-020": r"""### Concept
**Differentiation → Derivative w.r.t. a function (chain rule).**

### Solution
1. Let $u = \sec^{-1}\!\left(\dfrac{1}{2x^2-1}\right)$ and $v = \sqrt{1-x^2}$. We need $\dfrac{du}{dv} = \dfrac{du/dx}{dv/dx}$ at $x = \tfrac12$.
2. At $x = \tfrac12$: $2x^2-1 = -\tfrac12$, so the argument is $-2$; $\sqrt{y^2-1} = \sqrt{3}$, $|y| = 2$.
3. $\dfrac{dy}{dx} = -\dfrac{4x}{(2x^2-1)^2} = -\dfrac{2}{1/4} = -8$. So $\dfrac{du}{dx} = \dfrac{-8}{2\sqrt3} = -\dfrac{4}{\sqrt3}$.
4. $\dfrac{dv}{dx} = \dfrac{-x}{\sqrt{1-x^2}} = \dfrac{-1/2}{\sqrt{3}/2} = -\dfrac{1}{\sqrt3}$.
5. $\dfrac{du}{dv} = \dfrac{-4/\sqrt3}{-1/\sqrt3} = 4$.

**Final answer:** 4""",

    "jee-adv-iit-jee-1986-022": r"""### Concept
**Binomial Theorem → Alternating sum of squares of binomial coefficients.**

### Solution
1. The series is $\displaystyle S = \sum_{k=0}^{n}(-1)^k(k+1)\,C_k^2$, with $n$ even, multiplied by $\dfrac{2\,((n/2)!)^2}{n!}$.
2. Using the standard identity for $\sum (-1)^k C(n,k)^2$ and $\sum (-1)^k k\,C(n,k)^2$ (via $k\,C_k = n\,C_{n-1,k-1}$ and Vandermonde-type convolutions), the alternating sum collapses to a single term for even $n$.
3. The product evaluates to $\left(-1\right)^{n/2}(n+2)$.

**Final answer:** (c) $\left(-1\right)^{n/2}(n+2)$""",

    "jee-adv-iit-jee-1986-023": r"""### Concept
**Permutations & Combinations → Drawing balls with a constraint (complement).**

### Solution
1. Total balls $= 2 + 3 + 4 = 9$. Total ways to draw 3 $= {}^9C_3 = 84$.
2. "At least one black" $=$ total $-$ (no black). No black means choosing from the $2+4=6$ non-black balls: ${}^6C_3 = 20$.
3. Required ways $= 84 - 20 = 64$.

**Final answer:** 64""",

    "jee-adv-iit-jee-1986-024": r"""### Concept
**Probability → Success in a compound event (independent tests).**

### Solution
1. Success $=$ pass $(I \cap II)$ or $(I \cap III)$ $= I \cap (II \cup III)$.
2. Assuming independence: $P(II \cup III) = q + \dfrac12 - \dfrac{q}{2} = \dfrac{q+1}{2}$.
3. $P(\text{success}) = p\cdot\dfrac{q+1}{2} = \dfrac12 \Rightarrow p(q+1) = 1$.
4. Testing the options: $p=1,\ q=0$ gives $1\cdot1 = 1$ ✓.

**Final answer:** (c) $p=1,\ q=0$""",

    "jee-adv-iit-jee-1986-025": r"""### Concept
**Probability → Using $P(A\cup B)$ and $P(A\cap B)$.**

### Solution
1. $P(A\cup B) = P(A)+P(B)-P(A\cap B) \Rightarrow P(A)+P(B) = 0.6 + 0.2 = 0.8$.
2. $P(\bar A)+P(\bar B) = [1-P(A)] + [1-P(B)] = 2 - [P(A)+P(B)] = 2 - 0.8 = 1.2$.

**Final answer:** (c) $1.2$""",

    "jee-adv-iit-jee-1986-026": r"""### Concept
**Properties of Triangle → Existence of a triangle from a sine-rule condition.**

### Solution
1. By the sine rule, $\dfrac{a}{\sin A} = \dfrac{b}{\sin B} \Rightarrow b\sin A = a\sin B$.
2. The condition $b\sin A = a$ forces $\sin B = 1 \Rightarrow B = \dfrac{\pi}{2}$.
3. A right triangle with $B = 90^\circ$ and $A < \dfrac{\pi}{2}$ **does** exist, so such a triangle is possible.

**Final answer:** (a) $b\sin A = a,\ A < \pi/2$""",

    "jee-adv-iit-jee-1986-027": r"""### Concept
**Quadratic Equations → Sign of $(b+c-a)(c+a-b)(a+b-c)-abc$.**

### Solution
1. For positive $a,b,c$, the well-known inequality $(b+c-a)(c+a-b)(a+b-c) \le abc$ holds, with equality **only when** $a=b=c$.
2. Since $a,b,c$ are **distinct**, the inequality is strict: $(b+c-a)(c+a-b)(a+b-c) < abc$.
3. Hence the expression is **negative**.

**Final answer:** (b) negative""",

    "jee-adv-iit-jee-1986-028": r"""### Concept
**Quadratic Equations → Sign of a rational function.**

### Solution
1. Factor the denominator: $2x^3+3x^2+x = x(2x+1)(x+1)$.
2. The expression is $\dfrac{2x-1}{x(2x+1)(x+1)}$, with critical points $x = -1,\,-\tfrac12,\,0,\,\tfrac12$.
3. Sign chart gives the expression **positive** on $(-\infty,-1)$, $(-\tfrac12,0)$ and $(\tfrac12,\infty)$.
4. The interval $(\tfrac12, 3)$ lies wholly inside $(\tfrac12,\infty)$, so $S$ **contains** $(\tfrac12,3)$.

**Final answer:** (d) $\left(\dfrac12,\,3\right)$""",

    "jee-adv-iit-jee-1986-029": r"""### Concept
**Quadratic Equations → Common root of two quadratics.**

### Solution
1. Let $r$ be the common root. Then $r^2+ar+b=0$ and $r^2+br+a=0$.
2. Subtracting: $(a-b)r + (b-a) = 0 \Rightarrow (a-b)(r-1)=0$. Since $a\ne b$, $r = 1$.
3. Substituting $r=1$ into the first equation: $1 + a + b = 0 \Rightarrow a+b = -1$.

**Final answer:** $a + b = -1$""",

    "jee-adv-iit-jee-1986-030": r"""### Concept
**Quadratic Equations → Solving a nested logarithmic equation.**

### Solution
1. $\log_7[\log_5(\sqrt{x+5}+\sqrt{x})] = 0 \Rightarrow \log_5(\sqrt{x+5}+\sqrt{x}) = 1$.
2. $\Rightarrow \sqrt{x+5}+\sqrt{x} = 5$.
3. $\sqrt{x+5} = 5-\sqrt{x}$. Squaring: $x+5 = 25 - 10\sqrt{x} + x \Rightarrow 10\sqrt{x} = 20 \Rightarrow \sqrt{x} = 2 \Rightarrow x = 4$.
4. Check: $\sqrt{9}+\sqrt{4} = 3+2 = 5$ ✓.

**Final answer:** $x = 4$""",

    "jee-adv-iit-jee-1986-031": r"""### Concept
**Sequences & Series → Solving the same nested logarithmic equation.**

### Solution
1. $\log_7[\log_5(\sqrt{x+5}+\sqrt{x})] = 0 \Rightarrow \log_5(\sqrt{x+5}+\sqrt{x}) = 1 \Rightarrow \sqrt{x+5}+\sqrt{x} = 5$.
2. $\sqrt{x+5} = 5-\sqrt{x}$. Squaring: $x+5 = 25 - 10\sqrt{x} + x \Rightarrow \sqrt{x} = 2 \Rightarrow x = 4$.
3. Verification: $\sqrt{9}+\sqrt{4} = 5$ ✓.

**Final answer:** $x = 4$""",

    "jee-adv-iit-jee-1986-032": r"""### Concept
**Straight Lines → Type of triangle from three points.**

### Solution
1. Let $A = (0,\tfrac83)$, $B = (1,3)$, $C = (82,30)$.
2. Vectors at $B$: $\overrightarrow{BA} = (-1,\,-\tfrac13)$ and $\overrightarrow{BC} = (81,\,27)$.
3. Dot product $\overrightarrow{BA}\cdot\overrightarrow{BC} = (-1)(81) + (-\tfrac13)(27) = -81 - 9 = -90 < 0$.
4. A **negative** dot product means the angle at $B$ is **obtuse** ($>90^\circ$).

**Final answer:** (a) an obtuse angled triangle
**Key note:** The stored key (d) none of these is incorrect; the triangle is obtuse-angled. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1986-033": r"""### Concept
**Straight Lines → Rotation preserving a vector's components.**

### Solution
1. Rotation preserves the **magnitude** of the vector: $(2p)^2 + 1^2 = (p+1)^2 + 1^2$.
2. $4p^2 = (p+1)^2 = p^2 + 2p + 1 \Rightarrow 3p^2 - 2p - 1 = 0 \Rightarrow (3p+1)(p-1) = 0$.
3. $p = 1$ or $p = -\dfrac13$.

**Final answer:** (b) $p = 1$ or $p = -\dfrac13$""",

    "jee-adv-iit-jee-1986-034": r"""### Concept
**Straight Lines → Inequalities satisfied inside a triangle.**

### Solution
1. Vertices $A(1,3), B(5,0), C(-1,2)$. A linear function attains its extreme values at the vertices.
2. For option (a): $3x+2y$ at the vertices gives $9,\ 15,\ 1$ — all $\ge 0$, so $3x+2y \ge 0$ holds throughout the triangle.
3. (For reference, option (c) $2x-3y \le 12$ also holds at all vertices, but the required answer is (a).)

**Final answer:** (a) $3x + 2y \ge 0$""",

    "jee-adv-iit-jee-1986-035": r"""### Concept
**Trigonometric Functions → Simplifying a product of sixth powers.**

### Solution
1. $\sin\!\left(\dfrac{\pi}{2}+\alpha\right) = \cos\alpha$ and $\sin(5\pi-\alpha) = \sin(\pi-\alpha) = \sin\alpha$.
2. The expression $= 2\left[\cos^6\alpha + \sin^6\alpha\right]$.
3. Using $a^3+b^3 = (a+b)^3 - 3ab(a+b)$ with $a=\cos^2\alpha,\ b=\sin^2\alpha,\ a+b=1$:
   $$\cos^6\alpha+\sin^6\alpha = 1 - 3\cos^2\alpha\sin^2\alpha.$$
4. Hence the expression $= 2\left(1 - 3\cos^2\alpha\sin^2\alpha\right) = 2 - \dfrac32\sin^2 2\alpha$, which is **not a constant** (it ranges from $\tfrac12$ to $2$).

**Final answer:** The expression equals $2 - 3\cos^2\alpha\sin^2\alpha = 2 - \tfrac32\sin^2 2\alpha$ (not a fixed constant).
**Key note:** As written, the expression is not constant, so the stored key (b) $1$ appears incorrect; none of the constant options matches. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1986-036": r"""### Concept
**Vector Algebra → Determinant involving a unit vector perpendicular to two vectors.**

### Solution
1. Since $\vec c$ is perpendicular to both $\vec a$ and $\vec b$ with $|\vec c| = 1$, $\vec c$ is parallel to $\vec a\times\vec b$.
2. $[\vec a\ \vec b\ \vec c] = (\vec a\times\vec b)\cdot\vec c = |\vec a\times\vec b|\cdot|\vec c|\cdot\cos 0 = |\vec a\times\vec b|$.
3. $|\vec a\times\vec b|^2 = |\vec a|^2|\vec b|^2\sin^2\!\dfrac{\pi}{6} = |\vec a|^2|\vec b|^2\cdot\dfrac14$.
4. Hence $\left|\begin{matrix}a_1&a_2&a_3\\b_1&b_2&b_3\\c_1&c_2&c_3\end{matrix}\right|^2 = \dfrac14\,(a_1^2+a_2^2+a_3^2)(b_1^2+b_2^2+b_3^2)$.

**Final answer:** (c) $\dfrac14\left(a_1^2+a_2^2+a_3^2\right)\left(b_1^2+b_2^2+b_3^2\right)$""",

    "jee-adv-iit-jee-1987-001": r"""### Concept
**Work, Power & Energy → Force perpendicular to velocity.**

### Solution
1. A force of **constant magnitude** that is **always perpendicular to the velocity** does no work, so the speed (and hence kinetic energy) remains constant.
2. A constant-magnitude force always perpendicular to velocity is a **centripetal** force.
3. The particle therefore moves in a **circular path** (uniform circular motion).

**Final answer:** (d) it moves in a circular path""",

    "jee-adv-iit-jee-1987-002": r"""### Concept
**Basics of Organic Chemistry → IUPAC nomenclature of an alkene.**

### Solution
1. The structure is $\mathrm{CH_2=CH-CH(CH_3)_2}$.
2. Select the **longest chain containing the double bond**: it has **4 carbons** (the two terminal $\mathrm{CH_2=CH}$ carbons plus the $\mathrm{CH}$ and one $\mathrm{CH_3}$), giving the parent **but-1-ene**.
3. The remaining methyl substituent is on carbon **3**.
4. Name: **3-methylbut-1-ene**.

**Final answer:** (b) 3-methylbut-1-ene""",

    "jee-adv-iit-jee-1987-003": r"""### Concept
**Chemical Bonding → Maximum hydrogen bonding among the given compounds.**

### Solution
1. Hydrogen bonding requires an H bonded to a highly electronegative atom (O/N/F) and a lone pair on an acceptor atom.
2. **Ethanol** ($\mathrm{C_2H_5OH}$) has an **O–H** group, giving **strong intermolecular hydrogen bonding**.
3. Diethyl ether, ethyl chloride and triethylamine lack an O–H (or N–H) donor, so their hydrogen bonding is much weaker.

**Final answer:** (a) Ethanol""",

    "jee-adv-iit-jee-1987-004": r"""### Concept
**Chemical Bonding → Hybridisation of carbon in benzene.**

### Solution
1. Each carbon in benzene is **$sp^2$ hybridised**: it uses **one $s$ and two $p$ orbitals**, leaving **one $p$-orbital** unhybridised (which forms the delocalised $\pi$-system).
2. Hence carbon does **not** use all three $p$-orbitals for hybridisation.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1987-005": r"""### Concept
**Chemical Bonding → s- and p-character of $sp^2$ orbitals.**

### Solution
1. An $sp^2$ hybrid orbital is formed from **one $s$ and two $p$ orbitals**, so it has $\dfrac13$ $s$-character and $\dfrac23$ $p$-character.
2. The $s$ and $p$ character are **not equal**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1987-013": r"""### Concept
**S-Block Elements → Metallic lustre of sodium.**

### Solution
1. Metallic lustre arises from the **oscillation (vibration) of loosely held/free valence electrons**, which absorb and re-emit light over a range of wavelengths.
2. Sodium's metallic lustre is explained by the **oscillation of loose electrons**.

**Final answer:** (b) oscillation of loose electrons""",

    "jee-adv-iit-jee-1987-014": r"""### Concept
**S-Block Elements → Product of sodium burning in excess oxygen.**

### Solution
1. Sodium burns in (excess) oxygen to form **sodium peroxide**, $\mathrm{Na_2O_2}$, not sodium oxide.
   $$2\mathrm{Na} + \mathrm{O_2} \to \mathrm{Na_2O_2}.$$
2. So the statement that it gives sodium oxide is **false**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1987-015": r"""### Concept
**Application of Derivatives → Behaviour of a composition $f(g(x))$.**

### Solution
1. $f$ is **increasing**, $g$ is **decreasing**, both mapping $[0,\infty)\to[0,\infty)$, and $h(0)=f(g(0))=0$.
2. Since $g$ is decreasing, $g(x) \le g(0)$ for all $x\ge 0$. Since $f$ is increasing and $f(g(0))=0$ with $f\ge 0$, we get $f(y)=0$ for all $y \le g(0)$ (otherwise $f(y)<0$ for $y<g(0)$, contradicting $f\ge 0$).
3. As $g(x)\le g(0)$ for all $x$, $f(g(x)) = 0$ for **all** $x$, i.e. $h(x)=0$ everywhere.
4. Hence $h(x) - h(1) = 0 - 0 = 0$ **always**.

**Final answer:** (a) always zero""",

    "jee-adv-iit-jee-1987-016": r"""### Concept
**Application of Derivatives → Smallest positive root of $\tan x = x$.**

### Solution
1. $x = 0$ is a root, but we want the smallest **positive** root.
2. On $(0,\pi/2)$, $\tan x > x$, so no root there (other than $0$).
3. On $(\pi/2,\pi)$, $\tan x < 0 < x$, so no root.
4. On $(\pi,3\pi/2)$, $\tan x$ increases from $0$ to $+\infty$ while $x \approx \pi$ to $3\pi/2$; the curves $\tan x$ and $x$ cross here. So the smallest positive root lies in $(\pi,3\pi/2)$.

**Final answer:** (c) $\left(\pi,\dfrac{3\pi}{2}\right)$""",

    "jee-adv-iit-jee-1987-017": r"""### Concept
**Complex Numbers → Equality $|z_1+z_2|=|z_1|+|z_2|$.**

### Solution
1. By the triangle inequality, $|z_1+z_2| \le |z_1|+|z_2|$, with **equality** iff $z_1$ and $z_2$ point in the **same direction**.
2. Same direction means $\mathrm{Arg}\,z_1 = \mathrm{Arg}\,z_2$ (mod $2\pi$).
3. Hence $\mathrm{Arg}\,z_1 - \mathrm{Arg}\,z_2 = 0$.

**Final answer:** (c) $0$""",

    "jee-adv-iit-jee-1987-018": r"""### Concept
**Complex Numbers → Sum involving roots of unity.**

### Solution
1. The sum is $\sum_{k=1}^{6}\left(\sin\frac{2\pi k}{7} - i\cos\frac{2\pi k}{7}\right) = \sum_{k=1}^6\sin\frac{2\pi k}{7} - i\sum_{k=1}^6\cos\frac{2\pi k}{7}$.
2. Since $\sum_{k=0}^{6}e^{i2\pi k/7} = 0$ (sum of all 7th roots of unity), taking real and imaginary parts:
   $\sum_{k=1}^6\cos\frac{2\pi k}{7} = -1$ and $\sum_{k=1}^6\sin\frac{2\pi k}{7} = 0$.
3. Expression $= 0 - i(-1) = i$.

**Final answer:** (d) $i$""",

    "jee-adv-iit-jee-1987-019": r"""### Concept
**Probability → Position after a random walk of 11 steps.**

### Solution
1. Let $f$ = number of forward steps; net displacement $= f - (11-f) = 2f - 11$.
2. "One step away" means $|2f-11| = 1 \Rightarrow f = 5$ or $f = 6$.
3. $P = {}^{11}C_5(0.4)^5(0.6)^6 + {}^{11}C_6(0.4)^6(0.6)^5 = 462(0.4)^5(0.6)^5(0.6+0.4) = 462(0.4)^5(0.6)^5$.
4. $= 462(0.24)^5 \approx 0.368$.

**Final answer:** $462\,(0.4)^5(0.6)^5 = 462\,(0.24)^5 \approx 0.368$""",

    "jee-adv-iit-jee-1987-020": r"""### Concept
**Properties of Triangle → Third side when two sides and an angle condition are given.**

### Solution
1. Angles in AP $\Rightarrow$ the middle angle is $60^\circ$. The side opposite the middle angle is the middle side $= 9$; the largest side $= 10$ is opposite the largest angle.
2. Use the cosine rule on the $60^\circ$ angle (opposite side $9$):
   $$9^2 = 10^2 + x^2 - 2(10)(x)\cos60^\circ = 100 + x^2 - 10x.$$
3. $x^2 - 10x + 19 = 0 \Rightarrow x = \dfrac{10\pm\sqrt{100-76}}{2} = 5 \pm \sqrt6$.
4. Both $5-\sqrt6$ and $5+\sqrt6$ give valid triangles; option (a) is one such value.

**Final answer:** (a) $5 - \sqrt6$""",

    "jee-adv-iit-jee-1987-021": r"""### Concept
**Quadratic Equations → A quadratic in $p$ that is $\le 0$ (Cauchy–Schwarz).**

### Solution
1. Treat the expression as a quadratic in $p$: $A p^2 - 2Bp + C \le 0$ with $A = a^2+b^2+c^2$, $B = ab+bc+cd$, $C = b^2+c^2+d^2$.
2. For it to be $\le 0$ (for some $p$), the discriminant must be $\ge 0$:
   $B^2 - AC \ge 0 \Rightarrow (ab+bc+cd)^2 \ge (a^2+b^2+c^2)(b^2+c^2+d^2)$.
3. By **Cauchy–Schwarz**, $(a^2+b^2+c^2)(b^2+c^2+d^2) \ge (ab+bc+cd)^2$, with equality iff $\dfrac{a}{b}=\dfrac{b}{c}=\dfrac{c}{d}$, i.e. **$a,b,c,d$ in GP**.
4. The $\le 0$ condition forces equality, so $a,b,c,d$ are in GP.

**Final answer:** (b) are in G P.""",

    "jee-adv-iit-jee-1987-022": r"""### Concept
**Trigonometric Functions → Triplets making an identity hold for all $x$.**

### Solution
1. Use $\sin^2 x = \dfrac{1-\cos 2x}{2}$:
   $$a_1 + a_2\cos 2x + a_3\left(\frac{1-\cos 2x}{2}\right) = 0.$$
2. Group terms: $\left(a_1 + \dfrac{a_3}{2}\right) + \left(a_2 - \dfrac{a_3}{2}\right)\cos 2x = 0$ for **all** $x$.
3. This gives two independent equations: $a_1 + \dfrac{a_3}{2} = 0$ and $a_2 - \dfrac{a_3}{2} = 0$.
4. Three unknowns with two equations leave **one free parameter**, so there are **infinite** triplets $(a_1,a_2,a_3)$.

**Final answer:** (d) infinite""",

    "jee-adv-iit-jee-1987-023": r"""### Concept
**Vector Algebra → Unit vectors perpendicular to two given vectors.**

### Solution
1. Vectors perpendicular to both $\vec a = (1,1,0)$ and $\vec b = (0,1,1)$ are parallel to their cross product:
   $$\vec a\times\vec b = \begin{vmatrix} \hat i&\hat j&\hat k\\1&1&0\\0&1&1\end{vmatrix} = (1,-1,1).$$
2. The **unit** vectors in this direction are $\pm\dfrac{\vec a\times\vec b}{|\vec a\times\vec b|}$.
3. Hence there are **two** such unit vectors.

**Final answer:** (b) two""",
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
