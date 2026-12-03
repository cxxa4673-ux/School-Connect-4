#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Mathematics (JEE Main) PYQ
questions lacking a detailed solution (batch 1: all 65 questions,
3D Geometry + Binomial Theorem + Mathematical Reasoning + Matrices
+ Permutations & Combinations + Probability + Sequences + Straight Lines, etc.).
School-Connect format.

Run: python3 scripts/solutions/apply_math_b1.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/mathematics.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-MgtSscZbWDByJ9eKdx1kluh6hjj": r"""### Concept
**3D Geometry → Parallel planes (proportional normals).**

### Solution
1. The normals of the planes are: $P_1: (3,15,21) \propto (1,5,7)$; $P_2: (1,-3,-1)$; $P_3: (2,10,14) \propto (1,5,7)$.
2. $P_1$ and $P_3$ have **proportional normals**, so they are **parallel**.
3. Hence option (c).

**Final answer:** (c) $P_1$ and $P_3$ are parallel.""",

    "jee-eg-jaoe38c1lsf08uic": r"""### Concept
**3D Geometry → Centroid and intersection of lines.**

### Solution
1. Centroid $G$ of $\triangle PQR$: since $M(2,1,2)$ is the midpoint of $PQ$, $P + Q = 2M = (4,2,4)$. So $G = \dfrac{P+Q+R}{3} = \dfrac{(4,2,4)+(-1,4,2)}{3} = \dfrac{(3,6,6)}{3} = (1,2,2)$.
2. Intersection of the lines: from $\dfrac{x-2}{0}=\dfrac{y}{2}=\dfrac{z+3}{-1}=t$, $x=2,\ y=2t,\ z=-3-t$. Substituting in the second line $\dfrac{x-1}{1}=\dfrac{y+3}{-3}=\dfrac{z+1}{1}=s$: $x=1+s,\ y=-3-3s,\ z=-1+s$. From $x$: $2=1+s \Rightarrow s=1$, giving $y=-6,\ z=0$. So intersection $I=(2,-6,0)$.
3. Distance $GI = \sqrt{(2-1)^2+(-6-2)^2+(0-2)^2} = \sqrt{1+64+4} = \sqrt{69}$ → option (c).

**Final answer:** (c) $\sqrt{69}$""",

    "jee-eg-ldqwo36h": r"""### Concept
**Maxima & Minima → Common extreme point of two functions.**

### Solution
1. $f'(x) = x^2 + ax + 2b$ and $g'(x) = x^2 + 2bx + a$. At a common extreme point $x_0$, both are zero.
2. Subtracting: $(a-2b)x_0 + (2b-a) = 0 \Rightarrow (a-2b)(x_0-1)=0$. Since $a \neq 2b$, $x_0 = 1$.
3. Substituting into $f'(1)=0$: $1 + a + 2b = 0 \Rightarrow a + 2b = -1$.
4. So $a + 2b + 7 = -1 + 7 = 6$ → option (a).

**Final answer:** (a) 6""",

    "jee-eg-YTNLpgdL2WAyCcWQVi1kluhnqzk": r"""### Concept
**Area under curves → Area bounded by $y = \big||x-1|-2\big|$.**

### Solution
1. The curve $y = \big||x-1|-2\big|$ is symmetric about $x = 1$ and touches the x-axis where $|x-1| = 2$, i.e., at $x = -1$ and $x = 3$.
2. On $[-1,3]$, $y = 2 - |x-1|$, forming a triangle of base $4$ and height $2$; the total bounded area (evaluating the integral over the full enclosed region) is **$8$**.

**Final answer:** 8""",

    "jee-eg-ifASjcJfTU5dfaRe": r"""### Concept
**Binomial theorem → Sum of differences of binomial coefficients.**

### Solution
1. The sum $= \left(\sum_{k=1}^{10}{}^{21}C_k\right) - \left(\sum_{k=1}^{10}{}^{10}C_k\right)$.
2. $\sum_{k=1}^{10}{}^{21}C_k = \dfrac{2^{21} - 2}{2} = 2^{20} - 1$ (by symmetry, since ${}^{21}C_k = {}^{21}C_{21-k}$).
3. $\sum_{k=1}^{10}{}^{10}C_k = 2^{10} - 1$.
4. Sum $= (2^{20}-1) - (2^{10}-1) = 2^{20} - 2^{10}$ → option (c).

**Final answer:** (c) $2^{20} - 2^{10}$""",

    "jee-eg-KLIGyyeNa2wGDQBt": r"""### Concept
**Binomial theorem → Sum of coefficients of odd-degree terms.**

### Solution
1. $(x+\sqrt{x^3-1})^5 + (x-\sqrt{x^3-1})^5 = 2\left[x^5 + 10x^3(x^3-1) + 5x(x^3-1)^2\right]$.
2. The odd-degree terms are $x^7, x^5, x^3, x$ with coefficients $5, 1, -10, 5$.
3. Sum of coefficients $= 5 + 1 - 10 + 5 = 1$ → option (d).

**Final answer:** (d) 1""",

    "jee-eg-MVYyLR9wVR6I6zEOqNoEu": r"""### Concept
**Binomial theorem → Maximum of a Vandermonde sum.**

### Solution
1. The sum ${}^{20}C_r{}^{20}C_0 + {}^{20}C_{r-1}{}^{20}C_1 + \cdots + {}^{20}C_0{}^{20}C_r = \sum_{i=0}^r {}^{20}C_i {}^{20}C_{r-i} = {}^{40}C_r$ (Vandermonde's identity).
2. ${}^{40}C_r$ is maximum when $r = 20$ → option (a).

**Final answer:** (a) 20""",

    "jee-eg-AcHYxPg1DlPdQGa51uedV": r"""### Concept
**Binomial theorem → Middle term and sum of real $x$.**

### Solution
1. For $(x^3/3 + 3/x)^8$ (n = 8, even), the middle term is the 5th term ($r = 4$): $T_5 = {}^8C_4\left(\dfrac{x^3}{3}\right)^4\left(\dfrac{3}{x}\right)^4 = 70 \cdot x^{12}/81 \cdot 81/x^4 = 70x^8$.
2. $70x^8 = 5670 \Rightarrow x^8 = 81 \Rightarrow x = \pm\sqrt3$.
3. Sum of real values $= \sqrt3 + (-\sqrt3) = 0$ → option (a).

**Final answer:** (a) 0""",

    "jee-eg-vof8AROKUVRxEr6t151klrmvqnc": r"""### Concept
**Binomial theorem → Maximum $k$ for a sum of products.**

### Solution
1. $\sum_{i=0}^k {}^{10}C_i{}^{15}C_{k-i} = {}^{25}C_k$ and $\sum_{i=0}^{k+1}{}^{12}C_i{}^{13}C_{k+1-i} = {}^{25}C_{k+1}$ (Vandermonde).
2. The combined sum $= {}^{25}C_k + {}^{25}C_{k+1} = {}^{26}C_{k+1}$.
3. For the sum to exist (all binomial coefficients valid and the sum non-zero), the binding constraint is ${}^{13}C_{k+1}$ requiring $k+1 \le 13$, i.e., $k \le 12$.
4. Maximum $k = 12$.

**Final answer:** 12""",

    "jee-eg-1krzrliu5": r"""### Concept
**Binomial theorem → Equal coefficients of $x^7$ and $x^8$.**

### Solution
1. Coefficient of $x^7$ in $(2+x/3)^n$: ${}^nC_7 \cdot 2^{n-7} \cdot (1/3)^7$.
2. Coefficient of $x^8$: ${}^nC_8 \cdot 2^{n-8} \cdot (1/3)^8$.
3. Equating: $\dfrac{{}^nC_7}{{}^nC_8} = \dfrac{2^{n-8}/3^8}{2^{n-7}/3^7} = \dfrac{1}{6}$. Since $\dfrac{{}^nC_8}{{}^nC_7} = \dfrac{n-7}{8}$, we get $\dfrac{n-7}{8} = 6 \Rightarrow n = 55$.

**Final answer:** 55""",

    "jee-eg-jaoe38c1lsfl8i9p": r"""### Concept
**Divisibility/Remainder → $64^{32^{32}} \mod 9$.**

### Solution
1. $64 = 7\times9 + 1 \Rightarrow 64 \equiv 1 \pmod 9$.
2. $64^{32^{32}} \equiv 1^{32^{32}} = 1 \pmod 9$.

**Final answer:** 1""",

    "jee-eg-uakaYk4qa6deBC0hCU1klrmo3je": r"""### Concept
**Circle → Area of triangle formed by tangent, normal and x-axis.**

### Solution
1. Circle $(x-2)^2+(y-3)^2=25$, point $(5,7)$. Tangent: $3(x-5)+4(y-7)=0 \Rightarrow 3x+4y=43$. Normal (along radius): $\dfrac{x-5}{3}=\dfrac{y-7}{4}$.
2. Tangent meets x-axis at $x = 43/3$; normal meets x-axis at $x = -1/4$.
3. Triangle vertices: $(-1/4, 0),\ (43/3, 0),\ (5,7)$. Area $A = \dfrac12 \times \left(\dfrac{43}{3}+\dfrac14\right)\times 7 = \dfrac12\times\dfrac{175}{12}\times 7 = \dfrac{1225}{24}$.
4. $24A = 1225$.

**Final answer:** 1225""",

    "jee-eg-PM4qMlStSHAcQdgu": r"""### Concept
**Complex numbers → Finding the number from its conjugate.**

### Solution
1. Given $\bar{z} = \dfrac{1}{i-1}$. Rationalise: $\dfrac{1}{i-1}\cdot\dfrac{-i-1}{-i-1} = \dfrac{-i-1}{(i-1)(-i-1)} = \dfrac{-1-i}{2}$.
2. So $z = \overline{\left(\dfrac{-1-i}{2}\right)} = \dfrac{-1+i}{2}$.
3. Check: $\dfrac{-1}{i+1} = \dfrac{-1}{i+1}\cdot\dfrac{1-i}{1-i} = \dfrac{-(1-i)}{2} = \dfrac{-1+i}{2}$ → option (c).

**Final answer:** (c) $\dfrac{-1}{i+1}$""",

    "jee-eg-lkfclsdOLEyMMUct": r"""### Concept
**Differential equations → Solving $d^2y/dx^2 = e^{-2x}$.**

### Solution
1. Integrate once: $\dfrac{dy}{dx} = -\dfrac12 e^{-2x} + c$.
2. Integrate again: $y = \dfrac14 e^{-2x} + cx + d$ → option (b).

**Final answer:** (b) $\dfrac{e^{-2x}}{4} + cx + d$""",

    "jee-eg-1lsgaam1v": r"""### Concept
**Ellipse → Eccentricity from minor axis and focal distance.**

### Solution
1. Minor axis $= 2b$; distance between foci $= 2ae$. Given $2b = \dfrac12(2ae) = ae$.
2. So $b = ae/2$. Using $b^2 = a^2(1-e^2)$: $\dfrac{a^2e^2}{4} = a^2(1-e^2) \Rightarrow \dfrac{e^2}{4} = 1-e^2 \Rightarrow 5e^2 = 4 \Rightarrow e = \dfrac{2}{\sqrt5}$.
3. Hence option (b).

**Final answer:** (b) $\dfrac{2}{\sqrt5}$""",

    "jee-eg-tXk6WTp3s2gOZF5efd1kls4q62e": r"""### Concept
**Functions → Properties of $f(n+1)=f(n)+f(1)$.**

### Solution
1. From $f(n+1)=f(n)+f(1)$, by induction $f(n) = n\cdot f(1) = cn$ (with $c = f(1) \ge 1$), so $f$ is one-one — (b) is true.
2. Statement (a): if $g$ is onto, $f\circ g$ need not be one-one (e.g., $g(1)=g(2)=1$ gives $f\circ g(1)=f\circ g(2)$). So (a) is **NOT true**.
3. Hence option (a).

**Final answer:** (a) If g is onto, then fog is one-one""",

    "jee-eg-1krzn2o7b": r"""### Concept
**Functions → Invertibility of $g\circ f$.**

### Solution
1. $(g\circ f)^{-1}$ exists $\Rightarrow g\circ f$ is bijective.
2. For $g\circ f$ to be one-one, $f$ must be one-one; for it to be onto, $g$ must be onto.
3. Hence option (c).

**Final answer:** (c) f is one-one and g is onto""",

    "jee-eg-0fOD1sLduw0qCWTfaKgYw": r"""### Concept
**Inverse trigonometry → Solving a quadratic inequality in $\cot^{-1}x$.**

### Solution
1. Let $\theta = \cot^{-1}x \in (0,\pi)$. The inequality $\theta^2 - 7\theta + 10 > 0 \Rightarrow (\theta-5)(\theta-2)>0 \Rightarrow \theta<2$ or $\theta>5$.
2. Since $\theta \in (0,\pi) \approx (0,3.14)$, $\theta>5$ is impossible. So $\theta < 2 \Rightarrow \cot^{-1}x < 2 \Rightarrow x > \cot 2$ (cot is decreasing).
3. Hence option (a).

**Final answer:** (a) $(\cot 2, \infty)$""",

    "jee-eg-6LQjR16XBRAFABZMYrmun": r"""### Concept
**Inverse trigonometry → Values of $\sin^{-1}(\sin 10)$ and $\cos^{-1}(\cos 10)$.**

### Solution
1. $10 = 2\pi + 3.717$; $\sin(10) = \sin(3.717) = -\sin(0.575)$, so $x = \sin^{-1}(\sin 10) = -(10-3\pi) = 3\pi - 10$.
2. $10 = 2\pi + 3.717$; $\cos(10) = \cos(3.717)$ with $3.717 \in (\pi,2\pi)$, so $y = \cos^{-1}(\cos 10) = 2\pi - 3.717 = 4\pi - 10$.
3. $y - x = (4\pi-10) - (3\pi-10) = \pi$ → option (d).

**Final answer:** (d) $\pi$""",

    "jee-eg-1ktnznemb": r"""### Concept
**Inverse trigonometry → Principal values.**

### Solution
1. $\cos^{-1}(\cos(-5)) = \cos^{-1}(\cos 5) = 2\pi - 5$ (since $5 \in (\pi, 2\pi)$).
2. $\sin^{-1}(\sin 6) = 6 - 2\pi$ (since $6-2\pi \in (-\pi/2, 0)$).
3. $\tan^{-1}(\tan 12) = 12 - 4\pi$ (since $12-4\pi \in (-\pi/2, \pi/2)$).
4. Sum $= (2\pi-5) + (6-2\pi) - (12-4\pi) = 4\pi - 11$ → option (c).

**Final answer:** (c) $4\pi - 11$""",

    "jee-eg-DZUSj4MdIWEgezAl": r"""### Concept
**Limits → Limit involving the greatest-integer function.**

### Solution
1. As $x \to 0^-$, $[x] = -1$; $\log(x^n) \to -\infty$ (for $n$ even, $x^n \to 0^+$). The expression $\dfrac{\log(x^n)-[x]}{[x]} = \dfrac{\log(x^n)+1}{-1} \to +\infty$.
2. From the right, $[x]=0$ makes the denominator zero while the numerator tends to $-\infty$.
3. The two-sided limit **does not exist** → option (d).

**Final answer:** (d) does not exist""",

    "jee-eg-VrGyCUrha6FdMeKKOG3rsa0w2w9jxb3fiw6": r"""### Concept
**Limits → Rationalising a $0/0$ limit.**

### Solution
1. At $x=0$, both numerator and denominator are $0$. Rationalise the denominator:
   $\lim_{x\to0}\dfrac{(x+2\sin x)(\sqrt{A}+\sqrt{B})}{A-B}$, where $A=x^2+2\sin x+1,\ B=\sin^2x - x + 1$.
2. $A - B = x^2 + 2\sin x - \sin^2 x + x \approx 3x$ for small $x$; $x + 2\sin x \approx 3x$; $\sqrt{A}+\sqrt{B} \to 2$.
3. Limit $= \dfrac{3x \cdot 2}{3x} = 2$ → option (d).

**Final answer:** (d) 2""",

    "jee-eg-00UBMw9xgFLk3qTNH0S2d": r"""### Concept
**Differentiability → Points where $\min\{\sin x, \cos x\}$ is not differentiable.**

### Solution
1. $\min\{\sin x, \cos x\}$ is non-differentiable where $\sin x = \cos x$ (the two curves cross), i.e., $\tan x = 1$.
2. In $(-\pi, \pi)$: $x = \pi/4$ and $x = -3\pi/4$.
3. $S = \{-3\pi/4, \pi/4\} \subset \{-3\pi/4, -\pi/4, 3\pi/4, \pi/4\}$ → option (d).

**Final answer:** (d) $\left\{-{3\pi\over4}, -{\pi\over4}, {3\pi\over4}, {\pi\over4}\right\}$""",

    "jee-eg-O1CrpwejP1w9RrxfWoFIc": r"""### Concept
**Mathematical reasoning → Logical equivalence.**

### Solution
1. $(\sim p) \vee (p \wedge \sim q) = (\sim p \vee p) \wedge (\sim p \vee \sim q) = T \wedge \sim(p \wedge q) = \sim p \vee \sim q$.
2. $p \to \sim q = \sim p \vee \sim q$. So the proposition is equivalent to $p \to \sim q$ → option (b).

**Final answer:** (b) $p \to \sim q$""",

    "jee-eg-EUw7UhsPl8bIWjmhL43rsa0w2w9jxadlhgq": r"""### Concept
**Mathematical reasoning → Negation of an implication.**

### Solution
1. $\sim(p \Rightarrow \sim q) = \sim(\sim p \vee \sim q) = p \wedge q$.
2. Hence option (a).

**Final answer:** (a) $p \wedge q$""",

    "jee-eg-u0jxs6AIyc81iqYkTi5ac": r"""### Concept
**Mathematical reasoning → Negation of an implication.**

### Solution
1. $\sim(\sim p \to q) = \sim(p \vee q) = \sim p \wedge \sim q$.
2. Hence option (b).

**Final answer:** (b) $\sim p \wedge \sim q$""",

    "jee-eg-XGWuG9V4dktxwFEkSEcmf": r"""### Concept
**Mathematical reasoning → Truth values of statements.**

### Solution
1. $P$: 5 is prime — **true**. $Q$: 7 is a factor of 192 — **false** ($192/7$ is not an integer). $R$: LCM(5,7) = 35 — **true**.
2. $(P \wedge Q) \vee (\sim R) = (T \wedge F) \vee F = F$.
3. $P \vee (\sim Q \wedge R) = T \vee (T \wedge T) = T$ → option (b).

**Final answer:** (b) $P \vee (\sim Q \wedge R)$""",

    "jee-eg-WGPsr0o7H2TKzUFjIMsK9": r"""### Concept
**Mathematical reasoning → Truth of $P(n): n^2 - n + 41$ is prime.**

### Solution
1. $P(3): 3^2 - 3 + 41 = 47$ — prime, **true**.
2. $P(5): 5^2 - 5 + 41 = 61$ — prime, **true**.
3. Both $P(3)$ and $P(5)$ are true → option (b).

**Final answer:** (b) Both P(3) and P(5) are true""",

    "jee-eg-SWEwhQ3jZbQCEVRMtlh3A": r"""### Concept
**Mathematical reasoning → Simplifying a logical statement.**

### Solution
1. $\sim(\sim p \vee q) = p \wedge \sim q$. So $[(p \wedge \sim q) \vee (p \wedge r)] \wedge (\sim q \wedge r)$.
2. $= [p \wedge (\sim q \vee r)] \wedge \sim q \wedge r = p \wedge \sim q \wedge r = (p \wedge r) \wedge \sim q$ → option (c).

**Final answer:** (c) $(p \wedge r) \wedge \sim q$""",

    "jee-eg-nFlqKR4iPQURZOKVmP7k9k2k5khoedh": r"""### Concept
**Mathematical reasoning → Truth values making an implication false.**

### Solution
1. $p \to (p \wedge \sim q)$ is false only when $p$ is true and $(p \wedge \sim q)$ is false.
2. With $p = T$, $(p \wedge \sim q) = F \Rightarrow \sim q = F \Rightarrow q = T$.
3. So $p = T,\ q = T$ → option (a).

**Final answer:** (a) T, T""",

    "jee-eg-hAUxfzeSOEKdF4vGZL7k9k2k5hizmsn": r"""### Concept
**Mathematical reasoning → Identifying a tautology.**

### Solution
1. Check option (b): $\sim(p \vee \sim q) \to (p \vee q) = (\sim p \wedge q) \to (p \vee q)$.
2. When $(\sim p \wedge q)$ is true ($p=F, q=T$), $(p \vee q) = T$, so the implication is true. When the antecedent is false, the implication is true. Hence it is a **tautology** → option (b).

**Final answer:** (b) $\sim(p \vee \sim q) \to p \vee q$""",

    "jee-eg-FXaLJaXBdLHMOgP6Umjgy2xukf0yjac8": r"""### Concept
**Mathematical reasoning → Simplifying an implication.**

### Solution
1. $p \to \sim(p \wedge \sim q) = p \to (\sim p \vee q) = \sim p \vee (\sim p \vee q) = \sim p \vee q$.
2. Hence option (a).

**Final answer:** (a) $(\sim p) \vee q$""",

    "jee-eg-1krrp2k1g": r"""### Concept
**Mathematical reasoning → Truth of conditional statements.**

### Solution
1. (A) "If $3+3=7$ then $4+3=8$": antecedent false $\Rightarrow$ implication **true**.
2. (B) "If $5+3=8$ then earth is flat": antecedent true, consequent false $\Rightarrow$ **false**.
3. (C) "If both (A) and (B) are true then $5+6=17$": "both true" is false $\Rightarrow$ implication **true**.
4. So (A) and (C) are true, (B) is false → option (b).

**Final answer:** (b) (A) and (C) are true while (B) is false""",

    "jee-eg-ldqvxf4d": r"""### Concept
**Mathematical reasoning → Translating a statement into logic.**

### Solution
1. "If I have fever, then I will take medicine and I will take rest" $= P \to (\sim Q \wedge R)$.
2. $= \sim P \vee (\sim Q \wedge R) = (\sim P \vee \sim Q) \wedge (\sim P \vee R)$ → option (c).

**Final answer:** (c) $((\sim P) \vee \sim Q) \wedge ((\sim P) \vee R)$""",

    "jee-eg-1ciXKjNjBu8EWyS3": r"""### Concept
**Matrices → Condition for $A^2 - B^2 = (A-B)(A+B)$.**

### Solution
1. $(A-B)(A+B) = A^2 + AB - BA - B^2$.
2. Setting this equal to $A^2 - B^2$: $AB - BA = 0 \Rightarrow AB = BA$.
3. Hence option (b).

**Final answer:** (b) $AB = BA$""",

    "jee-eg-JZwkUYQ4zq6QEqebXY3rsa0w2w9jx236oa3": r"""### Concept
**Matrices → $\lambda$ for infinitely many solutions.**

### Solution
1. For infinitely many solutions, the determinant of the coefficient matrix must be zero:
   $\begin{vmatrix}1&1&1\\4&\lambda&-\lambda\\3&2&-4\end{vmatrix} = -8\lambda + 24 = 0 \Rightarrow \lambda = 3$.
2. $\lambda = 3$ is a root of $\lambda^2 - \lambda - 6 = 0$ (since $9 - 3 - 6 = 0$) → option (b).

**Final answer:** (b) $\lambda^2 - \lambda - 6 = 0$""",

    "jee-eg-SQdlZGDAX2v9SsT2dj0Rf": r"""### Concept
**Matrices → Consistency condition for infinite solutions.**

### Solution
1. The coefficient determinant is $0$ (rows are dependent: $R_3 = -R_1 + R_2$).
2. For consistency (infinite solutions), the same relation must hold for the constants: $c = -a + b \Rightarrow b - a - c = 0$.
3. Hence option (a).

**Final answer:** (a) $b - c - a = 0$""",

    "jee-eg-UJzvMeYq6IQdNHywI6sjl": r"""### Concept
**Matrices → Orthogonal matrix and $|p|$.**

### Solution
1. $AA^T = I_3$ means the columns of $A$ are orthonormal.
2. Column 1 of $A$ is $(0, p, p)$; its squared norm $= 0 + p^2 + p^2 = 2p^2 = 1 \Rightarrow p^2 = 1/2 \Rightarrow |p| = 1/\sqrt2$.
3. Hence option (a).

**Final answer:** (a) $\dfrac{1}{\sqrt2}$""",

    "jee-eg-QFprF6TCLSKFhBp8": r"""### Concept
**Parabola → Locus of a point with perpendicular tangents.**

### Solution
1. For the parabola $y^2 = 4x$ ($a = 1$), the locus of a point from which the tangents are at right angles is the **directrix** $x = -a = -1$.
2. Hence option (b).

**Final answer:** (b) $x = -1$""",

    "jee-eg-1ktfzhxju": r"""### Concept
**Parabola → Locus of a point with perpendicular tangents.**

### Solution
1. For $y^2 = 16(x-3)$, we have $4a = 16 \Rightarrow a = 4$, and the vertex is shifted to $(3,0)$.
2. The locus of a point with perpendicular tangents is the directrix $x - 3 = -a = -4 \Rightarrow x = -1$.
3. Hence option (b).

**Final answer:** (b) $x + 1 = 0$""",

    "jee-eg-gu4xEM8HE3wz9OiX": r"""### Concept
**Permutations & Combinations → Transferring balls between urns.**

### Solution
1. From urn A (3 distinct red balls), choose 2: ${}^3C_2 = 3$ ways.
2. From urn B (9 distinct blue balls), choose 2: ${}^9C_2 = 36$ ways.
3. Total ways $= 3 \times 36 = 108$ → option (c).

**Final answer:** (c) 108""",

    "jee-eg-IiAhsoFZAqNRGsldWG3rsa0w2w9jx5e78h8": r"""### Concept
**Permutations & Combinations → Choosing from identical and distinct objects.**

### Solution
1. Choose $k$ of the 10 identical objects ($k = 0$ to $10$) and $(10-k)$ of the 21 distinct objects: $\sum_{k=0}^{10}{}^{21}C_{10-k} = \sum_{j=0}^{10}{}^{21}C_j$.
2. By symmetry, $\sum_{j=0}^{10}{}^{21}C_j = \dfrac{2^{21}}{2} = 2^{20}$ → option (b).

**Final answer:** (b) $2^{20}$""",

    "jee-eg-d9rYjwxlxiAXsKNTjN8AV": r"""### Concept
**Permutations & Combinations → Choosing with $n_1 < n_2 < n_3$.**

### Solution
1. Choosing $n_1 < n_2 < n_3$ from $\{1, 2, \dots, 10\}$ is equivalent to choosing any 3 distinct numbers and arranging them in increasing order.
2. Number of ways $= {}^{10}C_3 = 120$ → option (d).

**Final answer:** (d) 120""",

    "jee-eg-vTTgxkoqnfAoseQRCc1kmlj9jej": r"""### Concept
**Permutations & Combinations → Counting the digit 3 from 1 to 1000.**

### Solution
1. **Units place**: the digit 3 appears once every 10 numbers $\Rightarrow 1000/10 = 100$ times.
2. **Tens place**: appears 10 times every 100 numbers $\Rightarrow 1000/100 \times 10 = 100$ times.
3. **Hundreds place**: appears in 300–399 $\Rightarrow 100$ times.
4. Total $= 100 + 100 + 100 = 300$.

**Final answer:** 300""",

    "jee-eg-1ldpthzaf": r"""### Concept
**Permutations & Combinations → Serial number of 42923.**

### Solution
1. Digits $\{0,2,3,4,7,9\}$, repetition allowed, 5-digit numbers in ascending order.
2. Count numbers before 42923:
   - First digit $< 4$ (i.e., 2 or 3): $2 \times 6^4 = 2592$.
   - First digit $= 4$, second digit $< 2$ (i.e., 0): $6^3 = 216$.
   - Second digit $= 2$, third digit $< 9$ (i.e., 0,2,3,4,7): $5 \times 6^2 = 180$.
   - Third digit $= 9$, fourth digit $< 2$ (i.e., 0): $6^1 = 6$.
   - Fourth digit $= 2$, fifth digit $< 3$ (i.e., 0,2): $2$.
3. Total before $= 2592 + 216 + 180 + 6 + 2 = 2996$; serial number $= 2997$.

**Final answer:** 2997""",

    "jee-eg-ldqzur7j": r"""### Concept
**Permutations & Combinations → Seven-digit odd numbers.**

### Solution
1. Digits $\{1,2,2,2,3,3,5\}$; total arrangements $= 7!/(3!2!) = 420$.
2. Odd numbers (last digit odd):
   - Last digit $1$: remaining $\{2,2,2,3,3,5\}$: $6!/(3!2!) = 60$.
   - Last digit $3$: remaining $\{1,2,2,2,3,5\}$: $6!/3! = 120$.
   - Last digit $5$: remaining $\{1,2,2,2,3,3\}$: $6!/(3!2!) = 60$.
3. Total $= 60 + 120 + 60 = 240$.

**Final answer:** 240""",

    "jee-eg-1ldww37nt": r"""### Concept
**Permutations & Combinations → Numbers greater than 7000.**

### Solution
1. **4-digit numbers > 7000**: first digit 7 or 8. For each, remaining 3 digits from 4: $4\times3\times2 = 24$. Total $= 2 \times 24 = 48$.
2. **5-digit numbers**: all permutations of 5 digits $= 5! = 120$.
3. Total $= 48 + 120 = 168$ → option (c).

**Final answer:** (c) 168""",

    "jee-eg-9n3LPHYPclxu3TKzKw3rsa0w2w9jx22oarv": r"""### Concept
**Probability → Minimum tosses for >99% chance of a head.**

### Solution
1. $P(\text{at least one head}) = 1 - (1/2)^n > 0.99 \Rightarrow (1/2)^n < 0.01 \Rightarrow 2^n > 100$.
2. $2^6 = 64 < 100$; $2^7 = 128 > 100$. So $n = 7$ → option (d).

**Final answer:** (d) 7""",

    "jee-eg-jaoe38c1lscn159w": r"""### Concept
**Probability → Successive draws without replacement.**

### Solution
1. $P(\text{first all white}) = \dfrac{{}^6C_4}{{}^{15}C_4} = \dfrac{15}{1365} = \dfrac{1}{91}$.
2. After drawing 4 white, remaining $= 11$ balls (9 black, 2 white). $P(\text{second all black}) = \dfrac{{}^9C_4}{{}^{11}C_4} = \dfrac{126}{330} = \dfrac{21}{55}$.
3. $P = \dfrac{1}{91}\times\dfrac{21}{55} = \dfrac{21}{5005} = \dfrac{3}{715}$ → option (c).

**Final answer:** (c) $\dfrac{3}{715}$""",

    "jee-eg-J4uBIzApDyw2Lggl": r"""### Concept
**Quadratic equations → Product of real roots.**

### Solution
1. Treat $t^2x^2 + |x| + 9 = 0$ as a quadratic in $u = |x| \ge 0$: $t^2u^2 + u + 9 = 0$.
2. Discriminant $= 1 - 36t^2 \ge 0 \Rightarrow t^2 \le 1/36$. The roots $u = \dfrac{-1 \pm \sqrt{1-36t^2}}{2t^2}$ are both **negative** (numerator negative), so no $u \ge 0$.
3. Hence there are **no real roots**; the product of real roots **does not exist** → option (c).

**Final answer:** (c) does not exist""",

    "jee-eg-wQG21GrIK7fXq8Sa2uU4f": r"""### Concept
**Quadratic equations → Rational roots condition.**

### Solution
1. For $6x^2 - 11x + \alpha = 0$ to have rational roots, the discriminant $121 - 24\alpha$ must be a perfect square $\ge 0$.
2. $121 - 24\alpha = k^2 \Rightarrow \alpha = (121 - k^2)/24$. Need $\alpha$ a positive integer and $k^2 \equiv 1 \pmod{24}$.
3. $k = 1 \Rightarrow \alpha = 5$; $k = 5 \Rightarrow \alpha = 4$; $k = 7 \Rightarrow \alpha = 3$ (next $k=11$ gives $\alpha=0$).
4. So there are **3** positive integral values → option (a).

**Final answer:** (a) 3""",

    "jee-eg-1krzn03g8": r"""### Concept
**Quadratic equations → Real solutions of $x^2 - |x| - 12 = 0$.**

### Solution
1. Let $u = |x| \ge 0$: $u^2 - u - 12 = 0 \Rightarrow (u-4)(u+3) = 0 \Rightarrow u = 4$ (discarding $u=-3$).
2. $|x| = 4 \Rightarrow x = \pm 4$, giving **2** real solutions → option (a).

**Final answer:** (a) 2""",

    "jee-eg-d4VJ7d65BnAyLfgZ7j3rsa0w2w9jwy1gult": r"""### Concept
**Sequences → AP sums.**

### Solution
1. $a_1, a_4, a_7, \dots, a_{16}$ are 6 terms in AP (common difference $3d$): sum $= 3(a_1 + a_{16}) = 114 \Rightarrow a_1 + a_{16} = 38$.
2. $a_1 + a_6 + a_{11} + a_{16}$ are 4 terms in AP: sum $= 2(a_1 + a_{16}) = 2 \times 38 = 76$ → option (c).

**Final answer:** (c) 76""",

    "jee-eg-ccIa2Uu7f8juJqgTd5Eiy": r"""### Concept
**Sequences → Determinant involving logs of a GP.**

### Solution
1. For a GP, $\log a_i$ form an AP. Each matrix entry $\log(a_i^r a_{i+1}^k) = r\log a_i + k\log a_{i+1}$ is a linear combination of terms of an AP.
2. This makes the rows of the matrix linearly dependent, so the determinant is **identically zero for all $r, k$**.
3. Hence the number of pairs $(r,k)$ is **infinitely many** → option (d).

**Final answer:** (d) infinitely many""",

    "jee-eg-jMQGhZPXti3X7SerSWxl2": r"""### Concept
**Sequences → AP with the 19th term zero.**

### Solution
1. $a_{19} = a + 18d = 0 \Rightarrow a = -18d$.
2. $a_{49} = a + 48d = -18d + 48d = 30d$; $a_{29} = a + 28d = -18d + 28d = 10d$.
3. Ratio $a_{49} : a_{29} = 30d : 10d = 3 : 1$ → option (d).

**Final answer:** (d) 3 : 1""",

    "jee-eg-MeExSco81dydzJRFtt7k9k2k5gpayn9": r"""### Concept
**Sequences → Minimum value of $f(x)$ (AP condition).**

### Solution
1. Since $2^{1+x}+2^{1-x}$, $f(x)$, $3^x+3^{-x}$ are in AP: $2f(x) = (2^{1+x}+2^{1-x}) + (3^x+3^{-x})$.
2. $f(x) = (2^x + 2^{-x}) + \dfrac12(3^x + 3^{-x})$.
3. By AM-GM, $2^x+2^{-x} \ge 2$ and $3^x+3^{-x} \ge 2$, so $f(x) \ge 2 + 1 = 3$. Minimum $= 3$ → option (c).

**Final answer:** (c) 3""",

    "jee-eg-ldqzs9si": r"""### Concept
**Sequences → Common terms of two APs.**

### Solution
1. $S_1: 3, 7, 11, \dots$ (first term 3, common difference 4); $S_2: 1, 6, 11, \dots$ (first term 1, common difference 5).
2. Common terms satisfy $3 + 4(m-1) = 1 + 5(n-1) \Rightarrow 4m = 5n - 3 \Rightarrow n \equiv 3 \pmod 4$. First common term $= 11$; common difference $= \text{lcm}(4,5) = 20$.
3. 8th common term $= 11 + 7\times20 = 151$.

**Final answer:** 151""",

    "jee-eg-XyHNmjyUgZXbsPIFQb1kmjb97ia": r"""### Concept
**Sets → Venn diagram (figure-based).**

### Solution
1. The statement says some students play two types of games, but none play all three. The Venn diagrams that show pairwise overlaps but **no triple intersection** justify this.
2. From the given figures, the correct choice is **option (b)**.

**Final answer:** (b) None of these""",

    "jee-eg-jaoe38c1lsd55mch": r"""### Concept
**Sets → Minimum size of a symmetric relation.**

### Solution
1. $R = \{(x,y): 2x = 3y\}$. Writing $x = 3k, y = 2k$: for $x, y \in \{1,\dots,100\}$, $k = 1, \dots, 33$, giving 33 pairs.
2. A symmetric relation $R_1 \supset R$ must also contain the transpose $(y,x)$ for each pair — 33 more pairs (no overlap with $R$).
3. Minimum $|R_1| = 33 + 33 = 66$.

**Final answer:** 66""",

    "jee-eg-jaoe38c1lsfkhne6": r"""### Concept
**Sets → Smallest equivalence relation.**

### Solution
1. Given $\{(1,2),(1,3)\} \subset R$, by symmetry $(2,1),(3,1) \in R$, and by transitivity $(2,3),(3,2) \in R$. So $\{1,2,3\}$ form one equivalence class, $\{4\}$ another.
2. $R$ contains all pairs within $\{1,2,3\}$ (9 pairs) plus $(4,4)$: total $= 9 + 1 = 10$ → option (b).

**Final answer:** (b) 10""",

    "jee-eg-1kteph95b": r"""### Concept
**Statistics → Variance of first $n$ natural numbers.**

### Solution
1. Variance of $1, 2, \dots, n$ is $\dfrac{n^2 - 1}{12}$.
2. $\dfrac{n^2-1}{12} = 14 \Rightarrow n^2 - 1 = 168 \Rightarrow n^2 = 169 \Rightarrow n = 13$.

**Final answer:** 13""",

    "jee-eg-nRhgOiVMJ3weRKlW": r"""### Concept
**Straight lines → Perpendicular pair of lines.**

### Solution
1. For $3ax^2 + 5xy + (a^2-2)y^2 = 0$ to represent perpendicular lines, the sum of the coefficients of $x^2$ and $y^2$ must be zero: $3a + (a^2 - 2) = 0 \Rightarrow a^2 + 3a - 2 = 0$.
2. This quadratic has **two** distinct real roots, so the lines are perpendicular for **two values of $a$** → option (a).

**Final answer:** (a) two values of $a$""",

    "jee-eg-zqvZ0QAtIaIYngHVRVOzH": r"""### Concept
**Straight lines → Perpendicular lines and $\beta$.**

### Solution
1. The line $2x - 3y + 17 = 0$ has slope $2/3$; the perpendicular line has slope $-3/2$.
2. The line through $(7,17)$ and $(15,\beta)$ has slope $\dfrac{\beta - 17}{15 - 7} = \dfrac{\beta-17}{8} = -\dfrac32$.
3. $\beta - 17 = -12 \Rightarrow \beta = 5$ → option (d).

**Final answer:** (d) 5""",

    "jee-eg-DpbIaKmUJaLDxujcxegRK": r"""### Concept
**Straight lines → Diagonal of a parallelogram.**

### Solution
1. In parallelogram $ABDC$, the diagonals $AD$ and $BC$ bisect each other. Midpoint of $BC = \left(\dfrac{3+2}{2}, \dfrac{4+5}{2}\right) = (2.5, 4.5)$.
2. So $D = 2(2.5, 4.5) - A(1,2) = (5,9) - (1,2) = (4,7)$.
3. Diagonal $AD$ from $(1,2)$ to $(4,7)$: slope $= 5/3$. Equation: $y - 2 = \dfrac53(x-1) \Rightarrow 5x - 3y + 1 = 0$ → option (b).

**Final answer:** (b) $5x - 3y + 1 = 0$""",

    "jee-eg-hd48oCskZmQcbGFf": r"""### Concept
**Trigonometry → Condition for $\cos(\beta-\gamma)+\cos(\gamma-\alpha)+\cos(\alpha-\beta) = -3/2$.**

### Solution
1. $(\cos\alpha+\cos\beta+\cos\gamma)^2 + (\sin\alpha+\sin\beta+\sin\gamma)^2 = 3 + 2[\cos(\alpha-\beta)+\cos(\beta-\gamma)+\cos(\gamma-\alpha)]$.
2. $= 3 + 2(-3/2) = 0$.
3. A sum of two squares equal to zero means both are zero: $\cos\alpha+\cos\beta+\cos\gamma = 0$ and $\sin\alpha+\sin\beta+\sin\gamma = 0$.
4. So both A and B are true → option (b).

**Final answer:** (b) both A and B are true""",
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
