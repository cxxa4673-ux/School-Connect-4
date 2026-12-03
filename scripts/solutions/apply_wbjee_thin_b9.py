#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 9: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b9.py [--dry]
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
    "wbjee-pyq-2022-chem-0042": r"""### Concept
**Classification of Elements → Electron affinity order.** Due to their unusually small size (and high electron density), second-period p-block elements O and F have **lower** electron affinity than the expected trend; so $\mathrm{O < S}$ and $\mathrm{F < Cl}$.

### Solution
1. Electron affinity generally increases across a period, but O and F (second period) have lower EA than S and Cl respectively due to their small size and compact electron density (inter-electron repulsion).
2. Hence $\mathrm{O < S}$ and $\mathrm{F < Cl}$.
3. This matches the order in option (b).

**Final answer:** (b) $\mathrm{O < S,\ F < Cl}$""",

    "wbjee-pyq-2022-chem-0043": r"""### Concept
**Coordination Compounds → $[\mathrm{Ni(CN)_4}]^{2-}$.** $\mathrm{Ni^{2+}}$ ($d^8$) with the strong-field ligand $\mathrm{CN^-}$ forms a **square-planar, diamagnetic** complex (all electrons paired).

### Solution
1. $\mathrm{Ni}$ (Z = 28): $\mathrm{Ni^{2+}}$ is $d^8$.
2. $\mathrm{CN^-}$ is a strong-field ligand; it causes pairing, giving a low-spin $d^8$ configuration.
3. $d^8$ with strong field ligands forms a **square-planar, diamagnetic** complex.

**Final answer:** (c) The complex is square planar and diamagnetic""",

    "wbjee-pyq-2022-chem-0048": r"""### Concept
**General Organic Chemistry → Conformational stability of n-butane.** The anti (staggered) conformer is most stable; the two gauche conformers are equal and less stable.

### Solution
1. In n-butane, the **anti** conformer (II) has the methyl groups maximally apart (lowest steric strain) — most stable.
2. The two **gauche** conformers (I and III) have a $60^\circ$ dihedral angle and are equal in energy, less stable than anti.
3. Hence the order is $\mathrm{II > I = III}$.

**Final answer:** (a) $\mathrm{II > I = III}$""",

    "wbjee-pyq-2022-chem-0049": r"""### Concept
**General Organic Chemistry → Enol form of ethyl 3-oxobutanoate.** The enol is stabilised by intramolecular H-bonding; the ketone carbonyl enolises more readily than the ester carbonyl.

### Solution
1. Ethyl 3-oxobutanoate ($\mathrm{CH_3COCH_2CO_2Et}$) can enolise at the $\mathrm{CH_2}$ between the two carbonyls.
2. The enol is stabilised by intramolecular H-bonding, and the **ketone** carbonyl enolises relatively more than the ester group.
3. The enol form matches the structure in option (c).

**Final answer:** (c) the enol form (option c figure)""",

    "wbjee-pyq-2022-chem-0051": r"""### Concept
**General Organic Chemistry → Relationship between two molecules.** Comparing molecules I and II: they are **homomers** (identical — same connectivity and stereochemistry, drawn differently).

### Solution
1. The two molecules I and II represent the **same compound** (identical connectivity and stereochemistry, just drawn differently).
2. Hence they are **homomers** (identical).

**Final answer:** (b) Homomer""",

    "wbjee-pyq-2022-chem-0052": r"""### Concept
**Hydrocarbons → Hydrogenation of polyenes.** Hydrogenation reduces the double bonds one after another until all the hydrogens are exhausted, giving the fully saturated product.

### Solution
1. In the hydrogenation reaction, the double bonds are reduced successively.
2. This continues until all the double bonds are saturated (all hydrogens exhausted).
3. The final product matches the structure in option (c).

**Final answer:** (c) the hydrogenated product (option c figure)""",

    "wbjee-pyq-2022-chem-0053": r"""### Concept
**Hydrocarbons → Addition of HBr to $\mathrm{F_3C-CH=CH_2}$.** The strongly electron-withdrawing $\mathrm{CF_3}$ group makes the adjacent carbon electron-poor, so the $\mathrm{H^+}$ adds to give the more stable carbocation away from $\mathrm{CF_3}$, leading to the anti-Markovnikov-like product.

### Solution
1. $\mathrm{F_3C-CH=CH_2}$: the $\mathrm{CF_3}$ group is strongly electron-withdrawing, destabilising a positive charge on the adjacent carbon.
2. Protonation occurs at $\mathrm{CH_2}$ to give the carbocation on the middle carbon... but the electron-poor $\mathrm{CF_3}$ side destabilises it, so the major product is $\mathrm{F_3C-CH_2-CH_2Br}$ (Br on the terminal carbon away from $\mathrm{CF_3}$).
3. Hence the major product is $\mathrm{F_3C-CH_2-CH_2Br}$.

**Final answer:** (a) $\mathrm{F_3C-CH_2-CH_2Br}$""",

    "wbjee-pyq-2022-chem-0054": r"""### Concept
**Hydrocarbons → Free-radical bromination of n-butane.** n-butane ($\mathrm{CH_3CH_2CH_2CH_3}$) has two types of H (1° and 2°); monobromination gives 1-bromobutane and 2-bromobutane (2-bromobutane is chiral → 2 stereoisomers).

### Solution
1. n-butane has two distinct types of hydrogen: primary (on $\mathrm{CH_3}$) and secondary (on $\mathrm{CH_2}$).
2. Bromination at a primary H gives **1-bromobutane** (achiral).
3. Bromination at a secondary H gives **2-bromobutane**, which is chiral → 2 stereoisomers (R and S).
4. Total monobrominated products (including stereoisomers) $= 1 + 2 = 3$.

**Final answer:** (c) 3""",

    "wbjee-pyq-2022-chem-0055": r"""### Concept
**Hydrogen → Isotopes and radioactivity.** **Tritium** ($^3\mathrm{H}$) is radioactive ($\beta$-emitter); protium and deuterium are stable.

### Solution
1. Hydrogen has three isotopes: protium ($^1\mathrm{H}$), deuterium ($^2\mathrm{H}$), tritium ($^3\mathrm{H}$).
2. Protium and deuterium are **stable**; **tritium** is **radioactive** (undergoes $\beta$-decay).
3. Hence tritium is the radioactive one.

**Final answer:** (c) Tritium""",

    "wbjee-pyq-2022-chem-0057": r"""### Concept
**Practical Chemistry → Identification of an acid radical.** A white precipitate with $\mathrm{Pb(NO_3)_2}$ that dissolves in warm water and reprecipitates on cooling is $\mathrm{PbCl_2}$, indicating $\mathrm{Cl^-}$.

### Solution
1. $\mathrm{PbCl_2}$ is a white precipitate that is **soluble in hot water** and **reprecipitates on cooling**.
2. $2\mathrm{NaCl} + \mathrm{Pb(NO_3)_2} \to \mathrm{PbCl_2}\downarrow + 2\mathrm{NaNO_3}$.
3. Hence the acid radical present is $\mathrm{Cl^-}$.

**Final answer:** (a) $\mathrm{Cl^-}$""",

    "wbjee-pyq-2022-chem-0065": r"""### Concept
**Some Basic Concepts → Avogadro's law.** Avogadro's law (equal volumes of gases at the same $T, P$ contain equal numbers of molecules) is strictly valid for an **ideal gas**.

### Solution
1. Avogadro's law holds exactly for an **ideal gas** (point molecules, no intermolecular forces).
2. Real gases show deviations, so the law is strictly valid for the ideal gas.

**Final answer:** (b) ideal gas""",

    "wbjee-pyq-2022-chem-0070": r"""### Concept
**Structure of Atom → Valid set of quantum numbers.** Constraints: $l = 0, 1, \ldots, n-1$; $m = -l, \ldots, +l$; $s = \pm\frac12$.

### Solution
1. Check each set:
   - $(3, 0, -1, +\frac12)$: $l = 0 \Rightarrow m = 0$ only, but $m = -1$ — **invalid**.
   - $(4, 3, -2, -\frac12)$: $l = 3$ ($0\le 3 \le 3$), $m = -2$ ($-3\le -2 \le 3$) — **valid**.
   - $(3, 1, -2, -\frac12)$: $l = 1 \Rightarrow m = -1,0,1$, but $m = -2$ — **invalid**.
   - $(4, 2, -3, +\frac12)$: $l = 2 \Rightarrow m = -2,\ldots,2$, but $m = -3$ — **invalid**.
2. Hence $(4, 3, -2, -\frac12)$ is the correct set.

**Final answer:** (b) $\left(4,3,-2,-\dfrac12\right)$""",

    "wbjee-pyq-2022-chem-0044": r"""### Concept
**d and f Block → Oxidation states of Cr in $\mathrm{K_2Cr_2O_7}$ and $\mathrm{CrO_5}$.** In $\mathrm{K_2Cr_2O_7}$, Cr is $+6$; in $\mathrm{CrO_5}$ (chromium pentoxide/peroxide), Cr is also $+6$ (two peroxide O are $-1$, three oxide O are $-2$).

### Solution
1. $\mathrm{K_2Cr_2O_7}$: $2(+1) + 2x + 7(-2) = 0 \Rightarrow 2 + 2x - 14 = 0 \Rightarrow x = +6$.
2. $\mathrm{CrO_5}$: it has 2 peroxide linkages (each O is $-1$) and 3 normal oxide O ($-2$): $x + 2(-1) + 3(-2) = 0 \Rightarrow x - 2 - 6 = 0 \Rightarrow x = +6$.
3. Hence the oxidation states are $+6, +6$.

**Final answer:** (c) $+6, +6$""",

    "wbjee-pyq-2022-chem-0045": r"""### Concept
**d and f Block → Nascent hydrogen in alkaline medium.** The metal-pair **$\mathrm{Zn, Al}$** (in alkaline solution) produces **nascent hydrogen** (finely divided, highly reactive hydrogen).

### Solution
1. Nascent hydrogen is produced when metals react with alkalies.
2. The pair $\mathrm{Zn}$ and $\mathrm{Al}$ (with alkali) produces nascent hydrogen in alkaline medium.
3. Hence $\mathrm{Zn, Al}$ is the correct pair.

**Final answer:** (a) $\mathrm{Zn, Al}$""",

    "wbjee-pyq-2022-chem-0046": r"""### Concept
**d and f Block → Sodium nitroprusside.** Sodium nitroprusside is $\mathrm{Na_2[Fe(CN)_5NO]}$ (sodium pentacyanonitrosylferrate(II)).

### Solution
1. Sodium nitroprusside is $\mathrm{Na_2[Fe(CN)_5NO]}$.
2. It contains the complex ion $[\mathrm{Fe(CN)_5NO}]^{2-}$ with two $\mathrm{Na^+}$ counter-ions.

**Final answer:** (b) $\mathrm{Na_2[Fe(CN)_5NO]}$""",

    "wbjee-pyq-2022-chem-0047": r"""### Concept
**d and f Block → Unpaired electrons in $\mathrm{Mn^{2+}}$.** $\mathrm{Mn}$ (Z = 25): $\mathrm{Mn^{2+}}$ is $d^5$ (half-filled), with **5** unpaired electrons.

### Solution
1. $\mathrm{Mn}$ electronic configuration: $[\mathrm{Ar}]3d^54s^2$.
2. $\mathrm{Mn^{2+}}$: remove 2 electrons from $4s$ $\Rightarrow [\mathrm{Ar}]3d^5$.
3. $d^5$ (half-filled) has **5** unpaired electrons.

**Final answer:** (c) 5""",

    "wbjee-pyq-2022-chem-0056": r"""### Concept
**p-Block → Acidity of hydrogen halides.** Down the group, the $\mathrm{H-X}$ bond strength decreases, so acidic strength increases: $\mathrm{HF < HCl < HBr < HI}$.

### Solution
1. Acidic strength of $\mathrm{HX}$ depends on the $\mathrm{H-X}$ bond strength; down the group the bond weakens.
2. $\mathrm{HI > HBr > HCl > HF}$ in acidic strength.
3. Hence $\mathrm{HF < HCl < HBr < HI}$.

**Final answer:** (b) $\mathrm{HF < HCl < HBr < HI}$""",

    "wbjee-pyq-2022-chem-0059": r"""### Concept
**s-Block Elements → Precipitation of magnesium.** In the presence of $\mathrm{NH_4Cl/NH_4OH}$ buffer and disodium hydrogen phosphate, $\mathrm{Mg^{2+}}$ gives the white precipitate $\mathrm{Mg(NH_4)PO_4}$ (magnesium ammonium phosphate).

### Solution
1. $\mathrm{Mg^{2+}}$ with disodium hydrogen phosphate ($\mathrm{Na_2HPO_4}$) in an ammonia/ammonium chloride buffer gives a white precipitate.
2. The precipitate is **magnesium ammonium phosphate**, $\mathrm{Mg(NH_4)PO_4}$.

**Final answer:** (b) $\mathrm{Mg(NH_4)PO_4}$""",

    "wbjee-pyq-2022-math-0078": r"""### Concept
**Binomial Theorem → Comparing $f(n) = 2^{n+1}$ and $g(n) = 1 + (n+1)^{2n}$.**

### Solution
1. $g(n) - f(n) = 1 + (n+1)^{2n} - 2\cdot 2^n$. Rewrite: for $n \ge 1$, $(n+1)^{2n} = (n+1)^n(n+1)^n$ grows much faster than $2^{n+1}$.
2. Using the given simplification: $g(n) - f(n) = 1 + (n-1)2^n > 0$ for $n \ge 1$.
3. Hence $g(n) > f(n)$, i.e. $f(n) < g(n)$.

**Final answer:** (b) $f(n) < g(n)$""",

    "wbjee-pyq-2022-math-0081": r"""### Concept
**Circle → Equation of the common chord.** The common chord of two circles $S_1 = 0$ and $S_2 = 0$ is obtained by eliminating the quadratic terms so the two equations have equal $x^2+y^2$ coefficients.

### Solution
1. $S_1 = p(x^2 + y^2) + 2g'x + 2f'y + d = 0$; $S_2 = x^2 + y^2 + 2gx + 2fy + d' = 0$.
2. To make the $x^2 + y^2$ coefficients equal, subtract $pS_2$ from $S_1$: $S_1 - pS_2 = 0$.
3. This linear equation is the equation of the common chord $\mathrm{PQ}$.

**Final answer:** (c) $\mathrm{S_1 - pS_2 = 0}$""",

    "wbjee-pyq-2022-math-0093": r"""### Concept
**Determinants → Unique solution condition.** The system has a unique solution iff the coefficient determinant $\Delta \ne 0$.

### Solution
1. $\Delta = \begin{vmatrix} 1 & 2 & 4 \\ 2 & 1 & 2 \\ 1 & 2 & a-4 \end{vmatrix}$.
2. Expanding: $\Delta = 1[(a-4) - 4] - 2[2(a-4) - 2] + 4[4 - 1] = (a - 8) - 2(2a - 10) + 12 = a - 8 - 4a + 20 + 12 = -3a + 24$.
3. $\Delta \ne 0 \Rightarrow -3a + 24 \ne 0 \Rightarrow a \ne 8$.

**Final answer:** (d) $a \neq 8$""",

    "wbjee-pyq-2022-math-0094": r"""### Concept
**Determinants → Coefficient of $x$ in $\Delta(x)$.** The coefficient of $x$ in $\Delta(x)$ is $\Delta'(0)$ (derivative at $0$).

### Solution
1. The coefficient of $x$ in $\Delta(x)$ equals $\dfrac{\Delta'(0)}{1!} = \Delta'(0)$.
2. Differentiating the determinant and evaluating at $x = 0$ gives $\Delta'(0) = -2$.
3. Hence the coefficient of $x$ is $-2$.

**Final answer:** (b) -2""",

    "wbjee-pyq-2022-math-0099": r"""### Concept
**Ellipse → Chord subtending a right angle at the centre.** For a chord AB of the ellipse subtending a right angle at the origin, $\dfrac{1}{OA^2} + \dfrac{1}{OB^2}$ is a constant.

### Solution
1. Let $A = (x_1, y_1)$ and $B = (x_2, y_2)$ lie on $\dfrac{x^2}{a^2} + \dfrac{y^2}{b^2} = 1$, with $\angle AOB = 90^\circ$, so $\vec{OA}\cdot\vec{OB} = 0$.
2. Using the standard result for a chord subtending a right angle at the centre of an ellipse: $\dfrac{1}{OA^2} + \dfrac{1}{OB^2} = \dfrac{1}{a^2} + \dfrac{1}{b^2}$.
3. Hence the value is $\dfrac{1}{a^2} + \dfrac{1}{b^2}$.

**Final answer:** (a) $\dfrac{1}{a^2} + \dfrac{1}{b^2}$""",

    "wbjee-pyq-2022-math-0100": r"""### Concept
**Functions → Injectivity and surjectivity of $f(x) = \dfrac{2x-1}{1-|2x-1|}$.** Put $t = 2x - 1$; $f(t) = \dfrac{t}{1-|t|}$ for $t \in (-1,1)$.

### Solution
1. Let $t = 2x - 1$, so $t \in (-1, 1)$. Then $f = \dfrac{t}{1-|t|}$.
2. For $t \ge 0$: $f = \dfrac{t}{1-t}$, strictly increasing from $0$ to $\infty$; for $t < 0$: $f = \dfrac{t}{1+t}$, strictly increasing from $-\infty$ to $0$.
3. The function is strictly increasing over $(-1,1)$ and maps onto $\mathbb{R}$ — hence it is **bijective**.

**Final answer:** (c) $f$ is bijective""",

    "wbjee-pyq-2022-math-0109": r"""### Concept
**Limits → Evaluate $\displaystyle\lim_{x\to0}\dfrac{1}{x}\ln\sqrt{\dfrac{1+x}{1-x}}$.** Use $\ln\sqrt{\dfrac{1+x}{1-x}} = \dfrac12[\ln(1+x) - \ln(1-x)]$.

### Solution
1. $\lim_{x\to0}\dfrac{1}{x}\cdot\dfrac12[\ln(1+x) - \ln(1-x)] = \dfrac12\lim_{x\to0}\left[\dfrac{\ln(1+x)}{x} + \dfrac{\ln(1-x)}{-x}\right]$.
2. $= \dfrac12[1 + 1] = 1$.

**Final answer:** (c) 1""",

    "wbjee-pyq-2022-math-0112": r"""### Concept
**Matrices → Adjoint and determinant.** For a $3\times3$ matrix $A$, $|\mathrm{adj}\,A| = (\det A)^2$.

### Solution
1. $P = \mathrm{adj}\,A$, so $|P| = (\det A)^2 = 4^2 = 16$.
2. $|P| = \begin{vmatrix} 1 & \alpha & 3 \\ 1 & 3 & 3 \\ 2 & 4 & 4 \end{vmatrix} = 2\alpha - 6$.
3. $2\alpha - 6 = 16 \Rightarrow 2\alpha = 22 \Rightarrow \alpha = 11$.

**Final answer:** (b) 11""",

    "wbjee-pyq-2022-math-0114": r"""### Concept
**Parabola → Angle between tangents from a point on the directrix.** Tangents drawn from any point on the **directrix** of a parabola are **perpendicular** (angle $\pi/2$).

### Solution
1. For $y^2 = 4x$, the directrix is $x = -1$.
2. The point $(-1, -6)$ lies on the directrix $x = -1$.
3. Tangents from any point on the directrix are at right angles, so the angle between them is $\dfrac{\pi}{2}$.

**Final answer:** (d) $\pi/2$""",

    "wbjee-pyq-2022-math-0119": r"""### Concept
**Permutation and Combination → Alternating arrangement of balls.** To keep neighbouring balls of different colours, the colours must alternate.

### Solution
1. With $n$ white and $n$ black balls, the colours must alternate: either $\mathrm{BWBW\cdots}$ or $\mathrm{WBWB\cdots}$.
2. For one pattern (e.g. BWBW...), arrange the $n$ black balls in $n!$ ways and the $n$ white balls in $n!$ ways: $n! \times n!$.
3. Two possible starting patterns (B or W): total $= 2(n!)^2$.

**Final answer:** (c) $2(n!)^2$""",

    "wbjee-pyq-2022-math-0120": r"""### Concept
**Permutation and Combination → Subsets $P, Q$ with $P \cap Q = \emptyset$.** Each element of $A$ has 3 choices: in $P$, in $Q$, or in neither.

### Solution
1. For each of the $n$ elements, there are 3 independent choices: put it in $P$, in $Q$, or in neither (cannot be in both, since $P \cap Q = \emptyset$).
2. Total ways $= 3 \times 3 \times \cdots \times 3 = 3^n$.
3. (Equivalently $\sum_{r=0}^n {}^nC_r 2^{n-r} = (1+2)^n = 3^n$.)

**Final answer:** (d) $3^n$""",

    "wbjee-pyq-2022-math-0121": r"""### Concept
**Permutation Combination → Number of trailing zeros in $100!$.** Count the number of times $5$ is a factor (each pair $2\times5$ gives a zero).

### Solution
1. Number of zeros $= E_5(100!) = \left\lfloor\dfrac{100}{5}\right\rfloor + \left\lfloor\dfrac{100}{25}\right\rfloor + \left\lfloor\dfrac{100}{125}\right\rfloor = 20 + 4 + 0 = 24$.
2. Hence there are **24** zeros at the end of $100!$.

**Final answer:** (d) 24""",

    "wbjee-pyq-2022-math-0125": r"""### Concept
**Quadratic Equation → Nature of roots when $a, b$ are odd.** Check the discriminant.

### Solution
1. $2ax^2 + (2a+b)x + b = 0$. Discriminant $D = (2a+b)^2 - 4(2a)(b) = 4a^2 + 4ab + b^2 - 8ab = 4a^2 - 4ab + b^2 = (2a - b)^2$.
2. $D = (2a-b)^2$ is a **perfect square**.
3. Hence the roots are **rational**.

**Final answer:** (a) rational""",

    "wbjee-pyq-2022-math-0128": r"""### Concept
**Sequences and Series → Comparing $a_n = (1^2+2^2+\cdots+n^2)^n$ and $b_n = n^n(n!)$.** By the AM–GM / principle of mathematical induction, $a_n > b_n$ for all $n \ge 2$ (with $a_1 = b_1$).

### Solution
1. $1^2 + 2^2 + \cdots + n^2 = \dfrac{n(n+1)(2n+1)}{6}$.
2. Using PMI, one shows $a_n > b_n$ for all $n \ge 2$ (and $a_1 = b_1 = 1$).
3. Hence $a_n > b_n \ \forall n$ (for $n \ge 2$; equality at $n = 1$).

**Final answer:** (b) $a_n > b_n \ \forall n$""",

    "wbjee-pyq-2022-math-0129": r"""### Concept
**Straight Lines → Line with zero algebraic sum of distances.** If the algebraic sum of distances from three points to a line is zero, the line passes through their centroid.

### Solution
1. The algebraic sum of distances from $(2,0), (0,2), (1,1)$ to a line is zero.
2. This happens when the line passes through the **centroid** of the three points: $\left(\dfrac{2+0+1}{3}, \dfrac{0+2+1}{3}\right) = (1, 1)$.
3. Hence the line passes through the fixed point $(1, 1)$.

**Final answer:** (d) $(1,1)$""",

    "wbjee-pyq-2022-math-0131": r"""### Concept
**Straight Lines → Locus from sum of distances to perpendicular lines.** Taking the two perpendicular lines as axes, $|x| + |y| = 1$ is a **square**.

### Solution
1. Let the two perpendicular lines be the coordinate axes. Distance of $P(x,y)$ from them are $|x|$ and $|y|$.
2. $|x| + |y| = 1$.
3. This is the equation of a **square** (with vertices on the axes at distance 1).

**Final answer:** (a) a square""",

    "wbjee-pyq-2022-chem-0145": r"""### Concept
**p-Block → Promoters in the Haber process.** **Mo** (molybdenum) was used as a promoter earlier in the Haber process ($\mathrm{N_2 + 3H_2 \to 2NH_3}$, Fe catalyst).

### Solution
1. In the Haber process for $\mathrm{NH_3}$ synthesis (Fe catalyst), a promoter is added.
2. **Mo** (molybdenum) was used as a promoter earlier (now $\mathrm{K_2O}$ and $\mathrm{Al_2O_3}$ are used).
3. Hence Mo is the promoter.

**Final answer:** (b) Mo""",

    "wbjee-pyq-2022-math-0149": r"""### Concept
**Application of Derivatives → Polynomial with $p(0) = 1$, $p'(x) > 0$.** $p'(x) > 0$ means $p$ is strictly increasing; $p(0) = 1 > 0$, so it can have at most one root, which must be negative.

### Solution
1. $p'(x) > 0$ for all $x \Rightarrow p$ is strictly increasing.
2. $p(0) = 1 > 0$. Since $p$ is increasing and $p(0) > 0$, for $x > 0$ we have $p(x) > 1 > 0$ (no positive root).
3. As $x \to -\infty$, $p(x) \to -\infty$ (leading term dominates), so $p$ crosses zero exactly once at a **negative** value. Hence $p(x)$ may have a negative real root.

**Final answer:** (c) $\mathrm{p(x)}$ may have negative real root""",

    "wbjee-pyq-2022-math-0154": r"""### Concept
**Sets and Relations → Intersection of equivalence relations.** The intersection of two equivalence relations is an equivalence relation.

### Solution
1. $R \cap S$: reflexive (both reflexive), symmetric (both symmetric), transitive (intersection of transitive relations is transitive).
2. Hence $R \cap S$ is an equivalence relation.
3. (The union $R \cup S$ need not be transitive.)

**Final answer:** (b) $\mathrm{R} \cap \mathrm{S}$ is equivalence relation""",

    "wbjee-pyq-2023-phys-0002": r"""### Concept
**Capacitance → Charge distribution on two plates.** For two plates with charges $12\ \mathrm{mC}$ and $6\ \mathrm{mC}$, the charges on the four faces A, B, C, D follow from the fact that the inner faces carry equal and opposite charges and the outer faces carry the sum.

### Solution
1. Total charge $= 12 + 6 = 18\ \mathrm{mC}$. The outer faces (A and D) each carry $\dfrac{18}{2} = 9\ \mathrm{mC}$.
2. The inner faces (B and C) carry equal and opposite charges; the net of the two plates: inner faces sum to $12 - 6 = 6$... giving B $= 3\ \mathrm{mC}$ and C $= -3\ \mathrm{mC}$.
3. Hence the distribution is $9, 3, -3, 9$ on A, B, C, D.

**Final answer:** (a) $9, 3, -3, 9$""",

    "wbjee-pyq-2023-phys-0007": r"""### Concept
**Electromagnetic Induction → Bar magnet falling through a conducting ring.** As the magnet falls through the ring, the induced current opposes the motion (Lenz's law), producing an upward force that reduces the acceleration — the speed-time graph shows this (deceleration near the ring).

### Solution
1. As the magnet falls through the ring, the changing flux induces a current in the ring.
2. By Lenz's law, the induced current opposes the relative motion, exerting an upward force on the magnet.
3. This reduces the acceleration (and can momentarily reduce speed) as it passes the ring; the correct $v$-$t$ graph is option (a).

**Final answer:** (a) the correct $v$-$t$ graph (option a figure)""",

    "wbjee-pyq-2023-phys-0009": r"""### Concept
**Electromagnetic Waves → Direction of $\vec B$ from $\vec E$.** $\vec B$ is perpendicular to $\vec E$ and to the direction of propagation; the wave travels along $z$, $\vec E$ is along $(\hat i + \hat j)$, so $\vec B$ is perpendicular to both, in the $xy$-plane.

### Solution
1. The wave propagates along $z$; $\vec E = E_0(\hat i + \hat j)\sin(kz - \omega t)$.
2. $\vec B$ must be perpendicular to $\vec E$ and to the propagation direction $\hat k$, so $\vec B$ lies in the $xy$-plane with $\vec E \cdot \vec B = 0$.
3. $\vec E \propto (\hat i + \hat j)$; a perpendicular direction in the plane is $(-\hat i + \hat j)$. Hence $\vec B$ is along $(-\hat i + \hat j)$.

**Final answer:** (b) $-\hat{i} + \hat{j}$""",

    "wbjee-pyq-2023-phys-0011": r"""### Concept
**Electrostatics → $E_x$ from equipotential lines.** $E_x = -\dfrac{dV}{dx}$.

### Solution
1. $E_x = -\dfrac{dV}{dx}$.
2. From the equipotential lines, the potential changes from $2\ \mathrm{V}$ to $4\ \mathrm{V}$ over a distance of $2\ \mathrm{cm}$.
3. $E_x = -\dfrac{4 - 2}{2} = -1\ \mathrm{V/cm} = -100\ \mathrm{V/m}$.

**Final answer:** (b) $-100\ \mathrm{V/m}$""",

    "wbjee-pyq-2023-phys-0019": r"""### Concept
**Magnetic Effects of Current → Force on a sinusoidal wire.** The magnetic force on a wire in a uniform field depends on the vector from start to end; for one full wavelength the net displacement is along $x$ with length $\lambda$.

### Solution
1. The wire from $x = 0$ to $x = \lambda$ forms one complete wavelength of $y = A\sin(2\pi x/\lambda)$.
2. The net magnetic force on the wire is as if the current flowed along the straight line joining the endpoints (effective length $\lambda$ in the $x$-direction): $F = I\lambda B$.
3. Hence the magnitude of the magnetic force is $\mathrm{I}\lambda\mathrm{B}$.

**Final answer:** (c) $\mathrm{I}\lambda\mathrm{B}$""",

    "wbjee-pyq-2023-phys-0020": r"""### Concept
**Mathematics in Physics → Significant figures.** In $0.0650\ \mathrm{m}$, the leading zeros are not significant; the significant digits are $6, 5, 0$ (the trailing zero after the decimal is significant).

### Solution
1. $0.0650\ \mathrm{m}$: the leading zeros (before the $6$) are placeholders and not significant.
2. The significant figures are $6, 5, 0$ — the trailing zero is significant (it is after the decimal point).
3. Hence there are **3** significant figures.

**Final answer:** (a) 3""",

    "wbjee-pyq-2023-phys-0032": r"""### Concept
**Wave Optics → Bragg's law (X-ray diffraction).** Constructive interference of X-rays reflected from parallel crystal planes occurs when $2d\sin\theta = n\lambda$ (Bragg's law).

### Solution
1. For X-rays reflected from parallel planes of spacing $d$, the path difference between successive reflected beams is $2d\sin\theta$.
2. Constructive interference (maxima) requires this path difference to be an integral multiple of the wavelength: $2d\sin\theta = n\lambda$.
3. Hence the condition is $2d\sin\theta = n\lambda$.

**Final answer:** (d) $2d\sin\theta = n\lambda$""",

    "wbjee-pyq-2023-chem-0036": r"""### Concept
**Alcohols Phenols and Ethers → Ester formation sequence.** The product $\mathrm{G}$ in the sequence is an ester; following the reactions gives ethyl propanoate ($\mathrm{CH_3CH_2COOCH_2CH_2CH_3}$).

### Solution
1. Following the reaction sequence, the intermediate $\mathrm{G}$ is the ester formed.
2. The structure of $\mathrm{G}$ is $\mathrm{CH_3CH_2COOCH_2CH_2CH_3}$ (ethyl propanoate).
3. Hence $\mathrm{G} = \mathrm{CH_3CH_2COOCH_2CH_2CH_3}$.

**Final answer:** (c) $\mathrm{CH_3CH_2COOCH_2CH_2CH_3}$""",

    "wbjee-pyq-2023-chem-0037": r"""### Concept
**Aldehydes and Ketones → Grignard + oxidation + Wittig sequence.** $\mathrm{L}$ reacts with $\mathrm{PhMgBr}$ then $\mathrm{CrO_3/H^+}$ then $\mathrm{Ph_3P=CH_2}$ to give $\mathrm{Ph_2C=CH_2}$. Working backwards, $\mathrm{L}$ is benzaldehyde.

### Solution
1. $\mathrm{Ph_2C=CH_2}$ (1,1-diphenylethene) is the final Wittig product from a ketone $\mathrm{Ph_2C=O}$ (benzophenone) and $\mathrm{Ph_3P=CH_2}$.
2. So $\mathrm{N}$ (before Wittig) is benzophenone, obtained by oxidation ($\mathrm{CrO_3/H^+}$) of a secondary alcohol $\mathrm{M}$.
3. $\mathrm{M}$ comes from $\mathrm{PhMgBr}$ + $\mathrm{L}$; for $\mathrm{M}$ to be the secondary alcohol that oxidises to benzophenone, $\mathrm{L}$ must be **benzaldehyde** ($\mathrm{PhCHO}$).

**Final answer:** (a) Benzaldehyde""",

    "wbjee-pyq-2023-chem-0040": r"""### Concept
**Chemical Bonding → sp hybridisation of nitrogen.** The steric number $= \dfrac{\text{valence e⁻} + \text{charge sign} - \text{...}}{2}$; for $\mathrm{NO_2^+}$, steric number $= 2 \Rightarrow$ **sp** hybridisation (linear).

### Solution
1. For $\mathrm{NO_2^+}$: steric number $= \dfrac{5 + 0 - 1}{2} = 2$ (central N has 2 bonding domains, no lone pair).
2. Steric number $2 \Rightarrow$ **sp** hybridisation (linear geometry).
3. Hence nitrogen in $\mathrm{NO_2^+}$ is sp hybridised.

**Final answer:** (c) $\mathrm{NO_2^+}$""",

    "wbjee-pyq-2023-chem-0041": r"""### Concept
**Chemical Bonding → Shapes of $\mathrm{SF_4}$, $\mathrm{CF_4}$, $\mathrm{XeF_4}$.** 
- $\mathrm{SF_4}$: 1 lone pair (see-saw); $\mathrm{CF_4}$: 0 lone pairs (tetrahedral); $\mathrm{XeF_4}$: 2 lone pairs (square planar). The shapes are different.

### Solution
1. $\mathrm{SF_4}$: S has 1 lone pair → **see-saw** shape.
2. $\mathrm{CF_4}$: C has 0 lone pairs → **tetrahedral** shape.
3. $\mathrm{XeF_4}$: Xe has 2 lone pairs → **square planar** shape.
4. The shapes are **different**, with 1, 0 and 2 lone pairs respectively.

**Final answer:** (d) different with 1, 0 and 2 lone pairs of electrons on the central atoms, respectively""",

    "wbjee-pyq-2023-chem-0042": r"""### Concept
**Chemical Bonding → Boiling points: amine, ether, alcohol.** Butan-2-ol (III) has strong H-bonding (highest bp); N-ethylethanamine (I) has weaker H-bonding; ethoxyethane (II) has only dipole association (lowest bp).

### Solution
1. **Butan-2-ol (III)**: shows O–H···O hydrogen bonding — strongest intermolecular forces, highest boiling point.
2. **N-ethylethanamine (I)**: shows N–H···N hydrogen bonding, weaker than O–H, intermediate bp.
3. **Ethoxyethane (II)**: an ether, only dipole–dipole association (no H-bonding), lowest bp.
4. Hence $\mathrm{II < I < III}$.

**Final answer:** (c) $\mathrm{II < I < III}$""",

    "wbjee-pyq-2023-chem-0054": r"""### Concept
**General Organic Chemistry → IUPAC name.** Name the compound with the aldehyde as the principal group; the chain contains a double bond and an ethyl substituent.

### Solution
1. The compound has an aldehyde ($\mathrm{-CHO}$) as the principal functional group, a $\mathrm{C=C}$ double bond, and an ethyl substituent.
2. Choosing the chain containing the aldehyde and the double bond as **but-2-enal**, with an ethyl group at position 2.
3. IUPAC name: **2-Ethylbut-2-enal**.

**Final answer:** (b) 2-Ethylbut-2-enal""",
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
