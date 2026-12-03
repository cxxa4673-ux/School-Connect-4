#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 3: 50 questions, 1983-1985). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b3.py [--dry]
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
    "jee-adv-iit-jee-1983-024": r"""### Concept
**Definite Integration → Symmetry of the integrand.**

### Solution
1. Let $I = \int_0^{\pi/2} \dfrac{\sqrt{\cot x}}{\sqrt{\cot x}+\sqrt{\tan x}}\,dx$.
2. Substitute $x \to \dfrac{\pi}{2} - x$: $\cot x \leftrightarrow \tan x$, giving
   $$I = \int_0^{\pi/2} \dfrac{\sqrt{\tan x}}{\sqrt{\tan x}+\sqrt{\cot x}}\,dx.$$
3. Adding the two expressions: $2I = \int_0^{\pi/2} 1\,dx = \dfrac{\pi}{2}$, so $I = \dfrac{\pi}{4}$.

**Final answer:** (a) $\pi/4$""",

    "jee-adv-iit-jee-1983-026": r"""### Concept
**Inverse Trigonometric Functions → $\tan(A+B)$.**

### Solution
1. $\cos^{-1}(4/5)$: take a right triangle with adjacent $4$, hypotenuse $5$, opposite $3$; so $\tan[\cos^{-1}(4/5)] = 3/4$.
2. $\tan^{-1}(2/3)$: $\tan = 2/3$.
3. $\tan(A+B) = \dfrac{\frac34 + \frac23}{1 - \frac34\cdot\frac23} = \dfrac{\frac{17}{12}}{1 - \frac{6}{12}} = \dfrac{17/12}{6/12} = \dfrac{17}{6}$.
4. $17/6$ is not among the options.

**Final answer:** (d) none (value is $17/6$)""",

    "jee-adv-iit-jee-1983-027": r"""### Concept
**Binomial Theorem → Equal coefficients in $(1+x)^{2n}$.**

### Solution
1. The $(k+1)$th term of $(1+x)^{2n}$ has coefficient ${}^{2n}C_k$.
2. $(3r)$th term $\Rightarrow k = 3r-1$; $(r+2)$th term $\Rightarrow k = r+1$.
3. ${}^{2n}C_{3r-1} = {}^{2n}C_{r+1}$. Either $3r-1 = r+1 \Rightarrow r=1$ (rejected, $r>1$), or $(3r-1)+(r+1) = 2n \Rightarrow 4r = 2n \Rightarrow n = 2r$.

**Final answer:** (a) $n = 2r$""",

    "jee-adv-iit-jee-1983-028": r"""### Concept
**Binomial Theorem → Coefficient of $x^4$ in a binomial.**

### Solution
1. General term of $\left(\dfrac{x}{2} - \dfrac{3}{x^2}\right)^{10}$: ${}^{10}C_r\left(\dfrac{x}{2}\right)^{10-r}\left(-\dfrac{3}{x^2}\right)^r = {}^{10}C_r\dfrac{(-3)^r}{2^{10-r}}\,x^{10-3r}$.
2. For $x^4$: $10 - 3r = 4 \Rightarrow r = 2$.
3. Coefficient $= {}^{10}C_2 \cdot \dfrac{(-3)^2}{2^{8}} = 45 \times \dfrac{9}{256} = \dfrac{405}{256}$.

**Final answer:** (a) $\dfrac{405}{256}$""",

    "jee-adv-iit-jee-1983-029": r"""### Concept
**Probability → Largest value among replacement draws.**

### Solution
1. With replacement from 15 coupons, $P(\text{all 7 numbers} \le 9) = \left(\dfrac{9}{15}\right)^7$.
2. $P(\text{all 7 numbers} \le 8) = \left(\dfrac{8}{15}\right)^7$.
3. $P(\text{largest exactly } 9) = \left(\dfrac{9}{15}\right)^7 - \left(\dfrac{8}{15}\right)^7 = \dfrac{9^7 - 8^7}{15^7}$.

**Final answer:** The correct value is $\dfrac{9^7-8^7}{15^7}$, i.e. option (d) none of these.
**Key note:** The stored key (c) $(3/5)^7 = (9/15)^7$ gives $P(\text{largest} \le 9)$, not $P(\text{largest} = 9)$. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1983-030": r"""### Concept
**Probability → No two S's together in "Assassin".**

### Solution
1. "Assassin" has 8 letters: A(2), S(4), I(1), N(1). Total arrangements $= \dfrac{8!}{2!\,4!} = 840$.
2. Arrange the non-S letters A,A,I,N: $\dfrac{4!}{2!} = 12$ ways. These create 5 gaps; place the 4 S's in 4 of the 5 gaps: ${}^5C_4 = 5$.
3. Favorable $= 12 \times 5 = 60$. Probability $= \dfrac{60}{840} = \dfrac{1}{14} \ne \dfrac{1}{35}$.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1983-031": r"""### Concept
**Properties of Triangle → Angle of depression.**

### Solution
1. Distance $d = \dfrac{\text{height}}{\tan 15^\circ} = \dfrac{60}{\tan 15^\circ}$.
2. $\tan 15^\circ = 2 - \sqrt3$, so $d = \dfrac{60}{2-\sqrt3} = 60(2+\sqrt3)$.
3. Note $\dfrac{\sqrt3+1}{\sqrt3-1} = \dfrac{(\sqrt3+1)^2}{2} = \dfrac{4+2\sqrt3}{2} = 2+\sqrt3$. Hence $d = 60\cdot\dfrac{\sqrt3+1}{\sqrt3-1}$.

**Final answer:** (b) $\left(\dfrac{\sqrt3+1}{\sqrt3-1}\right)60$ metres""",

    "jee-adv-iit-jee-1983-032": r"""### Concept
**Quadratic Equations → Nature of roots.**

### Solution
1. $2x^2+3x+1=0$: discriminant $= 9 - 8 = 1$, a perfect square.
2. Roots $= \dfrac{-3\pm1}{4} = -\dfrac12,\ -1$ — both **rational**.
3. Hence the equation does **not** have an irrational root.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1983-033": r"""### Concept
**Number System → Recurring decimal to fraction.**

### Solution
1. $2.\overline{357} = 2 + 0.\overline{357} = 2 + \dfrac{357}{999}$.
2. $= \dfrac{2\times 999 + 357}{999} = \dfrac{1998 + 357}{999} = \dfrac{2355}{999}$.

**Final answer:** (c) $\dfrac{2355}{999}$""",

    "jee-adv-iit-jee-1983-034": r"""### Concept
**Straight Lines → Type of triangle from three lines.**

### Solution
1. Vertices: $x+y=0$ & $3x+y-4=0 \Rightarrow (2,-2)$; $x+y=0$ & $x+3y-4=0 \Rightarrow (-2,2)$; $3x+y-4=0$ & $x+3y-4=0 \Rightarrow (1,1)$.
2. Side lengths: $(2,-2)$ to $(-2,2)$: $\sqrt{32} = 4\sqrt2$; $(2,-2)$ to $(1,1)$: $\sqrt{10}$; $(-2,2)$ to $(1,1)$: $\sqrt{10}$.
3. Two sides are equal ($\sqrt{10}$), so the triangle is **isosceles**.

**Final answer:** (a) isosceles""",

    "jee-adv-iit-jee-1983-035": r"""### Concept
**Straight Lines → Checking if a line passes through an intersection.**

### Solution
1. Solve $x+2y-10=0$ and $2x+y+5=0$: from the first $x = 10-2y$; substituting, $2(10-2y)+y+5=0 \Rightarrow -3y = -25 \Rightarrow y = 25/3$, $x = -20/3$.
2. Intersection point $= \left(-\dfrac{20}{3},\ \dfrac{25}{3}\right)$.
3. Check $5x+4y = 5\left(-\dfrac{20}{3}\right) + 4\left(\dfrac{25}{3}\right) = \dfrac{-100+100}{3} = 0$. The line **does** pass through the intersection.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the line passes through the intersection point. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1983-036": r"""### Concept
**Trigonometric Functions → Simplifying $\tan A = \dfrac{1-\cos B}{\sin B}$.**

### Solution
1. $\dfrac{1-\cos B}{\sin B} = \dfrac{2\sin^2(B/2)}{2\sin(B/2)\cos(B/2)} = \tan\dfrac{B}{2}$.
2. So $\tan A = \tan(B/2) \Rightarrow A = \dfrac{B}{2} + n\pi$.
3. Then $2A = B + 2n\pi$, giving $\tan 2A = \tan B$.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; $\tan 2A = \tan B$ is true. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1983-037": r"""### Concept
**Vector Algebra → Coplanarity from a common perpendicular.**

### Solution
1. $\vec X\cdot\vec A = \vec X\cdot\vec B = \vec X\cdot\vec C = 0$ means $\vec A, \vec B, \vec C$ are each perpendicular to the **same** non-zero vector $\vec X$.
2. Hence $\vec A, \vec B, \vec C$ all lie in the plane perpendicular to $\vec X$ — they are **coplanar**.
3. For coplanar vectors, the scalar triple product $[\vec A\ \vec B\ \vec C] = 0$.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the vectors are coplanar so the triple product is zero. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1984-001": r"""### Concept
**Laws of Motion → Static friction in an accelerating truck.**

### Solution
1. Max static friction $= \mu mg = 0.6 \times 1 \times 10 = 6\ \mathrm{N}$.
2. Force needed for the block to accelerate with the truck $= ma = 1 \times 5 = 5\ \mathrm{N}$.
3. Since $5\ \mathrm{N} < 6\ \mathrm{N}$, the block does not slip; static friction adjusts to exactly balance the required force: $f = 5\ \mathrm{N}$.

**Final answer:** 5 newtons""",

    "jee-adv-iit-jee-1984-004": r"""### Concept
**Work, Power & Energy → Distance under constant power.**

### Solution
1. Constant power $P$: work done $= Pt = \dfrac12 mv^2 \Rightarrow v = \sqrt{\dfrac{2Pt}{m}}$.
2. $dx/dt = v = \sqrt{\dfrac{2P}{m}}\,t^{1/2} \Rightarrow x = \sqrt{\dfrac{2P}{m}}\cdot\dfrac{2}{3}\,t^{3/2}$.
3. Hence distance $x \propto t^{3/2}$.

**Final answer:** (c) $t^{3/2}$""",

    "jee-adv-iit-jee-1984-006": r"""### Concept
**Chemical Bonding → $sp$ hybridisation.**

### Solution
1. Hybridisation of **one $s$ and one $p$ orbital** gives **$sp$ hybridisation**, producing **two equivalent orbitals** oriented at **$180^\circ$** to each other (linear).

**Final answer:** (b) two orbitals at $180^\circ$""",

    "jee-adv-iit-jee-1984-009": r"""### Concept
**S-Block Elements → Hydration energy comparison.**

### Solution
1. Hydration energy increases with **charge** and decreases with **ionic radius** ($\propto \dfrac{\text{charge}}{\text{radius}}$).
2. $\mathrm{Mg^{2+}}$ has a higher charge ($+2$) and smaller radius than $\mathrm{Na^+}$ ($+1$, larger), so its hydration energy is **larger than that of $\mathrm{Na^+}$**.

**Final answer:** (b) $\mathrm{Na^+}$""",

    "jee-adv-iit-jee-1984-010": r"""### Concept
**Some Basic Concepts of Chemistry → Equivalents in a redox titration.**

### Solution
1. $\mathrm{MnO_4^-} \to \mathrm{Mn^{2+}}$ in acid medium: gain of **5 electrons** per $\mathrm{MnO_4^-}$.
2. $\mathrm{A^{n+}} \to \mathrm{AO_3^-}$: oxidation state of $A$ in $\mathrm{AO_3^-}$ is $+5$ (since $x + 3(-2) = -1 \Rightarrow x = +5$). So each $A$ loses $(5 - n)$ electrons.
3. Law of equivalence: $1.61\times10^{-3}\times 5 = 2.68\times10^{-3}\times(5-n)$.
4. $8.05 = 2.68(5-n) \Rightarrow 5-n = 3 \Rightarrow n = 2$.

**Final answer:** $n = 2$""",

    "jee-adv-iit-jee-1984-014": r"""### Concept
**Structure of Atom → Rutherford scattering (most $\alpha$-particles pass straight through).**

### Solution
1. In Rutherford's experiment, **most $\alpha$-particles pass straight through** the metal foil because **most of the atom is empty space** — the nucleus occupies a negligibly small volume, so a particle rarely comes close enough to the nucleus to be deflected.

**Final answer:** (c) most part of the atom is empty space
**Key note:** The stored key (a) "alpha particles are much heavier than electrons" is incorrect; the correct reason is that the atom is mostly empty space. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1984-016": r"""### Concept
**Structure of Atom → Non-integral atomic masses.**

### Solution
1. Natural elements are mixtures of **isotopes** (atoms of the same element with different masses).
2. The atomic mass is the **weighted average** of the isotopic masses, which is generally non-integral.

**Final answer:** (a) they have isotopes""",

    "jee-adv-iit-jee-1984-017": r"""### Concept
**Application of Derivatives → Minimum of $\log_a x + \log_x a$.**

### Solution
1. Let $t = \log_a x$, so $\log_x a = 1/t$ and the expression is $t + 1/t$.
2. If $a > 1$, then $x > a > 1$ gives $t > 0$, and $t + 1/t \ge 2$ (minimum $2$ as $t \to 1$, i.e. $x \to a$, not attained for $x > a$).
3. If $0 < a < 1$, then for $x > 1$, $\log_a x < 0$, and $t + 1/t \le -2$ — the expression is **not** bounded below by $2$.
4. Hence the minimum is **not always** $2$; the statement is false.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1984-018": r"""### Concept
**Circle → Locus of midpoint of a chord subtending a right angle.**

### Solution
1. For a circle $x^2+y^2=r^2$, a chord subtending a **right angle at the origin** has its midpoint at a fixed distance from the origin: the locus is $x^2 + y^2 = \dfrac{r^2}{2}$.
2. Here $r^2 = 4$, so the locus is $x^2 + y^2 = 2$.

**Final answer:** (c) $x^2 + y^2 = 2$""",

    "jee-adv-iit-jee-1984-019": r"""### Concept
**Complex Numbers → Equilateral triangle inscribed in a circle.**

### Solution
1. $|z_1| = |z_2| = |z_3|$ means $z_1, z_2, z_3$ lie on a circle centred at the origin; the origin is the **circumcentre**.
2. For an **equilateral triangle**, the circumcentre coincides with the **centroid**, so $\dfrac{z_1+z_2+z_3}{3} = 0 \Rightarrow z_1 + z_2 + z_3 = 0$.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; for an equilateral triangle inscribed in a circle centred at the origin, the sum of the vertices is zero. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1984-020": r"""### Concept
**Permutations & Combinations → Triangles from points on sides.**

### Solution
1. Total interior points $= 3 + 4 + 5 = 12$. Total triangles $= {}^{12}C_3 = 220$.
2. Subtract degenerate (collinear) selections: 3 points on $AB$: ${}^3C_3 = 1$; on $BC$: ${}^4C_3 = 4$; on $CA$: ${}^5C_3 = 10$.
3. Valid triangles $= 220 - (1+4+10) = 205$.

**Final answer:** 205""",

    "jee-adv-iit-jee-1984-021": r"""### Concept
**Probability → Negative binomial (4th white on 7th draw).**

### Solution
1. For the 4th white ball to appear on the 7th draw: exactly 3 whites in the first 6 draws (and 3 blacks), then a white on the 7th.
2. $P = {}^6C_3\left(\dfrac12\right)^3\left(\dfrac12\right)^3 \times \dfrac12 = 20 \times \left(\dfrac12\right)^7 = \dfrac{20}{128} = \dfrac{5}{32}$.

**Final answer:** (c) $5/32$""",

    "jee-adv-iit-jee-1984-022": r"""### Concept
**Probability → Same number on three dice.**

### Solution
1. Total outcomes $= 6^3 = 216$.
2. Favorable: all three show the same number — $(1,1,1), (2,2,2), \dots, (6,6,6)$: **6** outcomes.
3. $P = \dfrac{6}{216} = \dfrac{1}{36}$.

**Final answer:** (b) $1/36$""",

    "jee-adv-iit-jee-1984-023": r"""### Concept
**Probability → Exactly one of two events occurs.**

### Solution
1. Exactly one of $M, N$ occurs $= (M \cap N^c) \cup (M^c \cap N)$, with the two parts disjoint.
2. $P = P(M \cap N^c) + P(M^c \cap N) = [P(M) - P(M\cap N)] + [P(N) - P(M\cap N)] = P(M) + P(N) - 2P(M\cap N)$.

**Final answer:** (a) $P(M) + P(N) - 2P(M \cap N)$""",

    "jee-adv-iit-jee-1984-024": r"""### Concept
**Quadratic Equations → Solving a rational equation.**

### Solution
1. $x - \dfrac{2}{x-1} = 1 - \dfrac{2}{x-1}$.
2. Add $\dfrac{2}{x-1}$ to both sides: $x = 1$.
3. But $x = 1$ makes the denominator $(x-1)$ zero, so it is **not** a valid root. Hence the equation has **no root**.

**Final answer:** (a) no root""",

    "jee-adv-iit-jee-1984-025": r"""### Concept
**Quadratic Equations → Range of $ab+bc+ca$ given $a^2+b^2+c^2=1$.**

### Solution
1. $(a+b+c)^2 = a^2+b^2+c^2 + 2(ab+bc+ca) = 1 + 2(ab+bc+ca) \ge 0 \Rightarrow ab+bc+ca \ge -\dfrac12$.
2. Also $ab \le \dfrac{a^2+b^2}{2}$, etc., so $ab+bc+ca \le a^2+b^2+c^2 = 1$.
3. Hence $ab+bc+ca \in \left[-\dfrac12,\ 1\right]$.

**Final answer:** (c) $\left[-\dfrac12,\ 1\right]$""",

    "jee-adv-iit-jee-1984-026": r"""### Concept
**Quadratic Equations → When a rational function assumes all real values.**

### Solution
1. $f(x) = \dfrac{(x-a)(x-b)}{x-c}$ has a vertical asymptote at $x = c$. It assumes all real values iff the asymptote lies **strictly between** the two zeros $a$ and $b$, so that the function sweeps from $-\infty$ to $+\infty$ across the asymptote.
2. This requires $a > c > b$ (or $b > c > a$). Among the options, $a > c > b$ is present.

**Final answer:** (c) $a > c > b$""",

    "jee-adv-iit-jee-1984-027": r"""### Concept
**Quadratic Equations → Product of roots and reality condition.**

### Solution
1. $e^{2\ln k} = k^2$ (for $k > 0$). The equation is $x^2 - 3kx + (2k^2 - 1) = 0$.
2. Product of roots $= 2k^2 - 1 = 7 \Rightarrow 2k^2 = 8 \Rightarrow k^2 = 4 \Rightarrow k = 2$ (since $\ln k$ requires $k>0$).
3. Discriminant $= 9k^2 - 4(2k^2-1) = k^2 + 4 > 0$ always, so roots are real for $k = 2$.

**Final answer:** $k = 2$""",

    "jee-adv-iit-jee-1984-028": r"""### Concept
**Quadratic Equations → Real distinct roots via sign change.**

### Solution
1. Let $f(x) = (x-a)(x-c) + 2(x-b)(x-d)$ with $a<b<c<d$.
2. $f(a) = 2(a-b)(a-d) > 0$ (both factors negative); $f(b) = (b-a)(b-c) < 0$ (positive $\times$ negative). So a root lies in $(a,b)$.
3. $f(c) = 2(c-b)(c-d) < 0$; $f(d) = (d-a)(d-c) > 0$. So a root lies in $(c,d)$.
4. Hence there are **two real and distinct** roots.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the roots are real and distinct. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1984-029": r"""### Concept
**Sequences & Series → Sum of multiples (inclusion–exclusion).**

### Solution
1. Multiples of 2 up to 100: $2,4,\dots,100$ (50 terms), sum $= \dfrac{50(2+100)}{2} = 2550$.
2. Multiples of 5 up to 100: $5,10,\dots,100$ (20 terms), sum $= \dfrac{20(5+100)}{2} = 1050$.
3. Multiples of 10 (counted twice): $10,20,\dots,100$ (10 terms), sum $= \dfrac{10(10+100)}{2} = 550$.
4. Required sum $= 2550 + 1050 - 550 = 3050$.

**Final answer:** 3050""",

    "jee-adv-iit-jee-1984-030": r"""### Concept
**Trigonometric Functions → Product using symmetry.**

### Solution
1. $\cos(5\pi/8) = -\cos(3\pi/8)$ and $\cos(7\pi/8) = -\cos(\pi/8)$.
2. The product $= (1+\cos\tfrac{\pi}{8})(1-\cos\tfrac{\pi}{8})(1+\cos\tfrac{3\pi}{8})(1-\cos\tfrac{3\pi}{8}) = (1-\cos^2\tfrac{\pi}{8})(1-\cos^2\tfrac{3\pi}{8}) = \sin^2\tfrac{\pi}{8}\,\sin^2\tfrac{3\pi}{8}$.
3. $\sin\tfrac{\pi}{8}\sin\tfrac{3\pi}{8} = \sin\tfrac{\pi}{8}\cos\tfrac{\pi}{8} = \tfrac12\sin\tfrac{\pi}{4} = \tfrac{\sqrt2}{4}$.
4. Product $= \left(\tfrac{\sqrt2}{4}\right)^2 = \dfrac{2}{16} = \dfrac18$.

**Final answer:** (c) $\dfrac18$""",

    "jee-adv-iit-jee-1984-031": r"""### Concept
**Trigonometric Functions → Solving $\sin^4\theta - 2\sin^2\theta - 1 = 0$.**

### Solution
1. Let $s = \sin^2\theta \in [0,1]$. Then $s^2 - 2s - 1 = 0 \Rightarrow s = \dfrac{2 \pm \sqrt{4+4}}{2} = 1 \pm \sqrt2$.
2. $s = 1+\sqrt2 > 1$ (invalid) and $s = 1-\sqrt2 < 0$ (invalid, since $\sin^2\theta \ge 0$).
3. No valid $\theta$ exists, so the statement is false.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1984-032": r"""### Concept
**Vector Algebra → Collinearity of three points.**

### Solution
1. Points: $\vec a+\vec b,\ \vec a-\vec b,\ \vec a+k\vec b$.
2. Difference between first two $= 2\vec b$; difference between first and third $= (k-1)\vec b$.
3. Both difference vectors are parallel to $\vec b$, so the three points are **collinear for every $k$** (they all lie on the line through $\vec a$ in the direction $\vec b$).

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the points are collinear for all real $k$. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1985-001": r"""### Concept
**Motion → Effect of Earth's rotation on moving trains.**

### Solution
1. The two trains move in **opposite directions** along the equator with the same speed relative to the rails.
2. One moves **with** Earth's rotation (eastward), the other **against** it (westward). Their speeds relative to the inertial (space) frame differ, so the centrifugal effect (and hence the normal reaction / pressure on the rails) differs.
3. Hence they do **not** exert the same pressure on the rails.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1985-002": r"""### Concept
**Work, Power & Energy → Work to pull a hanging chain onto a table.**

### Solution
1. Hanging length $= L/3$, mass $= M/3$. Its centre of mass is at depth $\dfrac{L/3}{2} = \dfrac{L}{6}$ below the table edge.
2. Work required $=$ (mass lifted) $\times g \times$ (height its CM rises) $= \dfrac{M}{3}\cdot g \cdot \dfrac{L}{6} = \dfrac{MgL}{18}$.

**Final answer:** (d) $\dfrac{MgL}{18}$""",

    "jee-adv-iit-jee-1985-003": r"""### Concept
**Chemical Bonding → Unpaired electron (odd electron species).**

### Solution
1. **NO** has **11 valence electrons** (odd number), so it must have **one unpaired electron**.
2. CO and $\mathrm{CN^-}$ have 10 valence electrons (all paired); $\mathrm{O_2}$ has 16 but two unpaired electrons (in $\pi^*$ orbitals).

**Final answer:** (a) NO""",

    "jee-adv-iit-jee-1985-004": r"""### Concept
**Chemical Bonding → Polar bonds vs net dipole moment.**

### Solution
1. A molecule can have **polar bonds** yet a **zero net dipole moment** if the bond dipoles cancel by symmetry — e.g. $\mathrm{CO_2}$ (linear) and $\mathrm{CCl_4}$ (tetrahedral).
2. Hence the statement "all molecules with polar bonds have dipole moment" is **false**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1985-010": r"""### Concept
**S-Block Elements → Preparation of $\mathrm{H_2O_2}$ from a peroxide.**

### Solution
1. **Sodium peroxide** $\mathrm{Na_2O_2}$ reacts with dilute acid to give hydrogen peroxide:
   $$\mathrm{Na_2O_2 + 2HCl \to 2NaCl + H_2O_2}.$$
2. $\mathrm{PbO_2}$ and $\mathrm{MnO_2}$ are oxidising agents; $\mathrm{TiO_2}$ is inert to dilute acid.

**Final answer:** (b) $\mathrm{Na_2O_2}$""",

    "jee-adv-iit-jee-1985-011": r"""### Concept
**S-Block Elements → Glauber's salt.**

### Solution
1. **Glauber's salt** is **sodium sulphate decahydrate**, $\mathrm{Na_2SO_4\cdot 10H_2O}$.

**Final answer:** (d) $\mathrm{Na_2SO_4.10H_2O}$""",

    "jee-adv-iit-jee-1985-016": r"""### Concept
**Circle → Tangent from a point to the circumcircle.**

### Solution
1. Triangle vertices $A(1,\sqrt3), B(1,-\sqrt3), C(3,\sqrt3)$. Since $AB$ is vertical and $AC$ is horizontal, $\angle A = 90^\circ$; the circumcircle has **$BC$ as diameter**.
2. Midpoint of $BC = (2,0)$, radius $= \dfrac{|BC|}{2} = \dfrac{\sqrt{(3-1)^2+(\sqrt3+\sqrt3)^2}}{2} = \dfrac{\sqrt{16}}{2} = 2$. Circle: $(x-2)^2+y^2 = 4$.
3. Point $(5/2, 1)$: $(5/2-2)^2 + 1^2 = 1/4 + 1 = 5/4 < 4$ — the point is **inside** the circle.
4. **No tangent** can be drawn from an interior point.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the point lies inside the circle, so no tangent can be drawn. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1985-017": r"""### Concept
**Complex Numbers → Affine combination of triangle vertices.**

### Solution
1. $c = (1-r)a + rb$ and $w = (1-r)u + rv$ use the **same affine combination** (same parameter $r$) of the corresponding vertices.
2. The map $a \mapsto u,\ b \mapsto v$ sends $c \mapsto w$; this is an affine (linear + translation) map, which preserves ratios along corresponding segments.
3. Hence the two triangles are **similar**.

**Final answer:** (b) are similar""",

    "jee-adv-iit-jee-1985-018": r"""### Concept
**Complex Numbers → A rotation-type relation.**

### Solution
1. $|z_1| = |z_2| = 1$ and $\mathrm{Re}(z_1\bar z_2) = 0$ mean the vectors $(a,b)$ and $(c,d)$ are **unit and perpendicular**. So $(c,d) = \pm(-b, a)$.
2. Take $(c,d) = (-b, a)$. Then $w_1 = a + ic = a - ib$, so $|w_1|^2 = a^2 + b^2 = |z_1|^2 = 1$.
3. Hence $|w_1| = 1$ (the case $(c,d)=(b,-a)$ gives the same result).

**Final answer:** (a) $|w_1| = 1$""",

    "jee-adv-iit-jee-1985-019": r"""### Concept
**Complex Numbers → Three complex numbers in AP.**

### Solution
1. If $z_1, z_2, z_3$ are in **arithmetic progression**, then $2z_2 = z_1 + z_3$ — the three points are **collinear** (they lie on a straight line), **not** on a circle in general.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1985-020": r"""### Concept
**Definite Integration → Integral of an odd-symmetric function.**

### Solution
1. The factor $e^{\cos^2 x}$ is **symmetric** about $x = \pi/2$ (since $\cos^2(\pi - x) = \cos^2 x$).
2. $\cos^3((2n+1)x)$ is **antisymmetric** about $x = \pi/2$ (since $\cos((2n+1)(\pi-x)) = -\cos((2n+1)x)$, and the cube preserves the sign).
3. The integrand is therefore antisymmetric about $\pi/2$, so $\int_0^\pi = 0$.

**Final answer:** (c) $0$""",

    "jee-adv-iit-jee-1985-021": r"""### Concept
**Matrices & Determinants → Vandermonde-type determinant.**

### Solution
1. Split the third column: $1+a^3 = 1 + a\cdot a^2$, etc. The determinant $= \det\begin{pmatrix}a&a^2&1\\b&b^2&1\\c&c^2&1\end{pmatrix} + \det\begin{pmatrix}a&a^2&a^3\\b&b^2&b^3\\c&c^2&c^3\end{pmatrix}$.
2. The first determinant $= -\det\begin{pmatrix}1&a&a^2\\1&b&b^2\\1&c&c^2\end{pmatrix} = -V$ (the Vandermonde).
3. The second $= abc\cdot V$. So the total $= (abc - 1)V$.
4. The vectors $(1,a,a^2),(1,b,b^2),(1,c,c^2)$ are non-coplanar, so $V \ne 0$. For the determinant to be zero, $abc - 1 = 0 \Rightarrow abc = 1$.

**Final answer:** $abc = 1$""",

    "jee-adv-iit-jee-1985-022": r"""### Concept
**Permutations & Combinations → Selecting ladies and gentlemen from two groups.**

### Solution
1. Let the man contribute $m$ ladies and $(3-m)$ gentlemen; the wife contributes $(3-m)$ ladies and $m$ gentlemen ($m = 0,1,2,3$).
2. Number of ways for a given $m$: $\left[{}^4C_m\,{}^3C_{3-m}\right]\times\left[{}^3C_{3-m}\,{}^4C_m\right] = \left({}^4C_m\,{}^3C_{3-m}\right)^2$.
3. $m=0:\ (1\cdot1)^2=1$; $m=1:\ (4\cdot3)^2=144$; $m=2:\ (6\cdot3)^2=324$; $m=3:\ (4\cdot1)^2=16$.
4. Total $= 1 + 144 + 324 + 16 = 485$.

**Final answer:** 485""",

    "jee-adv-iit-jee-1985-023": r"""### Concept
**Permutations & Combinations → Divisibility of a product of consecutive integers.**

### Solution
1. The product of $r$ consecutive natural numbers $n(n+1)\cdots(n+r-1)$ equals $r! \times {}^{n+r-1}C_r$.
2. Since ${}^{n+r-1}C_r$ is an **integer** (a binomial coefficient), the product is always divisible by $r!$.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the product of any $r$ consecutive natural numbers is always divisible by $r!$. The stored `correctOptionIndex` has NOT been changed.""",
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
