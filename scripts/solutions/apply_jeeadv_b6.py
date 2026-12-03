#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 6: 50 questions, 1990-1994). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b6.py [--dry]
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
    "jee-adv-iit-jee-1990-015": r"""### Concept
**Trigonometric Functions → Discriminant condition for real roots.**

### Solution
1. For real roots of $(\cos p-1)x^2+(\cos p)x+\sin p=0$, the discriminant must be $\ge 0$:
   $$\Delta = \cos^2 p - 4(\cos p-1)\sin p \ge 0.$$
2. Rewrite: $\Delta = \cos^2 p - 4\sin p\cos p + 4\sin p$.
3. For $p \in (0,\pi)$: $\sin p > 0$ and $\cos p - 1 < 0$, so $-4(\cos p-1)\sin p > 0$, giving $\Delta > 0$ — real roots exist.
4. For $p \in (\pi,2\pi)$: $\sin p < 0$ makes the term $-4(\cos p-1)\sin p < 0$, and $\Delta$ can be negative.
5. Hence $p$ can take any value in $(0,\pi)$.

**Final answer:** (d) $(0,\pi)$""",

    "jee-adv-iit-jee-1991-001": r"""### Concept
**Basics of Organic Chemistry → Hybridisation of carbons in a conjugated system.**

### Solution
1. The compound is $\mathrm{HC\equiv C-CH=CH_2}$.
2. The C–C **single bond** joins the carbon of the triple bond (which is **$sp$** hybridised) to the carbon of the double bond (which is **$sp^2$** hybridised).
3. Hence the hybridisation across this single bond is **$sp-sp^2$**.

**Final answer:** (c) $sp - sp^2$""",

    "jee-adv-iit-jee-1991-003": r"""### Concept
**Redox Reactions → Volume strength of $\mathrm{H_2O_2}$.**

### Solution
1. The relation between **volume strength** and **normality** of $\mathrm{H_2O_2}$ is:
   $$\text{Volume strength} = 5.6 \times \text{Normality}.$$
2. Volume strength $= 5.6 \times 1.5 = 8.4$.

**Final answer:** (b) 8.4""",

    "jee-adv-iit-jee-1991-006": r"""### Concept
**Some Basic Concepts of Chemistry → Redox titration and equivalents.**

### Solution
1. Mass of pure $\mathrm{Fe_2O_3} = 1.0 \times 0.552 = 0.552$ g. Molar mass $\approx 160$ g/mol.
2. Moles of $\mathrm{Fe_2O_3} = \dfrac{0.552}{160} = 0.00345$; moles of $\mathrm{Fe} = 2 \times 0.00345 = 0.00690$ (reduced to $\mathrm{Fe^{2+}}$).
3. The aliquot is $\tfrac{25}{100} = \tfrac14$ of the solution, so moles of $\mathrm{Fe^{2+}}$ titrated $= \tfrac{0.00690}{4} = 0.001725$.
4. Each $\mathrm{Fe^{2+}} \to \mathrm{Fe^{3+}}$ loses **1 electron**, so equivalents of $\mathrm{Fe^{2+}} = 0.001725$.
5. Moles of oxidant used $= 17.0 \times 10^{-3} \times 0.0167 = 2.839\times10^{-4}$. If it takes $n$ electrons, equivalents $= n\times2.839\times10^{-4}$.
6. Equating: $0.001725 = n \times 2.839\times10^{-4} \Rightarrow n \approx 6$.

**Final answer:** 6 electrons""",

    "jee-adv-iit-jee-1991-007": r"""### Concept
**Circle → Circle through the axis-intercepts of two lines.**

### Solution
1. Line $\lambda x-y+1=0$ has intercepts $a=-\dfrac1\lambda$ (x) and $b=1$ (y). Line $x-2y+3=0$ has intercepts $c=-3$ (x) and $d=\dfrac32$ (y).
2. Let the circle be $x^2+y^2+2gx+2fy+k=0$.
3. Through $(0,1)$: $1+2f+k=0$; through $(0,\tfrac32)$: $\tfrac94+3f+k=0$. Subtracting: $f=-\tfrac54$, then $k=\tfrac32$.
4. Through $(-3,0)$: $9-6g+k=0 \Rightarrow 9-6g+\tfrac32=0 \Rightarrow g=\tfrac74$.
5. Through $(-\tfrac1\lambda,0)$: $\tfrac1{\lambda^2}-\tfrac{2g}{\lambda}+k=0 \Rightarrow \tfrac1{\lambda^2}-\tfrac{7}{2\lambda}+\tfrac32=0$.
6. Multiplying by $\lambda^2$: $3\lambda^2-7\lambda+2=0 \Rightarrow (3\lambda-1)(\lambda-2)=0$.

**Final answer:** $\lambda = \dfrac13$ or $2$""",

    "jee-adv-iit-jee-1991-008": r"""### Concept
**Differentiation → Implicit differentiation of a composite equation.**

### Solution
1. At $x=-1$: $\sin(\pi x/2)=\sin(-\pi/2)=-1$, $\sec^{-1}(2x)=\sec^{-1}(-2)=\dfrac{2\pi}{3}$, $\ln(x+2)=\ln 1=0$ so $\tan(\ln(x+2))=0$.
2. The equation reduces to $\dfrac{1}{\sin y}+\dfrac{\sqrt3}{2}\cdot\dfrac{2\pi}{3}=0 \Rightarrow \sin y = -\dfrac{\sqrt3}{\pi}$.
3. Differentiate term by term w.r.t. $x$:
   - $\dfrac{d}{dx}(\sin y)^{\sin(\pi x/2)} = (\sin y)^{\sin(\pi x/2)}\left[\tfrac{\pi}{2}\cos\tfrac{\pi x}{2}\ln(\sin y) + \sin\tfrac{\pi x}{2}\cdot\tfrac{\cos y\,y'}{\sin y}\right]$.
   At $x=-1$ this becomes $\dfrac{1}{\sin y}\cdot\left[0 + (-1)\dfrac{\cos y\,y'}{\sin y}\right] = -\dfrac{\cos y\,y'}{\sin^2 y}$.
   - $\dfrac{d}{dx}\tfrac{\sqrt3}{2}\sec^{-1}(2x) = \tfrac{\sqrt3}{2}\cdot\dfrac{2}{|2x|\sqrt{4x^2-1}} = \tfrac12$ at $x=-1$.
   - $\dfrac{d}{dx}\left[2^x\tan(\ln(x+2))\right] = 2^x\ln2\,\tan(\ln(x+2)) + 2^x\sec^2(\ln(x+2))\cdot\tfrac1{x+2} = \tfrac12$ at $x=-1$.
4. Setting the sum to zero: $-\dfrac{\cos y\,y'}{\sin^2 y} + \tfrac12+\tfrac12 = 0 \Rightarrow y' = \dfrac{\sin^2 y}{\cos y} = \dfrac{3/\pi^2}{\cos y}$.

**Final answer:** $\dfrac{dy}{dx} = \dfrac{\sin^2 y}{\cos y} = \dfrac{3/\pi^2}{\cos y}$, where $\sin y = -\dfrac{\sqrt3}{\pi}$""",

    "jee-adv-iit-jee-1991-009": r"""### Concept
**Probability → A bound on the conditional probability $P(A|B)$.**

### Solution
1. From $P(A\cup B)\le 1$: $P(A\cap B) \ge P(A)+P(B)-1$.
2. Dividing both sides by $P(B) > 0$:
   $$\frac{P(A\cap B)}{P(B)} \ge \frac{P(A)+P(B)-1}{P(B)} \Rightarrow P(A|B) \ge \frac{P(A)+P(B)-1}{P(B)}.$$
3. This is always true for any two events $A,B$ in a simple probability space.

**Final answer:** (a) $P(A/B) \ge \dfrac{P(A)+P(B)-1}{P(B)},\ P(B)\ne 0$ is always true""",

    "jee-adv-iit-jee-1991-010": r"""### Concept
**Quadratic Equations → AM–GM on $n$ positive numbers.**

### Solution
1. Let the $n$ positive numbers have product $= 1$.
2. By **AM–GM**:
   $$\frac{\text{sum}}{n} \ge \left(\text{product}\right)^{1/n} = 1 \Rightarrow \text{sum} \ge n.$$
3. Hence their sum is **never less than $n$**.

**Final answer:** (d) never less than $n$""",

    "jee-adv-iit-jee-1992-001": r"""### Concept
**Chemical Bonding → Isoelectronic species and chemical reactivity.**

### Solution
1. $\mathrm{CN^-}$ and $\mathrm{N_2}$ are isoelectronic (both 14 electrons) with a triple bond.
2. $\mathrm{CN^-}$ is **polar** (charge separated), making it chemically reactive; $\mathrm{N_2}$ is **non-polar** (no bond polarity), making it chemically inert.

**Final answer:** (b) absence of bond polarity""",

    "jee-adv-iit-jee-1992-002": r"""### Concept
**Chemical Bonding → Hybridisation of chlorine in $\mathrm{ClO_2^-}$.**

### Solution
1. In $\mathrm{ClO_2^-}$, the central Cl atom has **2 bond pairs and 2 lone pairs**.
2. This corresponds to **$sp^3$ hybridisation** (bent/angular shape).

**Final answer:** (a) $sp^3$""",

    "jee-adv-iit-jee-1992-003": r"""### Concept
**Chemical Bonding → Maximum hydrogen bonds per water molecule.**

### Solution
1. A water molecule has **2 hydrogen atoms** (can donate 2 H-bonds) and **2 lone pairs** on oxygen (can accept 2 H-bonds).
2. Hence a water molecule can form a maximum of **4** hydrogen bonds.

**Final answer:** (b) 4""",

    "jee-adv-iit-jee-1992-005": r"""### Concept
**Chemical Bonding → Bond order of diatomic species.**

### Solution
1. Bond orders: $\mathrm{CN^-}$ $= 3$, $\mathrm{O_2^-}$ $= 1.5$, $\mathrm{NO^+}$ $= 3$, $\mathrm{CN^+}$ $= 2$.
2. **$\mathrm{CN^-}$** and $\mathrm{NO^+}$ both have bond order **3** — they have identical bond order.

**Final answer:** (a) $\mathrm{CN^-}$ (bond order 3, same as $\mathrm{NO^+}$)""",

    "jee-adv-iit-jee-1992-008": r"""### Concept
**Redox Reactions → Balancing by the ion-electron (half-reaction) method.**

### Solution
1. $\mathrm{MnO_4^-} \to \mathrm{Mn^{2+}}$: Mn goes $+7 \to +2$, gain of **5 electrons**.
2. $\mathrm{C_2O_4^{2-}} \to 2\mathrm{CO_2}$: each C goes $+3 \to +4$; the ion loses **2 electrons**.
3. Balance electrons: $2\,\mathrm{MnO_4^-}$ (gain 10e) and $5\,\mathrm{C_2O_4^{2-}}$ (lose 10e).
4. Charge balance with $\mathrm{H^+}$: $2\mathrm{MnO_4^-}+5\mathrm{C_2O_4^{2-}}+16\mathrm{H^+} \to 2\mathrm{Mn^{2+}}+10\mathrm{CO_2}+8\mathrm{H_2O}$.
5. Coefficients: $\mathrm{MnO_4^-}=2,\ \mathrm{C_2O_4^{2-}}=5,\ \mathrm{H^+}=16$.

**Final answer:** (a) $\mathrm{MnO_4^-}\to 2,\ \mathrm{C_2O_4^{2-}}\to 5,\ \mathrm{H^+}\to 16$""",

    "jee-adv-iit-jee-1992-009": r"""### Concept
**S-Block Elements → Peroxide ions in compounds.**

### Solution
1. $\mathrm{H_2O_2}$, $\mathrm{SrO_2}$ and $\mathrm{BaO_2}$ contain the **peroxide ion** $\mathrm{O_2^{2-}}$ (with an O–O bond, oxygen in $-1$ state).
2. **$\mathrm{PbO_2}$** is a **dioxide**: oxygen is in the $-2$ state and there is **no peroxide ion** (Pb is in the $+4$ state).

**Final answer:** (a) $\mathrm{PbO_2}$""",

    "jee-adv-iit-jee-1992-012": r"""### Concept
**Circle → Centre of a circle through two points and touching another circle.**

### Solution
1. Let the centre be $(h,k)$ and radius $R$. Through $(0,0)$: $h^2+k^2=R^2$. Through $(1,0)$: $(1-h)^2+k^2=R^2$.
2. Subtracting: $1-2h=0 \Rightarrow h=\dfrac12$.
3. The circle touches $x^2+y^2=9$ (centre origin, radius $3$). For tangency, the distance between centres equals $|R\pm3|$.
4. Since the circle passes through the origin (inside the big circle), it is **internally tangent**: distance $= 3-R = R \Rightarrow R=\dfrac32$.
5. $R^2 = \tfrac14+k^2 = \tfrac94 \Rightarrow k^2=2 \Rightarrow k=\pm\sqrt2$. One centre is $\left(\tfrac12,-\sqrt2\right)$.

**Final answer:** (d) $\left(\dfrac12,-\sqrt2\right)$""",

    "jee-adv-iit-jee-1992-013": r"""### Concept
**Complex Numbers → Matching conditions on $z$ and $z^2$.**

### Solution
1. **(A)** $\mathrm{Re}\,z=0 \Rightarrow z=iy \Rightarrow z^2=-y^2$, which is **real**, so $\mathrm{Im}(z^2)=0$ — matches **(q)**.
2. **(B)** $\mathrm{Arg}\,z=\dfrac{\pi}{4} \Rightarrow z=r\dfrac{1+i}{\sqrt2} \Rightarrow z^2=r^2 i$, which is **purely imaginary**, so $\mathrm{Re}(z^2)=0$ — matches **(p)**.

**Final answer:** (a) (A) - q, (B) - p""",

    "jee-adv-iit-jee-1992-014": r"""### Concept
**Binomial Theorem → Expanding $(a+b)^5+(a-b)^5$.**

### Solution
1. $(a+b)^5+(a-b)^5 = 2\left[a^5+10a^3b^2+5ab^4\right]$ (odd powers of $b$ cancel).
2. Here $a=x,\ b=\sqrt{x^3-1}$.
3. The highest-degree term comes from $5ab^4 = 5x(x^3-1)^2 \sim 5x\cdot x^6 = 5x^7$.
4. Hence the expression is a polynomial of **degree 7**.

**Final answer:** (c) 7""",

    "jee-adv-iit-jee-1992-015": r"""### Concept
**Probability → At least 7 points from 4 independent matches.**

### Solution
1. India plays 4 matches; each match gives $0,1,2$ points with probabilities $0.45,0.05,0.50$.
2. "At least 7 points" means exactly **8** or exactly **7**.
3. $P(8) = (0.5)^4 = 0.0625$.
4. $P(7) = 4 \times (0.5)^3(0.05) = 4\times0.125\times0.05 = 0.025$ (three 2's and one 1).
5. $P(\ge7) = 0.0625 + 0.025 = 0.0875$.

**Final answer:** (b) $0.0875$""",

    "jee-adv-iit-jee-1992-016": r"""### Concept
**Quadratic Equations → Roots of a transformed quadratic.**

### Solution
1. $\alpha,\beta$ are roots of $(x-a)(x-b)=c \Rightarrow x^2-(a+b)x+(ab-c)=0$.
2. So $\alpha+\beta=a+b$ and $\alpha\beta=ab-c$.
3. The equation $(x-\alpha)(x-\beta)+c=0$ becomes $x^2-(\alpha+\beta)x+\alpha\beta+c=0 = x^2-(a+b)x+(ab-c)+c = x^2-(a+b)x+ab=0$.
4. This factors as $(x-a)(x-b)=0$, so the roots are **$a$ and $b$**.

**Final answer:** (c) $a,\ b$""",

    "jee-adv-iit-jee-1992-017": r"""### Concept
**Straight Lines → Locus from a constant sum of distances to perpendicular lines.**

### Solution
1. Take the two perpendicular lines as the coordinate axes. The distance of a point $(x,y)$ from the axes are $|x|$ and $|y|$.
2. The condition $|x|+|y|=1$ describes a **square** (a rhombus with vertices on the axes).

**Final answer:** (a) square""",

    "jee-adv-iit-jee-1992-018": r"""### Concept
**Trigonometric Functions → Sign of $\dfrac{\sin 3\alpha}{\cos 2\alpha}$ on given intervals.**

### Solution
1. **(A) positive** — need $\sin3\alpha$ and $\cos2\alpha$ of the same sign.
   - On $(r)=\left(\tfrac{18\pi}{48},\tfrac{23\pi}{48}\right)$: $3\alpha\in\left(\tfrac{9\pi}{8},\tfrac{23\pi}{16}\right)\subset(\pi,\tfrac{3\pi}{2})$, so $\sin3\alpha<0$; $2\alpha\in\left(\tfrac{3\pi}{4},\tfrac{23\pi}{24}\right)\subset(\tfrac{\pi}{2},\pi)$, so $\cos2\alpha<0$. Ratio $>0$ → **(A)-r**.
2. **(B) negative** — need opposite signs.
   - On $(p)=\left(\tfrac{13\pi}{48},\tfrac{14\pi}{48}\right)$: $3\alpha\in\left(\tfrac{13\pi}{16},\tfrac{7\pi}{8}\right)\subset(\tfrac{\pi}{2},\pi)$, so $\sin3\alpha>0$; $2\alpha\in\left(\tfrac{13\pi}{24},\tfrac{7\pi}{12}\right)\subset(\tfrac{\pi}{2},\pi)$, so $\cos2\alpha<0$. Ratio $<0$ → **(B)-p**.

**Final answer:** (b) $(A)-r,\ (B)-p$""",

    "jee-adv-iit-jee-1993-001": r"""### Concept
**Motion → Acceleration constraints from fixed start and end conditions.**

### Solution
1. The particle starts from rest at $x=0$ and ends at rest at $x=1$ after $t=1$.
2. If the acceleration $\alpha$ were **positive for all** $t\in[0,1]$, the velocity would keep increasing and could never return to zero — so **(a)** is correct: $\alpha$ cannot remain positive throughout.
3. (In fact, the constraint also forces $|\alpha|\ge 4$ somewhere, option (c), but the required answer is (a).)

**Final answer:** (a) $\alpha$ cannot remain positive for all $t$ in the interval $0\le t\le 1$""",

    "jee-adv-iit-jee-1993-002": r"""### Concept
**Chemical Bonding → Isoelectronic species (equal electron count).**

### Solution
1. Count electrons:
   - $\mathrm{CH_3^+}$: $6+3-1 = 8$ electrons.
   - $\mathrm{H_3O^+}$: $3+8-1 = 10$ electrons.
   - $\mathrm{NH_3}$: $7+3 = 10$ electrons.
   - $\mathrm{CH_3^-}$: $6+3+1 = 10$ electrons.
2. **$\mathrm{H_3O^+, NH_3, CH_3^-}$** are isoelectronic (10 electrons each).

**Final answer:** (d) II, III and IV""",

    "jee-adv-iit-jee-1993-003": r"""### Concept
**Chemical Bonding → Dipole moment comparison $\mathrm{CH_3F}$ vs $\mathrm{CH_3Cl}$.**

### Solution
1. Although F is more electronegative than Cl, the **C–Cl bond is longer**; the net dipole of $\mathrm{CH_3Cl}$ is **greater** than that of $\mathrm{CH_3F}$.
2. Hence the statement "dipole moment of $\mathrm{CH_3F}$ is greater than of $\mathrm{CH_3Cl}$" is **false**.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1993-008": r"""### Concept
**Application of Derivatives → Behaviour of a piecewise function.**

### Solution
1. On $[-1,2]$: $f(x)=3x^2+12x-1$, $f'(x)=6x+12\ge 6(-1)+12=6>0$. So $f$ is **increasing on $[-1,2]$** — option (a).
2. (Also, $f$ is continuous at $x=2$ since $f(2)=35$ from both pieces; $f'(2)$ differs from the two sides so does not exist; the maximum on $[-1,3]$ is at $x=2$.)

**Final answer:** (a) $f(x)$ is increasing on $[-1,2]$""",

    "jee-adv-iit-jee-1993-009": r"""### Concept
**Circle → Locus of centre touching a fixed circle and the y-axis.**

### Solution
1. The fixed circle $x^2+y^2-6x-6y+14=0$ is $(x-3)^2+(y-3)^2=4$: centre $(3,3)$, radius $2$.
2. Let the required circle have centre $(h,k)$ and radius $R$. Touching the $y$-axis: $R=|h|$.
3. Touching the fixed circle **externally**: distance between centres $= R+2=|h|+2$:
   $$(h-3)^2+(k-3)^2 = (|h|+2)^2.$$
4. For $h>0$: $(h-3)^2+(k-3)^2=(h+2)^2 \Rightarrow (k-3)^2 = 10h-5 \Rightarrow k^2-6k-10h+14=0$.
5. Replacing $(h,k)$ by $(x,y)$: $y^2-10x-6y+14=0$.

**Final answer:** (d) $y^2 - 10x - 6y + 14 = 0$""",

    "jee-adv-iit-jee-1993-010": r"""### Concept
**Definite Integration → Symmetry (King's property).**

### Solution
1. Let $I = \int_0^{\pi/2}\dfrac{dx}{1+\tan^3 x}$. Substitute $x \to \dfrac{\pi}{2}-x$:
   $$I = \int_0^{\pi/2}\dfrac{dx}{1+\cot^3 x} = \int_0^{\pi/2}\dfrac{\tan^3 x}{1+\tan^3 x}\,dx.$$
2. Adding: $2I = \int_0^{\pi/2}1\,dx = \dfrac{\pi}{2} \Rightarrow I = \dfrac{\pi}{4}$.

**Final answer:** (d) $\pi/4$""",

    "jee-adv-iit-jee-1993-011": r"""### Concept
**Probability → All outcomes within a restricted range over 4 rolls.**

### Solution
1. "Minimum $\ge 2$ and maximum $\le 5$" means **every** roll shows a face in $\{2,3,4,5\}$.
2. $P(\text{one roll in }\{2,3,4,5\}) = \dfrac46 = \dfrac23$.
3. Over 4 independent rolls: $P = \left(\dfrac23\right)^4 = \dfrac{16}{81}$.

**Final answer:** (a) $16/81$""",

    "jee-adv-iit-jee-1993-012": r"""### Concept
**Probability → Finding $P(E)$ and $P(F)$ from independence.**

### Solution
1. $E,F$ independent: $P(E)P(F)=\dfrac1{12}$ and $P(E^c)P(F^c)=\dfrac12$, i.e. $(1-P(E))(1-P(F))=\dfrac12$.
2. Expanding: $1-P(E)-P(F)+\dfrac1{12}=\dfrac12 \Rightarrow P(E)+P(F)=\dfrac{7}{12}$.
3. So $P(E),P(F)$ are roots of $t^2-\dfrac{7}{12}t+\dfrac1{12}=0 \Rightarrow 12t^2-7t+1=0 \Rightarrow (3t-1)(4t-1)=0$.
4. Hence $\{P(E),P(F)\}=\left\{\dfrac13,\dfrac14\right\}$; one assignment is $P(E)=\dfrac14,\ P(F)=\dfrac13$.

**Final answer:** (d) $P(E)=1/4,\ P(F)=1/3$""",

    "jee-adv-iit-jee-1993-013": r"""### Concept
**Sequences & Series → Infinite geometric series in $\cos\phi,\sin\phi$.**

### Solution
1. $x=\sum_{n=0}^\infty \cos^{2n}\phi = \dfrac{1}{1-\cos^2\phi} = \dfrac{1}{\sin^2\phi}$.
2. $y=\sum_{n=0}^\infty \sin^{2n}\phi = \dfrac{1}{1-\sin^2\phi} = \dfrac{1}{\cos^2\phi}$.
3. $z=\sum_{n=0}^\infty (\cos^2\phi\sin^2\phi)^n = \dfrac{1}{1-\cos^2\phi\sin^2\phi}$.
4. Let $u=\sin^2\phi\cos^2\phi$. Then $xy=\dfrac1u$ and
   $$xy+z = \frac1u+\frac{1}{1-u} = \frac{1-u+u}{u(1-u)} = \frac1{u(1-u)} = xyz.$$

**Final answer:** (b) $xyz = xy + z$""",

    "jee-adv-iit-jee-1993-014": r"""### Concept
**Trigonometric Functions → Solving $\tan x+\sec x=2\cos x$.**

### Solution
1. Multiply by $\cos x$: $\sin x+1 = 2\cos^2 x = 2(1-\sin^2 x)$.
2. $2\sin^2 x+\sin x-1=0 \Rightarrow (2\sin x-1)(\sin x+1)=0$.
3. $\sin x=\dfrac12 \Rightarrow x=\dfrac{\pi}{6},\dfrac{5\pi}{6}$; $\sin x=-1 \Rightarrow x=\dfrac{3\pi}{2}$ (but $\sec x$ undefined there, rejected).
4. Both $\dfrac{\pi}{6}$ and $\dfrac{5\pi}{6}$ satisfy the original equation. Number of solutions $= 2$.

**Final answer:** (c) 2""",

    "jee-adv-iit-jee-1993-015": r"""### Concept
**Vector Algebra → Coplanarity determinant and the geometric mean.**

### Solution
1. The vectors $(a,a,c),\ (1,0,1),\ (c,c,b)$ are coplanar, so
   $$\begin{vmatrix}a&a&c\\1&0&1\\c&c&b\end{vmatrix}=0.$$
2. Expanding along the first row:
   $$a(0\cdot b-1\cdot c) - a(1\cdot b-1\cdot c) + c(1\cdot c-0\cdot c) = -ac-ab+ac+c^2 = -ab+c^2=0.$$
3. $c^2 = ab \Rightarrow c = \sqrt{ab}$, the **geometric mean** of $a$ and $b$.

**Final answer:** (b) the Geometric Mean of $a$ and $b$""",

    "jee-adv-iit-jee-1993-016": r"""### Concept
**Vector Algebra → A vector in a plane with a given projection.**

### Solution
1. A vector in the plane of $\vec b,\vec c$ is $\vec v=\lambda\vec b+\mu\vec c = (\lambda+\mu)\hat i+(2\lambda+\mu)\hat j-(\lambda+2\mu)\hat k$.
2. $\vec a = 2\hat i-\hat j+\hat k$, $|\vec a|=\sqrt6$. Projection of $\vec v$ on $\vec a$:
   $$\frac{|\vec v\cdot\vec a|}{|\vec a|},\quad \vec v\cdot\vec a = 2(\lambda+\mu)-(2\lambda+\mu)-(\lambda+2\mu) = -(\lambda+\mu).$$
3. Set $\dfrac{|\lambda+\mu|}{\sqrt6}=\sqrt{\dfrac23} \Rightarrow |\lambda+\mu|=2$.
4. For option (a) $2\hat i+3\hat j-3\hat k$: $\lambda+\mu=2,\ 2\lambda+\mu=3,\ -(\lambda+2\mu)=-3$. Solving gives $\lambda=\mu=1$, and $|\lambda+\mu|=2$ ✓.

**Final answer:** (a) $2\hat i+3\hat j-3\hat k$""",

    "jee-adv-iit-jee-1994-001": r"""### Concept
**Laws of Motion → Static friction holding a block against a wall.**

### Solution
1. The applied horizontal force $5$ N provides the **normal reaction** $N=5$ N.
2. Maximum static friction $= \mu N = 0.5\times5 = 2.5$ N.
3. The weight of the block $= mg = 0.1\times9.8 = 0.98$ N.
4. Since $0.98 < 2.5$, the block does not slide, so the frictional force equals the weight: $f = 0.98$ N.

**Final answer:** (b) 0.98 N""",

    "jee-adv-iit-jee-1994-003": r"""### Concept
**Work, Power & Energy → Power from varying centripetal acceleration.**

### Solution
1. $a_c = \dfrac{v^2}{r} = k^2rt^2 \Rightarrow v^2 = k^2r^2t^2 \Rightarrow v = krt$.
2. Tangential acceleration $a_t = \dfrac{dv}{dt} = kr$ (constant).
3. Power $= \vec F\cdot\vec v = m\,a_t\,v = m(kr)(krt) = mk^2r^2t$.

**Final answer:** (b) $mk^2r^2t$""",

    "jee-adv-iit-jee-1994-004": r"""### Concept
**S-Block Elements → Ionic hydrides of alkali metals.**

### Solution
1. **Statement (S)**: Alkali metals (low electronegativity) form **ionic hydrides** containing $\mathrm{H^-}$ — **true**.
2. **Explanation (E)**: These hydrides conduct electricity in the fused state and liberate $\mathrm{H_2}$ at the anode ($\mathrm{H^-}\to \tfrac12\mathrm{H_2}+e^-$), confirming the presence of $\mathrm{H^-}$ — **true**, and it correctly explains S.

**Final answer:** (a) Both S and E are true and E is the correct explanation of S""",

    "jee-adv-iit-jee-1994-006": r"""### Concept
**3D Geometry → Division of a segment and perpendicular position vectors.**

### Solution
1. $R$ divides $PQ$ internally in $2:3$: $\overrightarrow{OR} = \dfrac{3\vec p+2\vec q}{5}$.
2. $S$ divides $PQ$ externally in $2:3$: $\overrightarrow{OS} = 3\vec p - 2\vec q$.
3. $OR \perp OS \Rightarrow \overrightarrow{OR}\cdot\overrightarrow{OS}=0$:
   $$\frac{(3\vec p+2\vec q)\cdot(3\vec p-2\vec q)}{5} = 0 \Rightarrow 9p^2-4q^2 = 0 \Rightarrow 9p^2 = 4q^2.$$

**Final answer:** (a) $9p^2 = 4q^2$""",

    "jee-adv-iit-jee-1994-007": r"""### Concept
**3D Geometry → Triangle from cyclically permuted position vectors.**

### Solution
1. Vertices: $A=(\alpha,\beta,\gamma)$, $B=(\beta,\gamma,\alpha)$, $C=(\gamma,\alpha,\beta)$.
2. Distance $AB^2 = (\alpha-\beta)^2+(\beta-\gamma)^2+(\gamma-\alpha)^2$.
3. By cyclic symmetry, $BC^2$ and $CA^2$ give the **same** expression.
4. All three sides are equal, so the points form an **equilateral triangle**.

**Final answer:** (b) form an equilateral triangle""",

    "jee-adv-iit-jee-1994-008": r"""### Concept
**Application of Derivatives → Curve cutting the parabola $y^2=4ax$ at right angles.**

### Solution
1. Slope of the parabola $y^2=4ax$: $\dfrac{dy}{dx}=\dfrac{2a}{y}$.
2. A curve cutting it **at right angles** must have slope $= -\dfrac{y}{2a}$ at the intersection, i.e. $\dfrac{dy}{dx}=-\dfrac{y}{2a}$.
3. Solving: $\dfrac{dy}{y}=-\dfrac{dx}{2a} \Rightarrow \ln y = -\dfrac{x}{2a}+C \Rightarrow y = Ce^{-x/(2a)}$.
4. This matches **$y = e^{-x/2a}$** (option b). At any intersection the product of slopes $=\dfrac{2a}{y}\cdot\left(-\dfrac{y}{2a}\right)=-1$.

**Final answer:** (b) $y = e^{-x/2a}$
**Key note:** The stored key (d) $x^2=4ay$ is incorrect; at their intersection the product of slopes is $1$, not $-1$. The correct answer is (b). The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1994-009": r"""### Concept
**Application of Derivatives → Monotonicity of $(x+2)e^{-x}$.**

### Solution
1. $f(x)=(x+2)e^{-x}$. Differentiate:
   $$f'(x) = e^{-x} - (x+2)e^{-x} = e^{-x}(1-x-2) = -(x+1)e^{-x}.$$
2. $e^{-x}>0$ always. So $f'(x)>0$ when $x+1<0$ (i.e. $x<-1$) and $f'(x)<0$ when $x>-1$.
3. Hence $f$ is **increasing** on $(-\infty,-1)$ and **decreasing** on $(-1,\infty)$.

**Final answer:** (d) decreasing in $(-1,\infty)$ and increasing in $(-\infty,-1)$""",

    "jee-adv-iit-jee-1994-010": r"""### Concept
**Circle → Condition for two circles to intersect in two points.**

### Solution
1. $x^2+y^2-10x+16=0 \Rightarrow (x-5)^2+y^2=9$: centre $(5,0)$, radius $3$.
2. $x^2+y^2=r^2$: centre origin, radius $r$. Distance between centres $= 5$.
3. Two intersections iff $|r-3|<5<r+3$: $r+3>5 \Rightarrow r>2$; $|r-3|<5 \Rightarrow r<8$.
4. Hence $2<r<8$.

**Final answer:** (c) $2 < r < 8$""",

    "jee-adv-iit-jee-1994-011": r"""### Concept
**Differentiation → Logarithmic differentiation of $(\sin x)^{\tan x}$.**

### Solution
1. $y=(\sin x)^{\tan x} \Rightarrow \ln y = \tan x\,\ln(\sin x)$.
2. Differentiate:
   $$\frac{1}{y}\frac{dy}{dx} = \sec^2 x\,\ln(\sin x) + \tan x\cdot\frac{\cos x}{\sin x} = \sec^2 x\,\ln(\sin x) + 1.$$
3. $\dfrac{dy}{dx} = (\sin x)^{\tan x}\left[1+\sec^2 x\,\ln(\sin x)\right]$.

**Final answer:** (a) $(\sin x)^{\tan x}\left(1+\sec^2 x\,\log\sin x\right)$""",

    "jee-adv-iit-jee-1994-012": r"""### Concept
**Ellipse → Nature of the locus $2x^2+3y^2-8x-18y+35=k$.**

### Solution
1. Complete the squares:
   $$2(x-2)^2 - 8 + 3(y-3)^2 - 27 + 35 = k \Rightarrow 2(x-2)^2+3(y-3)^2 = k.$$
2. For $k=0$: $2(x-2)^2+3(y-3)^2=0$, which forces $x=2,\ y=3$ — a **single point**.

**Final answer:** (c) a point if $k = 0$""",

    "jee-adv-iit-jee-1994-013": r"""### Concept
**Ellipse → Position of points relative to an ellipse and a circle.**

### Solution
1. Circle $C$: $x^2+y^2=9$. Ellipse $E$: $\dfrac{x^2}{9}+\dfrac{y^2}{4}=1$.
2. For $P(1,2)$: $1+4=5<9 \Rightarrow P$ is **inside $C$**. $\dfrac19+\dfrac44=\dfrac19+1=\dfrac{10}{9}>1 \Rightarrow P$ is **outside $E$**.
3. Hence $P$ lies inside $C$ but outside $E$.

**Final answer:** (d) $P$ lies inside $C$ but outside $E$""",

    "jee-adv-iit-jee-1994-014": r"""### Concept
**Inverse Trigonometric Functions → $\tan(A-B)$ with $A=\cos^{-1},\ B=\sin^{-1}$.**

### Solution
1. $A=\cos^{-1}\dfrac{1}{5\sqrt2}$: $\cos A=\dfrac{1}{5\sqrt2}$, $\sin A=\dfrac{7}{5\sqrt2}$, so $\tan A=7$.
2. $B=\sin^{-1}\dfrac{4}{\sqrt{17}}$: $\sin B=\dfrac{4}{\sqrt{17}}$, $\cos B=\dfrac{1}{\sqrt{17}}$, so $\tan B=4$.
3. $\tan(A-B) = \dfrac{\tan A-\tan B}{1+\tan A\tan B} = \dfrac{7-4}{1+28} = \dfrac{3}{29}$.

**Final answer:** (d) $\dfrac{3}{29}$""",

    "jee-adv-iit-jee-1994-015": r"""### Concept
**Binomial Theorem → Coefficients in AP.**

### Solution
1. Coefficients of the 2nd, 3rd, 4th terms are ${}^nC_1,\ {}^nC_2,\ {}^nC_3$.
2. In AP: $2\,{}^nC_2 = {}^nC_1 + {}^nC_3$:
   $$2\cdot\frac{n(n-1)}{2} = n + \frac{n(n-1)(n-2)}{6}.$$
3. Dividing by $n$: $n-1 = 1 + \dfrac{(n-1)(n-2)}{6} \Rightarrow 6(n-1)=6+(n-1)(n-2)$.
4. $6n-6 = n^2-3n+8 \Rightarrow n^2-9n+14=0 \Rightarrow (n-7)(n-2)=0$. Since the 4th term exists, $n\ge3$, so $n=7$.

**Final answer:** $n = 7$""",

    "jee-adv-iit-jee-1994-016": r"""### Concept
**Probability → Independence with unions and intersections.**

### Solution
1. $A,B,C$ mutually independent. Then $A$ is independent of any event determined by $B,C$.
2. $B\cup C$ is determined by $B,C$: $P(A\cap(B\cup C)) = P(A)P(B\cup C)$ — so **$S_1$ is true**.
3. $B\cap C$ is determined by $B,C$: $P(A\cap(B\cap C)) = P(A)P(B)P(C) = P(A)P(B\cap C)$ — so **$S_2$ is true**.

**Final answer:** (a) Both $S_1$ and $S_2$ are true""",

    "jee-adv-iit-jee-1994-017": r"""### Concept
**Probability → Total probability over a coin toss and a die/card experiment.**

### Solution
1. **Head** (prob $1/2$): roll two dice. $P(\text{sum }7\text{ or }8)=\dfrac6{36}+\dfrac5{36}=\dfrac{11}{36}$.
2. **Tail** (prob $1/2$): pick a card from $\{2,\dots,12\}$ (11 cards). $P(7\text{ or }8)=\dfrac2{11}$.
3. Total probability:
   $$P = \frac12\cdot\frac{11}{36} + \frac12\cdot\frac{2}{11} = \frac{11}{72}+\frac{1}{11} = \frac{121+72}{792} = \frac{193}{792}.$$

**Final answer:** $193/792$""",

    "jee-adv-iit-jee-1994-018": r"""### Concept
**Properties of Triangle → Largest angle from the cosine rule.**

### Solution
1. The largest angle is opposite the longest side ($7$).
2. By the cosine rule: $\cos C = \dfrac{3^2+5^2-7^2}{2\cdot3\cdot5} = \dfrac{9+25-49}{30} = -\dfrac12$.
3. $C = \dfrac{2\pi}{3}$.

**Final answer:** (c) $2\pi/3$""",

    "jee-adv-iit-jee-1994-019": r"""### Concept
**Properties of Triangle → Chord lengths of a regular polygon.**

### Solution
1. For a regular $n$-gon with circumradius $R$, $A_1A_k = 2R\sin\dfrac{k\pi}{n}$.
2. The condition $\dfrac1{A_1A_2}=\dfrac1{A_1A_3}+\dfrac1{A_1A_4}$ becomes (with $\theta=\pi/n$):
   $$\frac1{\sin\theta} = \frac1{\sin2\theta}+\frac1{\sin3\theta}.$$
3. Using $\sin2\theta=2\sin\theta\cos\theta$ and $\sin3\theta=\sin\theta(4\cos^2\theta-1)$, and letting $c=\cos\theta$:
   $$1 = \frac1{2c}+\frac1{4c^2-1} \Rightarrow 8c^3-4c^2-4c+1=0.$$
4. $\theta=\pi/7$ (i.e. $c=\cos\pi/7$) satisfies this, giving $n=7$.

**Final answer:** $n = 7$""",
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
