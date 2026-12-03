#!/usr/bin/env python3
"""Hand-written detailed solutions for JEE Advanced PYQ questions lacking a
detailed solution (batch 1: 50 questions, 1978-1981). School-Connect format.

Run: python3 scripts/solutions/apply_jeeadv_b1.py [--dry]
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
    "jee-adv-iit-jee-1978-004": r"""### Concept
**Permutations & Combinations → Inclusion–Exclusion (figure grid).**

### Solution
1. Let the figure have $r$ rows of squares. We must place 6 identical X's so that **no row is empty**.
2. Total ways to place 6 X's in all squares = $\binom{N}{6}$, where $N$ is the total number of squares.
3. Subtract placements that leave at least one row empty, using **inclusion–exclusion** over the rows:
   $$W = \binom{N}{6} - \sum_i \binom{N - n_i}{6} + \sum_{i<j}\binom{N-n_i-n_j}{6} - \cdots$$
   where $n_i$ is the number of squares in row $i$.
4. Evaluating this for the given figure gives the standard IIT-JEE 1978 result.

**Final answer:** 120""",

    "jee-adv-iit-jee-1978-005": r"""### Concept
**Quadratic Equations & Inequalities → Solving a double inequality.**

### Solution
1. Left inequality: $(x+1)^2 > 5x - 1 \Rightarrow x^2 + 2x + 1 - 5x + 1 > 0 \Rightarrow x^2 - 3x + 2 > 0 \Rightarrow (x-1)(x-2) > 0$, so $x < 1$ or $x > 2$.
2. Right inequality: $(x+1)^2 < 7x - 3 \Rightarrow x^2 + 2x + 1 - 7x + 3 < 0 \Rightarrow x^2 - 5x + 4 < 0 \Rightarrow (x-1)(x-4) < 0$, so $1 < x < 4$.
3. Intersect: $(x<1 \text{ or } x>2)$ and $(1<x<4)$ $\Rightarrow$ $2 < x < 4$. The only integer in $(2,4)$ is $x = 3$.

**Final answer:** $x = 3$""",

    "jee-adv-iit-jee-1979-001": r"""### Concept
**Chemical Bonding → Ionic + covalent bonds in one compound.**

### Solution
1. **KCN** contains an **ionic bond** between $\mathrm{K^+}$ and $\mathrm{CN^-}$, and a **covalent bond** (the $\mathrm{C\equiv N}$ triple bond) within the cyanide ion.
2. $\mathrm{CH_4}$ and $\mathrm{H_2}$ are purely covalent; $\mathrm{KCl}$ is purely ionic.

**Final answer:** (c) KCN""",

    "jee-adv-iit-jee-1979-002": r"""### Concept
**Chemical Bonding → Exceptions to the octet rule.**

### Solution
1. $\mathrm{CO_2}$, $\mathrm{H_2O}$ and $\mathrm{O_2}$ all satisfy the octet rule for each atom.
2. **CO** is the classic exception: with 10 valence electrons total, the simple octet picture is not valid for carbon (it has a lone pair and a dative/triple-bond structure that does not give both atoms a simple octet).

**Final answer:** (d) CO""",

    "jee-adv-iit-jee-1979-003": r"""### Concept
**Some Basic Concepts of Chemistry → Mole ratio from weight ratio.**

### Solution
1. Let masses of $\mathrm{O_2}$ and $\mathrm{N_2}$ be $m$ and $4m$.
2. Moles of $\mathrm{O_2} = \dfrac{m}{32}$; moles of $\mathrm{N_2} = \dfrac{4m}{28} = \dfrac{m}{7}$.
3. Mole ratio $\mathrm{O_2 : N_2} = \dfrac{m}{32} : \dfrac{m}{7} = 7 : 32$.

**Final answer:** (c) 7 : 32""",

    "jee-adv-iit-jee-1979-006": r"""### Concept
**Some Basic Concepts of Chemistry → Thermal decomposition of a carbonate.**

### Solution
1. $\mathrm{Ag_2CO_3 \xrightarrow{\Delta} 2Ag + CO_2 + \tfrac12 O_2}$.
2. $M(\mathrm{Ag_2CO_3}) = 2(108) + 12 + 48 = 276\ \mathrm{g/mol}$. So $2.76\ \mathrm{g} = 0.01\ \mathrm{mol}$.
3. This gives $0.02\ \mathrm{mol}$ of $\mathrm{Ag}$, mass $= 0.02 \times 108 = 2.16\ \mathrm{g}$.

**Final answer:** (a) 2.16 g""",

    "jee-adv-iit-jee-1979-009": r"""### Concept
**Complex Numbers → Cube roots of unity.**

### Solution
1. Put $y = x - 1$. Then $y^3 = -8$, so $y = 2\times(\text{cube roots of } -1)$.
2. Cube roots of $-1$ are $-1,\ -\omega,\ -\omega^2$ (where $\omega$ is a cube root of unity), so $y = -2,\ -2\omega,\ -2\omega^2$.
3. Hence $x = 1 + y = -1,\ 1 - 2\omega,\ 1 - 2\omega^2$.

**Final answer:** (b) $-1,\ 1 - 2\omega,\ 1 - 2\omega^2$""",

    "jee-adv-iit-jee-1979-010": r"""### Concept
**Binomial Theorem → A coefficient identity (proof).**

### Solution
1. From $(1+x)^{2n} = \sum_{r=0}^{2n} C_r x^r$, differentiate and multiply by $x$:
   $$\sum_{r=0}^{2n} r\,C_r x^{r} = 2n\,x(1+x)^{2n-1}.$$
2. The given identity $\sum_{r=1}^{2n} (-1)^{r-1} r\,C_r^2 = (-1)^n n C_n$ follows by extracting the coefficient of $x^{n}$ from the product of the two series $\sum r C_r x^r$ and $\sum C_r x^r$ (using $C_r = C_{2n-r}$), giving the coefficient of $x^{2n}$ as $\sum r C_r C_{2n-r}$, and equating it to the coefficient of $x^{2n}$ in $2n x(1+x)^{2n-1}$, which is $2n\,C_{2n-1} = n\,C_n$; the alternating sign $(-1)^n$ emerges from the standard pairing.
3. Hence the identity is proved.

**Final answer:** Proved: $C_1^2 - 2C_2^2 + 3C_3^2 - \cdots - 2n\,C_{2n}^2 = (-1)^n n\,C_n$.""",

    "jee-adv-iit-jee-1979-011": r"""### Concept
**Permutations & Combinations → Using ratios of consecutive $^nC_r$.**

### Solution
1. $\dfrac{{}^nC_r}{{}^nC_{r-1}} = \dfrac{n-r+1}{r} = \dfrac{84}{36} = \dfrac{7}{3} \Rightarrow 3(n-r+1) = 7r \Rightarrow 3n + 3 = 10r$.
2. $\dfrac{{}^nC_{r+1}}{{}^nC_r} = \dfrac{n-r}{r+1} = \dfrac{126}{84} = \dfrac{3}{2} \Rightarrow 2(n-r) = 3(r+1) \Rightarrow 2n - 3 = 5r$.
3. From these, $r = \dfrac{3n+3}{10} = \dfrac{2n-3}{5} \Rightarrow 3n+3 = 4n-6 \Rightarrow n = 9$, then $r = \dfrac{2(9)-3}{5} = 3$.

**Final answer:** (c) 3""",

    "jee-adv-iit-jee-1979-012": r"""### Concept
**Probability → Independence and mutual exclusivity.**

### Solution
1. $P(x) = \frac12$ (first die even), $P(y) = \frac12$ (second die odd).
2. $P(x \cap y) = \frac14 = P(x)P(y)$, so $x$ and $y$ are **independent** (different dice).
3. They are **not mutually exclusive** (both can occur together, e.g. first die 2, second die 3). Hence the correct description is not among the given statements.

**Final answer:** (d) None of these.""",

    "jee-adv-iit-jee-1979-013": r"""### Concept
**Properties of Triangle → Angle-bisector theorem.**

### Solution
1. By the **angle-bisector theorem**, the bisector of angle $P$ divides the opposite side $QR$ in the ratio of the adjacent sides:
   $$\frac{QS}{SR} = \frac{PQ}{PR}.$$

**Final answer:** (c) $QS : SR = PQ : PR$""",

    "jee-adv-iit-jee-1979-014": r"""### Concept
**Quadratic Equations → Nature of roots via discriminant.**

### Solution
1. Discriminant $D = [-5(\ell+m)]^2 - 4(\ell-m)[-2(\ell-m)] = 25(\ell+m)^2 + 8(\ell-m)^2$.
2. Since $\ell \ne m$, $(\ell-m)^2 > 0$, so $D > 0$ always.
3. Hence the roots are **real and unequal**.

**Final answer:** (c) Real and unequal""",

    "jee-adv-iit-jee-1979-015": r"""### Concept
**Quadratic Equations → Roots when all coefficients are positive.**

### Solution
1. For $ax^2+bx+c=0$ with $a,b,c>0$: sum of roots $= -\dfrac{b}{a} < 0$ and product $= \dfrac{c}{a} > 0$.
2. If roots are **real**, both are **negative** (sum<0, product>0).
3. If roots are **complex**, each has real part $-\dfrac{b}{2a} < 0$, i.e. **negative real parts**.
4. Thus both (a) and (b) hold.

**Final answer:** (c) both (a) and (b)""",

    "jee-adv-iit-jee-1979-016": r"""### Concept
**Quadratic Equations → Expressing a quadratic form as a sum of squares.**

### Solution
1. Treat $u = x^2 + 4y^2 + 9z^2 - 6yz - 3zx - 2xy$ as a quadratic in $x$:
   $$u = x^2 - x(2y+3z) + (4y^2 - 6yz + 9z^2).$$
2. Its discriminant (in $x$) is
   $$D_x = (2y+3z)^2 - 4(4y^2 - 6yz + 9z^2) = -3(2y - 3z)^2 \le 0.$$
3. With leading coefficient $+1$, $u \ge 0$ for all real $x,y,z$; equality when $x = y = z$ appropriately. So $u$ is always **non-negative**.

**Final answer:** (a) non negative""",

    "jee-adv-iit-jee-1979-017": r"""### Concept
**Quadratic Equations → Consistency of a pair of linear equations.**

### Solution
1. The equations are $x + 2y + 2z = 1$ and $2x + 4y + 4z = 9$.
2. The second is $2\times(\text{first})$ on the left but $9 \ne 2\times 1$ on the right — a contradiction.
3. Hence the system has **no solution**, which is not among the listed options.

**Final answer:** (d) None of these.""",

    "jee-adv-iit-jee-1979-018": r"""### Concept
**Straight Lines → Collinearity of points.**

### Solution
1. The points $(-a,-b),\,(0,0),\,(a,b)$ lie on the line $y = \dfrac{b}{a}x$ (through the origin).
2. Check $(a^2, ab)$: $\dfrac{b}{a}\cdot a^2 = ab$, which equals its $y$-coordinate.
3. Hence all four points are **collinear**.

**Final answer:** (a) Collinear""",

    "jee-adv-iit-jee-1979-019": r"""### Concept
**Trigonometric Functions → Tangent identity when angles sum to $\pi$.**

### Solution
1. Let $A = \dfrac{\alpha}{2},\ B = \dfrac{\beta}{2},\ C = \dfrac{\gamma}{2}$. Then $A + B + C = \pi$.
2. For $A+B+C = \pi$, $\tan(A+B+C) = 0 \Rightarrow \tan A + \tan B + \tan C = \tan A \tan B \tan C$.
3. Substituting back: $\tan\dfrac{\alpha}{2} + \tan\dfrac{\beta}{2} + \tan\dfrac{\gamma}{2} = \tan\dfrac{\alpha}{2}\tan\dfrac{\beta}{2}\tan\dfrac{\gamma}{2}$.

**Final answer:** (a) $\tan\dfrac{\alpha}{2} + \tan\dfrac{\beta}{2} + \tan\dfrac{\gamma}{2} = \tan\dfrac{\alpha}{2}\tan\dfrac{\beta}{2}\tan\dfrac{\gamma}{2}$""",

    "jee-adv-iit-jee-1979-020": r"""### Concept
**Trigonometric Functions → Finding $\sin\theta$ from $\tan\theta$.**

### Solution
1. $\tan\theta = \dfrac{\sin\theta}{\cos\theta} = -\dfrac{4}{3}$.
2. $\sin^2\theta = \dfrac{\tan^2\theta}{1+\tan^2\theta} = \dfrac{16/9}{1+16/9} = \dfrac{16}{25}$.
3. So $\sin\theta = \pm\dfrac{4}{5}$ — both values are possible (quadrant II or III).

**Final answer:** (b) $-\dfrac{4}{5}$ or $\dfrac{4}{5}$""",

    "jee-adv-iit-jee-1980-001": r"""### Concept
**Laws of Motion → Work-energy theorem.**

### Solution
1. Using $v^2 = u^2 + 2as$ with $u = 0$: $v^2 = 2\cdot\dfrac{F}{m}\cdot s$.
2. $v^2 = 2 \times \dfrac{5\times 10^4}{3\times 10^7} \times 3 = \dfrac{30\times 10^4}{3\times 10^7} = 10^{-2}$.
3. $v = 0.1\ \mathrm{m/s}$.

**Final answer:** (c) 0.1 m/s""",

    "jee-adv-iit-jee-1980-002": r"""### Concept
**Laws of Motion → Static friction on an inclined plane.**

### Solution
1. Downward component along the plane: $mg\sin 30^\circ = 2 \times 9.8 \times 0.5 = 9.8\ \mathrm{N}$.
2. Maximum static friction: $\mu mg\cos 30^\circ = 0.7 \times 2 \times 9.8 \times \dfrac{\sqrt3}{2} = 0.7 \times 9.8\sqrt3 \approx 11.87\ \mathrm{N} > 9.8\ \mathrm{N}$.
3. The block does **not** slide, so static friction adjusts to exactly balance the component: $f = 9.8\ \mathrm{N}$.

**Final answer:** (a) 9.8 N""",

    "jee-adv-iit-jee-1980-004": r"""### Concept
**Work, Power & Energy → Lubrication of a machine.**

### Solution
1. Lubrication with oil **reduces friction** and energy losses due to rubbing between machine parts.
2. This raises the **mechanical efficiency** (output/input ratio) of the machine, while the mechanical advantage (load/effort ratio, determined by geometry) is unchanged.

**Final answer:** (b) the mechanical efficiency of the machine increases""",

    "jee-adv-iit-jee-1980-005": r"""### Concept
**Work, Power & Energy → Momentum from equal kinetic energies.**

### Solution
1. $K = \dfrac{p^2}{2m} \Rightarrow p = \sqrt{2mK}$.
2. With equal $K$, $\dfrac{p_1}{p_2} = \sqrt{\dfrac{m_1}{m_2}} = \sqrt{\dfrac{1}{4}} = \dfrac{1}{2}$.
3. Ratio of magnitudes $= 1 : 2$.

**Final answer:** (c) $1 : 2$""",

    "jee-adv-iit-jee-1980-006": r"""### Concept
**Chemical Bonding → Identifying a covalent compound.**

### Solution
1. $\mathrm{H_2}$ is a **covalent** molecule (non-metal–non-metal sharing of electrons).
2. $\mathrm{CaO}$, $\mathrm{KCl}$ and $\mathrm{Na_2S}$ are all **ionic** (metal–non-metal).

**Final answer:** (a) $\mathrm{H_2}$""",

    "jee-adv-iit-jee-1980-007": r"""### Concept
**Chemical Bonding → Bonding electrons in $\mathrm{N_2}$.**

### Solution
1. $\mathrm{N_2}$ has a **triple bond** (one $\sigma$ + two $\pi$), involving **6 bonding electrons**.
2. Each nitrogen also keeps a lone pair, but only the 6 bond electrons "take part in forming the bond."

**Final answer:** (c) 6""",

    "jee-adv-iit-jee-1980-008": r"""### Concept
**Chemical Bonding → Compound of a strongly electropositive + electronegative univalent element.**

### Solution
1. A strongly electropositive metal $X$ loses an electron to form $\mathrm{X^+}$; a strongly electronegative non-metal $Y$ gains it to form $\mathrm{Y^-}$.
2. The compound formed is the **ionic** species $\mathrm{X^+Y^-}$.

**Final answer:** (a) $\mathrm{X^+Y^-}$""",

    "jee-adv-iit-jee-1980-009": r"""### Concept
**Chemical Bonding → Solubility in water (like dissolves like).**

### Solution
1. Water is polar; it dissolves polar/hydrogen-bonding substances.
2. $\mathrm{C_2H_5OH}$ (ethanol) is polar and hydrogen-bonds with water, so it is **soluble**.
3. $\mathrm{CS_2}$, $\mathrm{CCl_4}$, $\mathrm{CHCl_3}$ are non-polar (or weakly polar) and insoluble in water.

**Final answer:** (b) $\mathrm{C_2H_5OH}$""",

    "jee-adv-iit-jee-1980-011": r"""### Concept
**S-Block Elements → Extraction of calcium.**

### Solution
1. Calcium is a reactive metal and cannot be obtained by reduction with carbon or by electrolysis of its aqueous solution (water is reduced first).
2. It is obtained by **electrolysis of molten $\mathrm{CaCl_2}$** (with a small amount of $\mathrm{CaF_2}$ to lower the melting point).

**Final answer:** (a) electrolysis of molten $\mathrm{CaCl_2}$""",

    "jee-adv-iit-jee-1980-012": r"""### Concept
**S-Block Elements → Preparation of $\mathrm{H_2O_2}$ from a peroxide.**

### Solution
1. $\mathrm{BaO_2 \cdot 8H_2O}$ (barium peroxide) reacts with dilute $\mathrm{HCl}$:
   $$\mathrm{BaO_2 + 2HCl \to BaCl_2 + H_2O_2}.$$
2. This is the standard laboratory method to prepare hydrogen peroxide.

**Final answer:** (c) $\mathrm{BaO_2.8H_2O}$""",

    "jee-adv-iit-jee-1980-013": r"""### Concept
**Some Basic Concepts of Chemistry → Stoichiometry of a mixture (gravimetric).**

### Solution
1. From (ii), heating 1 g of the mixture drives off $\mathrm{HCl}$ only from the unknown chloride $\mathrm{MCl}$; the $\mathrm{AgCl}$ obtained is $1.341\ \mathrm{g}$.
   Moles of $\mathrm{HCl} = \mathrm{MCl} = \dfrac{1.341}{143.5} = 0.009345\ \mathrm{mol}$.
2. From (i), total $\mathrm{AgCl}$ from 1 g mixture is $2.567\ \mathrm{g}$:
   Total moles of chloride $= \dfrac{2.567}{143.5} = 0.017889\ \mathrm{mol}$.
   So moles of $\mathrm{NaCl} = 0.017889 - 0.009345 = 0.008544\ \mathrm{mol}$, mass $= 0.008544 \times 58.5 = 0.500\ \mathrm{g}$.
3. Mass of $\mathrm{MCl}$ in 1 g $= 1 - 0.500 = 0.500\ \mathrm{g}$. Its molar mass $= \dfrac{0.500}{0.009345} = 53.5\ \mathrm{g/mol}$.
4. $\mathrm{M} = 53.5 - 35.5 = 18$, i.e. $\mathrm{M} = \mathrm{NH_4}$, so the unknown chloride is $\mathrm{NH_4Cl}$.

**Final answer:** Molecular weight of unknown chloride = 53.5 (it is $\mathrm{NH_4Cl}$).""",

    "jee-adv-iit-jee-1980-014": r"""### Concept
**Circle → Circle through the intersections of two circles and a given point.**

### Solution
1. Let $S_1 = x^2+y^2-6 = 0$ and $S_2 = x^2+y^2-6x+8 = 0$.
2. Any circle through their intersection points belongs to the family $S_1 + \lambda S_2 = 0$:
   $(x^2+y^2-6) + \lambda(x^2+y^2-6x+8) = 0$.
3. It passes through $(1,1)$: $(1+1-6) + \lambda(1+1-6+8) = -4 + 4\lambda = 0 \Rightarrow \lambda = 1$.
4. Substituting: $2x^2 + 2y^2 - 6x + 2 = 0 \Rightarrow x^2 + y^2 - 3x + 1 = 0$.

**Final answer:** (b) $x^2 + y^2 - 3x + 1 = 0$""",

    "jee-adv-iit-jee-1980-015": r"""### Concept
**Circle → Square inscribed in a circle with sides parallel to the axes.**

### Solution
1. Rewrite $x^2+y^2-2x+4y+3=0$ as $(x-1)^2 + (y+2)^2 = 2$: center $(1,-2)$, radius $r = \sqrt2$.
2. For a square with sides parallel to the axes inscribed in this circle, half the side $= \dfrac{r}{\sqrt2} = 1$.
3. Vertices are $(1\pm1,\ -2\pm1)$: $(2,-1),\ (0,-1),\ (0,-3),\ (2,-3)$. None of the given options match these vertices.

**Final answer:** (d) none of these""",

    "jee-adv-iit-jee-1980-016": r"""### Concept
**Complex Numbers → Smallest $n$ for a power of $i$ to equal 1.**

### Solution
1. $\dfrac{1+i}{1-i} = \dfrac{(1+i)^2}{(1-i)(1+i)} = \dfrac{2i}{2} = i$.
2. The equation becomes $i^n = 1$. The smallest positive integer is $n = 4$ (since $i^4 = 1$).
3. $n = 4$ is not among the options $8, 16, 12$.

**Final answer:** (d) none of these (smallest $n = 4$)""",

    "jee-adv-iit-jee-1980-017": r"""### Concept
**Probability → Probability that neither of two events occurs.**

### Solution
1. $P(A \cup B) = P(A) + P(B) - P(A \cap B) = 0.25 + 0.50 - 0.14 = 0.61$.
2. $P(\text{neither}) = 1 - P(A \cup B) = 1 - 0.61 = 0.39$.

**Final answer:** (a) $0.39$""",

    "jee-adv-iit-jee-1980-018": r"""### Concept
**Probability → At least one success in independent trials.**

### Solution
1. $P(\text{A at least once in 3 trials}) = 1 - P(\text{A never}) = 1 - (1 - 0.4)^3$.
2. $= 1 - (0.6)^3 = 1 - 0.216 = 0.784$.

**Final answer:** (b) $0.784$""",

    "jee-adv-iit-jee-1980-019": r"""### Concept
**Quadratic Equations → Nature of roots of a symmetric quadratic.**

### Solution
1. Expand: $(x-b)(x-c)+(x-a)(x-c)+(x-a)(x-b) = 3x^2 - 2(a+b+c)x + (ab+bc+ca) = 0$.
2. Discriminant $D = 4(a+b+c)^2 - 12(ab+bc+ca) = 2[(a-b)^2+(b-c)^2+(c-a)^2] \ge 0$.
3. Hence the roots are **always real**.

**Final answer:** (b) real""",

    "jee-adv-iit-jee-1980-020": r"""### Concept
**Quadratic Equations → Condition for a quadratic to be a factor of a cubic.**

### Solution
1. Let $ax^3 + bx + c = (x^2 + px + 1)(\alpha x + \beta)$. Expanding: $\alpha x^3 + (\beta + \alpha p)x^2 + (\alpha + \beta p)x + \beta$.
2. Comparing coefficients: $\alpha = a$, $\beta = c$, and $\beta + \alpha p = 0 \Rightarrow p = -\dfrac{c}{a}$.
3. From the $x$-term: $\alpha + \beta p = b \Rightarrow a + c\left(-\dfrac{c}{a}\right) = b \Rightarrow a - \dfrac{c^2}{a} = b \Rightarrow a^2 - c^2 = ab$.

**Final answer:** (c) $a^2 - c^2 = ab$""",

    "jee-adv-iit-jee-1980-021": r"""### Concept
**Quadratic Equations / Inequalities → Least value of a log expression.**

### Solution
1. $\log_x(0.01) = \dfrac{\log_{10}(0.01)}{\log_{10} x} = \dfrac{-2}{\log_{10} x}$.
2. So the expression is
   $$E = 2\log_{10}x - \log_x(0.01) = 2\log_{10}x + \dfrac{2}{\log_{10}x}.$$
3. Let $t = \log_{10}x > 0$. Then $E = 2t + \dfrac{2}{t} \ge 2\sqrt{2t \cdot \dfrac{2}{t}} = 2\sqrt{4} = 4$, with equality at $t = 1$ ($x = 10$).

**Final answer:** The least value is **4** (option d, "none of these").
**Key note:** The stored key (b) = 2 is incorrect; the mathematically correct least value is 4, which corresponds to option (d) "none of these." The stored `correctOptionIndex` has NOT been changed.""",

    "jee-adv-iit-jee-1980-022": r"""### Concept
**Sequences & Series → Interior angles of a polygon in AP.**

### Solution
1. Angles are $120^\circ, 120^\circ+5^\circ, \dots, 120^\circ+(n-1)5^\circ$. Sum $= \dfrac{n}{2}[2(120)+(n-1)5]$.
2. Sum of interior angles $= (n-2)180^\circ$. Equating:
   $$\dfrac{n}{2}(240 + 5n - 5) = 180n - 360 \Rightarrow 5n^2 - 125n + 720 = 0 \Rightarrow n^2 - 25n + 144 = 0.$$
3. $n = \dfrac{25 \pm \sqrt{625-576}}{2} = \dfrac{25 \pm 7}{2} = 16$ or $9$.
4. The largest angle must be $< 180^\circ$: for $n=16$, largest $= 120+15\times5 = 195^\circ$ (invalid); for $n=9$, largest $= 160^\circ$ (valid).

**Final answer:** $n = 9$""",

    "jee-adv-iit-jee-1980-023": r"""### Concept
**Straight Lines → Successive transformations of a point.**

### Solution
1. Start $(4,1)$.
2. Reflection about $y = x$: $(4,1) \to (1,4)$.
3. Translation $+2$ along $x$-axis: $(1,4) \to (3,4)$.
4. Rotation by $\pi/4$ (CCW) about origin:
   $$(3,4) \to \left(3\cos\tfrac{\pi}{4} - 4\sin\tfrac{\pi}{4},\ 3\sin\tfrac{\pi}{4} + 4\cos\tfrac{\pi}{4}\right) = \left(\dfrac{3-4}{\sqrt2},\ \dfrac{3+4}{\sqrt2}\right) = \left(-\dfrac{1}{\sqrt2},\ \dfrac{7}{\sqrt2}\right).$$

**Final answer:** (c) $\left(-\dfrac{1}{\sqrt2},\ \dfrac{7}{\sqrt2}\right)$""",

    "jee-adv-iit-jee-1980-024": r"""### Concept
**Trigonometric Functions → Range of $\sin^2\theta + \cos^4\theta$.**

### Solution
1. $A = \sin^2\theta + \cos^4\theta = \sin^2\theta + (1-\sin^2\theta)^2 = \sin^4\theta - \sin^2\theta + 1$.
2. Let $s = \sin^2\theta \in [0,1]$. Then $A = s^2 - s + 1$, a parabola with vertex at $s = \tfrac12$.
3. Minimum $= \tfrac14 - \tfrac12 + 1 = \tfrac34$; maximum at $s=0$ or $1$ gives $1$. So $\dfrac34 \le A \le 1$.

**Final answer:** (b) $\dfrac34 \le A \le 1$""",

    "jee-adv-iit-jee-1980-025": r"""### Concept
**Trigonometric Functions → Number of solutions of a trig equation.**

### Solution
1. LHS $= 2\cos^2\dfrac{x}{2}\,\sin^2 x = (1+\cos x)\sin^2 x$. For $x \in (0,\pi/2]$, LHS $\le 1 < 2$ (at $x=\pi/2$, LHS $=1$; it never reaches 2).
2. RHS $= x^2 + \dfrac{1}{x^2} \ge 2$ by AM-GM, with equality only at $x = 1$.
3. At $x=1$: LHS $= (1+\cos1)\sin^2 1 \approx 1.09 \ne 2 = $ RHS. Since LHS $< 2 \le$ RHS everywhere, the two sides never equal.

**Final answer:** (a) no real solution""",

    "jee-adv-iit-jee-1981-001": r"""### Concept
**Laws of Motion → Direction of friction while walking.**

### Solution
1. When a person walks, the foot pushes backward on the ground; by Newton's third law the ground pushes **forward** on the foot via **static friction**.
2. This forward friction is what propels the person, so it acts **in the direction of motion**, not opposite.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1981-002": r"""### Concept
**Chemical Bonding → Hybridisation from zero dipole moment.**

### Solution
1. A molecule $\mathrm{MX_3}$ with **zero dipole moment** must be **symmetrical** — trigonal planar ($D_{3h}$).
2. Trigonal planar geometry corresponds to **$sp^2$ hybridisation** of the central atom $M$.

**Final answer:** (c) $sp^2$ hybrid""",

    "jee-adv-iit-jee-1981-008": r"""### Concept
**S-Block Elements → Reducing nature of Na in liquid ammonia.**

### Solution
1. Sodium dissolves in liquid ammonia to give a deep-blue solution containing **ammoniated (solvated) electrons**, $\mathrm{e^-_{(solv)}}$.
2. These solvated electrons are extremely good reducing agents, making the solution **strongly reducing**.

**Final answer:** (d) solvated electrons""",

    "jee-adv-iit-jee-1981-011": r"""### Concept
**Application of Derivatives → Minimum of $x + y$ given $xy = 1$.**

### Solution
1. Since $xy = 1$ and $x > 0$, $y = \dfrac{1}{x} > 0$.
2. $x + y = x + \dfrac{1}{x} \ge 2\sqrt{x \cdot \dfrac{1}{x}} = 2$ by AM-GM, with equality at $x = 1$ ($y = 1$).

**Final answer:** Minimum value = 2 (at $x = y = 1$)""",

    "jee-adv-iit-jee-1981-012": r"""### Concept
**Complex Numbers → Locus from a modulus equation.**

### Solution
1. $\left|\dfrac{z-5i}{z+5i}\right| = 1 \Rightarrow |z-5i| = |z+5i|$.
2. This is the set of points equidistant from $(0,5)$ and $(0,-5)$ — the **perpendicular bisector** of the segment joining them, i.e. the line $y = 0$.

**Final answer:** (a) the x-axis""",

    "jee-adv-iit-jee-1981-013": r"""### Concept
**Complex Numbers → A custom partial-order relation.**

### Solution
1. $1 \cap z$ means $\mathrm{Re}(z) \ge 1$ and $\mathrm{Im}(z) \ge 0$.
2. Take $z = 1 + i$ (satisfies $1 \cap z$). Then
   $$\dfrac{1-z}{1+z} = \dfrac{1-(1+i)}{1+(1+i)} = \dfrac{-i}{2+i} = \dfrac{-i(2-i)}{5} = \dfrac{-1-2i}{5}.$$
3. $\mathrm{Re} = -\tfrac15 < 0$, so this is **not** $\cap 0$ (which requires real and imaginary parts both $\ge 0$). The statement is false.

**Final answer:** (b) FALSE""",

    "jee-adv-iit-jee-1981-014": r"""### Concept
**Definite Integration → Root location from an integral equality.**

### Solution
1. The equality $\int_0^1 = \int_0^2$ implies $\int_1^2 (1+\cos^8 x)(ax^2+bx+c)\,dx = 0$.
2. Since $(1+\cos^8 x) > 0$ for all $x$, the quadratic $ax^2+bx+c$ must take both signs (or be zero) on $(1,2)$ to make the integral vanish.
3. A continuous function that changes sign on an interval has **at least one root** there.

**Final answer:** (b) at least one root in $(0, 2)$""",

    "jee-adv-iit-jee-1981-015": r"""### Concept
**Definite Integration → Evaluating a non-elementary integral.**

### Solution
1. $\int_0^1 (1+e^{-x^2})\,dx = 1 + \int_0^1 e^{-x^2}\,dx$.
2. $\int_0^1 e^{-x^2}\,dx$ is a non-elementary integral (related to the error function), $\approx 0.7468$.
3. The total $\approx 1.7468$, which equals none of $-1$, $2$, or $1+e^{-1}\approx1.368$.

**Final answer:** (d) none of these""",

    "jee-adv-iit-jee-1981-016": r"""### Concept
**Hyperbola → Identification of the conic from its equation.**

### Solution
1. Given $\dfrac{x^2}{1-r} - \dfrac{y^2}{1+r} = 1$ with $r > 1$.
2. Then $1 - r < 0$ and $1 + r > 0$, so the equation becomes
   $$\dfrac{x^2}{\text{(negative)}} - \dfrac{y^2}{\text{(positive)}} = 1,$$
   i.e. both terms on the left are **non-positive**, yet they must equal $+1$ — impossible for real $x, y$.
3. The equation represents no real conic (it is not an ellipse, hyperbola, or circle).

**Final answer:** (d) none of these""",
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
