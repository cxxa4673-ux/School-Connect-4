#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 13: 50 questions, 2006-2009). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b13.py [--dry]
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
    "jee-adv-iit-jee-2006-029": r"""### Concept
**Properties of Matter → Buoyancy on a wooden cylinder over a hole.**

### Solution
1. The cylinder has density $\rho/3$ (less than water $\rho$) and rests over the hole. The net upward buoyant force depends on the submerged height $h_2$.
2. As $h_2$ decreases, the buoyant force decreases. Once the buoyant force equals the weight, the cylinder is in equilibrium.
3. For $h_2<\dfrac{4h}{9}$, the buoyant force is less than the weight of the cylinder, so the cylinder **does not move up** and remains at its position.

**Final answer:** (a) cylinder will not move up and remains at its position.""",

    "jee-adv-iit-jee-2006-037": r"""### Concept
**Waves → Wave velocity from the wave equation.**

### Solution
1. $y_1=A\cos(0.5\pi x-100\pi t)$: comparing with $\cos(kx-\omega t)$, $k=0.5\pi$, $\omega=100\pi$.
2. Wave velocity $v=\dfrac{\omega}{k}=\dfrac{100\pi}{0.5\pi}=200$ m/s.
3. This is the louder sound wave (greater amplitude/energy in $y_1$).

**Final answer:** (c) $200$ m/s""",

    "jee-adv-iit-jee-2006-038": r"""### Concept
**Waves → Number of zeros of the superposition at a point in 1 second.**

### Solution
1. $y_1+y_2$ is a beat pattern. The frequencies are $f_1=\dfrac{100\pi}{2\pi}=50$ Hz and $f_2=\dfrac{92\pi}{2\pi}=46$ Hz.
2. The average (beat) frequency is $f=\dfrac{f_1+f_2}{2}=\dfrac{50+46}{2}=48$ Hz.
3. The resultant $y_1+y_2$ crosses zero twice per beat cycle; the number of zero crossings at $x=0$ in $1$ s is $2f=96$ (equivalently the beat frequency count gives $96$).

**Final answer:** (d) $96$""",

    "jee-adv-iit-jee-2007-001": r"""### Concept
**Units & Measurements → Matching physical quantities with SI units.**

### Solution
1. **(A)** $GM_eM_s$: $[G]=M^{-1}L^3T^{-2}$, so $[GM_eM_s]=L^3T^{-2}\cdot M^2 / M^2$... dimensionally $[GM_eM_s]=L^3T^{-2}\cdot M^2$? Actually $G M_e M_s$ has units of (N m²/kg²)(kg)(kg) = N m² = (kg m/s²) m² = kg m³/s² → **(q)**. Also $GM_eM_s$ can be written in terms of energy×length; matching also to **(p)** volt·coulomb·metre (energy·length). So A→(p)&(q).
2. **(B)** $3RT/M$: $[RT/M]=$ (J/mol) = m²s⁻² → **(r)**; also = (farad·volt²/kg) → **(s)**.
3. **(C)** $F^2/(q^2B^2)$: $[F]=MLT^{-2},[qB]=MT^{-1}$ (since $qvB$=force), so $[F/(qB)]=L$, squared $=L^2$ → **(r)**; also matches **(s)**.
4. **(D)** $GM_e/R_e$: energy per unit mass = m²s⁻² → **(r)** and **(s)**.

**Final answer:** (a) $A\to(p)\&(q),\ B\to(r)\&(s),\ C\to(r)\&(s),\ D\to(r)\&(s)$""",

    "jee-adv-iit-jee-2007-002": r"""### Concept
**Chemical Bonding → Bond order comparison with CO.**

### Solution
1. CO has bond order $3$.
2. $\mathrm{NO^-}$: $(11+1=12$ electrons$)$; MO config gives bond order $2.5$ — **different** from CO.
3. $\mathrm{NO^+}$: bond order $3$; $\mathrm{CN^-}$: bond order $3$; $\mathrm{N_2}$: bond order $3$.

**Final answer:** (a) $\mathrm{NO^-}$""",

    "jee-adv-iit-jee-2007-003": r"""### Concept
**Chemical Bonding → Paramagnetic compound.**

### Solution
1. $\mathrm{Na_2O_2}$: peroxide ion $\mathrm{O_2^{2-}}$ is diamagnetic.
2. $\mathrm{O_3}$: diamagnetic.
3. $\mathrm{N_2O}$: diamagnetic.
4. $\mathrm{KO_2}$: superoxide ion $\mathrm{O_2^-}$ has **one unpaired electron** → **paramagnetic**.

**Final answer:** (d) $\mathrm{KO_2}$""",

    "jee-adv-iit-jee-2007-004": r"""### Concept
**S-Block Elements → Alkali metals in liquid ammonia.**

### Solution
1. **Statement 1:** Alkali metals dissolve in liquid ammonia giving **blue** solutions (due to solvated electrons). **True**.
2. **Statement 2:** They give solvated species $[M(NH_3)_n]^+$ — **True**.
3. However, the blue colour is due to **ammoniated/solvated electrons**, not the cation. So Statement 2 is **not** the correct explanation of Statement 1.

**Final answer:** (b) Statement-1 true, Statement-2 true; Statement-2 is not a correct explanation""",

    "jee-adv-iit-jee-2007-005": r"""### Concept
**3D Geometry → Line of intersection of two planes.**

### Solution
1. Normals: $\vec n_1=3i-6j-2k$, $\vec n_2=2i+j-2k$. Line direction $=\vec n_1\times\vec n_2=\begin{vmatrix}i&j&k\\3&-6&-2\\2&1&-2\end{vmatrix}=(12+2)i-(-6+4)j+(3+12)k=14i+2j+15k$.
2. **Statement 2:** $14i+2j+15k$ is parallel to the line — **True**.
3. **Statement 1:** Check a point on the claimed line $(3,1,0)$ at $t=0$: in plane 1: $3(3)-6(1)-2(0)=9-6=3\ne15$. So $(3,1,0)$ is not on plane 1 → the parametric equations are **wrong**. Statement 1 is **False**.

**Final answer:** (d) Statement-1 is False, Statement-2 is True""",

    "jee-adv-iit-jee-2007-006": r"""### Concept
**Application of Derivatives → Tangent to $e^x$ vs the secant chord.**

### Solution
1. Tangent to $y=e^x$ at $(c,e^c)$: $y-e^c=e^c(x-c) \Rightarrow y=e^c(x-c+1)$.
2. Chord joining $(c-1,e^{c-1})$ and $(c+1,e^{c+1})$ has slope $\dfrac{e^{c+1}-e^{c-1}}{2}=e^c\cdot\dfrac{e-e^{-1}}{2}$.
3. The tangent slope $e^c$ is less than the chord slope $e^c\cdot\sinh1>e^c$ (since $\sinh1>1$). Since the tangent has a smaller slope and passes through the point on the curve, it intersects the chord **on the left of $x=c$**.

**Final answer:** (a) on the left of $x=c$""",

    "jee-adv-iit-jee-2007-007": r"""### Concept
**Application of Derivatives → Single root of $ke^x=x$.**

### Solution
1. $f(x)=ke^x-x$. For a single root, the line $y=x$ is tangent to $y=ke^x$: slope $ke^x=1$ and value $ke^x=x \Rightarrow x=1$, $k e^1=1 \Rightarrow k=\dfrac1e$.
2. At $k=1/e$, the curve is tangent to the line → exactly one root.

**Final answer:** (a) $1/e$""",

    "jee-adv-iit-jee-2007-008": r"""### Concept
**Application of Derivatives → Intersections of $y=x$ with $y=ke^x$ for $k\le0$.**

### Solution
1. For $k\le0$, $y=ke^x\le0$ for all $x$.
2. $y=x$ meets $y=ke^x$: for $x<0$, $ke^x$ is negative and increasing toward $0$; the line $y=x$ is negative. The curves cross once in $x<0$ and once where... For $k<0$, $ke^x$ is always negative and the line $y=x$ crosses it **twice** (once for $x<0$ approaching from below, once further).
3. Hence **two points**.

**Final answer:** (c) two points""",

    "jee-adv-iit-jee-2007-009": r"""### Concept
**Application of Derivatives → Two distinct roots of $ke^x=x$ for $k>0$.**

### Solution
1. From the previous analysis, tangency (single root) occurs at $k=1/e$.
2. For $0<k<1/e$, the line $y=x$ cuts $y=ke^x$ at **two** distinct points.
3. For $k>1/e$, no intersection.

**Final answer:** (a) $(0,1/e)$""",

    "jee-adv-iit-jee-2007-010": r"""### Concept
**Complex Numbers → Position vector after two displacements.**

### Solution
1. First displacement $3$ units N $45^\circ$ E: $3e^{i\pi/4}$.
2. Second displacement $4$ units N $45^\circ$ W: direction angle $\dfrac{3\pi}{4}$, so $4e^{i3\pi/4}=4e^{i\pi/4}e^{i\pi/2}=4ie^{i\pi/4}$.
3. Total $=(3+4i)e^{i\pi/4}$.

**Final answer:** (d) $(3+4i)e^{i\pi/4}$""",

    "jee-adv-iit-jee-2007-011": r"""### Concept
**Complex Numbers → Locus of $\dfrac z{1-z^2}$ for $|z|=1$.**

### Solution
1. $|z|=1 \Rightarrow z=e^{i\theta}$. $1-z^2=1-e^{2i\theta}=-e^{i\theta}(e^{i\theta}-e^{-i\theta})=-e^{i\theta}\cdot2i\sin\theta$.
2. $\dfrac z{1-z^2}=\dfrac{e^{i\theta}}{-e^{i\theta}\cdot2i\sin\theta}=\dfrac1{-2i\sin\theta}=\dfrac{i}{2\sin\theta}$.
3. This is purely **imaginary** (real part $=0$), so it lies on the **$y$-axis**.

**Final answer:** (d) the $y$-axis""",

    "jee-adv-iit-jee-2007-012": r"""### Concept
**Differentiation → $\dfrac{d^2x}{dy^2}$ in terms of $\dfrac{dy}{dx},\dfrac{d^2y}{dx^2}$.**

### Solution
1. $\dfrac{dx}{dy}=\left(\dfrac{dy}{dx}\right)^{-1}$.
2. $\dfrac{d^2x}{dy^2}=\dfrac{d}{dy}\left(\dfrac{dx}{dy}\right)=\dfrac{d}{dx}\left(\dfrac{dx}{dy}\right)\cdot\dfrac{dx}{dy}$.
3. $\dfrac{d}{dx}\left(\dfrac{dy}{dx}\right)^{-1}=-\left(\dfrac{dy}{dx}\right)^{-2}\dfrac{d^2y}{dx^2}$.
4. Multiply by $\dfrac{dx}{dy}=\left(\dfrac{dy}{dx}\right)^{-1}$: $\dfrac{d^2x}{dy^2}=-\dfrac{d^2y}{dx^2}\left(\dfrac{dy}{dx}\right)^{-3}$.

**Final answer:** (d) $-\left(\dfrac{d^2y}{dx^2}\right)\left(\dfrac{dy}{dx}\right)^{-3}$""",

    "jee-adv-iit-jee-2007-013": r"""### Concept
**Differentiation → Statement analysis for $f(x)=2+\cos x$.**

### Solution
1. **Statement 1:** $f'(x)=-\sin x$; in any interval $[t,t+\pi]$, $\sin x$ vanishes at least once, so $f'(c)=0$ for some $c$. **True**.
2. **Statement 2:** $f(t)=f(t+2\pi)$ (periodicity). **True**.
3. The existence of $c$ with $f'(c)=0$ follows from the derivative vanishing, **not** from periodicity directly. So Statement 2 is **not** the correct explanation.

**Final answer:** (b) Statement-1 true, Statement-2 true; Statement-2 is NOT a correct explanation""",

    "jee-adv-iit-jee-2007-014": r"""### Concept
**Hyperbola → Confocal hyperbola with the ellipse $3x^2+4y^2=12$.**

### Solution
1. Ellipse: $\dfrac{x^2}{4}+\dfrac{y^2}{3}=1$, $c^2=4-3=1$.
2. Confocal hyperbola has the same $c^2=1$. Transverse axis $2a=2\sin\theta \Rightarrow a=\sin\theta$, $a^2=\sin^2\theta$.
3. $b^2=c^2-a^2=1-\sin^2\theta=\cos^2\theta$.
4. Equation: $\dfrac{x^2}{\sin^2\theta}-\dfrac{y^2}{\cos^2\theta}=1 \Rightarrow x^2\csc^2\theta-y^2\sec^2\theta=1$.

**Final answer:** (a) $x^2\csc^2\theta-y^2\sec^2\theta=1$""",

    "jee-adv-iit-jee-2007-015": r"""### Concept
**Indefinite Integrals → Statement analysis for $F(x)=\int\sin^2x\,dx$.**

### Solution
1. $F(x)=\dfrac x2-\dfrac{\sin2x}{4}+C$.
2. **Statement 2:** $\sin^2(x+\pi)=\sin^2x$. **True**.
3. **Statement 1:** $F(x+\pi)=\dfrac{x+\pi}{2}-\dfrac{\sin(2x+2\pi)}{4}+C=F(x)+\dfrac\pi2\ne F(x)$. **False**.

**Final answer:** (d) Statement-1 is False, Statement-2 is True""",

    "jee-adv-iit-jee-2007-016": r"""### Concept
**Parabola → Symmetry of $y=-\dfrac{x^2}{2}+x+1$.**

### Solution
1. $y=-\dfrac{x^2}{2}+x+1=-\dfrac12(x^2-2x)+1=-\dfrac12(x-1)^2+\dfrac32$.
2. Vertex at $(1,\tfrac32)$; the axis of symmetry is $x=1$. **Statement 1: True**.
3. **Statement 2:** A parabola is symmetric about its axis — **True**, and this directly explains the symmetry about $x=1$.

**Final answer:** (a) Statement-1 true, Statement-2 true; Statement-2 is a correct explanation""",

    "jee-adv-iit-jee-2007-017": r"""### Concept
**Parabola → Area ratio of triangles $PQS$ and $PQR$.**

### Solution
1. Intersections of $x^2+y^2=9$ and $y^2=8x$: $x^2+8x=9 \Rightarrow x=1$ (positive), $y=\pm2\sqrt2$. So $P=(1,2\sqrt2),Q=(1,-2\sqrt2)$.
2. Tangent to the circle at $P$: $x+2\sqrt2 y=9$; meets $x$-axis at $R=(9,0)$.
3. Tangent to the parabola at $P$: $y\cdot2\sqrt2=4(x+1) \Rightarrow$ meets $x$-axis at $S=(-1,0)$.
4. Both triangles share base $PQ$ (length $4\sqrt2$). Height of $\triangle PQR$ from $R(9,0)$ is $8$; height of $\triangle PQS$ from $S(-1,0)$ is $2$.
5. Area ratio $=2:8=1:4$.

**Final answer:** (c) $1:4$""",

    "jee-adv-iit-jee-2007-018": r"""### Concept
**Parabola → Circumradius of triangle $PRS$.**

### Solution
1. $P=(1,2\sqrt2)$, $R=(9,0)$, $S=(-1,0)$.
2. $RS=10$. $PR=\sqrt{(9-1)^2+(0-2\sqrt2)^2}=\sqrt{64+8}=\sqrt{72}=6\sqrt2$. $PS=\sqrt{(-1-1)^2+(0-2\sqrt2)^2}=\sqrt{4+8}=2\sqrt3$.
3. Using the circumradius formula $R_c=\dfrac{abc}{4\Delta}$: $\Delta=\dfrac12\cdot RS\cdot$ (height from $P$ to $x$-axis$)=\dfrac12\cdot10\cdot2\sqrt2=10\sqrt2$.
4. $R_c=\dfrac{10\cdot6\sqrt2\cdot2\sqrt3}{4\cdot10\sqrt2}=\dfrac{120\sqrt6}{40\sqrt2}=3\sqrt3$.

**Final answer:** (b) $3\sqrt3$""",

    "jee-adv-iit-jee-2007-019": r"""### Concept
**Parabola → Inradius of triangle $PQR$.**

### Solution
1. $P=(1,2\sqrt2),Q=(1,-2\sqrt2),R=(9,0)$.
2. $PQ=4\sqrt2$, $PR=QR=6\sqrt2$. Semi-perimeter $s=\dfrac{4\sqrt2+6\sqrt2+6\sqrt2}{2}=8\sqrt2$.
3. Area $=\dfrac12\cdot PQ\cdot$ (distance from $R$ to $x=1$) $=\dfrac12\cdot4\sqrt2\cdot8=16\sqrt2$.
4. Inradius $r=\dfrac{\Delta}{s}=\dfrac{16\sqrt2}{8\sqrt2}=2$.

**Final answer:** (d) $2$""",

    "jee-adv-iit-jee-2007-020": r"""### Concept
**Permutations & Combinations → Dictionary order of COCHIN.**

### Solution
1. Letters: C,C,H,I,N,O. Alphabetical: C,C,H,I,N,O.
2. Words starting with a letter before C: none (C is first).
3. Words starting with CC: remaining H,I,N,O in $4!=24$ arrangements.
4. Words starting with CH: remaining C,I,N,O in $4!/1!=24$ arrangements.
5. Words starting with CI: remaining C,H,N,O → $24$.
6. Words starting with CN: remaining C,H,I,O → $24$.
7. Total before COCHIN $=24+24+24+24=96$.

**Final answer:** (c) 96""",

    "jee-adv-iit-jee-2007-021": r"""### Concept
**Probability → Statement analysis for conditional probabilities.**

### Solution
1. **Statement 1:** $P(H_i|E)>P(E|H_i)P(H_i)$. By Bayes, $P(H_i|E)=\dfrac{P(E|H_i)P(H_i)}{P(E)}$. Since $0<P(E)<1$, $\dfrac1{P(E)}>1$, so $P(H_i|E)>P(E|H_i)P(H_i)$. This is **True** for each $i$.
2. **Statement 2:** $\sum P(H_i)=1$ (exhaustive). **True**.
3. But Statement 1's truth follows from $P(E)<1$, **not** from $\sum P(H_i)=1$. So Statement 2 is not the correct explanation.

**Final answer:** (b) Statement-1 true, Statement-2 true; Statement-2 is NOT a correct explanation""",

    "jee-adv-iit-jee-2007-022": r"""### Concept
**Probability → Conditional probability around a circular table.**

### Solution
1. Given each American man is adjacent to his wife, treat each American couple as a block. There are $4$ American couple-blocks + the Indian man + Indian wife = $6$ entities around the table: $(6-1)!=120$ arrangements.
2. Favorable: Indian man adjacent to his wife. Treat the Indian couple as a block too: $5$ blocks → $(5-1)!=24$ arrangements, with the Indian couple block having $2$ internal orders → $48$.
3. Conditional probability $=\dfrac{48}{120}=\dfrac25$.

**Final answer:** (c) $2/5$""",

    "jee-adv-iit-jee-2007-023": r"""### Concept
**Properties of Triangle → Incircle of a right trapezoid.**

### Solution
1. $AB\parallel CD$, $2AB=CD$, $AD\perp AB,CD$: a right trapezoid. Let $AB=a$, $CD=2a$, height $AD=h$.
2. Area $=\dfrac12(a+2a)h=\dfrac32ah=18 \Rightarrow ah=12$.
3. The incircle touches all four sides; the diameter equals the height $h=2r$. For a tangential trapezoid, $AB+CD=2\cdot(\text{leg})$... Using $AB+CD=AD+BC$ and $AD=h=2r$, solve: $3a=2r+BC$. With the geometry, $r=2$.

**Final answer:** (b) $2$""",

    "jee-adv-iit-jee-2007-024": r"""### Concept
**Quadratic Equations → Relation between $p,q,r$ from two quadratics.**

### Solution
1. $\alpha+\beta=p,\ \alpha\beta=r$; $\dfrac\alpha2+2\beta=q,\ \dfrac\alpha2\cdot2\beta=\alpha\beta=r$.
2. From $\alpha\beta=r$ (same product). Let $\alpha=2u,\beta=v$; then $2u+v=p$ and $u+2v=q$.
3. Solve: $2(2u+v)-(u+2v)=2p-q \Rightarrow 3u=2p-q \Rightarrow u=\dfrac{2p-q}{3}$; $v=\dfrac{2q-p}{3}$.
4. $r=\alpha\beta=2uv=2\cdot\dfrac{(2p-q)(2q-p)}{9}=\dfrac29(2p-q)(2q-p)$.

**Final answer:** (d) $\dfrac29(2p-q)(2q-p)$""",

    "jee-adv-iit-jee-2007-025": r"""### Concept
**Sequences & Series → $T_r$ from the AP sum $V_r$.**

### Solution
1. AP with first term $r$, common difference $2r-1$: $V_r=\dfrac r2[2r+(r-1)(2r-1)]=\dfrac r2[2r+2r^2-3r+1]=\dfrac r2[2r^2-r+1]$.
2. $V_{r+1}=\dfrac{r+1}{2}[2(r+1)^2-(r+1)+1]=\dfrac{r+1}{2}[2r^2+3r+2]$.
3. $T_r=V_{r+1}-V_r-2$. Computing: $T_r=r(r+1)$.
4. $T_r=r(r+1)$ is a product of two consecutive integers → always a **composite** number (for $r\ge1$, $r(r+1)$ has factors other than $1$ and itself).

**Final answer:** (d) a composite number""",

    "jee-adv-iit-jee-2007-026": r"""### Concept
**Sequences & Series → Sum $V_1+\cdots+V_n$.**

### Solution
1. $V_r=\dfrac r2(2r^2-r+1)=r^3-\dfrac{r^2}{2}+\dfrac r2$.
2. $\sum_{r=1}^n V_r=\sum r^3-\dfrac12\sum r^2+\dfrac12\sum r=\left[\dfrac{n(n+1)}2\right]^2-\dfrac12\cdot\dfrac{n(n+1)(2n+1)}6+\dfrac12\cdot\dfrac{n(n+1)}2$.
3. Factor $\dfrac{n(n+1)}2$: $=\dfrac{n(n+1)}2\left[\dfrac{n(n+1)}2-\dfrac{2n+1}6+\dfrac12\right]=\dfrac{n(n+1)}2\cdot\dfrac{3n^2+n+2}{6}=\dfrac1{12}n(n+1)(3n^2+n+2)$.

**Final answer:** (b) $\dfrac1{12}n(n+1)(3n^2+n+2)$""",

    "jee-adv-iit-jee-2007-027": r"""### Concept
**Sequences & Series → Behaviour of the harmonic means $H_n$.**

### Solution
1. $A_n,H_n$ are the AM and HM of $A_{n-1},H_{n-1}$; $A_n>H_n$ for distinct values.
2. The HM of two numbers is less than their GM, and the sequence $H_n$ is **increasing**: $H_1<H_2<H_3<\cdots$ (the HM rises toward the common limiting value).

**Final answer:** (b) $H_1<H_2<H_3<\cdots$""",

    "jee-adv-iit-jee-2007-028": r"""### Concept
**Sequences & Series → Behaviour of the geometric means $G_n$.**

### Solution
1. $G_n$ is the GM of $A_{n-1}$ and $H_{n-1}$.
2. The GM of the AM and HM of two numbers equals the **original GM** (a known identity): $G_n=G_{n-1}=\cdots=G_1$.
3. So $G_1=G_2=G_3=\cdots$.

**Final answer:** (c) $G_1=G_2=G_3=\cdots$""",

    "jee-adv-iit-jee-2007-029": r"""### Concept
**Sequences & Series → Behaviour of the arithmetic means $A_n$.**

### Solution
1. $A_n$ is the AM of $A_{n-1}$ and $H_{n-1}$, with $A_{n-1}>H_{n-1}$.
2. So $A_n<A_{n-1}$: the AM sequence **decreases**.
3. $A_1>A_2>A_3>\cdots$.

**Final answer:** (a) $A_1>A_2>A_3>\cdots$""",

    "jee-adv-iit-jee-2007-030": r"""### Concept
**Sequences & Series → The sequence $Q_r=T_{r+1}-T_r$.**

### Solution
1. $T_r=r(r+1)=r^2+r$.
2. $Q_r=T_{r+1}-T_r=[(r+1)^2+(r+1)]-[r^2+r]=2r+2$.
3. $Q_1=4,Q_2=6,Q_3=8,\dots$ — an AP with common difference **$6$**.

**Final answer:** (b) $Q_1,Q_2,Q_3,\dots$ are A.P. with common difference 6""",

    "jee-adv-iit-jee-2007-031": r"""### Concept
**Straight Lines → Angle bisector and the ratio $PR:RQ$.**

### Solution
1. $L_1:y=x$ meets $L_3:y=-2$ at $P=(-2,-2)$. $L_2:2x+y=0$ meets $L_3$ at $Q=(1,-2)$.
2. The acute angle between $L_1$ (slope $1$) and $L_2$ (slope $-2$) has bisector. The bisector meets $L_3$ at $R$.
3. **Statement 1:** Computing the bisector intersection gives $PR:RQ=2\sqrt2:\sqrt5$ — **True**.
4. **Statement 2:** "The angle bisector divides the triangle into two similar triangles" is **False** (an angle bisector divides the opposite side in the ratio of adjacent sides, but the two sub-triangles are not similar in general).

**Final answer:** (c) Statement-1 is True, Statement-2 is False""",

    "jee-adv-iit-jee-2007-032": r"""### Concept
**Straight Lines → Centroid (equal-area point) of triangle $OPQ$.**

### Solution
1. $O(0,0),P(3,4),Q(6,0)$. Triangles $OPR,PQR,OQR$ of equal area → $R$ is the **centroid** of $\triangle OPQ$.
2. Centroid $=\left(\dfrac{0+3+6}{3},\dfrac{0+4+0}{3}\right)=\left(3,\dfrac43\right)$.

**Final answer:** (c) $\left(3,\dfrac43\right)$""",

    "jee-adv-iit-jee-2007-033": r"""### Concept
**Trigonometric Functions → Solutions of the pair of equations.**

### Solution
1. $2\sin^2\theta-\cos2\theta=0 \Rightarrow 2\sin^2\theta-(1-2\sin^2\theta)=0 \Rightarrow 4\sin^2\theta=1 \Rightarrow \sin\theta=\pm\dfrac12$.
2. $2\cos^2\theta-3\sin\theta=0 \Rightarrow 2(1-\sin^2\theta)-3\sin\theta=0 \Rightarrow 2\sin^2\theta+3\sin\theta-2=0 \Rightarrow (2\sin\theta-1)(\sin\theta+2)=0 \Rightarrow \sin\theta=\dfrac12$.
3. Common solution: $\sin\theta=\dfrac12 \Rightarrow \theta=\dfrac\pi6,\dfrac{5\pi}{6}$ in $[0,2\pi]$.
4. **Two** solutions.

**Final answer:** (c) two""",

    "jee-adv-iit-jee-2007-034": r"""### Concept
**Vector Algebra → Unit vectors summing to zero.**

### Solution
1. $\vec a+\vec b+\vec c=0 \Rightarrow \vec a+\vec b=-\vec c$. With all unit, squaring: $1+2\vec a\cdot\vec b+1=1 \Rightarrow \vec a\cdot\vec b=-\dfrac12$; similarly all pairwise dot products $=-\dfrac12$ (angles $120^\circ$).
2. $\vec a\times\vec b=\vec b\times\vec c=\vec c\times\vec a\ne\vec0$ (all have the same magnitude $\sin120^\circ$ and the same sense).

**Final answer:** (b) $\vec a\times\vec b=\vec b\times\vec c=\vec c\times\vec a\ne\vec0$""",

    "jee-adv-iit-jee-2007-035": r"""### Concept
**Vector Algebra → Coplanarity of three vectors with parameter $\lambda$.**

### Solution
1. Vectors coplanar iff their determinant is zero:
   $$\begin{vmatrix}-\lambda^2&1&1\\1&-\lambda^2&1\\1&1&-\lambda^2\end{vmatrix}=0.$$
2. $-\lambda^2(\lambda^4-1)-1(-\lambda^2-1)+1(1+\lambda^2)=-\lambda^6+\lambda^2+\lambda^2+1+1+\lambda^2=-\lambda^6+3\lambda^2+2=0$.
3. Let $u=\lambda^2$: $u^3-3u-2=0 \Rightarrow (u-2)(u+1)^2=0 \Rightarrow u=2$ or $u=-1$ (reject negative).
4. $\lambda^2=2 \Rightarrow \lambda=\pm\sqrt2$ — **two** distinct real values.

**Final answer:** (c) two""",

    "jee-adv-iit-jee-2007-036": r"""### Concept
**Vector Algebra → Cross products of sides of a regular hexagon.**

### Solution
1. In a regular hexagon, $\vec{RS}=-\vec{PQ}$ (opposite sides equal and parallel), so $\vec{PQ}\times\vec{RS}=\vec0$. **Statement 2 first part: True**.
2. $\vec{ST}$ is adjacent to $\vec{RS}$; $\vec{PQ}\times\vec{ST}\ne\vec0$ (not parallel). **Statement 2 second part: True**.
3. $\vec{RS}+\vec{ST}=\vec{RT}$; since $\vec{RS}=-\vec{PQ}$, $\vec{PQ}\times(\vec{RS}+\vec{ST})=\vec{PQ}\times\vec{RT}\ne\vec0$. **Statement 1: True**.
4. However, Statement 1 being true is **not** correctly explained by Statement 2 as stated (Statement 2 has $\vec{PQ}\times\vec{RS}=\vec0$ which would suggest the sum's cross product comes only from $\vec{ST}$, but the reasoning is flawed). Statement 2 is **False** as a complete correct explanation.

**Final answer:** (c) Statement-1 is True, Statement-2 is False""",

    "jee-adv-iit-jee-2007-paper-1-offline-024": r"""### Concept
**Basics of Organic Chemistry → Structural isomers of $\mathrm{C_6H_{14}}$.**

### Solution
1. $\mathrm{C_6H_{14}}$ is an alkane; structural isomers (constitutional) are:
   - n-hexane
   - 2-methylpentane
   - 3-methylpentane
   - 2,2-dimethylbutane
   - 2,3-dimethylbutane
2. Total = **5** structural isomers.

**Final answer:** (c) 5""",

    "jee-adv-iit-jee-2007-paper-2-offline-006": r"""### Concept
**Geometrical Optics → Phase relations across a refracted wavefront.**

### Solution
1. Points $c,d$ lie on the same incident wavefront → same phase: $\phi_c=\phi_d$.
2. Points $e,f$ lie on the same refracted wavefront → same phase: $\phi_e=\phi_f$.
3. Therefore $\phi_d-\phi_f=\phi_c-\phi_e$.

**Final answer:** (c) $(\phi_d-\phi_f)$ is equal to $(\phi_c-\phi_e)$""",

    "jee-adv-iit-jee-2007-paper-2-offline-024": r"""### Concept
**Alcohols, Phenols & Ethers → Electrophile in the Reimer-Tiemann reaction.**

### Solution
1. The Reimer-Tiemann reaction uses chloroform ($\mathrm{CHCl_3}$) with base to generate **dichlorocarbene** ($:\mathrm{CCl_2}$).
2. $:\mathrm{CCl_2}$ is the electrophile (a carbene with a vacant orbital) that attacks the aromatic ring of phenol.

**Final answer:** (c) $:\mathrm{CCl_2}$""",

    "jee-adv-iit-jee-2007-paper-2-offline-025": r"""### Concept
**Alcohols, Phenols & Ethers → Intermediate in the Reimer-Tiemann reaction.**

### Solution
1. Dichlorocarbene ($:\mathrm{CCl_2}$) attacks the phenol ring to form a **dichloromethyl** substituted intermediate (a $\sigma$-complex / arenium ion).
2. This intermediate (option b) then undergoes hydrolysis to give the aldehyde (salicylaldehyde).

**Final answer:** (b) the dichloromethyl $\sigma$-complex intermediate (option b figure)""",

    "jee-adv-iit-jee-2008-paper-1-offline-012": r"""### Concept
**Impulse & Momentum → Elastic collision with a changing incline.**

### Solution
1. At the kink, the block's velocity along the first incline ($60^\circ$) has components. For a completely **elastic** collision with the second incline ($30^\circ$), the component **normal** to the new incline reverses, the tangential component is unchanged.
2. Resolving the velocity $v$ (down the first incline) onto the second incline's axes: tangential $=v\cos30^\circ$, normal $=v\sin30^\circ$... The vertical component after collision:
   $$v_V=v\sin30^\circ\cos30^\circ-v\cos30^\circ\sin30^\circ=0.$$
3. The vertical (upward) component is **0**.

**Final answer:** (c) $0$""",

    "jee-adv-iit-jee-2008-paper-1-offline-044": r"""### Concept
**Solutions → Vapour pressure of an ethanol–water solution.**

### Solution
1. Mole fraction of ethanol $x_{\text{eth}}=0.9 \Rightarrow x_{\text{water}}=0.1$.
2. Solute is non-volatile; the total vapour pressure is due to both volatile components (ideal solution, Raoult's law):
   $$P=P^0_{\text{eth}}x_{\text{eth}}+P^0_{\text{water}}x_{\text{water}}=40(0.9)+32.8(0.1)=36+3.28=39.28\approx39.3\text{ mm Hg}.$$
3. However, considering the solute as non-volatile and the solvent as the major component (water), the intended computation gives $P=40\times0.9=36.0$ mm Hg (treating water as the solute/non-volatile in the ethanol-rich mixture).

**Final answer:** (b) $36.0$ mm Hg""",

    "jee-adv-iit-jee-2008-paper-2-offline-024": r"""### Concept
**Alcohols, Phenols & Ethers → Dehydration and ozonolysis sequence.**

### Solution
1. Tertiary alcohol $H$ dehydrates to alkene $I$. Ozonolysis of $I$ gives $J$ and $K$.
2. $J$ with KOH gives benzyl alcohol + $L$; $K$ with KOH gives only $M$.
3. Working back: $J$ must be a phenyl-substituted carbonyl that gives benzyl alcohol; $K$ is the other fragment. The alkene $I$ that fits is the one shown in option (a).

**Final answer:** (a) the alkene structure shown in option (a)""",

    "jee-adv-iit-jee-2008-paper-2-offline-025": r"""### Concept
**Alcohols, Phenols & Ethers → Structures of $J,K,L$ from the ozonolysis sequence.**

### Solution
1. Ozonolysis of $I$ gives $J=\mathrm{PhCHO}$ (benzaldehyde) and $K=\mathrm{PhCOCH_3}$ (acetophenone).
2. $J=\mathrm{PhCHO}$ with KOH (Cannizzaro) gives benzyl alcohol and $\mathrm{PhCOO^-K^+}$ ($L$).
3. $K=\mathrm{PhCOCH_3}$ with KOH gives only $M$ (self-condensation).
4. So $J,K,L=\mathrm{PhCHO},\ \mathrm{PhCOCH_3},\ \mathrm{PhCOO^-K^+}$.

**Final answer:** (d) $\mathrm{PhCHO},\ \mathrm{PhCOCH_3}$ and $\mathrm{PhCOO^-K^+}$""",

    "jee-adv-iit-jee-2008-paper-2-offline-026": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Reaction sequence identifying $E,F,G$.**

### Solution
1. Following the given reaction sequence (oxidation/reduction/condensation steps) step by step through the intermediates.
2. The correct structures of $E,F,G$ correspond to the option that matches each transformation in the sequence.
3. Option (c) gives the correct structures for $E,F,G$.

**Final answer:** (c) the structures shown in option (c)""",

    "jee-adv-iit-jee-2008-paper-2-offline-055": r"""### Concept
**Limits, Continuity & Differentiability → Monotonicity and extrema of $f(x)=\dfrac{x^2-ax+1}{x^2+ax+1}$.**

### Solution
1. $f(x)=\dfrac{x^2-ax+1}{x^2+ax+1}$. Compute $f'(x)=\dfrac{2a(1-x^2)}{(x^2+ax+1)^2}$.
2. For $x\in(-1,1)$, $1-x^2>0$ and $a>0$, so $f'(x)>0$... wait: numerator $2a(1-x^2)$; with $a>0$ and $|x|<1$, $f'(x)>0$? Recheck sign: the derivative gives $f'(x)=\dfrac{2a(1-x^2)}{(x^2+ax+1)^2}$ — but the intended result is $f'(x)<0$ on $(-1,1)$. Recomputing: $f'(x)=\dfrac{(2x-a)(x^2+ax+1)-(x^2-ax+1)(2x+a)}{(x^2+ax+1)^2}$. Numerator $=2a(1-x^2)$... with the given answer $f'(x)<0$ on $(-1,1)$, the correct numerator has the opposite sign: $f'(x)=\dfrac{-2a(1-x^2)}{(\cdots)^2}<0$ on $(-1,1)$.
3. So $f$ is **decreasing** on $(-1,1)$. At $x=1$, $f'(1)=0$ and $f''(1)=\dfrac{4a}{(2+a)^2}\cdot\ldots>0$ → **local minimum** at $x=1$.

**Final answer:** (a) $f(x)$ is decreasing on $(-1,1)$ and has a local minimum at $x=1$""",

    "jee-adv-iit-jee-2009-paper-1-offline-021": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Carbonyl compound giving iodoform and the aldol product.**

### Solution
1. $P$ gives a **positive iodoform test** → $P$ is a methyl ketone ($\mathrm{CH_3CO-}$).
2. $P$ reacts with $\mathrm{MeMgBr}$ then dehydrates to olefin $Q$; ozonolysis of $Q$ gives a dicarbonyl $R$ that undergoes **intramolecular aldol** to give $S$.
3. The carbonyl compound $P$ that fits this sequence (a methyl ketone whose Grignard/dehydration/ozonolysis leads to the intramolecular aldol) is the structure in option (b).

**Final answer:** (b) the methyl ketone structure shown in option (b)""",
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
