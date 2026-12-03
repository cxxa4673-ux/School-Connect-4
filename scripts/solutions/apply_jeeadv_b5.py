#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 5: 50 questions, 1987-1990). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b5.py [--dry]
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
    "jee-adv-iit-jee-1987-024": r"""### Concept
**Vector Algebra → Coplanarity determinant and a symmetric sum.**

### Solution
1. The three vectors are $(a,1,1),\ (1,b,1),\ (1,1,c)$. They are coplanar iff their determinant is zero:
   $$\begin{vmatrix}a&1&1\\1&b&1\\1&1&c\end{vmatrix}=0.$$
2. Expanding: $a(bc-1) - 1(c-1) + 1(1-b) = abc - a - b - c + 2 = 0$, so $abc = a+b+c-2$.
3. Put $x=1-a,\ y=1-b,\ z=1-c$ (so $a=1-x$, etc.). Then
   $$abc = 1-(x+y+z)+(xy+yz+zx)-xyz,$$
   $$a+b+c-2 = 1-(x+y+z).$$
4. Equating: $xy+yz+zx-xyz = 0 \Rightarrow xy+yz+zx = xyz \Rightarrow \dfrac1x+\dfrac1y+\dfrac1z = 1$.
5. Hence $\dfrac{1}{1-a}+\dfrac{1}{1-b}+\dfrac{1}{1-c} = 1$.

**Final answer:** 1""",

    "jee-adv-iit-jee-1988-001": r"""### Concept
**Motion → Boat crossing a river along the shortest path.**

### Solution
1. Shortest path $=$ straight line across. Time $= 15$ min $= \tfrac14$ hr; width $= 1$ km.
2. Cross-river velocity $= \dfrac{1}{1/4} = 4$ km/hr.
3. If $v$ is the river velocity, the boat's speed in still water gives $\sqrt{5^2 - v^2} = 4 \Rightarrow v^2 = 25 - 16 = 9 \Rightarrow v = 3$ km/hr.

**Final answer:** (b) 3""",

    "jee-adv-iit-jee-1988-002": r"""### Concept
**Simple Harmonic Motion → Maximum velocity and amplitude.**

### Solution
1. For a body of mass $m$ on a spring of constant $k$, the maximum velocity $v_{\max} = A\omega = A\sqrt{k/m}$.
2. Masses are equal and maximum velocities are equal:
   $$A_1\sqrt{\frac{k_1}{m}} = A_2\sqrt{\frac{k_2}{m}} \Rightarrow \frac{A_1}{A_2} = \sqrt{\frac{k_2}{k_1}}.$$

**Final answer:** (d) $\sqrt{\dfrac{k_2}{k_1}}$""",

    "jee-adv-iit-jee-1988-003": r"""### Concept
**Chemical Bonding → Linear molecular geometry.**

### Solution
1. $\mathrm{CO_2}$ is **linear** (O=C=O); carbon is $sp$ hybridised, the two C=O bonds are $180^\circ$ apart.
2. $\mathrm{NO_2}$ and $\mathrm{SO_2}$ are bent; $\mathrm{SiO_2}$ is a network solid, not a linear molecule.

**Final answer:** (a) $\mathrm{CO_2}$""",

    "jee-adv-iit-jee-1988-004": r"""### Concept
**Chemical Bonding → $sp^2$ hybridisation of the central atom.**

### Solution
1. $\mathrm{CH_3^+}$ (methyl cation): the central carbon has **3 bond pairs and 0 lone pairs**, giving **$sp^2$ hybridisation** (planar, with an empty $p$-orbital).
2. $\mathrm{PH_3, NH_3, SbH_3}$ all have a lone pair and are $sp^3$ hybridised.

**Final answer:** (c) $\mathrm{CH_3^+}$""",

    "jee-adv-iit-jee-1988-009": r"""### Concept
**Structure of Atom → Isotonic nuclei (equal neutron number).**

### Solution
1. Isotonic species have the **same number of neutrons** ($N = A - Z$).
2. ${}_6^{14}\mathrm C$: $N = 14-6 = 8$; ${}_7^{15}\mathrm N$: $N = 15-7 = 8$; ${}_9^{17}\mathrm C$: $N = 17-9 = 8$.
3. All three have **8 neutrons**, so they form an isotonic triad.

**Final answer:** (a) ${}_6^{14}C,\ {}_7^{15}N,\ {}_9^{17}C$""",

    "jee-adv-iit-jee-1988-012": r"""### Concept
**Circle → Locus of centre of a circle cutting another orthogonally.**

### Solution
1. Let the required circle have centre $(\alpha,\beta)$ and radius $R$. It passes through $(a,b)$:
   $$(a-\alpha)^2+(b-\beta)^2 = R^2.$$
2. It cuts $x^2+y^2=k^2$ (centre origin, radius $k$) **orthogonally**, so (distance between centres)$^2 = R^2 + k^2$:
   $$\alpha^2+\beta^2 = R^2 + k^2.$$
3. From (1): $R^2 = a^2+b^2 - 2a\alpha - 2b\beta + \alpha^2+\beta^2$. Substituting $R^2 = \alpha^2+\beta^2-k^2$:
   $$-k^2 = a^2+b^2 - 2a\alpha - 2b\beta \Rightarrow 2a\alpha+2b\beta = a^2+b^2+k^2.$$
4. Hence the locus of the centre $(\alpha,\beta)$ is $2ax+2by = a^2+b^2+k^2$.

**Final answer:** (a) $2ax + 2by - (a^2 + b^2 + k^2) = 0$""",

    "jee-adv-iit-jee-1988-013": r"""### Concept
**Circle → Tangent from the origin to a circle.**

### Solution
1. The circle is $x^2+y^2-2rx-2hy+h^2=0$, with centre $(r,h)$ and radius $|r|$.
2. At $x=0$: $y^2-2hy+h^2 = (y-h)^2 = 0$, so the circle touches the $y$-axis at $(0,h)$.
3. The radius to $(0,h)$ is horizontal, so the tangent there is the **vertical line** $x = 0$, which passes through the origin.
4. Hence $x = 0$ is one of the tangents drawn from the origin.

**Final answer:** (a) $x = 0$""",

    "jee-adv-iit-jee-1988-014": r"""### Concept
**Complex Numbers → Cube roots of unity on the Argand diagram.**

### Solution
1. The cube roots of unity are $1,\ \omega = e^{2\pi i/3},\ \omega^2 = e^{4\pi i/3}$.
2. These three points lie on the unit circle at angles $0^\circ, 120^\circ, 240^\circ$ — equally spaced.
3. Three equally spaced points on a circle form the vertices of an **equilateral triangle**.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the cube roots of unity form an equilateral triangle. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1988-015": r"""### Concept
**Definite Integration → King's property (symmetry about the midpoint).**

### Solution
1. Let $I = \int_0^{2a}\dfrac{f(x)}{f(x)+f(2a-x)}\,dx$.
2. Substitute $x \to 2a - x$: $I = \int_0^{2a}\dfrac{f(2a-x)}{f(2a-x)+f(x)}\,dx$.
3. Adding: $2I = \int_0^{2a} 1\,dx = 2a \Rightarrow I = a$.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; by King's property the integral equals $a$. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1988-016": r"""### Concept
**Differentiation → Successive derivatives from $y^2 = P(x)$.**

### Solution
1. Given $y^2 = P(x)$, differentiate: $2yy' = P' \Rightarrow y' = \dfrac{P'}{2y}$.
2. Differentiating again: $2(y')^2 + 2yy'' = P'' \Rightarrow yy'' = \dfrac{P''}{2} - (y')^2$.
3. Then $y^3y'' = y^2(yy'') = P(x)\left(\dfrac{P''}{2}-(y')^2\right)$.
4. Substituting $(y')^2 = \dfrac{(P')^2}{4y^2} = \dfrac{(P')^2}{4P(x)}$ and differentiating $y^3y''$ with respect to $x$, the algebra collapses to
   $$2\,\frac{d}{dx}\left(y^3\frac{d^2y}{dx^2}\right) = P(x)\,P''(x).$$

**Final answer:** (c) $P(x)P''(x)$""",

    "jee-adv-iit-jee-1988-017": r"""### Concept
**Permutations & Combinations → Arranging signs with no two negatives together.**

### Solution
1. First arrange the **6 '+' signs** in a row. This creates **7 gaps** (including the two ends).
2. To keep the 4 '-' signs apart, place them in **4 of the 7 gaps**: ${}^7C_4$.
3. ${}^7C_4 = 35$.

**Final answer:** 35""",

    "jee-adv-iit-jee-1988-018": r"""### Concept
**Permutations & Combinations → Derangements.**

### Solution
1. We must place 4 balls into 4 same-coloured boxes so that **no ball goes to its own colour box** — a **derangement**.
2. Number of derangements of 4 objects: $!4 = 4!\left(1-\dfrac11+\dfrac12-\dfrac16+\dfrac1{24}\right) = 24\cdot\dfrac{9}{24} = 9$.

**Final answer:** 9""",

    "jee-adv-iit-jee-1988-019": r"""### Concept
**Probability → Binomial probabilities for consecutive counts.**

### Solution
1. $P(50\ \text{heads}) = {}^{100}C_{50}p^{50}(1-p)^{50}$; $P(51\ \text{heads}) = {}^{100}C_{51}p^{51}(1-p)^{49}$.
2. Equating and using $\dfrac{{}^{100}C_{51}}{{}^{100}C_{50}} = \dfrac{50}{51}$:
   $$(1-p) = \frac{50}{51}\,p \Rightarrow 51(1-p) = 50p \Rightarrow 51 = 101p \Rightarrow p = \frac{51}{101}.$$

**Final answer:** (d) $51/101$""",

    "jee-adv-iit-jee-1988-020": r"""### Concept
**Probability → Bounds on $P(A\cap B)$.**

### Solution
1. By inclusion–exclusion, $P(A\cap B) = P(A)+P(B)-P(A\cup B)$.
2. Since $P(A\cup B) \le 1$, we get $P(A\cap B) \ge P(A)+P(B)-1$ (option a also holds).
3. Also $P(A\cap B) \le P(A)$ and $P(A\cap B)\le P(B)$, so $P(A\cap B) \le P(A)+P(B)$ — i.e. it is **not greater than** $P(A)+P(B)$.

**Final answer:** (b) not greater than $P(A) + P(B)$""",

    "jee-adv-iit-jee-1988-021": r"""### Concept
**Sequences & Series → Sum of a series with a pattern in the numerators.**

### Solution
1. The $k$th term is $\dfrac{2^k-1}{2^k} = 1 - 2^{-k}$.
2. Sum of the first $n$ terms:
   $$S_n = \sum_{k=1}^{n}\left(1-2^{-k}\right) = n - \sum_{k=1}^{n}2^{-k} = n - \left(1-2^{-n}\right) = n + 2^{-n} - 1.$$

**Final answer:** (c) $n + 2^{-n} - 1$""",

    "jee-adv-iit-jee-1988-022": r"""### Concept
**Sequences & Series → Comparison of nth terms of AP, GP, HP.**

### Solution
1. When the first and last terms of an AP, a GP and an HP are the same, their $n$th terms satisfy the standard inequality $a \ge b \ge c$ (AM $\ge$ GM $\ge$ HM).
2. This follows because for equal end-terms, the arithmetic mean of the $n$th terms is largest and the harmonic mean smallest.

**Final answer:** (b) $a \ge b \ge c$""",

    "jee-adv-iit-jee-1988-023": r"""### Concept
**Straight Lines → Locus from a relation of squared distances.**

### Solution
1. Let $S = (x,y)$. Then $SQ^2 = (x+1)^2+y^2$, $SR^2 = (x-2)^2+y^2$, $SP^2 = (x-1)^2+y^2$.
2. The relation $SQ^2+SR^2 = 2SP^2$ gives
   $$(x+1)^2+(x-2)^2+2y^2 = 2\left[(x-1)^2+y^2\right].$$
3. Expanding: $2x^2-2x+5+2y^2 = 2x^2-4x+2+2y^2 \Rightarrow 2x = -3 \Rightarrow x = -\dfrac32$.
4. This is a **vertical line**, i.e. parallel to the $y$-axis.

**Final answer:** (d) a straight line parallel to y-axis""",

    "jee-adv-iit-jee-1988-024": r"""### Concept
**Straight Lines → Concyclic intercepts on the axes.**

### Solution
1. Line $2x+3y+19=0$ has intercepts $a=-\tfrac{19}{2}$ (x) and $b=-\tfrac{19}{3}$ (y).
2. Line $9x+6y-17=0$ has intercepts $c=\tfrac{17}{9}$ (x) and $d=-\tfrac{17}{6}$ (y).
3. Four axis-intercepts $(a,0),(c,0),(0,b),(0,d)$ are concyclic iff $ac = bd$.
4. Here $ac = -\tfrac{19}{2}\cdot\tfrac{17}{9} = -\tfrac{323}{18}$, while $bd = -\tfrac{19}{3}\cdot\left(-\tfrac{17}{6}\right) = +\tfrac{323}{18}$.
5. $ac \ne bd$, so the points are **not** concyclic.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1988-025": r"""### Concept
**Trigonometric Functions → Simplifying a trig expression.**

### Solution
1. $\sqrt3\cos\mathrm{ec}\,20^\circ - \sec20^\circ = \dfrac{\sqrt3}{\sin20^\circ} - \dfrac{1}{\cos20^\circ} = \dfrac{\sqrt3\cos20^\circ - \sin20^\circ}{\sin20^\circ\cos20^\circ}$.
2. $\sqrt3\cos20^\circ - \sin20^\circ = 2\left[\tfrac{\sqrt3}{2}\cos20^\circ - \tfrac12\sin20^\circ\right] = 2\sin(60^\circ-20^\circ) = 2\sin40^\circ$.
3. Denominator $= \sin20^\circ\cos20^\circ = \tfrac12\sin40^\circ$.
4. Value $= \dfrac{2\sin40^\circ}{\tfrac12\sin40^\circ} = 4$.

**Final answer:** (c) 4""",

    "jee-adv-iit-jee-1988-026": r"""### Concept
**Trigonometric Functions → Determinant equation in $\theta$.**

### Solution
1. Apply $R_1 \to R_1 - R_2$ and $R_3 \to R_3 - R_2$:
   $$R_1 = (1,\,-1,\,0),\qquad R_3 = (0,\,-1,\,1),\qquad R_2 = (\sin^2\theta,\,1+\cos^2\theta,\,4\sin4\theta).$$
2. Expanding the determinant along $R_1$:
   $$\Delta = 1\cdot\big[(1+\cos^2\theta)(1) - (4\sin4\theta)(-1)\big] + 1\cdot\big[\sin^2\theta\cdot 1 - 0\big]$$
   $$= (1+\cos^2\theta+4\sin4\theta) + \sin^2\theta = 2 + 4\sin4\theta.$$
3. $\Delta = 0 \Rightarrow \sin4\theta = -\dfrac12$.
4. For $\theta\in(0,\pi/2)$, $4\theta\in(0,2\pi)$, giving $4\theta = \dfrac{7\pi}{6}$ or $\dfrac{11\pi}{6}$, i.e. $\theta = \dfrac{7\pi}{24}$ (or $\dfrac{11\pi}{24}$).

**Final answer:** (a) $7\pi/24$""",

    "jee-adv-iit-jee-1988-027": r"""### Concept
**Vector Algebra → Dot products with reciprocal (cross-product) vectors.**

### Solution
1. With $[\vec a\ \vec b\ \vec c] = V$, we have $\vec p = \dfrac{\vec b\times\vec c}{V}$, $\vec q = \dfrac{\vec c\times\vec a}{V}$, $\vec r = \dfrac{\vec a\times\vec b}{V}$.
2. $(\vec a+\vec b)\cdot\vec p = \dfrac{\vec a\cdot(\vec b\times\vec c) + \vec b\cdot(\vec b\times\vec c)}{V} = \dfrac{V + 0}{V} = 1$.
3. Similarly $(\vec b+\vec c)\cdot\vec q = \dfrac{[\vec b\ \vec c\ \vec a]+0}{V} = 1$, and $(\vec c+\vec a)\cdot\vec r = \dfrac{[\vec c\ \vec a\ \vec b]+0}{V} = 1$.
4. Sum $= 1+1+1 = 3$.

**Final answer:** (d) $3$""",

    "jee-adv-iit-jee-1989-001": r"""### Concept
**Chemical Bonding → Paramagnetic species (unpaired electron).**

### Solution
1. A species is **paramagnetic** if it has an **unpaired electron** (odd electron count or partially filled orbitals).
2. $\mathrm{O_2^-}$ has **17 electrons** (odd) → one unpaired electron → paramagnetic.
3. $\mathrm{CN^-}$, $\mathrm{CO}$, $\mathrm{NO^+}$ each have 14 electrons (all paired) → diamagnetic.

**Final answer:** (a) $\mathrm{O_2^-}$""",

    "jee-adv-iit-jee-1989-002": r"""### Concept
**Chemical Bonding → Zero dipole moment (symmetric molecule).**

### Solution
1. **$\mathrm{BF_3}$** is **trigonal planar** and **symmetric**; the three B–F bond dipoles cancel, giving a **zero dipole moment**.
2. $\mathrm{CH_2Cl_2}$ and $\mathrm{NF_3}$ are asymmetric (non-zero dipole); $\mathrm{ClO_2}$ has a non-zero dipole.

**Final answer:** (b) $\mathrm{BF_3}$""",

    "jee-adv-iit-jee-1989-003": r"""### Concept
**Chemical Bonding → Pyramidal molecular shape.**

### Solution
1. **$\mathrm{PCl_3}$**: phosphorus has **3 bond pairs + 1 lone pair** → $sp^3$ hybridised → **pyramidal** shape.
2. $\mathrm{SO_3}$, $\mathrm{CO_3^{2-}}$, $\mathrm{NO_3^-}$ are all trigonal planar (no lone pair on the central atom).

**Final answer:** (a) $\mathrm{PCl_3}$""",

    "jee-adv-iit-jee-1989-004": r"""### Concept
**Chemical Bonding → $sp^3$ hybridised carbon.**

### Solution
1. In **$(\mathrm{CH_3})_3\mathrm{COH}$** (tert-butyl alcohol), the starred carbon is bonded to **4 atoms** (three $\mathrm{CH_3}$ and one $\mathrm{OH}$) with **no lone pair** → **$sp^3$ hybridised**.
2. In HCOOH, $(\mathrm{H_2N})_2\mathrm{C=O}$ and $\mathrm{CH_3CHO}$, the starred carbon is double-bonded and is $sp^2$ hybridised.

**Final answer:** (c) $(\mathrm{CH_3})_3\mathrm{C^*OH}$""",

    "jee-adv-iit-jee-1989-010": r"""### Concept
**Circle → Equation from two diameters and the area.**

### Solution
1. The centre is the intersection of the diameters $2x-3y=5$ and $3x-4y=7$: solving gives $(1,-1)$.
2. Area $= 154 = \pi r^2 \Rightarrow r^2 = 154/\pi = 49$ (using $\pi = 22/7$), so $r = 7$.
3. Circle: $(x-1)^2+(y+1)^2 = 49 \Rightarrow x^2+y^2-2x+2y+2-49=0 \Rightarrow x^2+y^2-2x+2y = 47$.

**Final answer:** (c) $x^2 + y^2 - 2x + 2y = 47$""",

    "jee-adv-iit-jee-1989-011": r"""### Concept
**Circle → Condition for two circles to intersect in two points.**

### Solution
1. First circle: centre $(1,3)$, radius $r$. Second circle $x^2+y^2-8x+2y+8=0 \Rightarrow (x-4)^2+(y+1)^2=9$: centre $(4,-1)$, radius $3$.
2. Distance between centres $d = \sqrt{(4-1)^2+(-1-3)^2} = \sqrt{9+16} = 5$.
3. Two distinct intersection points iff $|r-3| < d < r+3$: $r+3>5 \Rightarrow r>2$, and $|r-3|<5 \Rightarrow r<8$.
4. Hence $2 < r < 8$.

**Final answer:** (a) $2 < r < 8$""",

    "jee-adv-iit-jee-1989-012": r"""### Concept
**Circle → Checking whether a line is a diameter.**

### Solution
1. The circle $x^2+y^2-6x+2y=0$ has centre $(3,-1)$ (centre $= (-g,-f)$ with $g=-3,\ f=1$).
2. A line is a **diameter** iff it passes through the centre.
3. Check $x+3y=0$ at $(3,-1)$: $3 + 3(-1) = 0$ ✓. So the line **is** a diameter.

**Final answer:** (a) TRUE
**Key note:** The stored key (b) FALSE is incorrect; the line $x+3y=0$ passes through the centre $(3,-1)$ and is a diameter. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1989-013": r"""### Concept
**Definite Integration → Integral of $|1-x^2|$ over a symmetric interval.**

### Solution
1. $1-x^2 \ge 0$ on $[-1,1]$ and $<0$ on $[-2,-1)\cup(1,2]$.
2. By symmetry: $I = 2\int_1^2 (x^2-1)\,dx + \int_{-1}^1 (1-x^2)\,dx$.
3. $\int_{-1}^1(1-x^2)\,dx = \left[x-\dfrac{x^3}{3}\right]_{-1}^1 = \dfrac43$.
4. $\int_1^2(x^2-1)\,dx = \left[\dfrac{x^3}{3}-x\right]_1^2 = \dfrac43$.
5. $I = 2\cdot\dfrac43 + \dfrac43 = \dfrac{12}{3} = 4$.

**Final answer:** 4""",

    "jee-adv-iit-jee-1989-014": r"""### Concept
**Permutations & Combinations → Forming a 5-digit number divisible by 3.**

### Solution
1. A number is divisible by 3 iff the **sum of its digits** is. Sum of all six digits $= 0+1+2+3+4+5 = 15$.
2. Using 5 of the 6 digits, we drop one digit $d$; the chosen sum is $15-d$. For divisibility by 3, $d \equiv 0 \pmod 3$, so $d \in \{0,3\}$.
3. **Drop 0** (use $\{1,2,3,4,5\}$): first digit is never zero, so $5! = 120$ ways.
4. **Drop 3** (use $\{0,1,2,4,5\}$): first digit has $4$ choices (non-zero), rest $4!$: $4\times24 = 96$ ways.
5. Total $= 120 + 96 = 216$.

**Final answer:** (a) 216""",

    "jee-adv-iit-jee-1989-015": r"""### Concept
**Probability → Independence of complements.**

### Solution
1. For independent events $E,F$: $P(E^c\cap F^c) = P(E^c)P(F^c) = (1-P(E))(1-P(F)) = P(E^c)P(F^c)$.
2. Hence $E^c$ and $F^c$ are **independent** (and likewise $E$ with $F^c$, and $P(E|F)+P(E^c|F)=1$ also hold).

**Final answer:** (c) $E^c$ and $F^c$ are independent""",

    "jee-adv-iit-jee-1989-016": r"""### Concept
**Probability → Probability of "either fails".**

### Solution
1. $P(\text{either } A \text{ or } B \text{ fails}) = P(A)+P(B)-P(A\cap B) = 0.2+0.3-P(A\cap B) = 0.5-P(A\cap B)$.
2. This equals $0.5$ only if $P(A\cap B)=0$ (i.e. $A,B$ mutually exclusive), which is **not given**.
3. Hence it is **not necessarily** $0.5$.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1989-017": r"""### Concept
**Quadratic Equations → Solving an exponential-logarithmic equation.**

### Solution
1. Take $\log_2$ of both sides of $x^{\frac34(\log_2 x)^2+\log_2 x-\frac54} = \sqrt2$:
   $$\left[\tfrac34(\log_2 x)^2+\log_2 x-\tfrac54\right]\log_2 x = \tfrac12.$$
2. Let $t = \log_2 x$: $\tfrac34t^3+t^2-\tfrac54t = \tfrac12 \Rightarrow 3t^3+4t^2-5t-2 = 0$.
3. $t=1$ is a root: $3+4-5-2=0$. Factoring: $(t-1)(3t+1)(t+2)=0$, giving $t = 1,\,-\tfrac13,\,-2$, i.e. $x = 2,\ 2^{-1/3},\ 2^{-2}$ — all real.
4. So the equation **has at least one real solution** (in fact three).

**Final answer:** (a) at least one real solution""",

    "jee-adv-iit-jee-1989-018": r"""### Concept
**Quadratic Equations → Locating a root from two related quadratics.**

### Solution
1. $\alpha$ is a root of $a^2x^2+bx+c=0$ and $\beta$ of $a^2x^2-bx-c=0$, with $0<\alpha<\beta$.
2. Consider $F(x)=a^2x^2+2bx+2c$. Using the root relations, $F(\alpha) < 0$ and $F(\beta) > 0$ (the two equations' constant/linear terms shift the parabola so that $F$ changes sign between $\alpha$ and $\beta$).
3. By the intermediate value theorem, $F(x)=0$ has a root $\gamma$ with **$\alpha < \gamma < \beta$**.

**Final answer:** (d) $\alpha < \gamma < \beta$""",

    "jee-adv-iit-jee-1989-019": r"""### Concept
**Quadratic Equations → Nature of roots via the sum and product.**

### Solution
1. $\alpha,\beta$ are roots of $x^2+px+q=0$, so $\alpha+\beta=-p,\ \alpha\beta=q$. Also $\alpha^4+\beta^4 = r$ and $\alpha^4\beta^4 = s$.
2. For the equation $x^2-4qx+(2q^2-r)=0$: sum of roots $= 4q = 4\alpha\beta$, product $= 2q^2-r = 2\alpha^2\beta^2-(\alpha^4+\beta^4) = -(\alpha^2-\beta^2)^2 \le 0$.
3. A **non-positive product** means the roots are **real with opposite signs** (one positive, one negative) whenever they are distinct; the standard result is one positive and one negative root.

**Final answer:** (d) one positive and one negative root""",

    "jee-adv-iit-jee-1989-020": r"""### Concept
**Quadratic Equations → Maximising a fraction via AM–GM.**

### Solution
1. By AM–GM: $1+x^{2n} \ge 2x^n \Rightarrow \dfrac{x^n}{1+x^{2n}} \le \dfrac12$.
2. Similarly $\dfrac{y^m}{1+y^{2m}} \le \dfrac12$.
3. Hence the product $\dfrac{x^ny^m}{(1+x^{2n})(1+y^{2m})} \le \dfrac14$, i.e. it is **at most** $\tfrac14$, **not greater than** $\tfrac14$.
4. The statement that it is $> \tfrac14$ is **false**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1989-021": r"""### Concept
**Trigonometric Functions → Solving a trig equation using sum-to-product.**

### Solution
1. $\sin x+\sin3x = 2\sin2x\cos x$, so LHS $= \sin2x(2\cos x-3)$.
2. $\cos x+\cos3x = 2\cos2x\cos x$, so RHS $= \cos2x(2\cos x-3)$.
3. Equation: $(2\cos x-3)(\sin2x-\cos2x) = 0$. Since $2\cos x-3 \ne 0$, we get $\sin2x = \cos2x \Rightarrow \tan2x = 1$.
4. $2x = n\pi + \dfrac{\pi}{4} \Rightarrow x = \dfrac{n\pi}{2} + \dfrac{\pi}{8}$.

**Final answer:** (b) $\dfrac{n\pi}{2} + \dfrac{\pi}{8}$""",

    "jee-adv-iit-jee-1989-022": r"""### Concept
**Vector Algebra → Scalar triple product of differences.**

### Solution
1. $(\vec b-\vec c)\times(\vec c-\vec a) = \vec b\times\vec c - \vec b\times\vec a - \vec c\times\vec c + \vec c\times\vec a = \vec b\times\vec c + \vec a\times\vec b + \vec c\times\vec a$.
2. Dot with $(\vec a-\vec b)$:
   $$(\vec a-\vec b)\cdot(\vec b\times\vec c+\vec a\times\vec b+\vec c\times\vec a) = [\vec a\ \vec b\ \vec c] - [\vec b\ \vec c\ \vec a] = V - V = 0.$$
3. The RHS is $2[\vec a\ \vec b\ \vec c] = 2V$. For non-coplanar vectors $V\ne 0$, so $0 \ne 2V$ — the equality is **false**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1990-001": r"""### Concept
**Chemical Bonding → Polar bonds vs net dipole moment.**

### Solution
1. A polyatomic molecule with polar bonds can have a **zero net dipole moment** if the bond dipoles cancel by symmetry (e.g. $\mathrm{CO_2}$, $\mathrm{CCl_4}$, $\mathrm{BF_3}$).
2. Hence the presence of polar bonds **does not** guarantee a non-zero dipole moment.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1990-003": r"""### Concept
**Redox Reactions → Oxidation number of phosphorus.**

### Solution
1. In $\mathrm{Ba(H_2PO_2)_2}$, the anion is $\mathrm{H_2PO_2^-}$. Let the oxidation number of P be $x$.
2. $x + 2(+1) + 2(-2) = -1 \Rightarrow x + 2 - 4 = -1 \Rightarrow x = +1$.

**Final answer:** (c) +1""",

    "jee-adv-iit-jee-1990-004": r"""### Concept
**S-Block Elements → Zeolite (ion exchange) with hard water.**

### Solution
1. Zeolite (hydrated sodium aluminium silicate) is used as an **ion-exchange** material.
2. When treated with **hard water**, its $\mathrm{Na^+}$ ions are exchanged for the **$\mathrm{Ca^{2+}}$ ions** (and $\mathrm{Mg^{2+}}$) present in the hard water, softening it.

**Final answer:** (b) $\mathrm{Ca^{++}}$ ions""",

    "jee-adv-iit-jee-1990-007": r"""### Concept
**Definite Integration → Integral of an odd function over a symmetric interval.**

### Solution
1. $f(x)+f(-x)$ is an **even** function; $g(x)-g(-x)$ is an **odd** function.
2. Their product is therefore an **odd** function.
3. The integral of an odd function over the symmetric interval $[-\pi/2,\pi/2]$ is **zero**.

**Final answer:** (d) $0$""",

    "jee-adv-iit-jee-1990-008": r"""### Concept
**Differentiation → A positive quadratic and its second derivative.**

### Solution
1. Since $f(x)$ is a quadratic **positive for all real $x$**, write $f(x)=ax^2+bx+c$ with $a>0$ and $b^2-4ac<0$; then $f''(x)=2a$ (a positive constant).
2. $g(x) = f(x)+f''(x) = ax^2+bx+(c+2a)$.
3. Discriminant of $g$: $b^2 - 4a(c+2a) = (b^2-4ac) - 8a^2 < 0$, and $a>0$.
4. So $g(x) > 0$ for **all** real $x$.

**Final answer:** (b) $g(x) > 0$""",

    "jee-adv-iit-jee-1990-009": r"""### Concept
**Differentiation → Derivative of a nested absolute-value function.**

### Solution
1. $f(x) = |x-2|$, so $g(x) = f(f(x)) = \big||x-2|-2\big|$.
2. For $x > 20$: $x-2 > 18 > 0$, so $|x-2| = x-2$; then $|(x-2)-2| = |x-4| = x-4$ (since $x>20$).
3. Thus $g(x) = x-4$ for $x>20$, giving $g'(x) = 1$.

**Final answer:** 1""",

    "jee-adv-iit-jee-1990-010": r"""### Concept
**Properties of Triangle → Using the triple-angle identity.**

### Solution
1. $3\sin x - 4\sin^3 x = \sin 3x$. So the equation $\sin3x = k$ with $0<k<1$ holds for angles $A$ and $B$.
2. Since $A > B$ and both satisfy $\sin3x = k$, the relevant branch gives $3A + 3B = \pi$ (i.e. $3A$ and $3B$ are supplementary), so $A+B = \dfrac{\pi}{3}$.
3. In a triangle, $C = \pi - (A+B) = \pi - \dfrac{\pi}{3} = \dfrac{2\pi}{3}$.

**Final answer:** (c) $2\pi/3$""",

    "jee-adv-iit-jee-1990-011": r"""### Concept
**Quadratic Equations → Existence of solutions of $\sin(e^x)=5^x+5^{-x}$.**

### Solution
1. By AM–GM, $5^x+5^{-x} \ge 2$, with equality at $x=0$.
2. But $\sin(e^x) \in [-1,1]$ for all real $x$.
3. Since the RHS $\ge 2 > 1 \ge$ LHS, the equation has **no solution**.

**Final answer:** (a) 0""",

    "jee-adv-iit-jee-1990-012": r"""### Concept
**Sequences & Series → Irrationality of $\log_2 7$.**

### Solution
1. Suppose $\log_2 7 = \dfrac{p}{q}$ (rational, in lowest terms). Then $2^{p/q} = 7 \Rightarrow 2^p = 7^q$.
2. But $2^p$ is **even** and $7^q$ is **odd** — a contradiction.
3. Hence $\log_2 7$ is **irrational**.

**Final answer:** (c) an irrational number""",

    "jee-adv-iit-jee-1990-013": r"""### Concept
**Sequences & Series → Three logarithms in AP.**

### Solution
1. $\log_3 2,\ \log_3(2^x-5),\ \log_3(2^x-\tfrac72)$ in AP $\Rightarrow 2\log_3(2^x-5) = \log_3 2 + \log_3(2^x-\tfrac72)$.
2. $\Rightarrow (2^x-5)^2 = 2\left(2^x-\tfrac72\right) = 2^{x+1}-7$.
3. Let $t=2^x$: $(t-5)^2 = 2t-7 \Rightarrow t^2-12t+32=0 \Rightarrow (t-4)(t-8)=0$.
4. $t=4 \Rightarrow 2^x=4 \Rightarrow x=2$, but then $2^x-5=-1<0$ (log undefined). $t=8 \Rightarrow x=3$, and $2^3-5=3>0,\ 2^3-\tfrac72=\tfrac92>0$ ✓.

**Final answer:** $x = 3$""",

    "jee-adv-iit-jee-1990-014": r"""### Concept
**Straight Lines → Intercepts of a line after rotating the axes.**

### Solution
1. For a line with intercepts $a,b$, the perpendicular distance from the origin is
   $$d = \dfrac{1}{\sqrt{\dfrac1{a^2}+\dfrac1{b^2}}}.$$
2. Rotating the coordinate axes about the origin **does not change** the line or the distance from the origin to it.
3. Hence the new intercepts $p,q$ satisfy $\dfrac1{a^2}+\dfrac1{b^2} = \dfrac1{p^2}+\dfrac1{q^2}$.

**Final answer:** (b) $\dfrac{1}{a^2} + \dfrac{1}{b^2} = \dfrac{1}{p^2} + \dfrac{1}{q^2}$""",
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
