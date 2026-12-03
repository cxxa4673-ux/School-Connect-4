#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 9: 50 questions, 1999-2000). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b9.py [--dry]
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
    "jee-adv-iit-jee-1999-011": r"""### Concept
**Circle → Chords from a point bisected by the x-axis.**

### Solution
1. The circle is $x^2+y^2=px+qy \Rightarrow \left(x-\tfrac p2\right)^2+\left(y-\tfrac q2\right)^2=\tfrac{p^2+q^2}{4}$, centre $\left(\tfrac p2,\tfrac q2\right)$.
2. Let a chord from $(p,q)$ have midpoint $(h,0)$ on the $x$-axis. The chord is perpendicular to the radius joining the centre to $(h,0)$, and passes through $(p,q)$ and $(h,0)$.
3. Direction of chord $=(h-p,\,-q)$; radius direction $=\left(h-\tfrac p2,\,-\tfrac q2\right)$. Perpendicularity:
   $$(h-p)\left(h-\tfrac p2\right)+\tfrac{q^2}{2}=0 \Rightarrow 2h^2-3ph+p^2+q^2=0.$$
4. For **two distinct** chords, this quadratic in $h$ must have two distinct real roots:
   $$\Delta = 9p^2-8(p^2+q^2)>0 \Rightarrow p^2-8q^2>0 \Rightarrow p^2>8q^2.$$

**Final answer:** (d) $p^2 > 8q^2$""",

    "jee-adv-iit-jee-1999-012": r"""### Concept
**Complex Numbers → Powers of a cube root of unity.**

### Solution
1. $-\dfrac12+\dfrac{i\sqrt3}{2}=e^{i2\pi/3}=\omega$, a cube root of unity ($\omega^3=1$).
2. $\omega^{334}=\omega^{333}\cdot\omega=\omega$ (since $333$ is a multiple of 3); $\omega^{365}=\omega^{363}\cdot\omega^2=\omega^2$.
3. Expression $=4+5\omega+3\omega^2$. Using $\omega^2=-1-\omega$:
   $$4+5\omega+3(-1-\omega)=4+5\omega-3-3\omega=1+2\omega.$$
4. $1+2\omega=1+2\left(-\tfrac12+\tfrac{i\sqrt3}{2}\right)=1-1+i\sqrt3=i\sqrt3$.

**Final answer:** (c) $i\sqrt3$""",

    "jee-adv-iit-jee-1999-013": r"""### Concept
**Definite Integration → Integral of the greatest-integer function.**

### Solution
1. On $\left(\tfrac{\pi}{2},\tfrac{3\pi}{2}\right)$, $2\sin x$ decreases from $2$ to $-2$, crossing $1,\,0,\,-1$ at $x=\tfrac{5\pi}{6},\,\pi,\,\tfrac{7\pi}{6}$.
2. $[2\sin x]=1$ on $\left(\tfrac{\pi}{2},\tfrac{5\pi}{6}\right)$; $=0$ on $\left(\tfrac{5\pi}{6},\pi\right)$; $=-1$ on $\left(\pi,\tfrac{7\pi}{6}\right)$; $=-2$ on $\left(\tfrac{7\pi}{6},\tfrac{3\pi}{2}\right)$.
3. Integral $=1\cdot\dfrac{\pi}{3}+0+(-1)\cdot\dfrac{\pi}{6}+(-2)\cdot\dfrac{\pi}{3}=\dfrac{\pi}{3}-\dfrac{\pi}{6}-\dfrac{2\pi}{3}=-\dfrac{\pi}{2}$.

**Final answer:** (c) $-\pi/2$""",

    "jee-adv-iit-jee-1999-014": r"""### Concept
**Definite Integration → Using $1+\cos x=2\cos^2(x/2)$.**

### Solution
1. $\dfrac{1}{1+\cos x}=\dfrac{1}{2\cos^2(x/2)}=\dfrac12\sec^2\!\left(\dfrac x2\right)$.
2. $\displaystyle\int_{\pi/4}^{3\pi/4}\dfrac{dx}{1+\cos x}=\left[\tan\dfrac x2\right]_{\pi/4}^{3\pi/4}=\tan\dfrac{3\pi}{8}-\tan\dfrac{\pi}{8}$.
3. $\tan\dfrac{3\pi}{8}=\cot\dfrac{\pi}{8}$, so the difference $=\cot\dfrac{\pi}{8}-\tan\dfrac{\pi}{8}=\dfrac{\cos(\pi/4)}{\tfrac12\sin(\pi/4)}=2$.

**Final answer:** (a) $2$""",

    "jee-adv-iit-jee-1999-015": r"""### Concept
**Differential Equations → Checking a solution of $(y')^2-xy'+y=0$.**

### Solution
1. Substitute $y=2x-4$, so $y'=2$:
   $$(y')^2-xy'+y = 4-2x+(2x-4)=0.$$
2. The equation is satisfied, so $y=2x-4$ is a solution.

**Final answer:** (c) $y = 2x - 4$""",

    "jee-adv-iit-jee-1999-016": r"""### Concept
**Differential Equations → Order from the number of parameters.**

### Solution
1. The family $y^2=2c(x+\sqrt c)$ depends on a **single** arbitrary parameter $c$.
2. Eliminating $c$ gives a differential equation of **order 1**.

**Final answer:** (a) order $1$""",

    "jee-adv-iit-jee-1999-017": r"""### Concept
**Ellipse → Points where tangents are parallel to a given line.**

### Solution
1. For $4x^2+9y^2=1$, differentiate: $8x+18yy'=0 \Rightarrow y'=-\dfrac{4x}{9y}$.
2. The line $8x=9y$ has slope $\dfrac89$. Set $y'=\dfrac89$:
   $$-\frac{4x}{9y}=\frac89 \Rightarrow -4x=8y \Rightarrow x=-2y.$$
3. Substitute into $4x^2+9y^2=1$: $4(4y^2)+9y^2=25y^2=1 \Rightarrow y=\pm\dfrac15,\ x=\mp\dfrac25$.
4. Points: $\left(\tfrac25,-\tfrac15\right)$ and $\left(-\tfrac25,\tfrac15\right)$.

**Final answer:** (b) $\left(-\dfrac25,\dfrac15\right)$""",

    "jee-adv-iit-jee-1999-018": r"""### Concept
**Hyperbola → Intersection of normals at two points with complementary parameters.**

### Solution
1. For $\dfrac{x^2}{a^2}-\dfrac{y^2}{b^2}=1$, the normal at $(a\sec\theta,\,b\tan\theta)$ is
   $$\frac{a^2 x}{a\sec\theta}+\frac{b^2 y}{b\tan\theta}=a^2+b^2 \Rightarrow ax\cos\theta+\frac{b y}{\tan\theta}=a^2+b^2.$$
2. With $\theta+\phi=\dfrac\pi2$, the normals at $P$ and $Q$ intersect at $(h,k)$. Solving the two normal equations and using $\phi=\dfrac\pi2-\theta$ (so $\sec\phi=\csc\theta,\ \tan\phi=\cot\theta$), the $y$-coordinate of the intersection is
   $$k=-\frac{a^2+b^2}{b}.$$

**Final answer:** (d) $-\left(\dfrac{a^2+b^2}{b}\right)$""",

    "jee-adv-iit-jee-1999-019": r"""### Concept
**Hyperbola → Pair of tangents from the pole of a chord of contact.**

### Solution
1. For $x^2-y^2=9$, the polar (chord of contact) of $(x_1,y_1)$ is $xx_1-yy_1=9$.
2. Given the chord of contact is $x=9$ (i.e. $x\cdot1-y\cdot0=9$), the pole is $(x_1,y_1)=(1,0)$.
3. The pair of tangents from $(x_1,y_1)$ to $x^2-y^2=9$ is
   $$(xx_1-yy_1-9)^2=(x^2-y^2-9)(x_1^2-y_1^2-9).$$
4. With $(1,0)$: $(x-9)^2=(x^2-y^2-9)(1-9)=-8(x^2-y^2-9)$.
5. $x^2-18x+81=-8x^2+8y^2+72 \Rightarrow 9x^2-8y^2-18x+9=0$.

**Final answer:** (b) $9x^2 - 8y^2 - 18x + 9 = 0$""",

    "jee-adv-iit-jee-1999-020": r"""### Concept
**Inverse Trigonometric Functions → Solving an equation with $\tan^{-1}$ and $\sin^{-1}$.**

### Solution
1. Let $A=\tan^{-1}\sqrt{x(x+1)}$ and $B=\sin^{-1}\sqrt{x^2+x+1}$. Given $A+B=\dfrac\pi2$, so $\sin B=\cos A$.
2. $\sin B=\sqrt{x^2+x+1}$ and $\cos A=\dfrac{1}{\sqrt{1+\tan^2 A}}=\dfrac{1}{\sqrt{1+x(x+1)}}=\dfrac{1}{\sqrt{x^2+x+1}}$.
3. $\sqrt{x^2+x+1}=\dfrac{1}{\sqrt{x^2+x+1}} \Rightarrow x^2+x+1=1 \Rightarrow x^2+x=0 \Rightarrow x=0$ or $x=-1$.
4. Domain check: $\tan^{-1}$ needs $x(x+1)\ge0$; $\sin^{-1}$ needs $x^2+x+1\le1$ (i.e. $x^2+x\le0$). Both $x=0$ and $x=-1$ satisfy → **2** real solutions.

**Final answer:** (c) two""",

    "jee-adv-iit-jee-1999-021": r"""### Concept
**Binomial Theorem → Coefficients of $x$ and $x^2$ in $(1+x)^m(1-x)^n$.**

### Solution
1. Coefficient of $x$: $m-n=3$.
2. Coefficient of $x^2$: ${}^mC_2+{}^nC_2-mn=-6$.
3. ${}^mC_2+{}^nC_2-mn=\dfrac{m(m-1)+n(n-1)-2mn}{2}=\dfrac{(m-n)^2-(m+n)}{2}$.
4. With $m-n=3$: $\dfrac{9-(m+n)}{2}=-6 \Rightarrow m+n=21$.
5. Solving $m-n=3,\ m+n=21$: $m=12$.

**Final answer:** (c) $12$""",

    "jee-adv-iit-jee-1999-022": r"""### Concept
**Parabola → Eliminating the parameter from parametric equations.**

### Solution
1. $x=t^2+t+1,\ y=t^2-t+1$. Then $x+y=2t^2+2$ and $x-y=2t \Rightarrow t=\dfrac{x-y}{2}$.
2. $x+y=2\left(\dfrac{x-y}{2}\right)^2+2=\dfrac{(x-y)^2}{2}+2$.
3. $(x-y)^2=2(x+y)-4=2(x+y-2)$, which is the equation of a **parabola** (in rotated coordinates).

**Final answer:** (c) a parabola""",

    "jee-adv-iit-jee-1999-023": r"""### Concept
**Probability → Divisibility of $7^m+7^n$ by 5.**

### Solution
1. $7\equiv2\pmod5$, and powers of 2 mod 5 cycle as $2,4,3,1$ (period 4).
2. $7^m+7^n\equiv0\pmod5 \Leftrightarrow 2^m+2^n\equiv0 \Leftrightarrow 2^n\equiv-2^m$.
3. For each residue of $m$ mod 4, exactly **one** residue of $n$ mod 4 satisfies this.
4. $m,n\in\{1,\dots,100\}$: each residue class mod 4 has 25 members. Favorable pairs $=100\times25=2500$; total $=10000$.
5. $P=\dfrac{2500}{10000}=\dfrac14$.

**Final answer:** (a) $1/4$""",

    "jee-adv-iit-jee-1999-024": r"""### Concept
**Probability → Relating probabilities of passing in at least/exactly some subjects.**

### Solution
1. Let $P(\text{exactly one})=a$, $P(\text{exactly two})=0.4$, $P(\text{exactly three})=b$.
2. At least one: $a+0.4+b=0.75 \Rightarrow a+b=0.35$. At least two: $0.4+b=0.5 \Rightarrow b=0.1$.
3. $P(\text{exactly three})=pmc=b=0.1=\dfrac1{10}$.

**Final answer:** (c) $pmc = 1/10$""",

    "jee-adv-iit-jee-1999-025": r"""### Concept
**Quadratic Equations → Roots real and less than 3.**

### Solution
1. $x^2-2ax+a^2+a-3=0$. Discriminant $=4a^2-4(a^2+a-3)=-4a+12\ge0 \Rightarrow a\le3$.
2. Roots $=a\pm\sqrt{3-a}$. Both roots $<3$ requires the larger root $a+\sqrt{3-a}<3$.
3. Let $f(a)=a+\sqrt{3-a}$. $f'(a)=1-\dfrac{1}{2\sqrt{3-a}}>0$ for $a<\tfrac{11}{4}$, and $f(2)=3$.
4. So $f(a)<3 \Leftrightarrow a<2$. Hence $a<2$.

**Final answer:** (a) $a < 2$""",

    "jee-adv-iit-jee-1999-026": r"""### Concept
**Sequences & Series → Harmonic mean of the roots of a quadratic.**

### Solution
1. For roots $\alpha,\beta$: $\alpha+\beta=\dfrac{4+\sqrt5}{5+\sqrt2}$, $\alpha\beta=\dfrac{8+2\sqrt5}{5+\sqrt2}$.
2. Harmonic mean $=\dfrac{2\alpha\beta}{\alpha+\beta}=\dfrac{2(8+2\sqrt5)}{4+\sqrt5}=\dfrac{4(4+\sqrt5)}{4+\sqrt5}=4$.

**Final answer:** (b) $4$""",

    "jee-adv-iit-jee-1999-027": r"""### Concept
**Sequences & Series → Combined AP and HP.**

### Solution
1. AP $a_1,\dots,a_{10}$ from $2$ to $3$: $a_k=2+(k-1)\cdot\dfrac19$. So $a_4=2+\dfrac39=\dfrac73$.
2. HP $h_1,\dots,h_{10}$: $\dfrac1{h_k}$ is in AP from $\dfrac12$ to $\dfrac13$, with common difference $\dfrac{\tfrac13-\tfrac12}{9}=-\dfrac1{54}$.
3. $\dfrac1{h_7}=\dfrac12-6\cdot\dfrac1{54}=\dfrac12-\dfrac19=\dfrac7{18} \Rightarrow h_7=\dfrac{18}{7}$.
4. $a_4h_7=\dfrac73\cdot\dfrac{18}{7}=6$.

**Final answer:** (d) $6$""",

    "jee-adv-iit-jee-1999-028": r"""### Concept
**Sequences & Series → Bounding a partial sum of the harmonic series.**

### Solution
1. $a(n)=1+\dfrac12+\cdots+\dfrac1{2^n-1}$ is the harmonic sum up to $2^n-1$ terms, which grows like $\ln(2^n)=\,n\ln2$.
2. $a(100)\approx100\ln2\approx69.3<100$, so $a(100)\le100$ holds.
3. (Also $a(200)\approx200\ln2\approx138.6>100$.)

**Final answer:** (a) $a(100) \le 100$""",

    "jee-adv-iit-jee-1999-029": r"""### Concept
**Straight Lines → Collinearity of points from GP coordinates.**

### Solution
1. $x_1,x_2,x_3$ in GP with ratio $r$: $x_k=x_1r^{k-1}$. $y_1,y_2,y_3$ in GP with the **same** ratio $r$: $y_k=y_1r^{k-1}$.
2. Hence $y_k=\dfrac{y_1}{x_1}x_k$ for each $k$ — all three points satisfy $y=\dfrac{y_1}{x_1}x$.
3. Therefore the points **lie on a straight line**.

**Final answer:** (a) lie on a straight line""",

    "jee-adv-iit-jee-1999-030": r"""### Concept
**Straight Lines → Pair of lines through the right-angle vertex.**

### Solution
1. $PQ\perp PR$ (right angle at $P(2,1)$), and each makes $45^\circ$ with $QR:2x+y=3$ (slope $-2$).
2. The pair of lines through $P$ has homogeneous part $3x^2+8xy-3y^2=0=(3x-y)(x+3y)$, giving perpendicular slopes $3$ and $-\tfrac13$.
3. Check angle with slope $-2$: $\tan\theta=\left|\dfrac{3-(-2)}{1+3(-2)}\right|=\left|\dfrac5{-5}\right|=1 \Rightarrow \theta=45^\circ$ ✓.
4. The full pair (passing through $(2,1)$) is $3x^2-3y^2+8xy-20x-10y+25=0$.

**Final answer:** (b) $3x^2 - 3y^2 + 8xy - 20x - 10y + 25 = 0$""",

    "jee-adv-iit-jee-1999-031": r"""### Concept
**Straight Lines → Equal intercepts of a circle on two lines.**

### Solution
1. Circle $x^2+y^2-x+3y=0$: centre $\left(\tfrac12,-\tfrac32\right)$, $r^2=\tfrac52$. Origin lies on the circle.
2. Intercept on $L_2:x+y=1$: distance from centre to line $=\dfrac{|1/2-3/2-1|}{\sqrt2}=\sqrt2$; chord length $=2\sqrt{r^2-d^2}=2\sqrt{\tfrac52-2}=\sqrt2$.
3. For $L_1$ through origin (slope $m$), the second intersection gives intercept $\dfrac{|1-3m|}{\sqrt{1+m^2}}$.
4. Setting equal to $\sqrt2$: $(1-3m)^2=2(1+m^2) \Rightarrow 7m^2-6m-1=0 \Rightarrow m=1$ or $m=-\tfrac17$.
5. $m=1 \Rightarrow L_1:x-y=0$.

**Final answer:** (b) $x - y = 0$""",

    "jee-adv-iit-jee-1999-032": r"""### Concept
**Trigonometric Functions → Relation from roots being $\tan(P/2),\tan(Q/2)$.**

### Solution
1. In $\triangle PQR$, $\angle R=\dfrac\pi2 \Rightarrow P+Q=\dfrac\pi2 \Rightarrow \dfrac P2+\dfrac Q2=\dfrac\pi4$.
2. $\tan\left(\dfrac P2+\dfrac Q2\right)=\tan\dfrac\pi4=1=\dfrac{\tan\frac P2+\tan\frac Q2}{1-\tan\frac P2\tan\frac Q2}$.
3. So $\tan\dfrac P2+\tan\dfrac Q2=1-\tan\dfrac P2\tan\dfrac Q2 \Rightarrow (\text{sum})+(\text{product})=1$.
4. With sum $=-\dfrac ba$ and product $=\dfrac ca$: $-\dfrac ba+\dfrac ca=1 \Rightarrow c-b=a \Rightarrow a+b=c$.

**Final answer:** (a) $a + b = c$""",

    "jee-adv-iit-jee-1999-033": r"""### Concept
**Trigonometric Functions → Telescoping product using $\tan(\alpha/2)(1+\sec\alpha)=\tan\alpha$.**

### Solution
1. Key identity: $\tan\dfrac\alpha2(1+\sec\alpha)=\dfrac{\sin(\alpha/2)}{\cos(\alpha/2)}\cdot\dfrac{2\cos^2(\alpha/2)}{\cos\alpha}=\dfrac{\sin\alpha}{\cos\alpha}=\tan\alpha$.
2. Applying repeatedly:
   $$f_n(\theta)=\tan\frac\theta2(1+\sec\theta)(1+\sec2\theta)\cdots(1+\sec2^n\theta)=\tan\theta(1+\sec2\theta)\cdots=\tan2\theta(1+\sec4\theta)\cdots=\tan(2^n\theta).$$
3. $f_3\left(\dfrac{\pi}{32}\right)=\tan\left(8\cdot\dfrac{\pi}{32}\right)=\tan\dfrac\pi4=1$.

**Final answer:** (b) $f_3\left(\dfrac{\pi}{32}\right) = 1$""",

    "jee-adv-iit-jee-1999-034": r"""### Concept
**Vector Algebra → Unit vector coplanar with two vectors and perpendicular to one.**

### Solution
1. $\vec c$ is coplanar with $\vec a,\vec b$ and $\perp\vec a$, so $\vec c$ is along the component of $\vec b$ perpendicular to $\vec a$:
   $$\vec c \parallel \vec b-\frac{\vec a\cdot\vec b}{|\vec a|^2}\vec a.$$
2. $\vec a\cdot\vec b=(2)(1)+(1)(2)+(1)(-1)=3$, $|\vec a|^2=6$.
3. $\vec b-\dfrac36\vec a=(i+2j-k)-\dfrac12(2i+j+k)=\dfrac32(j-k)$.
4. Unit vector: $\vec c=\pm\dfrac{1}{\sqrt2}(j-k)$.

**Final answer:** (a) $\dfrac1{\sqrt2}(-j+k)$""",

    "jee-adv-iit-jee-1999-035": r"""### Concept
**Vector Algebra → Magnitude of a cross product using given conditions.**

### Solution
1. $\vec a=2i+j-2k,\ |\vec a|=3$; $\vec b=i+j$. $\vec a\times\vec b=2i-2j+k$, $|\vec a\times\vec b|=3$.
2. $\vec a\cdot\vec c=|\vec c| \Rightarrow |\vec a||\vec c|\cos\phi=|\vec c| \Rightarrow \cos\phi=\dfrac1{|\vec a|}=\dfrac13$.
3. $|\vec c-\vec a|^2=|\vec c|^2+|\vec a|^2-2\vec a\cdot\vec c=|\vec c|^2+9-2|\vec c|=8 \Rightarrow (|\vec c|-1)^2=0 \Rightarrow |\vec c|=1$.
4. $|(\vec a\times\vec b)\times\vec c|=|\vec a\times\vec b|\,|\vec c|\sin30^\circ=3\cdot1\cdot\dfrac12=\dfrac32$.

**Final answer:** (b) $3/2$""",

    "jee-adv-iit-jee-1999-036": r"""### Concept
**Vector Algebra → Comparing $|u|$ and $|v|$.**

### Solution
1. $\vec a,\vec b$ unit, non-collinear; let $\theta$ be the angle between them, $\vec a\cdot\vec b=\cos\theta$.
2. $\vec u=\vec a-(\vec a\cdot\vec b)\vec b$. Then
   $$|\vec u|^2=|\vec a|^2-2(\vec a\cdot\vec b)^2+(\vec a\cdot\vec b)^2|\vec b|^2=1-\cos^2\theta=\sin^2\theta.$$
3. $\vec v=\vec a\times\vec b \Rightarrow |\vec v|=|\vec a||\vec b|\sin\theta=\sin\theta$.
4. Hence $|\vec v|=|\vec u|$.

**Final answer:** (a) $|u|$""",

    "jee-adv-iit-jee-1999-screening-001": r"""### Concept
**Motion → Path and kinematics from parametric equations.**

### Solution
1. $x=a\cos(pt),\ y=b\sin(pt) \Rightarrow \dfrac{x^2}{a^2}+\dfrac{y^2}{b^2}=\cos^2(pt)+\sin^2(pt)=1$.
2. This is the equation of an **ellipse**.

**Final answer:** (a) the path of the particle is an ellipse""",

    "jee-adv-iit-jee-1999-screening-003": r"""### Concept
**Work, Power & Energy → Spring constant of a cut spring.**

### Solution
1. A spring's force constant is **inversely proportional** to its length: $k\propto\dfrac1L$.
2. Cutting into pieces of length $\tfrac L3$ and $\tfrac{2L}{3}$, the long piece has
   $$k_{\text{long}}=k\cdot\frac{L}{(2L/3)}=\frac32\,k.$$

**Final answer:** (b) $\left(\dfrac32\right)k$""",

    "jee-adv-iit-jee-2000-002": r"""### Concept
**Chemical Bonding → MO configuration, bond order and magnetic property of $\mathrm{O_2}$.**

### Solution
1. $\mathrm{O_2}$ (16 electrons) MO configuration:
   $$(\sigma1s)^2(\sigma^*1s)^2(\sigma2s)^2(\sigma^*2s)^2(\sigma2p_z)^2(\pi2p_x)^2(\pi2p_y)^2(\pi^*2p_x)^1(\pi^*2p_y)^1.$$
2. Bond order $=\dfrac{\text{bonding}-\text{antibonding}}{2}=\dfrac{8-4}{2}=2$.
3. The two $\pi^*$ electrons are **unpaired** → $\mathrm{O_2}$ is **paramagnetic**.

**Final answer:** Bond order $=2$; $\mathrm{O_2}$ is paramagnetic (two unpaired electrons in $\pi^*$ orbitals)""",

    "jee-adv-iit-jee-2000-003": r"""### Concept
**Differentiation → Successive derivatives from $x^2+y^2=1$.**

### Solution
1. $x^2+y^2=1$. Differentiate: $2x+2yy'=0 \Rightarrow y'=-\dfrac xy$.
2. Differentiate again: $1+(y')^2+yy''=0$.
3. $\Rightarrow yy''+(y')^2+1=0$.

**Final answer:** (b) $yy'' + (y')^2 + 1 = 0$""",

    "jee-adv-iit-jee-2000-screening-001": r"""### Concept
**Simple Harmonic Motion → Pendulum in an accelerating vehicle.**

### Solution
1. The vehicle accelerates down the incline with $a=g\sin\alpha$.
2. In the vehicle's frame, the effective gravity has a component **perpendicular to the incline** equal to $g\cos\alpha$ (this is what the pendulum responds to, since motion along the incline is uniformly accelerated).
3. Period $=2\pi\sqrt{\dfrac{L}{g\cos\alpha}}$.

**Final answer:** (a) $2\pi\sqrt{\dfrac{L}{g\cos\alpha}}$""",

    "jee-adv-iit-jee-2000-screening-003": r"""### Concept
**Work, Power & Energy → Power from wind energy.**

### Solution
1. Kinetic energy of the wind crossing the blades per unit time $\propto \tfrac12(\text{mass flow rate})v^2$, and mass flow rate $\propto v$.
2. So the intercepted power $\propto v\cdot v^2=v^3$.
3. With a fixed conversion fraction, electrical power output $\propto v^3$.

**Final answer:** (c) $v^3$""",

    "jee-adv-iit-jee-2000-screening-004": r"""### Concept
**Chemical Bonding → Shapes and lone pairs of $\mathrm{SF_4},\mathrm{CF_4},\mathrm{XeF_4}$.**

### Solution
1. **$\mathrm{SF_4}$**: S has 4 bond pairs + 1 lone pair → **see-saw** (1 lone pair).
2. **$\mathrm{CF_4}$**: C has 4 bond pairs + 0 lone pair → **tetrahedral** (0 lone pairs).
3. **$\mathrm{XeF_4}$**: Xe has 4 bond pairs + 2 lone pairs → **square planar** (2 lone pairs).
4. The shapes are **different**, with **1, 0, 2** lone pairs respectively.

**Final answer:** (d) different, with 1, 0 and 2 lone pairs of electrons respectively""",

    "jee-adv-iit-jee-2000-screening-005": r"""### Concept
**Chemical Bonding → Hybridisation of nitrogen in $\mathrm{NO_2^+},\mathrm{NO_3^-},\mathrm{NH_4^+}$.**

### Solution
1. **$\mathrm{NO_2^+}$**: N has 2 bond pairs, 0 lone pair → **$sp$** (linear).
2. **$\mathrm{NO_3^-}$**: N has 3 bond pairs, 0 lone pair → **$sp^2$** (trigonal planar).
3. **$\mathrm{NH_4^+}$**: N has 4 bond pairs, 0 lone pair → **$sp^3$** (tetrahedral).

**Final answer:** (b) $sp,\ sp^2$ and $sp^3$ respectively""",

    "jee-adv-iit-jee-2000-screening-013": r"""### Concept
**Application of Derivatives → Truth of two statements about decreasing functions.**

### Solution
1. **Statement S**: In $\left(\dfrac\pi2,\pi\right)$, $\sin x$ decreases (from $1$ to $0$) and $\cos x$ decreases (from $0$ to $-1$). **S is correct**.
2. **Statement R**: "If $f$ decreases in $(a,b)$, then $f'$ also decreases" — this is **false** (e.g. $f=-x^3$ decreases but $f'=-3x^2$ increases for $x<0$).
3. So **S is correct and R is wrong**.

**Final answer:** (d) $S$ is correct and $R$ is wrong""",

    "jee-adv-iit-jee-2000-screening-014": r"""### Concept
**Application of Derivatives → Interval where $f(x)=\int e^x(x-1)(x-2)\,dx$ decreases.**

### Solution
1. $f'(x)=e^x(x-1)(x-2)$.
2. $e^x>0$ always, so $f'(x)<0$ when $(x-1)(x-2)<0$, i.e. $1<x<2$.
3. $f$ decreases in $(1,2)$.

**Final answer:** (c) $(1,2)$""",

    "jee-adv-iit-jee-2000-screening-015": r"""### Concept
**Application of Derivatives → Local extremum at a point defined separately.**

### Solution
1. $f(x)=|x|$ for $0<|x|\le2$, and $f(0)=1$.
2. Near $x=0$ (with $x\ne0$), $f(x)=|x|$, which is **less than 1** for $|x|<1$.
3. Since $f(0)=1$ is strictly greater than all nearby values, $f$ has a **local maximum** at $x=0$.

**Final answer:** (a) a local maximum
**Key note:** The stored key (d) is incorrect; $f(0)=1$ exceeds the nearby values $f(x)=|x|$, so $x=0$ is a local maximum. The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-2000-screening-016": r"""### Concept
**Application of Derivatives → Slope of the tangent from the normal's angle.**

### Solution
1. The normal makes an angle $\dfrac{3\pi}{4}$ with the positive $x$-axis, so its slope is $\tan\dfrac{3\pi}{4}=-1$.
2. The tangent is **perpendicular** to the normal, so its slope $=-\dfrac1{-1}=1$.
3. Hence $f'(3)=1$.

**Final answer:** (d) $1$""",

    "jee-adv-iit-jee-2000-screening-017": r"""### Concept
**Application of Derivatives → Standard inequalities for $x\in(0,1)$.**

### Solution
1. $e^x=1+x+\dfrac{x^2}{2}+\cdots>1+x$, so (a) is false.
2. $\ln(1+x)<x$ for $x>0$ (since $\ln(1+x)=\int_0^x\dfrac{dt}{1+t}<\int_0^x1\,dt=x$) — **true**.
3. $\sin x<x$ for $x>0$, so (c) is false; $\ln x<x$ for $x\in(0,1)$, so (d) is false.

**Final answer:** (b) $\log_e(1+x) < x$""",

    "jee-adv-iit-jee-2000-screening-018": r"""### Concept
**Circle → Orthogonal intersection condition.**

### Solution
1. Circle 1: $x^2+y^2+2x+2ky+6=0$ → centre $(-1,-k)$, $c_1=6$. Circle 2: $x^2+y^2+2ky+k=0$ → centre $(0,-k)$, $c_2=k$.
2. Orthogonality: $2g_1g_2+2f_1f_2=c_1+c_2$:
   $$2(-1)(0)+2(-k)(-k)=6+k \Rightarrow 2k^2=6+k \Rightarrow 2k^2-k-6=0.$$
3. $(2k+3)(k-2)=0 \Rightarrow k=2$ or $k=-\dfrac32$.

**Final answer:** (a) $2$ or $-3/2$""",

    "jee-adv-iit-jee-2000-screening-019": r"""### Concept
**Circle → Inscribed angle subtending a chord.**

### Solution
1. $Q(3,4)$ and $R(-4,3)$ lie on $x^2+y^2=25$ (radius $5$).
2. Chord $QR=\sqrt{(3+4)^2+(4-3)^2}=\sqrt{50}=5\sqrt2$.
3. Central angle $\theta$: $QR=2R\sin\dfrac\theta2 \Rightarrow 5\sqrt2=10\sin\dfrac\theta2 \Rightarrow \sin\dfrac\theta2=\dfrac{\sqrt2}{2} \Rightarrow \theta=\dfrac\pi2$.
4. Inscribed angle $\angle QPR=\dfrac12\theta=\dfrac\pi4$.

**Final answer:** (c) $\pi/4$""",

    "jee-adv-iit-jee-2000-screening-020": r"""### Concept
**Complex Numbers → Argument of $-z$.**

### Solution
1. Let $\arg(z)=\theta<0$ (with $\theta\in(-\pi,0)$).
2. Multiplying by $-1$ rotates by $\pi$, so $\arg(-z)=\theta+\pi$.
3. $\arg(-z)-\arg(z)=(\theta+\pi)-\theta=\pi$.

**Final answer:** (a) $\pi$""",

    "jee-adv-iit-jee-2000-screening-021": r"""### Concept
**Complex Numbers → Modulus using conjugates.**

### Solution
1. $|z_1|=|z_2|=|z_3|=1 \Rightarrow \dfrac1{z_i}=\overline{z_i}$.
2. $\left|\dfrac1{z_1}+\dfrac1{z_2}+\dfrac1{z_3}\right|=|\overline{z_1}+\overline{z_2}+\overline{z_3}|=|z_1+z_2+z_3|$ (modulus of a conjugate equals the modulus).
3. Given this equals $1$, $|z_1+z_2+z_3|=1$.

**Final answer:** (a) equal to 1""",

    "jee-adv-iit-jee-2000-screening-022": r"""### Concept
**Definite Integration → Odd function over a symmetric interval.**

### Solution
1. $e^{\cos x}\sin x$ is an **odd** function (even $\times$ odd).
2. $\displaystyle\int_{-2}^{2}e^{\cos x}\sin x\,dx=0$.
3. $\displaystyle\int_{-2}^{3}f(x)\,dx=\int_{-2}^{2}e^{\cos x}\sin x\,dx+\int_{2}^{3}2\,dx=0+2(1)=2$.

**Final answer:** (c) $2$""",

    "jee-adv-iit-jee-2000-screening-023": r"""### Concept
**Definite Integration → Substitution $u=\ln x$.**

### Solution
1. Let $u=\ln x$, $du=\dfrac{dx}{x}$. Limits: $x=e^{-1}\Rightarrow u=-1$; $x=e^2\Rightarrow u=2$.
2. $\displaystyle\int_{e^{-1}}^{e^2}\left|\dfrac{\ln x}{x}\right|dx=\int_{-1}^{2}|u|\,du$.
3. $=\int_{-1}^{0}(-u)\,du+\int_{0}^{2}u\,du=\left[-\dfrac{u^2}{2}\right]_{-1}^{0}+\left[\dfrac{u^2}{2}\right]_0^2=\dfrac12+2=\dfrac52$.

**Final answer:** (b) $5/2$""",

    "jee-adv-iit-jee-2000-screening-024": r"""### Concept
**Definite Integration → Bounding an integral from bounds on the integrand.**

### Solution
1. $g(2)=\displaystyle\int_0^2f(t)\,dt=\int_0^1f(t)\,dt+\int_1^2f(t)\,dt$.
2. On $[0,1]$: $\tfrac12\le f\le1 \Rightarrow \int_0^1f\in\left[\tfrac12,1\right]$.
3. On $[1,2]$: $0\le f\le\tfrac12 \Rightarrow \int_1^2f\in\left[0,\tfrac12\right]$.
4. $g(2)\in\left[\tfrac12,\tfrac32\right]$, which satisfies $0\le g(2)<2$.

**Final answer:** (b) $0 \le g(2) < 2$""",

    "jee-adv-iit-jee-2000-screening-025": r"""### Concept
**Differential Equations → Successive derivatives from $x^2+y^2=1$.**

### Solution
1. $x^2+y^2=1 \Rightarrow 2x+2yy'=0 \Rightarrow y'=-\dfrac xy$.
2. Differentiating again: $1+(y')^2+yy''=0$.
3. $\Rightarrow yy''+(y')^2+1=0$.

**Final answer:** (b) $yy'' + (y')^2 + 1 = 0$""",

    "jee-adv-iit-jee-2000-screening-026": r"""### Concept
**Binomial Theorem → Combining consecutive binomial coefficients.**

### Solution
1. By Pascal's identity: ${}^nC_r+{}^nC_{r-1}={}^{n+1}C_r$ and ${}^nC_{r-1}+{}^nC_{r-2}={}^{n+1}C_{r-1}$.
2. ${}^nC_r+2{}^nC_{r-1}+{}^nC_{r-2}=\left({}^nC_r+{}^nC_{r-1}\right)+\left({}^nC_{r-1}+{}^nC_{r-2}\right)$
   $={}^{n+1}C_r+{}^{n+1}C_{r-1}={}^{n+2}C_r$.

**Final answer:** (d) $\dbinom{n+2}{r}$""",

    "jee-adv-iit-jee-2000-screening-027": r"""### Concept
**Parabola → Directrix and the parameter $k$.**

### Solution
1. $y^2-kx+8=0 \Rightarrow y^2=k\left(x-\dfrac8k\right)$, i.e. $y^2=4a(x-h)$ with $4a=k,\ h=\dfrac8k$.
2. Directrix: $x=h-a=\dfrac8k-\dfrac k4$.
3. Given directrix $x=1$: $\dfrac8k-\dfrac k4=1 \Rightarrow 32-k^2=4k \Rightarrow k^2+4k-32=0 \Rightarrow (k+8)(k-4)=0$.
4. $k=4$ (or $k=-8$).

**Final answer:** (c) $4$""",

    "jee-adv-iit-jee-2000-screening-028": r"""### Concept
**Parabola → Normal line and the parameter $k$.**

### Solution
1. For $y^2=12x$: $2yy'=12 \Rightarrow y'=\dfrac6y$; normal slope $=-\dfrac y6$.
2. The line $x+y=k$ has slope $-1$, so $-\dfrac y6=-1 \Rightarrow y=6$.
3. At $y=6$: $36=12x \Rightarrow x=3$. The point is $(3,6)$.
4. Since $(3,6)$ lies on $x+y=k$: $k=3+6=9$.

**Final answer:** (b) $9$""",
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
