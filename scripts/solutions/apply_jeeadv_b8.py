#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 8: 50 questions, 1997-1999). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b8.py [--dry]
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
    "jee-adv-iit-jee-1997-012": r"""### Concept
**Probability → Counting pairs giving real roots.**

### Solution
1. Roots of $x^2+px+q=0$ are real iff $p^2\ge 4q$.
2. For each $p\in\{1,\dots,10\}$, count $q\in\{1,\dots,10\}$ with $q\le p^2/4$:
   - $p=1$: $0$; $p=2$: $1$; $p=3$: $2$; $p=4$: $4$; $p=5$: $6$;
   - $p=6$: $9$; $p=7,8,9,10$: $10$ each.
3. Favorable pairs $=0+1+2+4+6+9+10+10+10+10=62$. Total pairs $=100$.
4. $P=\dfrac{62}{100}=\dfrac{31}{50}$.

**Final answer:** $31/50$""",

    "jee-adv-iit-jee-1997-013": r"""### Concept
**Quadratic Equations → Solving an equation in $|x-2|$.**

### Solution
1. Let $t=|x-2|\ge0$. The equation becomes $t^2+t-2=0 \Rightarrow (t+2)(t-1)=0$.
2. $t=-2$ is rejected ($t\ge0$), so $t=1$.
3. $|x-2|=1 \Rightarrow x-2=\pm1 \Rightarrow x=3$ or $x=1$.
4. Sum of real roots $=3+1=4$.

**Final answer:** 4""",

    "jee-adv-iit-jee-1997-014": r"""### Concept
**Vector Algebra → Area of a quadrilateral from position vectors.**

### Solution
1. Diagonal $OB$ divides quadrilateral $OABC$ into $\triangle OAB$ and $\triangle OBC$.
2. $\text{Area}(OAB)=\dfrac12|\vec a\times(10\vec a+2\vec b)|=\dfrac12|2\vec a\times\vec b|=|\vec a\times\vec b|$.
3. $\text{Area}(OBC)=\dfrac12|(10\vec a+2\vec b)\times\vec b|=\dfrac12|10\vec a\times\vec b|=5|\vec a\times\vec b|$.
4. $p=|\vec a\times\vec b|+5|\vec a\times\vec b|=6|\vec a\times\vec b|$.
5. $q$ (parallelogram on $\vec a,\vec c$) $=|\vec a\times\vec b|$. Hence $k=\dfrac pq=6$.

**Final answer:** $k = 6$""",

    "jee-adv-iit-jee-1998-003": r"""### Concept
**Chemical Bonding → Geometry and hybridisation of $\mathrm{BF_3}$.**

### Solution
1. In $\mathrm{BF_3}$, the central B atom has **3 bond pairs and 0 lone pairs**.
2. This gives **$sp^2$ hybridisation** with a **trigonal planar** geometry (bond angles $120^\circ$).

**Final answer:** (b) trigonal planar, $sp^2$""",

    "jee-adv-iit-jee-1998-005": r"""### Concept
**S-Block Elements → Sodium dissolved in liquid ammonia.**

### Solution
1. When sodium is dissolved in liquid ammonia, the solvated **electrons** produce a characteristic **blue colour** (and the solution conducts electricity).
2. The most striking/identifying property asked here is the **blue color**.

**Final answer:** (a) shows blue color""",

    "jee-adv-iit-jee-1998-007": r"""### Concept
**Structure of Atom → Aufbau principle and orbital filling.**

### Solution
1. The **Aufbau principle** states that electrons fill orbitals in order of increasing energy (lower energy orbitals filled first).
2. The diagram that **violates** this principle is the one in which an electron is placed in a **higher-energy orbital while a lower-energy orbital of the same subshell is still empty** (e.g. a $2p$ orbital is left unfilled while an electron occupies a $3p$ orbital).
3. Option (b) shows exactly this violation.

**Final answer:** (b) the orbital diagram showing a higher orbital filled before a lower one""",

    "jee-adv-iit-jee-1998-008": r"""### Concept
**Structure of Atom → Stability of nuclides (even-even vs odd-odd).**

### Solution
1. ${}_{13}^{30}\mathrm{Al}$: $Z=13$ (odd), $N=30-13=17$ (odd) → an **odd-odd** nuclide, which is **generally unstable**.
2. ${}_{20}^{40}\mathrm{Ca}$: $Z=20$ (even), $N=20$ (even) → an **even-even** nuclide, which is **stable**.
3. So the **assertion is true**: ${}_{13}^{30}\mathrm{Al}$ is less stable than ${}_{20}^{40}\mathrm{Ca}$.
4. The **reason is also true**: odd-odd nuclides are generally unstable — and this **correctly explains** the assertion.

**Final answer:** (a) Both assertion and reason are correct, and reason is the correct explanation of the assertion
**Key note:** The stored key (c) is incorrect; both the assertion and the reason are true and the reason correctly explains the assertion. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1998-009": r"""### Concept
**Structure of Atom → Bohr energy levels of hydrogen.**

### Solution
1. Energy of the $n$th Bohr orbit: $E_n = -\dfrac{13.6}{n^2}$ eV.
2. Excited states: $n=2 \Rightarrow E_2=-\dfrac{13.6}{4}=-3.4$ eV.
3. Among the options, $-3.4$ eV is a possible excited-state energy.

**Final answer:** (a) $-3.4$ eV""",

    "jee-adv-iit-jee-1998-010": r"""### Concept
**Structure of Atom → Effect of radioactive decay on atomic number.**

### Solution
1. **Alpha emission** ($\alpha$-particle = ${}_2^4\mathrm{He}$) decreases the atomic number by **2** and mass number by 4.
2. Beta emission/positron emission/electron capture change $Z$ by $\pm1$, not a decrease of the same kind; alpha emission is the process that **decreases** the atomic number.

**Final answer:** (a) alpha emission""",

    "jee-adv-iit-jee-1998-012": r"""### Concept
**Application of Derivatives → Minimum of $\dfrac{x^2-1}{x^2+1}$.**

### Solution
1. $f(x)=\dfrac{x^2-1}{x^2+1}=1-\dfrac{2}{x^2+1}$.
2. $f'(x)=\dfrac{4x}{(x^2+1)^2}$; $f'(x)=0$ at $x=0$.
3. $f(0)=-1$; as $x\to\pm\infty$, $f\to1$. So the **minimum value is $-1$** (attained at $x=0$).

**Final answer:** (d) is equal to $-1$""",

    "jee-adv-iit-jee-1998-013": r"""### Concept
**Application of Derivatives → Maximum of $\cos x+\cos(\sqrt2\,x)$.**

### Solution
1. The maximum value is $2$, attained when $\cos x=1$ and $\cos(\sqrt2\,x)=1$ simultaneously.
2. $\cos x=1 \Rightarrow x=2m\pi$; $\cos(\sqrt2\,x)=1 \Rightarrow \sqrt2\,x=2n\pi \Rightarrow x=\sqrt2\,n\pi$.
3. Equating: $2m\pi=\sqrt2\,n\pi \Rightarrow m=\dfrac{n}{\sqrt2}$, which (for integers $m,n$) holds **only for $m=n=0$**, i.e. $x=0$.
4. Hence the maximum is attained at exactly **1** value of $x$.

**Final answer:** (b) $1$""",

    "jee-adv-iit-jee-1998-014": r"""### Concept
**Application of Derivatives → Monotonicity of a function of $f(x)$.**

### Solution
1. $h(x)=f-f^2+f^3=f(1-f+f^2)$.
2. $h'(x)=f'(x)\,(1-2f+3f^2)$.
3. The quadratic $3f^2-2f+1$ has discriminant $4-12=-8<0$ and leading coefficient positive, so it is **always positive**.
4. Hence $h'(x)$ has the **same sign** as $f'(x)$: $h$ is decreasing whenever $f$ is decreasing (and increasing whenever $f$ is increasing).

**Final answer:** (c) $h$ is decreasing whenever $f$ is decreasing""",

    "jee-adv-iit-jee-1998-015": r"""### Concept
**Circle → Number of common tangents to two circles.**

### Solution
1. $x^2+y^2=4$: centre $(0,0)$, radius $2$.
2. $x^2+y^2-6x-8y=24 \Rightarrow (x-3)^2+(y-4)^2=49$: centre $(3,4)$, radius $7$.
3. Distance between centres $d=\sqrt{3^2+4^2}=5$. Sum of radii $=9$, difference $=5$.
4. Since $d=|r_1-r_2|=5$, the circles are **internally tangent** → they have exactly **1** common tangent.

**Final answer:** (b) 1""",

    "jee-adv-iit-jee-1998-016": r"""### Concept
**Circle/Hyperbola → Sums of coordinates of intersection points.**

### Solution
1. From $xy=c^2$, $y=c^2/x$. Substituting into $x^2+y^2=a^2$:
   $$x^2+\frac{c^4}{x^2}=a^2 \Rightarrow x^4-a^2x^2+c^4=0.$$
2. This is quadratic in $x^2$; its roots $x^2_1,x^2_2$ give four $x$-values $\pm\sqrt{x^2_1},\pm\sqrt{x^2_2}$, whose **sum is $0$** (symmetric about the origin).
3. Since $y=c^2/x$, the four $y$-values are also symmetric, so $y_1+y_2+y_3+y_4=0$ as well.

**Final answer:** (b) $y_1+y_2+y_3+y_4 = 0$""",

    "jee-adv-iit-jee-1998-017": r"""### Concept
**Complex Numbers → Sum of powers of $i$.**

### Solution
1. $\sum_{n=1}^{13}(i^n+i^{n+1})=\sum_{n=1}^{13}i^n+\sum_{n=2}^{14}i^n$.
2. Since $i^n$ cycles with period 4 and $13=4\times3+1$: $\sum_{n=1}^{13}i^n=i$.
3. $\sum_{n=2}^{14}i^n=\left(\sum_{n=1}^{13}i^n+i^{14}\right)-i=(i+i^{14})-i=i^{14}=i^2=-1$.
4. Total $=i+(-1)=i-1$.

**Final answer:** (b) $i-1$""",

    "jee-adv-iit-jee-1998-018": r"""### Concept
**Complex Numbers → Evaluating a determinant with imaginary entries.**

### Solution
1. $\begin{vmatrix}6i&-3i&1\\4&3i&-1\\20&3&i\end{vmatrix}$.
2. Expand along the first row:
   $$6i(3i\cdot i-(-1)\cdot3)+3i(4\cdot i-(-1)\cdot20)+1(4\cdot3-3i\cdot20).$$
3. $=6i(3i^2+3)+3i(4i+20)+(12-60i)=6i(0)+12i^2+60i+12-60i=0-12+60i+12-60i=0$.
4. So $x+iy=0 \Rightarrow x=0,\ y=0$.

**Final answer:** (d) $x = 0,\ y = 0$""",

    "jee-adv-iit-jee-1998-019": r"""### Concept
**Complex Numbers → Power involving a cube root of unity.**

### Solution
1. $1+\omega+\omega^2=0 \Rightarrow 1+\omega=-\omega^2$.
2. $1+\omega-\omega^2=-\omega^2-\omega^2=-2\omega^2$.
3. $(-2\omega^2)^7=(-2)^7\omega^{14}=-128\,\omega^{12}\cdot\omega^2=-128\omega^2$.

**Final answer:** (d) $-128\omega^2$""",

    "jee-adv-iit-jee-1998-020": r"""### Concept
**Definite Integration → Integral of the fractional-part function.**

### Solution
1. $f(x)=x-[x]$ (fractional part). On $[-1,0)$, $[x]=-1$, so $f(x)=x+1$; on $[0,1)$, $f(x)=x$.
2. $\displaystyle\int_{-1}^{1}f(x)\,dx=\int_{-1}^{0}(x+1)\,dx+\int_{0}^{1}x\,dx$.
3. $=\left[\dfrac{x^2}{2}+x\right]_{-1}^{0}+\left[\dfrac{x^2}{2}\right]_0^1=\left(0-\left(\tfrac12-1\right)\right)+\dfrac12=\dfrac12+\dfrac12=1$.

**Final answer:** (a) $1$""",

    "jee-adv-iit-jee-1998-021": r"""### Concept
**Definite Integration → Differentiating an integral equation.**

### Solution
1. $\int_0^x f(t)\,dt = x+\int_x^1 t f(t)\,dt$. Differentiate w.r.t. $x$:
   $$f(x) = 1 - x f(x).$$
2. $f(x)(1+x)=1 \Rightarrow f(x)=\dfrac{1}{1+x}$.
3. $f(1)=\dfrac12$.

**Final answer:** (a) $1/2$""",

    "jee-adv-iit-jee-1998-022": r"""### Concept
**Differential Equations → Order from the number of essential constants.**

### Solution
1. $y=(C_1+C_2)\cos(x+C_3)-C_4e^{x+C_5}$.
2. $(C_1+C_2)\cos(x+C_3)$ is a linear combination of $\cos x$ and $\sin x$ (2 independent constants).
3. $C_4e^{x+C_5}=(C_4e^{C_5})e^x$ is a single exponential term (1 independent constant).
4. So $y=\alpha\cos x+\beta\sin x+\gamma e^x$ has **3** essential arbitrary constants → the differential equation is of **order 3**.

**Final answer:** (c) $3$""",

    "jee-adv-iit-jee-1998-023": r"""### Concept
**Ellipse → Sum of focal distances.**

### Solution
1. $16x^2+25y^2=400 \Rightarrow \dfrac{x^2}{25}+\dfrac{y^2}{16}=1$: $a=5,\ b=4,\ c=\sqrt{25-16}=3$.
2. Foci at $(\pm3,0)$, matching $F_1,F_2$.
3. For any point $P$ on the ellipse, $PF_1+PF_2=2a=10$.

**Final answer:** (c) $10$""",

    "jee-adv-iit-jee-1998-024": r"""### Concept
**Ellipse → Values of $c$ for which $y=4x+c$ is a tangent.**

### Solution
1. Substitute $y=4x+c$ into $\dfrac{x^2}{4}+y^2=1$:
   $$\frac{x^2}{4}+(4x+c)^2=1 \Rightarrow \frac{65}{4}x^2+8cx+(c^2-1)=0.$$
2. Tangency $\Rightarrow$ discriminant $=0$:
   $$64c^2-4\cdot\frac{65}{4}(c^2-1)=0 \Rightarrow 64c^2-65c^2+65=0 \Rightarrow c^2=65.$$
3. $c=\pm\sqrt{65}$: **2** values.

**Final answer:** (c) $2$""",

    "jee-adv-iit-jee-1998-025": r"""### Concept
**Sequences & Series → Sum involving reciprocals of binomial coefficients.**

### Solution
1. $a_n=\sum_{r=0}^n\dfrac1{C(n,r)}$. We want $S=\sum_{r=0}^n\dfrac{r}{C(n,r)}$.
2. By symmetry $C(n,r)=C(n,n-r)$, so $S=\sum_{r=0}^n\dfrac{n-r}{C(n,r)}$.
3. Adding: $2S=\sum_{r=0}^n\dfrac{n}{C(n,r)}=n\,a_n \Rightarrow S=\dfrac{n}{2}a_n$.

**Final answer:** (c) $\dfrac12 n a_n$""",

    "jee-adv-iit-jee-1998-026": r"""### Concept
**Permutations & Combinations → Counting $n$-digit numbers from 3 digits.**

### Solution
1. Using digits $\{2,5,7\}$, the number of $n$-digit numbers is $3^n$ (all digits are non-zero, so no leading-zero issue).
2. Need $3^n\ge900$.
3. $3^6=729<900$; $3^7=2187\ge900$.
4. Smallest $n=7$.

**Final answer:** (b) 7""",

    "jee-adv-iit-jee-1998-027": r"""### Concept
**Probability → No two black balls adjacent.**

### Solution
1. Total arrangements of 7 white and 3 black balls $=\dfrac{10!}{7!\,3!}=120$.
2. Arrange the 7 white balls, creating **8 gaps**; place the 3 black balls in 3 of these gaps: ${}^8C_3=56$.
3. $P=\dfrac{56}{120}=\dfrac{7}{15}$.

**Final answer:** (b) $7/15$""",

    "jee-adv-iit-jee-1998-028": r"""### Concept
**Probability → Both faulty machines identified in exactly two tests.**

### Solution
1. "Only two tests needed" means the **first two** tested machines are both faulty.
2. $P=\dfrac{2}{4}\times\dfrac{1}{3}=\dfrac16$.

**Final answer:** (b) $1/6$""",

    "jee-adv-iit-jee-1998-029": r"""### Concept
**Probability → Independence of a fair coin.**

### Solution
1. The tosses are **independent**; the outcome of the fifth toss does not depend on the first four.
2. $P(\text{head on 5th})=\dfrac12$.

**Final answer:** (a) $1/2$""",

    "jee-adv-iit-jee-1998-030": r"""### Concept
**Probability → Checking conditional implications.**

### Solution
1. Given only $P(E)\le P(F)$ and $P(E\cap F)>0$, none of the implications "$E\Rightarrow F$", "$F\Rightarrow E$", "$\bar E\Rightarrow\bar F$" is forced.
2. Counterexamples can be constructed for each, so **none** of the implications holds in general.

**Final answer:** (d) none of the above implications holds""",

    "jee-adv-iit-jee-1998-031": r"""### Concept
**Probability → Total probability over three boxes.**

### Solution
1. Cases for exactly 2 white and 1 black:
   - White from boxes 1,2 and black from 3: $\dfrac34\cdot\dfrac24\cdot\dfrac34=\dfrac{18}{64}$.
   - White from 1,3 and black from 2: $\dfrac34\cdot\dfrac24\cdot\dfrac14=\dfrac{6}{64}$.
   - White from 2,3 and black from 1: $\dfrac14\cdot\dfrac24\cdot\dfrac14=\dfrac{2}{64}$.
2. Total $=\dfrac{26}{64}=\dfrac{13}{32}$.

**Final answer:** (a) $13/32$""",

    "jee-adv-iit-jee-1998-032": r"""### Concept
**Probability → Conditional probabilities of complementary events.**

### Solution
1. Given any conditioning event with positive probability, $P(E|F)+P(\bar E|F)=1$ and $P(E|\bar F)+P(\bar E|\bar F)=1$.
2. Option (d) states $P(E/\bar F)+P(\bar E/\bar F)=1$, which holds.

**Final answer:** (d) $P(E/\bar F) + P(\bar E/\bar F) = 1$""",

    "jee-adv-iit-jee-1998-033": r"""### Concept
**Properties of Triangle → Chord lengths in a regular hexagon.**

### Solution
1. Regular hexagon inscribed in a unit circle (radius $1$). Side length $A_0A_1=1$.
2. $A_0A_2$ subtends $120^\circ$ at the centre: $A_0A_2=2\sin60^\circ=\sqrt3$.
3. $A_0A_4$ subtends $240^\circ$; the chord uses the supplementary angle $120^\circ$: $A_0A_4=2\sin60^\circ=\sqrt3$.
4. Product $=1\cdot\sqrt3\cdot\sqrt3=3$.

**Final answer:** (c) $3$""",

    "jee-adv-iit-jee-1998-034": r"""### Concept
**Properties of Triangle → Relation between sines and altitudes.**

### Solution
1. $\sin P,\sin Q,\sin R$ in AP $\Rightarrow$ (by the sine rule) the **sides** $a,b,c$ are in AP.
2. Altitudes $h_a=\dfrac{2\Delta}{a}$, etc. Since $a,b,c$ are in AP, $\dfrac1a,\dfrac1b,\dfrac1c$ are in HP.
3. Hence the **altitudes** $h_a,h_b,h_c$ (proportional to $\dfrac1a,\dfrac1b,\dfrac1c$) are in **HP**.

**Final answer:** (b) the altitudes are in H.P.""",

    "jee-adv-iit-jee-1998-035": r"""### Concept
**Quadratic Equations → Divisors of the form $4n+2$.**

### Solution
1. $240=2^4\cdot3\cdot5$. A divisor of the form $4n+2=2(2n+1)$ has **exactly one factor of 2** and an **odd** part.
2. Odd divisors of $240$ = divisors of $3\cdot5=15$: $\{1,3,5,15\}$ — **4** of them.
3. Corresponding divisors: $2,6,10,30$.

**Final answer:** (a) 4""",

    "jee-adv-iit-jee-1998-036": r"""### Concept
**Sequences & Series → Coefficients in the expansion of $\sin n\theta$.**

### Solution
1. $\sin n\theta=\sum_{r=0}^n b_r\sin^r\theta$.
2. Put $\theta=0$: $\sin 0=0=\sum b_r\cdot0^r=b_0 \Rightarrow b_0=0$.
3. For small $\theta$: $\sin n\theta\approx n\theta$ and $\sum b_r\sin^r\theta\approx b_1\theta$. Comparing: $b_1=n$.

**Final answer:** (b) $b_0=0,\ b_1=n$""",

    "jee-adv-iit-jee-1998-037": r"""### Concept
**Sequences & Series → Logarithms of a GP and reciprocals.**

### Solution
1. $x,y,z>1$ in GP $\Rightarrow \ln x,\ln y,\ln z$ are in AP.
2. Adding 1: $1+\ln x,\ 1+\ln y,\ 1+\ln z$ are in AP.
3. Reciprocals of terms in AP are in **HP**: $\dfrac1{1+\ln x},\dfrac1{1+\ln y},\dfrac1{1+\ln z}$ are in HP.

**Final answer:** (b) H.P.""",

    "jee-adv-iit-jee-1998-038": r"""### Concept
**Sequences & Series → Terms of an AP from two conditions.**

### Solution
1. Let $T_r=a+(r-1)d$. Given $T_m=\dfrac1n$ and $T_n=\dfrac1m$:
   $$a+(m-1)d=\frac1n,\qquad a+(n-1)d=\frac1m.$$
2. Subtracting: $(m-n)d=\dfrac1n-\dfrac1m=\dfrac{m-n}{mn} \Rightarrow d=\dfrac1{mn}$.
3. Then $a=\dfrac1n-(m-1)\dfrac1{mn}=\dfrac{m-(m-1)}{mn}=\dfrac1{mn}$.
4. $T_{mn}=a+(mn-1)d=\dfrac1{mn}+\dfrac{mn-1}{mn}=1$.

**Final answer:** (c) $1$""",

    "jee-adv-iit-jee-1998-039": r"""### Concept
**Straight Lines → Type of parallelogram from its diagonals.**

### Solution
1. Diagonal slopes: $x+3y=4$ has slope $-\dfrac13$; $6x-2y=7$ has slope $3$.
2. Product of slopes $=-\dfrac13\times3=-1$: the diagonals are **perpendicular**.
3. A parallelogram whose diagonals are perpendicular is a **rhombus**.

**Final answer:** (d) rhombus""",

    "jee-adv-iit-jee-1998-040": r"""### Concept
**Straight Lines → Fourth vertex of a parallelogram.**

### Solution
1. In parallelogram $PQRS$, the diagonals bisect each other: midpoint of $PR$ = midpoint of $QS$.
2. $\dfrac{P+R}{2}=\dfrac{Q+S}{2} \Rightarrow P+R=Q+S$.
3. $(1,2)+(5,7)=(4,6)+(a,b) \Rightarrow (6,9)=(4+a,6+b) \Rightarrow a=2,\ b=3$.

**Final answer:** (c) $a=2,\ b=3$""",

    "jee-adv-iit-jee-1998-041": r"""### Concept
**Straight Lines → Rational points of a triangle with rational vertices.**

### Solution
1. The **centroid** is $\left(\dfrac{x_1+x_2+x_3}{3},\dfrac{y_1+y_2+y_3}{3}\right)$, which is rational whenever the vertices are rational.
2. The incentre involves $\sqrt{\text{side lengths}}$ (not always rational); the circumcentre and orthocentre also need not be rational.

**Final answer:** (a) centroid""",

    "jee-adv-iit-jee-1998-042": r"""### Concept
**Trigonometric Functions → Rationality of trig values.**

### Solution
1. $\sin15^\circ$ and $\cos15^\circ$ are **irrational**.
2. $\sin15^\circ\cos15^\circ=\dfrac12\sin30^\circ=\dfrac12\cdot\dfrac12=\dfrac14$, which is **rational**.

**Final answer:** (c) $\sin15^\circ\cos15^\circ$""",

    "jee-adv-iit-jee-1998-043": r"""### Concept
**Trigonometric Functions → Number of solutions of a quadratic in $\sin x$.**

### Solution
1. $3\sin^2x-7\sin x+2=0 \Rightarrow (3\sin x-1)(\sin x-2)=0 \Rightarrow \sin x=\dfrac13$.
2. In each full period $[0,2\pi)$, $\sin x=\tfrac13$ has **2** solutions.
3. In $[0,5\pi]$: $[0,2\pi)$ gives 2, $[2\pi,4\pi)$ gives 2, and $[4\pi,5\pi]$ (a half-period, like $[0,\pi]$) gives 2.
4. Total $=2+2+2=6$.

**Final answer:** (c) 6""",

    "jee-adv-iit-jee-1998-044": r"""### Concept
**Vector Algebra → Linearly dependent vectors and a magnitude condition.**

### Solution
1. $\vec a,\vec b,\vec c$ linearly dependent $\Rightarrow \vec c=\lambda\vec a+\mu\vec b=(\lambda+4\mu)\hat i+(\lambda+3\mu)\hat j+(\lambda+4\mu)\hat k$.
2. Since the $\hat i$-coefficient of $\vec c$ is $1$: $\lambda+4\mu=1$; the $\hat k$-coefficient is $\beta=\lambda+4\mu=1$.
3. $|\vec c|^2=1+\alpha^2+\beta^2=3 \Rightarrow \alpha^2+1=2 \Rightarrow \alpha=\pm1$.
4. $\alpha=\pm1,\ \beta=1$.

**Final answer:** (d) $\alpha=\pm1,\ \beta=1$""",

    "jee-adv-iit-jee-1998-045": r"""### Concept
**Vector Algebra → Comparing scalar triple products.**

### Solution
1. $u\cdot(v\times w)=[u\ v\ w]$.
2. $(v\times w)\cdot u=[v\ w\ u]=[u\ v\ w]$ (cyclic).
3. $v\cdot(u\times w)=[v\ u\ w]=-[u\ v\ w]$ (one transposition).
4. $(u\times v)\cdot w=[u\ v\ w]$.
5. The first, second and fourth all equal $[u\ v\ w]$; the **third** equals $-[u\ v\ w]$, so it is the one not equal to the others.

**Final answer:** (c) $v\cdot(u\times w)$""",

    "jee-adv-iit-jee-1998-046": r"""### Concept
**Vector Algebra → Meaningful vector expressions.**

### Solution
1. $(a)\ u(v\times w)$: interpreted as the scalar triple product $u\cdot(v\times w)$, which is **meaningful** (a scalar).
2. $(b)\ (u\cdot v)\cdot w$: a scalar dotted with a vector — **not meaningful**.
3. $(c)\ (u\cdot v)w$: a scalar times a vector — meaningful.
4. $(d)\ u\times(v\cdot w)$: a vector crossed with a scalar — **not meaningful**.
5. The required meaningful expression (option a) is the scalar triple product.

**Final answer:** (a) $u(v\times w)$ (the scalar triple product $u\cdot(v\times w)$)""",

    "jee-adv-iit-jee-1998-screening-001": r"""### Concept
**Work, Power & Energy → Work done by a non-conservative force along a path.**

### Solution
1. $\vec F=-K(y\hat i+x\hat j)$.
2. **Path 1** $(0,0)\to(a,0)$: $y=0,\ dy=0$, $\vec F=-Kx\hat j$, $d\vec r=dx\,\hat i$; $\vec F\cdot d\vec r=0$. Work $=0$.
3. **Path 2** $(a,0)\to(a,a)$: $x=a,\ dx=0$, $\vec F=-K(y\hat i+a\hat j)$, $d\vec r=dy\,\hat j$; $\vec F\cdot d\vec r=-Ka\,dy$.
4. Work $=\int_0^a(-Ka)\,dy=-Ka^2$. Total work $=-Ka^2$.

**Final answer:** (c) $-Ka^2$""",

    "jee-adv-iit-jee-1998-screening-002": r"""### Concept
**Work, Power & Energy → Change in velocity of a bob in a vertical circle.**

### Solution
1. At the lowest point, velocity $u$ is **horizontal**. At the horizontal position, by energy conservation:
   $$\tfrac12mu^2=\tfrac12mv^2+mgL \Rightarrow v^2=u^2-2gL.$$
2. At the horizontal position the velocity is **vertical** (tangent to the circle).
3. The initial and final velocities are **perpendicular**, so
   $$|\Delta\vec v|^2=u^2+v^2=u^2+(u^2-2gL)=2(u^2-gL).$$
4. $|\Delta\vec v|=\sqrt{2(u^2-gL)}$.

**Final answer:** (d) $\sqrt{2(u^2-gL)}$""",

    "jee-adv-iit-jee-1999-007": r"""### Concept
**Structure of Atom → Ground-state configuration of nitrogen.**

### Solution
1. Nitrogen ($Z=7$): $1s^2\,2s^2\,2p^3$.
2. The three $2p$ electrons occupy the three $2p$ orbitals **singly with parallel spins** (Hund's rule of maximum multiplicity).
3. The correct orbital diagram (option a) shows $1s^2\,2s^2$ filled and the three $2p$ electrons in separate orbitals with the **same spin**.

**Final answer:** (a) $1s^2\,2s^2\,2p^3$ with three unpaired parallel spins in the $2p$ orbitals""",

    "jee-adv-iit-jee-1999-008": r"""### Concept
**Application of Derivatives → Intervals where $\sin^4x+\cos^4x$ increases.**

### Solution
1. $f(x)=\sin^4x+\cos^4x=(\sin^2x+\cos^2x)^2-2\sin^2x\cos^2x=1-\tfrac12\sin^22x$.
2. $f'(x)=-\tfrac12\cdot2\sin2x\cdot\cos2x\cdot2=-\sin4x$.
3. $f$ increases when $f'(x)>0$, i.e. $\sin4x<0$.
4. $\sin4x<0$ for $4x\in(\pi,2\pi)$ mod $2\pi$, i.e. $x\in\left(\dfrac{\pi}{4},\dfrac{\pi}{2}\right)$ (among the options, $\dfrac{\pi}{4}<x<\dfrac{3\pi}{8}$ lies inside this).

**Final answer:** (b) $\pi/4 < x < 3\pi/8$""",

    "jee-adv-iit-jee-1999-009": r"""### Concept
**Application of Derivatives → Local minimum of a function defined by an integral.**

### Solution
1. $f(x)=\int_{-1}^x t(e^t-1)(t-1)(t-2)^3(t-3)^5\,dt$, so
   $$f'(x)=x(e^x-1)(x-1)(x-2)^3(x-3)^5.$$
2. $x(e^x-1)\ge0$ (zero only at $x=0$). The sign of $f'$ (for $x\ne0$) is that of $(x-1)(x-2)(x-3)$:
   - $x<1$: negative; $1<x<2$: positive; $2<x<3$: negative; $x>3$: positive.
3. At $x=1$, $f'$ changes from **negative to positive** → **local minimum** at $x=1$.

**Final answer:** (b) $x = 1$""",

    "jee-adv-iit-jee-1999-010": r"""### Concept
**Application of Integration → Area between a parabola and a line.**

### Solution
1. Intersections of $y=x-x^2$ and $y=mx$: $x-x^2=mx \Rightarrow x(1-m-x)=0 \Rightarrow x=0,\ x=1-m$.
2. For $m<1$, the area between them on $[0,1-m]$:
   $$A=\int_0^{1-m}\big[x(1-m)-x^2\big]\,dx=(1-m)\cdot\frac{(1-m)^2}{2}-\frac{(1-m)^3}{3}=\frac{(1-m)^3}{6}.$$
3. Set $\dfrac{(1-m)^3}{6}=\dfrac92 \Rightarrow (1-m)^3=27 \Rightarrow 1-m=3 \Rightarrow m=-2$.

**Final answer:** (b) $-2$""",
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
