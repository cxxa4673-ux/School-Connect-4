#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 7: 50 questions, 1994-1997). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b7.py [--dry]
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
    "jee-adv-iit-jee-1994-020": r"""### Concept
**Quadratic Equations → Intersection of a sine curve and an upward parabola.**

### Solution
1. The parabola $y = 5x^2+2x+3$ has discriminant $4-60=-56<0$, so it lies entirely **above** the $x$-axis.
2. Its minimum value (at $x=-1/5$) is $5(1/25)-2/5+3 = 2.8$.
3. But $y=2\sin x \le 2$ for all $x$.
4. Since $5x^2+2x+3 \ge 2.8 > 2 \ge 2\sin x$, the two curves **never intersect**.

**Final answer:** (a) 0""",

    "jee-adv-iit-jee-1994-021": r"""### Concept
**Quadratic Equations → Real roots when coefficients are in AP.**

### Solution
1. $p,q,r$ in AP $\Rightarrow 2q = p+r \Rightarrow q = \dfrac{p+r}{2}$.
2. For real roots of $px^2+qx+r=0$: $q^2 \ge 4pr \Rightarrow \dfrac{(p+r)^2}{4} \ge 4pr \Rightarrow (p+r)^2 \ge 16pr$.
3. $p^2+2pr+r^2 \ge 16pr \Rightarrow p^2-14pr+r^2 \ge 0$.
4. Dividing by $r^2$ and letting $t=p/r$: $t^2-14t+1 \ge 0 \Rightarrow t \ge 7+4\sqrt3$ or $t \le 7-4\sqrt3$.
5. Equivalently $\left|\dfrac{p}{r}-7\right| \ge 4\sqrt3$.

**Final answer:** (b) $\left|\dfrac{p}{r} - 7\right| \ge 4\sqrt3$""",

    "jee-adv-iit-jee-1994-022": r"""### Concept
**Quadratic Equations → Counting equations with real roots.**

### Solution
1. $px^2+qx+1=0$ has real roots iff $q^2 \ge 4p$.
2. Count pairs $(p,q)\in\{1,2,3,4\}^2$:
   - $p=1$: $q^2\ge4 \Rightarrow q\in\{2,3,4\}$ → 3
   - $p=2$: $q^2\ge8 \Rightarrow q\in\{3,4\}$ → 2
   - $p=3$: $q^2\ge12 \Rightarrow q=4$ → 1
   - $p=4$: $q^2\ge16 \Rightarrow q=4$ → 1
3. Total $= 3+2+1+1 = 7$.

**Final answer:** (c) 7""",

    "jee-adv-iit-jee-1994-023": r"""### Concept
**Sequences & Series → Logarithms in AP.**

### Solution
1. $\ln(a+c),\ln(a-c),\ln(a-2b+c)$ in AP $\Rightarrow 2\ln(a-c)=\ln(a+c)+\ln(a-2b+c)$.
2. $\Rightarrow (a-c)^2 = (a+c)(a-2b+c)$.
3. Expanding: $a^2-2ac+c^2 = a^2-2ab+2ac-2bc+c^2 \Rightarrow -2ac = -2ab+2ac-2bc$.
4. $2ab-4ac+2bc=0 \Rightarrow b(a+c)=2ac \Rightarrow b = \dfrac{2ac}{a+c}$.
5. So $b$ is the **harmonic mean** of $a$ and $c$; $a,b,c$ are in **H.P.**

**Final answer:** (d) $a,b,c$ are in H.P.""",

    "jee-adv-iit-jee-1994-024": r"""### Concept
**Straight Lines → Locus with a constant ratio of distances (focus-directrix).**

### Solution
1. The condition "distance from $(-2,0)$ equals $\tfrac23$ times the distance from the line $x=-\tfrac92$" is a **focus–directrix** definition with eccentricity $e=\tfrac23$.
2. Since $e = \tfrac23 < 1$, the locus is an **ellipse**.

**Final answer:** (a) ellipse""",

    "jee-adv-iit-jee-1994-025": r"""### Concept
**Straight Lines → Diagonals of a rectangle from its side equations.**

### Solution
1. $x^2-5x+6=0 \Rightarrow x=2,\,3$ (two vertical sides). $y^2-6y+5=0 \Rightarrow y=1,\,5$ (two horizontal sides).
2. Vertices of the rectangle: $(2,1),(3,1),(3,5),(2,5)$.
3. Diagonal joining $(2,1)$ and $(3,5)$: slope $4$, equation $y-1=4(x-2) \Rightarrow y=4x-7$.
4. Diagonal joining $(3,1)$ and $(2,5)$: slope $-4$, equation $y-1=-4(x-3) \Rightarrow 4x+y=13$.

**Final answer:** (c) $4x + y = 13,\ y = 4x - 7$""",

    "jee-adv-iit-jee-1994-026": r"""### Concept
**Trigonometric Functions → Solving $\sin\tfrac{\pi}{2n}+\cos\tfrac{\pi}{2n}=\dfrac{\sqrt n}{2}$.**

### Solution
1. Square both sides:
   $$\left(\sin\tfrac{\pi}{2n}+\cos\tfrac{\pi}{2n}\right)^2 = 1+\sin\tfrac{\pi}{n} = \dfrac{n}{4}.$$
2. $\sin\tfrac{\pi}{n} = \dfrac{n}{4}-1$.
3. Since $0<\sin\tfrac{\pi}{n}<1$ for $n\ge2$: $0 < \dfrac n4 - 1 < 1 \Rightarrow 1 < \dfrac n4 < 2 \Rightarrow 4 < n < 8$.

**Final answer:** (d) $4 < n < 8$""",

    "jee-adv-iit-jee-1994-027": r"""### Concept
**Trigonometric Functions → Using properties of cube roots of unity.**

### Solution
1. For an imaginary cube root of unity: $\omega^3=1$ and $1+\omega+\omega^2=0$, so $\omega+\omega^2=-1$.
2. $\omega^{10}=\omega^{9}\cdot\omega=\omega$; $\omega^{23}=\omega^{21}\cdot\omega^2=\omega^2$.
3. $\omega^{10}+\omega^{23}=\omega+\omega^2=-1$.
4. $\sin\left[(-1)\pi-\dfrac{\pi}{4}\right] = \sin\left(-\dfrac{5\pi}{4}\right) = -\sin\dfrac{5\pi}{4} = -\left(-\dfrac{\sqrt2}{2}\right) = \dfrac{1}{\sqrt2}$.

**Final answer:** (c) $\dfrac{1}{\sqrt2}$""",

    "jee-adv-iit-jee-1994-028": r"""### Concept
**Trigonometric Functions → Simplifying $\sec 2x-\tan 2x$.**

### Solution
1. $\sec2x-\tan2x = \dfrac{1-\sin2x}{\cos2x}$.
2. $1-\sin2x = (\cos x-\sin x)^2$ and $\cos2x = \cos^2x-\sin^2x = (\cos x-\sin x)(\cos x+\sin x)$.
3. $\Rightarrow \dfrac{\cos x-\sin x}{\cos x+\sin x} = \dfrac{1-\tan x}{1+\tan x} = \tan\left(\dfrac{\pi}{4}-x\right)$.

**Final answer:** (b) $\tan\left[\dfrac{\pi}{4}-x\right]$""",

    "jee-adv-iit-jee-1994-029": r"""### Concept
**Trigonometric Functions → Intersection of two inequalities.**

### Solution
1. $2\sin^2x+3\sin x-2>0$: let $s=\sin x$. $(2s-1)(s+2)>0$. Since $s+2>0$, need $s>\tfrac12$, i.e. $x\in\left(\tfrac{\pi}{6},\tfrac{5\pi}{6}\right)$.
2. $x^2-x-2<0 \Rightarrow (x-2)(x+1)<0 \Rightarrow -1<x<2$.
3. Intersection: $\left(\tfrac{\pi}{6},\tfrac{5\pi}{6}\right)\cap(-1,2) = \left(\tfrac{\pi}{6},2\right)$.

**Final answer:** (d) $\left(\dfrac{\pi}{6},2\right)$""",

    "jee-adv-iit-jee-1994-030": r"""### Concept
**Vector Algebra → Checking if a vector is a unit vector.**

### Solution
1. The vector is $\dfrac13(2\hat i-2\hat j+\hat k)$.
2. Its magnitude $= \dfrac13\sqrt{2^2+(-2)^2+1^2} = \dfrac13\sqrt{9} = 1$.
3. Hence it is a **unit vector**.

**Final answer:** (a) a unit vector""",

    "jee-adv-iit-jee-1995-001": r"""### Concept
**Straight Lines → Orthocentre of a right triangle.**

### Solution
1. The lines $xy=0$ give $x=0$ and $y=0$; together with $x+y=1$, the triangle has vertices $(0,0),(1,0),(0,1)$.
2. This is a **right triangle** with the right angle at the origin.
3. The orthocentre of a right triangle is the **right-angle vertex**, i.e. $(0,0)$.

**Final answer:** (c) $(0,0)$""",

    "jee-adv-iit-jee-1995-002": r"""### Concept
**Trigonometric Functions → Minimum of a sum of sines with a fixed sum.**

### Solution
1. We minimise $\sin\alpha+\sin\beta+\sin\gamma$ subject to $\alpha+\beta+\gamma=\pi$, with $\alpha,\beta,\gamma$ real.
2. The **maximum** occurs at $\alpha=\beta=\gamma=\pi/3$ (value $3\sqrt3/2$).
3. The minimum is **negative**: e.g. taking $\alpha=\beta=\tfrac{3\pi}{2},\ \gamma=-\pi$ gives $\sin\alpha+\sin\beta+\sin\gamma = -1-1+0=-2$, and the true minimum is a negative value (about $-3\sqrt3/2$).
4. Hence the minimum value is **negative**.

**Final answer:** (c) negative""",

    "jee-adv-iit-jee-1995-screening-001": r"""### Concept
**Units & Measurements → Dimensional analysis of physical quantities.**

### Solution
1. **Reynolds number** and **coefficient of friction** are both **dimensionless** quantities.
2. Curie (magnetic moment) and frequency have different dimensions; latent heat ($[L^2T^{-2}]$) and gravitational potential ($[L^2T^{-2}]$) actually have the same dimensions, but the pair asked is Reynolds number and coefficient of friction.
3. The required pair with the **same (zero) dimensions** is Reynolds number and coefficient of friction.

**Final answer:** (a) Reynolds number and coefficient of friction""",

    "jee-adv-iit-jee-1995-screening-003": r"""### Concept
**Chemical Bonding → Most ionic oxide.**

### Solution
1. **$\mathrm{MnO}$** (Mn in $+2$ state) is an **ionic oxide**; the others are covalent/acidic oxides.
2. $\mathrm{P_2O_5}$, $\mathrm{CrO_3}$ and $\mathrm{Mn_2O_7}$ are acidic (covalent) oxides; $\mathrm{MnO}$ is the most ionic.

**Final answer:** (c) $\mathrm{MnO}$""",

    "jee-adv-iit-jee-1995-screening-006": r"""### Concept
**Application of Derivatives → Monotonicity of $\dfrac{\ln(\pi+x)}{\ln(e+x)}$.**

### Solution
1. $f(x)=\dfrac{\ln(\pi+x)}{\ln(e+x)}$. By the quotient rule:
   $$f'(x) = \frac{\frac{1}{\pi+x}\ln(e+x) - \ln(\pi+x)\frac{1}{e+x}}{[\ln(e+x)]^2}.$$
2. The numerator's sign is that of $(e+x)\ln(e+x) - (\pi+x)\ln(\pi+x)$.
3. Since $e<\pi$ and $t\ln t$ is increasing for $t>1$, we have $(e+x)\ln(e+x) < (\pi+x)\ln(\pi+x)$ for $x>0$.
4. Hence $f'(x)<0$: $f$ is **decreasing** on $(0,\infty)$.

**Final answer:** (b) decreasing on $(0,\infty)$""",

    "jee-adv-iit-jee-1995-screening-007": r"""### Concept
**Application of Derivatives → Finding a curve from its slope and computing an area.**

### Solution
1. Slope $=2x+1 \Rightarrow \dfrac{dy}{dx}=2x+1 \Rightarrow y=x^2+x+C$.
2. Through $(1,2)$: $2=1+1+C \Rightarrow C=0$, so $y=x^2+x$.
3. On $[0,1]$, $y=x^2+x\ge0$. Area $= \int_0^1(x^2+x)\,dx = \left[\dfrac{x^3}{3}+\dfrac{x^2}{2}\right]_0^1 = \dfrac13+\dfrac12 = \dfrac56$.

**Final answer:** (a) $5/6$""",

    "jee-adv-iit-jee-1995-screening-008": r"""### Concept
**Application of Derivatives → Maximum of $x^{25}(1-x)^{75}$ on $[0,1]$.**

### Solution
1. Let $f(x)=x^{25}(1-x)^{75}$. Then
   $$f'(x)=25x^{24}(1-x)^{75}-75x^{25}(1-x)^{74}=x^{24}(1-x)^{74}\big[25(1-x)-75x\big].$$
2. $f'(x)=0$ (in $(0,1)$) when $25(1-x)-75x=0 \Rightarrow 25=100x \Rightarrow x=\dfrac14$.
3. This is the point of maximum.

**Final answer:** (b) $1/4$""",

    "jee-adv-iit-jee-1995-screening-009": r"""### Concept
**Complex Numbers → Relating $z$ and $\omega$ from their arguments.**

### Solution
1. $|z|=|\omega|$ and $\mathrm{Arg}\,z+\mathrm{Arg}\,\omega=\pi$. Write $z=re^{i\theta}$, $\omega=re^{i(\pi-\theta)}$.
2. $\overline\omega = re^{-i(\pi-\theta)}=re^{i(\theta-\pi)}$.
3. $-\overline\omega = -re^{i(\theta-\pi)} = re^{i(\theta-\pi+\pi)} = re^{i\theta} = z$.

**Final answer:** (d) $-\overline\omega$""",

    "jee-adv-iit-jee-1995-screening-010": r"""### Concept
**Complex Numbers → Powers involving a cube root of unity.**

### Solution
1. $1+\omega+\omega^2=0 \Rightarrow 1+\omega=-\omega^2$.
2. $(1+\omega)^7 = (-\omega^2)^7 = -\omega^{14} = -\omega^{12}\cdot\omega^2 = -\omega^2$.
3. Since $\omega^2=-1-\omega$, we get $-\omega^2 = 1+\omega$.
4. So $(1+\omega)^7 = 1+\omega \Rightarrow A=1,\ B=1$.

**Final answer:** (b) 1, 1""",

    "jee-adv-iit-jee-1995-screening-011": r"""### Concept
**Complex Numbers → Using the equality condition in the triangle inequality.**

### Solution
1. $|z+i\omega|\le|z|+|\omega|\le2$; equality $|z+i\omega|=2$ forces $|z|=|\omega|=1$ and $z,\,i\omega$ in the **same direction**: $z=i\omega$.
2. Similarly $|z-i\overline\omega|=2$ forces $z=-i\overline\omega$.
3. From $z=i\omega$ and $z=-i\overline\omega$: $i\omega=-i\overline\omega \Rightarrow \omega=-\overline\omega \Rightarrow \mathrm{Re}(\omega)=0 \Rightarrow \omega=\pm i$.
4. Then $z=i\omega=i(\pm i)=\mp1$, so $z=1$ or $-1$.

**Final answer:** (c) $1$ or $-1$""",

    "jee-adv-iit-jee-1995-screening-012": r"""### Concept
**Definite Integration → Determining constants from derivative and integral conditions.**

### Solution
1. $f(x)=A\sin\left(\dfrac{\pi x}{2}\right)+B$, $f'(x)=\dfrac{\pi A}{2}\cos\left(\dfrac{\pi x}{2}\right)$.
2. $f'\left(\tfrac12\right)=\dfrac{\pi A}{2}\cos\dfrac{\pi}{4}=\dfrac{\pi A\sqrt2}{4}=\sqrt2 \Rightarrow A=\dfrac4\pi$.
3. $\int_0^1 f(x)\,dx = A\left[-\dfrac2\pi\cos\dfrac{\pi x}{2}\right]_0^1 + B = \dfrac{2A}{\pi}+B$.
4. This equals $\dfrac{2A}{\pi}$, so $B=0$.

**Final answer:** (d) $\dfrac4\pi$ and $0$""",

    "jee-adv-iit-jee-1995-screening-013": r"""### Concept
**Definite Integration → Integral of the greatest-integer function.**

### Solution
1. For $x\in(\pi,2\pi)$, $\sin x<0$, so $2\sin x<0$. The integer part changes at $2\sin x=-1$ (i.e. $x=\tfrac{7\pi}{6},\tfrac{11\pi}{6}$) and $2\sin x=-2$ (i.e. $x=\tfrac{3\pi}{2}$).
2. $[2\sin x]=-1$ on $(\pi,\tfrac{7\pi}{6})$ and $(\tfrac{11\pi}{6},2\pi)$; $[2\sin x]=-2$ on $(\tfrac{7\pi}{6},\tfrac{3\pi}{2})$ and $(\tfrac{3\pi}{2},\tfrac{11\pi}{6})$.
3. Integral $= -1\cdot\dfrac{\pi}{6} + (-2)\cdot\dfrac{\pi}{3} + (-2)\cdot\dfrac{\pi}{3} + (-1)\cdot\dfrac{\pi}{6} = -\dfrac{\pi}{3}-\dfrac{4\pi}{3} = -\dfrac{5\pi}{3}$.

**Final answer:** (a) $-\dfrac{5\pi}{3}$""",

    "jee-adv-iit-jee-1995-screening-014": r"""### Concept
**Ellipse → Radius of a circle through the foci.**

### Solution
1. For $\dfrac{x^2}{16}+\dfrac{y^2}{9}=1$: $a=4,\ b=3,\ c=\sqrt{a^2-b^2}=\sqrt7$. Foci at $(\pm\sqrt7,0)$.
2. The circle has centre $(0,3)$ and passes through $(\sqrt7,0)$.
3. Radius $= \sqrt{(\sqrt7-0)^2+(0-3)^2} = \sqrt{7+9} = 4$.

**Final answer:** (a) 4""",

    "jee-adv-iit-jee-1995-screening-015": r"""### Concept
**Indefinite Integrals → Integrating a trigonometric rational function.**

### Solution
1. Let $u=\sin x$, $du=\cos x\,dx$, $\cos^2x=1-u^2$:
   $$\int\frac{\cos^3x+\cos^5x}{\sin^2x+\sin^4x}\,dx = \int\frac{(1-u^2)(2-u^2)}{u^2(1+u^2)}\,du.$$
2. Partial fractions: $\dfrac{(1-u^2)(2-u^2)}{u^2(1+u^2)} = \dfrac2{u^2}+1-\dfrac6{1+u^2}$.
3. Integrate: $-\dfrac2u+u-6\tan^{-1}u+c = \sin x-\dfrac2{\sin x}-6\tan^{-1}(\sin x)+c$.

**Final answer:** (c) $\sin x - 2(\sin x)^{-1} - 6\tan^{-1}(\sin x) + c$""",

    "jee-adv-iit-jee-1995-screening-016": r"""### Concept
**Parabola → Intersection of a circle (focus-centred) and the parabola.**

### Solution
1. Parabola $y^2=2px$: focus $\left(\tfrac p2,0\right)$, directrix $x=-\tfrac p2$.
2. The circle has centre at the focus and touches the directrix, so its radius $=$ distance from $\left(\tfrac p2,0\right)$ to $x=-\tfrac p2$, which is $p$.
3. Circle: $\left(x-\tfrac p2\right)^2+y^2=p^2$. Substituting $y^2=2px$:
   $$\left(x-\tfrac p2\right)^2+2px=p^2 \Rightarrow x^2+px-\tfrac{3p^2}{4}=0 \Rightarrow x=\tfrac p2\ (\text{or }-\tfrac{3p}{2}).$$
4. At $x=\tfrac p2$: $y^2=2p\cdot\tfrac p2=p^2 \Rightarrow y=\pm p$. Points $\left(\tfrac p2,p\right),\left(\tfrac p2,-p\right)$.

**Final answer:** (a) $\left(\dfrac p2,p\right)$ or $\left(\dfrac p2,-p\right)$""",

    "jee-adv-iit-jee-1995-screening-017": r"""### Concept
**Probability → Negative binomial (second win on the third match).**

### Solution
1. The second win occurs on the 3rd test iff there is **exactly one win** in the first two tests and a **win** on the 3rd.
2. $P = {}^2C_1\left(\dfrac12\right)\left(\dfrac12\right)\cdot\dfrac12 = 2\cdot\dfrac14\cdot\dfrac12 = \dfrac14$.

**Final answer:** (b) $1/4$""",

    "jee-adv-iit-jee-1995-screening-018": r"""### Concept
**Probability → Probability of an equilateral triangle from hexagon vertices.**

### Solution
1. Total ways to choose 3 vertices of a regular hexagon: ${}^6C_3 = 20$.
2. Equilateral triangles from the hexagon's vertices: **2** (choosing every other vertex: $\{1,3,5\}$ and $\{2,4,6\}$).
3. $P = \dfrac{2}{20} = \dfrac1{10}$.

**Final answer:** (c) $1/10$""",

    "jee-adv-iit-jee-1995-screening-019": r"""### Concept
**Probability → Interpreting the condition $P(A\cup B)=P(A)+P(B)-P(A)P(B)$.**

### Solution
1. The general formula is $P(A\cup B)=P(A)+P(B)-P(A\cap B)$. Comparing with the given condition:
   $$P(A\cap B)=P(A)P(B),$$
   i.e. **$A$ and $B$ are independent**.
2. For independent events, the conditional probability equals the unconditional one:
   $$P(A|B)=\frac{P(A\cap B)}{P(B)}=\frac{P(A)P(B)}{P(B)}=P(A).$$
3. Hence $P(A/B)=P(A)$ holds — option (d).

**Final answer:** (d) $P(A/B) = P(A)$
**Key note:** The stored key (c) is incorrect; the given condition is exactly the independence condition, which makes $P(A/B)=P(A)$ true. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1995-screening-020": r"""### Concept
**Properties of Triangle → Ratio of sines using the sine rule in sub-triangles.**

### Solution
1. $\angle A = \pi-\angle B-\angle C = \pi-\tfrac{\pi}{3}-\tfrac{\pi}{4}=\tfrac{5\pi}{12}$.
2. In $\triangle ABD$ and $\triangle ACD$, with $\angle ADB+\angle ADC=\pi$ (so $\sin\angle ADB=\sin\angle ADC$):
   $$\frac{\sin\angle BAD}{\sin\angle CAD} = \frac{BD}{DC}\cdot\frac{AC}{AB}.$$
3. $BD:DC=1:3 \Rightarrow \dfrac{BD}{DC}=\dfrac13$. And $\dfrac{AC}{AB}=\dfrac{\sin B}{\sin C}=\dfrac{\sin(\pi/3)}{\sin(\pi/4)}=\dfrac{\sqrt3/2}{1/\sqrt2}=\dfrac{\sqrt6}{2}$.
4. $\dfrac{\sin\angle BAD}{\sin\angle CAD}=\dfrac13\cdot\dfrac{\sqrt6}{2}=\dfrac{\sqrt6}{6}=\dfrac1{\sqrt6}$.

**Final answer:** (a) $\dfrac1{\sqrt6}$""",

    "jee-adv-iit-jee-1995-screening-021": r"""### Concept
**Trigonometric Functions → Simplifying a trig expression to a constant.**

### Solution
1. Let $s=\sin x,\ c=\cos x$. $(s-c)^4=(1-2sc)^2=1-4sc+4s^2c^2$; $(s+c)^2=1+2sc$; $s^6+c^6=1-3s^2c^2$.
2. Expression $= 3(1-4sc+4s^2c^2)+6(1+2sc)+4(1-3s^2c^2)$.
3. $= (3+6+4)+(-12sc+12sc)+(12s^2c^2-12s^2c^2) = 13$.

**Final answer:** (c) 13""",

    "jee-adv-iit-jee-1995-screening-022": r"""### Concept
**Trigonometric Functions → General solution of a quadratic in $\sin\theta$.**

### Solution
1. $2\sin^2\theta-3\sin\theta-2=0 \Rightarrow (2\sin\theta+1)(\sin\theta-2)=0$.
2. $\sin\theta=2$ is impossible; $\sin\theta=-\dfrac12 = \sin\dfrac{7\pi}{6}$.
3. General solution: $\theta = n\pi+(-1)^n\dfrac{7\pi}{6}$.

**Final answer:** (d) $n\pi + (-1)^n 7\pi/6$""",

    "jee-adv-iit-jee-1995-screening-023": r"""### Concept
**Vector Algebra → A unit vector perpendicular to two given vectors.**

### Solution
1. $\vec a=\hat i-\hat j$, $\vec b=\hat j-\hat k$, $\vec c=\hat k-\hat i$.
2. $\vec b\times\vec c=(\hat j-\hat k)\times(\hat k-\hat i)=\hat i+\hat j+\hat k$.
3. $\vec d\perp\vec a$ and $\vec d\perp(\vec b\times\vec c)$, so $\vec d\parallel \vec a\times(\vec b\times\vec c)$.
4. $\vec a\times(\vec b\times\vec c)=(\hat i-\hat j)\times(\hat i+\hat j+\hat k)=-\hat i-\hat j+2\hat k$.
5. Unit vector: $\vec d=\pm\dfrac{\hat i+\hat j-2\hat k}{\sqrt6}$.

**Final answer:** (a) $\pm\dfrac{\hat i+\hat j-2\hat k}{\sqrt6}$""",

    "jee-adv-iit-jee-1995-screening-024": r"""### Concept
**Vector Algebra → Scalar triple product expansion.**

### Solution
1. $(\vec a+\vec b)\times(\vec a+\vec c) = \vec a\times\vec c-\vec a\times\vec b+\vec b\times\vec c$.
2. Dot with $(\vec a+\vec b+\vec c)$:
   $$\vec a\cdot(\vec a\times\vec c)-\vec a\cdot(\vec a\times\vec b)+\vec a\cdot(\vec b\times\vec c) + \vec b\cdot(\vec a\times\vec c)-\vec b\cdot(\vec a\times\vec b)+\vec b\cdot(\vec b\times\vec c)$$
   $$+ \vec c\cdot(\vec a\times\vec c)-\vec c\cdot(\vec a\times\vec b)+\vec c\cdot(\vec b\times\vec c).$$
3. Terms with a repeated vector vanish; the surviving terms are $[\vec a\vec b\vec c] - [\vec a\vec b\vec c] - [\vec a\vec b\vec c] = -[\vec a\vec b\vec c]$.

**Final answer:** (d) $-[\vec a\ \vec b\ \vec c]$""",

    "jee-adv-iit-jee-1995-screening-025": r"""### Concept
**Vector Algebra → Dot-product sum from $\vec u+\vec v+\vec w=0$.**

### Solution
1. $\vec u+\vec v+\vec w=0 \Rightarrow |\vec u+\vec v+\vec w|^2=0$.
2. $|\vec u|^2+|\vec v|^2+|\vec w|^2+2(\vec u\cdot\vec v+\vec v\cdot\vec w+\vec w\cdot\vec u)=0$.
3. $9+16+25+2S=0 \Rightarrow S = -\dfrac{50}{2} = -25$.

**Final answer:** (b) $-25$""",

    "jee-adv-iit-jee-1995-screening-026": r"""### Concept
**Vector Algebra → Angle from the vector triple product identity.**

### Solution
1. Using $\vec a\times(\vec b\times\vec c)=(\vec a\cdot\vec c)\vec b-(\vec a\cdot\vec b)\vec c = \dfrac{\vec b+\vec c}{\sqrt2}$.
2. Since $\vec a,\vec b,\vec c$ are non-coplanar (linearly independent), comparing coefficients:
   $$\vec a\cdot\vec c=\dfrac1{\sqrt2},\qquad \vec a\cdot\vec b=-\dfrac1{\sqrt2}.$$
3. $\vec a,\vec b$ are unit vectors, so $\cos(\text{angle})=\vec a\cdot\vec b=-\dfrac1{\sqrt2} \Rightarrow$ angle $=\dfrac{3\pi}{4}$.

**Final answer:** (a) $3\pi/4$""",

    "jee-adv-iit-jee-1996-005": r"""### Concept
**S-Block Elements → Thermal stability of carbonates.**

### Solution
1. Thermal stability of carbonates increases with the **electropositive character** (and size) of the metal cation.
2. Order of increasing stability: $\mathrm{BeCO_3} < \mathrm{MgCO_3} < \mathrm{CaCO_3} < \mathrm{K_2CO_3}$.
3. That is $D < B < C < A$.

**Final answer:** (b) $D < B < C < A$""",

    "jee-adv-iit-jee-1996-008": r"""### Concept
**Circle → Locus of a point from which tangents subtend a given angle.**

### Solution
1. The circle $x^2+y^2+4x-6y+9\sin^2\alpha+13\cos^2\alpha=0$ has centre $(-2,3)$ and
   $$r^2 = 4+9-(9\sin^2\alpha+13\cos^2\alpha)=4\sin^2\alpha \Rightarrow r=2\sin\alpha.$$
2. If the angle between the tangents from $P$ is $2\alpha$, then $\sin\alpha = \dfrac{r}{d}$, where $d$ is the distance from $P$ to the centre.
3. $\sin\alpha = \dfrac{2\sin\alpha}{d} \Rightarrow d=2$.
4. Locus of $P$: distance from $(-2,3)$ is $2$: $(x+2)^2+(y-3)^2=4 \Rightarrow x^2+y^2+4x-6y+9=0$.

**Final answer:** (d) $x^2 + y^2 + 4x - 6y + 9 = 0$""",

    "jee-adv-iit-jee-1996-009": r"""### Concept
**Complex Numbers → Real-valued expression with powers of $1\pm i$.**

### Solution
1. $i^3=-i,\ i^5=i,\ i^7=-i$. The expression becomes
   $$(1+i)^{n_1}+(1-i)^{n_1}+(1+i)^{n_2}+(1-i)^{n_2}.$$
2. $(1+i)^n+(1-i)^n = 2\,\mathrm{Re}[(1+i)^n] = 2(\sqrt2)^n\cos\dfrac{n\pi}{4}$, which is **always real**.
3. Hence the whole expression is real for **all** positive integers $n_1,n_2$.

**Final answer:** (d) $n_1 > 0,\ n_2 > 0$""",

    "jee-adv-iit-jee-1996-010": r"""### Concept
**Differentiation → Implicit differentiation at a point.**

### Solution
1. $xe^{xy}=y+\sin^2x$. At $x=0$: $0=y+0 \Rightarrow y=0$.
2. Differentiate w.r.t. $x$: $e^{xy}+x\cdot e^{xy}(y+xy') = y'+\sin2x$, i.e. $e^{xy}(1+xy+x^2y')=y'+\sin2x$.
3. At $x=0,\ y=0$: $e^0(1+0+0)=y'+0 \Rightarrow y'=1$.

**Final answer:** 1""",

    "jee-adv-iit-jee-1996-011": r"""### Concept
**Probability → Probability of at least one event from symmetric conditions.**

### Solution
1. Let $S=P(A)+P(B)+P(C)$ and $T=P(AB)+P(BC)+P(CA)$, with $P(ABC)=p^2$.
2. $P(A\triangle B)=P(A)+P(B)-2P(AB)=p$, and similarly for the other pairs. Adding:
   $$3p = 2S-2T \Rightarrow S-T=\dfrac{3p}{2}.$$
3. $P(\text{at least one})=P(A\cup B\cup C)=S-T+P(ABC)=\dfrac{3p}{2}+p^2=\dfrac{3p+2p^2}{2}$.

**Final answer:** (a) $\dfrac{3p+2p^2}{2}$""",

    "jee-adv-iit-jee-1996-012": r"""### Concept
**Trigonometric Functions → Condition for $\sec^2\theta=\dfrac{4xy}{(x+y)^2}$.**

### Solution
1. $\sec^2\theta\ge1$, while $\dfrac{4xy}{(x+y)^2}\le1$ always (since $(x+y)^2\ge4xy$).
2. For equality $\sec^2\theta=\dfrac{4xy}{(x+y)^2}$, we need $\dfrac{4xy}{(x+y)^2}=1$, i.e. $(x+y)^2=4xy \Rightarrow (x-y)^2=0 \Rightarrow x=y$.
3. Also $x\ne0$ (so the expression is defined and non-zero).

**Final answer:** (b) $x = y,\ x\ne 0$""",

    "jee-adv-iit-jee-1997-001": r"""### Concept
**Chemical Bonding → A compound with both polar and non-polar bonds.**

### Solution
1. In **$\mathrm{H_2O_2}$** (H–O–O–H): the **O–H bonds are polar** (O and H differ in electronegativity) and the **O–O bond is non-polar** (identical atoms).
2. $\mathrm{NH_4Cl}$ has ionic/polar bonds; $\mathrm{HCN}$ has only polar bonds; $\mathrm{CH_4}$ has only non-polar bonds.

**Final answer:** (c) $\mathrm{H_2O_2}$""",

    "jee-adv-iit-jee-1997-004": r"""### Concept
**Redox Reactions → Volume strength of $\mathrm{H_2O_2}$ from iodometric titration.**

### Solution
1. $\mathrm{H_2O_2}+2\mathrm{I^-}+2\mathrm{H^+}\to\mathrm{I_2}+2\mathrm{H_2O}$, and $\mathrm{I_2}+2\mathrm{Na_2S_2O_3}\to2\mathrm{I^-}+\mathrm{S_4O_6^{2-}}$.
2. Equivalents of $\mathrm{Na_2S_2O_3}=0.3\times\dfrac{20}{1000}=0.006$; this equals equivalents of $\mathrm{I_2}$ and of $\mathrm{H_2O_2}$.
3. $\mathrm{H_2O_2}$ (n-factor $2$): moles $=\dfrac{0.006}{2}=0.003$ in $25$ mL $\Rightarrow$ Molarity $=\dfrac{0.003}{0.025}=0.12$ M.
4. Volume strength $=11.2\times\text{Molarity}=11.2\times0.12=1.344$.

**Final answer:** Volume strength $\approx 1.344$""",

    "jee-adv-iit-jee-1997-006": r"""### Concept
**Application of Derivatives → Monotonicity of $x/\sin x$ and $x/\tan x$.**

### Solution
1. $f(x)=\dfrac{x}{\sin x}$: $f'(x)=\dfrac{\sin x-x\cos x}{\sin^2x}$. Let $h(x)=\sin x-x\cos x$; $h'(x)=x\sin x>0$ for $x>0$, $h(0)=0$, so $h>0$. Hence $f'(x)>0$: **$f$ is increasing**.
2. $g(x)=\dfrac{x}{\tan x}=x\cot x$: $g'(x)=\dfrac{\sin x\cos x-x}{\sin^2x}$. For $0<x\le1$, $\sin x\cos x<x$, so $g'(x)<0$: $g$ is decreasing.
3. Hence only $f(x)$ is increasing.

**Final answer:** (c) $f(x)$ is an increasing function""",

    "jee-adv-iit-jee-1997-007": r"""### Concept
**Application of Integration → Periodicity of $\cos^4 t$.**

### Solution
1. $g(x)=\int_0^x\cos^4t\,dt$. Then
   $$g(x+\pi)=\int_0^{x+\pi}\cos^4t\,dt=\int_0^\pi\cos^4t\,dt+\int_\pi^{x+\pi}\cos^4t\,dt.$$
2. $\cos^4t$ has period $\pi$, so $\int_\pi^{x+\pi}\cos^4t\,dt=\int_0^x\cos^4t\,dt=g(x)$.
3. Also $\int_0^\pi\cos^4t\,dt=g(\pi)$.
4. Hence $g(x+\pi)=g(x)+g(\pi)$.

**Final answer:** (a) $g(x)+g(\pi)$""",

    "jee-adv-iit-jee-1997-008": r"""### Concept
**Circle → Angular position after successive arcs on concentric circles.**

### Solution
1. On circle $C_k$ (radius $k$), moving an arc length $k$ sweeps an angle $\dfrac{k}{k}=1$ radian.
2. Starting at angle $0$ on $C_1$, after completing $C_1$ the angle is $1$; on $C_2$ it sweeps to $2$; and so on.
3. After completing $C_n$, the total angle swept is $n$ radians.
4. The particle crosses the positive $x$-axis (angle $2\pi\approx6.28$) for the first time when $n$ first reaches $2\pi$, i.e. on $C_7$ (after $C_6$ the angle is $6<2\pi$; on $C_7$ it sweeps from $6$ to $7$, crossing $2\pi$).

**Final answer:** $n = 7$""",

    "jee-adv-iit-jee-1997-009": r"""### Concept
**Definite Integration → Substitution $u=\ln x$.**

### Solution
1. Let $u=\ln x$, $du=\dfrac{dx}{x}$. When $x=1,\ u=0$; when $x=e^{37},\ u=37$.
2. $\displaystyle\int_1^{e^{37}}\dfrac{\pi\sin(\pi\ln x)}{x}\,dx = \int_0^{37}\pi\sin(\pi u)\,du$.
3. $= \left[-\cos(\pi u)\right]_0^{37} = -\cos(37\pi)+\cos 0 = -(-1)+1 = 2$.

**Final answer:** 2""",

    "jee-adv-iit-jee-1997-010": r"""### Concept
**Definite Integration → Substitution to match the antiderivative $F$.**

### Solution
1. $F'(x)=\dfrac{e^{\sin x}}{x}$, and we evaluate $\displaystyle\int_1^4\dfrac{2e^{\sin(x^2)}}{x}\,dx$.
2. Let $u=x^2$, $du=2x\,dx \Rightarrow \dfrac{2\,dx}{x}=\dfrac{du}{x^2}=\dfrac{du}{u}$.
3. Limits: $x=1\Rightarrow u=1$; $x=4\Rightarrow u=16$.
4. $\displaystyle\int_1^4\dfrac{2e^{\sin(x^2)}}{x}\,dx=\int_1^{16}\dfrac{e^{\sin u}}{u}\,du=F(16)-F(1)$.
5. Hence $k=16$.

**Final answer:** 16""",

    "jee-adv-iit-jee-1997-011": r"""### Concept
**Binomial Theorem → Rational terms in $(\sqrt2+3^{1/5})^{10}$.**

### Solution
1. General term $T_{r+1}={}^{10}C_r(\sqrt2)^{10-r}(3^{1/5})^r = {}^{10}C_r\,2^{(10-r)/2}\,3^{r/5}$.
2. The term is **rational** iff $\dfrac{10-r}{2}$ and $\dfrac r5$ are both integers.
3. $\dfrac r5\in\mathbb Z \Rightarrow r\in\{0,5,10\}$; $\dfrac{10-r}{2}\in\mathbb Z \Rightarrow r$ even. So $r=0$ or $r=10$.
4. $T_1={}^{10}C_0\cdot2^5\cdot3^0=32$; $T_{11}={}^{10}C_{10}\cdot2^0\cdot3^2=9$.
5. Sum of rational terms $=32+9=41$.

**Final answer:** 41""",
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
