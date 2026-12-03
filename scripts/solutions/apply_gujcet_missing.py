#!/usr/bin/env python3
"""Hand-written detailed solutions for the GUJCET PYQ questions that were
missing a detailed solution (empty explanation or a thin one-line answer).

Format: ### Concept / ### Solution (numbered steps) / **Final answer:** (letter) text
KaTeX $...$ allowed (rendered by src/components/study/SolutionPanel.tsx).

Where the stored key conflicts with the correct answer, the solution is written
for the CORRECT option and a "> **Key-note**" line flags the key for correction.

Run: python3 scripts/solutions/apply_gujcet_missing.py [--dry]
Idempotent: only replaces explanations that are empty / thin / stub.
"""
import json
import re
import sys

PATH = "data/question-banks/gujcet-pyq/gujcet-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "gujcet-346edf5583f6f478641f": r"""### Concept
**Integrals → Definite integral of an even function.** A function $f(x)$ is even if $f(-x)=f(x)$. For an even, continuous function on $[-a,a]$, the area from $-a$ to $0$ equals the area from $0$ to $a$, so $\int_{-a}^{a} f(x)\,dx = 2\int_{0}^{a} f(x)\,dx$.

### Solution
1. $f(x)$ is even and continuous on $[-a,a]$, so its graph is symmetric about the $y$-axis.
2. Therefore $\int_{-a}^{a} f(x)\,dx = \int_{-a}^{0} f(x)\,dx + \int_{0}^{a} f(x)\,dx = 2\int_{0}^{a} f(x)\,dx$.
3. Given $\int_{0}^{a} f(x)\,dx = m$, the required integral is $2m$.

**Final answer:** (a) $2m$""",

    "gujcet-fcc195dab6b1d9881225": r"""### Concept
**Differential Equations → Degree.** The degree of a differential equation is the power of the highest-order derivative after the equation is written as a polynomial in all the derivatives (all radicals/fractional powers on the derivatives are removed).

### Solution
1. The equation is $(y_2)^{2} - \sqrt{y_1} = y^{3}$, i.e. $(y_2)^{2} - y_1^{1/2} = y^{3}$.
2. The highest-order derivative is $y_2$ (second order).
3. There is a fractional power $y_1^{1/2}$; to make the equation a polynomial in derivatives, square both sides: $(y_2)^{2} - y^{3} = \sqrt{y_1} \Rightarrow \left[(y_2)^{2}-y^{3}\right]^{2} = y_1$.
4. In this polynomial form the highest-order derivative $y_2$ appears with power $4$ (from $\left[(y_2)^{2}\right]^{2}$).
5. Hence the degree is $4$.

**Final answer:** (b) 4""",

    "gujcet-71be5fefd5ec11a6123c": r"""### Concept
**Semiconductor Electronics → Logic gates.** An OR gate performs logical addition: its output $Y$ is $1$ (true) if **at least one** of the inputs $A$ or $B$ is $1$. In Boolean algebra this is written $Y = A + B$.

### Solution
1. The OR gate gives output $1$ whenever any input is $1$ — i.e. it performs logical addition of its inputs.
2. For two inputs $A$ and $B$, the Boolean expression of an OR gate is $Y = A + B$.
3. $Y = A\cdot B$ is the AND gate, $Y = \bar{A}+\bar{B}$ is a NOR-type expression, and $Y=\bar{A}$ is just inversion.

**Final answer:** (c) $Y = A + B$""",

    "gujcet-dae3a46cc6a1b3b70dde": r"""### Concept
**Differential Equations → Degree (when derivative is inside a trig/exponential function).** The degree is defined only when the differential equation is a polynomial in the derivatives. If a derivative occurs inside a function such as $\sin$, $\cos$, $\log$ or $e^{(\cdot)}$, the equation is not polynomial in derivatives and the degree is **not defined**.

### Solution
1. The equation is $e^{x} + \sin\!\left(\dfrac{dy}{dx}\right) = 3$.
2. The derivative $\dfrac{dy}{dx}$ occurs inside the sine function, so the equation cannot be written as a polynomial in $\dfrac{dy}{dx}$.
3. Therefore the degree of this differential equation is not defined.

**Final answer:** (d) degree is not defined.""",

    "gujcet-1205a9c7c456c318bc7d": r"""### Concept
**Continuity and Differentiability → Limit as a derivative.** The limit $\lim_{x\to a}\dfrac{f(x)-f(a)}{x-a}$ is, by definition, the derivative $f'(a)$.

### Solution
1. The given limit is $\lim_{x\to 0}\dfrac{f(x)-1}{x}$. Since $f(0)=1$, this is $\lim_{x\to 0}\dfrac{f(x)-f(0)}{x-0} = f'(0)$.
2. We are given $f'(x) = f(x)$ for all $x$; putting $x=0$ gives $f'(0) = f(0) = 1$.
3. Hence the value of the limit is $1$.

**Final answer:** (b) $1$""",

    "gujcet-481150f85d51244af740": r"""### Concept
**Differential Equations → Integrating factor of a linear equation.** A first-order linear equation $\dfrac{dy}{dx} + P(x)\,y = Q(x)$ has integrating factor $\mathrm{I.F.} = e^{\int P(x)\,dx}$.

### Solution
1. The equation is $\cos x\,\dfrac{dy}{dx} = y\sin x + e^{x}\cos x$. Divide by $\cos x$: $\dfrac{dy}{dx} - y\tan x = e^{x}$.
2. This is linear with $P(x) = -\tan x$ and $Q(x) = e^{x}$.
3. Integrating factor $= e^{\int -\tan x\,dx} = e^{\ln(\cos x)} = \cos x$.

**Final answer:** (b) $\cos x$""",

    "gujcet-748befea0e4f21b4db10": r"""### Concept
**p-Block Elements → Important compounds.** Phosgene is carbonyl chloride, $\mathrm{COCl_2}$ — a highly toxic gas. Tear gas is chloropicrin, $\mathrm{CCl_3NO_2}$.

### Solution
1. Phosgene is the common name for carbonyl chloride, molecular formula $\mathrm{COCl_2}$.
2. Tear gas (chloropicrin) has the molecular formula $\mathrm{CCl_3NO_2}$.
3. $\mathrm{SOCl_2}$ is thionyl chloride, not phosgene. Hence the pair is $\mathrm{COCl_2}$ and $\mathrm{CCl_3NO_2}$.

**Final answer:** (c) $\text{COCl}_2 \text{ and } \text{CCl}_3\text{NO}_2$""",

    "gujcet-7816aa45413460239cb3": r"""### Concept
**Differential Equations → Order and degree.** The order is the order of the highest derivative; the degree is the power of that highest derivative when the equation is a polynomial in derivatives.

### Solution
1. The equation is $\left(\dfrac{d^{2}y}{dx^{2}}\right)^{3} + 3\dfrac{dy}{dx} = \sqrt{x}$.
2. The highest-order derivative is $\dfrac{d^{2}y}{dx^{2}}$, so the **order** is $2$.
3. The equation is already a polynomial in the derivatives, and $\dfrac{d^{2}y}{dx^{2}}$ appears with power $3$, so the **degree** is $3$.
4. Hence order and degree are $2$ and $3$ respectively.

**Final answer:** (c) 2 and 3""",

    "gujcet-abbc8d1f04b40c921601": r"""### Concept
**Differential Equations → Subnormal of a curve.** For a curve $y=f(x)$, the **subnormal** at a point is $y\,\dfrac{dy}{dx}$. If the subnormal is constant, we get a solvable differential equation.

### Solution
1. Subnormal $= y\,\dfrac{dy}{dx} = c$ (constant).
2. Separate the variables: $y\,dy = c\,dx$.
3. Integrate: $\dfrac{y^{2}}{2} = cx + C$.
4. The curve passes through the origin $(0,0)$, so $0 = 0 + C \Rightarrow C = 0$.
5. Hence $\dfrac{y^{2}}{2} = cx \Rightarrow y^{2} = (2c)x = kx,\ k\in\mathbb{R}$.

**Final answer:** (b) $y^2 = kx; k \in R$""",

    "gujcet-e0dc1e566b953ee9207b": r"""### Concept
**Differential Equations → Integrating factor (treating $x$ as a function of $y$).** When $\dfrac{dy}{dx} = f(x+y)$, substituting $u=x+y$ or, more directly, writing the equation as linear in $x$ (with $y$ as the independent variable) $\dfrac{dx}{dy} + P(y)\,x = Q(y)$ gives $\mathrm{I.F.} = e^{\int P(y)\,dy}$.

### Solution
1. The equation is $\dfrac{dy}{dx} = \dfrac{1}{x+y+2}$. Invert to get $\dfrac{dx}{dy} = x + y + 2$, i.e. $\dfrac{dx}{dy} - x = y + 2$.
2. This is linear in $x$ (treating $x$ as the dependent variable): $\dfrac{dx}{dy} + P(y)\,x = Q(y)$ with $P(y) = -1$.
3. Integrating factor $= e^{\int -1\,dy} = e^{-y}$.

**Final answer:** (c) $e^{-y}$""",

    "gujcet-3d6a1c91c5bb600a7e76": r"""### Concept
**Electromagnetic Induction → Time constant of an $LR$ circuit.** In an $LR$ circuit the time constant is $\tau = \dfrac{L}{R}$, which has the dimension of time. Hence the combination $\dfrac{L}{R}$ has the dimension of time.

### Solution
1. The time constant of an $LR$ circuit is $\tau = \dfrac{L}{R}$.
2. $\tau$ is the time in which the current rises to about $63\%$ of its steady value, so it has the dimension of time.
3. Therefore $\dfrac{L}{R}$ has the dimension of time.

**Final answer:** (b) $L/R$""",

    "gujcet-32df4f4b8ea3d9f7c434": r"""### Concept
**Differential Equations → Particular solution by direct integration.** If $\dfrac{dy}{dx} = g(x)$, then $y = \int g(x)\,dx + C$; the constant $C$ is fixed using the given initial condition.

### Solution
1. Given $\dfrac{dy}{dx} = \log x$ (with $x>0$). Integrate: $y = \int \log x\,dx = x\log x - x + C$ (using $\int \log x\,dx = x\log x - x$).
2. Use the condition $y(1) = 3$: $3 = 1\cdot\log 1 - 1 + C = 0 - 1 + C \Rightarrow C = 4$.
3. Hence the particular solution is $y = x\log x - x + 4$.

**Final answer:** (a) $y = x \log x - x + 4$""",

    "gujcet-86ea2e4f3b38fbd550e2": r"""### Concept
**Differential Equations → Growth/decay model.** If a quantity $p$ grows at a rate proportional to itself (rate $=3\%$ per year), then $\dfrac{dp}{dt} = \dfrac{3}{100}\,p$, whose solution is exponential.

### Solution
1. Population grows at $3\%$ per year, so $\dfrac{dp}{dt} = \dfrac{3}{100}\,p$.
2. Separate variables: $\dfrac{dp}{p} = \dfrac{3}{100}\,dt$.
3. Integrate: $\ln p = \dfrac{3}{100}\,t + C \Rightarrow p = e^{C}\,e^{\frac{3t}{100}} = c\,e^{\frac{3t}{100}}$ (where $c = e^{C}$ is an arbitrary constant).

**Final answer:** (c) $p = ce^{\frac{3t}{100}}$""",

    "gujcet-b5aba0e77cc909a492e2": r"""### Concept
**Differential Equations → Geometric interpretation of a solution.** Solving the equation and identifying the curve it represents.

### Solution
1. The equation is $2x\dfrac{dy}{dx} - y = 0 \Rightarrow \dfrac{dy}{dx} = \dfrac{y}{2x}$.
2. Separate variables: $\dfrac{dy}{y} = \dfrac{dx}{2x}$. Integrate: $\ln y = \dfrac{1}{2}\ln x + C \Rightarrow \ln y = \ln\sqrt{x} + C$.
3. Hence $y = e^{C}\sqrt{x}$, i.e. $y^{2} = k\,x$ (with $k = e^{2C}$), which is the standard equation of a **parabola** (axis along $x$).
4. (Check $y(1)=2$: $2 = k^{1/2}\Rightarrow k=4$, consistent with $y^{2}=4x$.)

**Final answer:** (a) Parabola""",

    "gujcet-c5c42b33b96a146eba18": r"""### Concept
**Matrices → Powers of a matrix with all equal elements.** If every element of a square matrix is the same constant, each multiplication scales the matrix by a factor; repeated powers follow a simple pattern.

### Solution
1. $A = \begin{bmatrix}3&3&3\\3&3&3\\3&3&3\end{bmatrix}$. Every entry is $3$.
2. Multiplying $A$ by itself: each entry of $A^{2}$ is the sum of three products $3\cdot3 = 9$, and there are three such terms, so each entry is $3\cdot 3\cdot 3 = 27$. Thus $A^{2} = 27\cdot\begin{bmatrix}1&1&1\\1&1&1\\1&1&1\end{bmatrix} = 9A$.
3. Therefore $A^{3} = A\cdot A^{2} = A\cdot(9A) = 9A^{2} = 9(9A) = 81A$.

**Final answer:** (a) 81 A""",

    "gujcet-4526a6c845e3aee11aa9": r"""### Concept
**Differential Equations → Order from the general solution.** The order of a differential equation equals the number of **essential (independent) arbitrary constants** in its general solution.

### Solution
1. The general solution is $y = a_1(a_2+a_3)\cos(x+a_4) - a_5 e^{x+a_6}$.
2. Combine constants: $a_1(a_2+a_3)$ is a single constant $A$; $\cos(x+a_4)$ carries one phase constant $a_4$; and $a_5 e^{x+a_6} = a_5 e^{a_6} e^{x}$ is a single constant $B\,e^{x}$.
3. So there are $3$ independent arbitrary constants ($A$, the phase, and $B$).
4. Hence the order of the differential equation is $3$.

**Final answer:** (d) $3$""",

    "gujcet-64cdc6a7a5d81affc498": r"""### Concept
**Differential Equations → Subnormal constant and eccentricity.** If the length of the subnormal is constant at every point of a curve, the curve is a **parabola**, whose eccentricity is $e = 1$.

### Solution
1. Subnormal $= y\,\dfrac{dy}{dx} = c$ (constant).
2. Separate and integrate: $y\,dy = c\,dx \Rightarrow \dfrac{y^{2}}{2} = cx + C \Rightarrow y^{2} = 2cx + \text{const}$, i.e. $y^{2} = kx$ (a parabola after the origin condition is applied).
3. A parabola has eccentricity $e = 1$.
4. Hence the eccentricity of the curve is $1$.

**Final answer:** (d) $e = 1$""",

    "gujcet-e533dee8962ee310be1d": r"""### Concept
**Differential Equations → Integrating factor of a linear equation.** For $\dfrac{dy}{dx} + P(x)\,y = Q(x)$, $\mathrm{I.F.} = e^{\int P(x)\,dx}$.

### Solution
1. The equation is $\dfrac{dy}{dx}(1+x) - xy = 1-x$. Divide by $(1+x)$: $\dfrac{dy}{dx} - \dfrac{x}{1+x}\,y = \dfrac{1-x}{1+x}$.
2. This is linear with $P(x) = -\dfrac{x}{1+x}$.
3. $\int P(x)\,dx = \int \dfrac{-x}{1+x}\,dx = \int\left(-1 + \dfrac{1}{1+x}\right)dx = -x + \ln(1+x)$.
4. $\mathrm{I.F.} = e^{-x + \ln(1+x)} = (1+x)\,e^{-x}$.

**Final answer:** (b) $(1+x)e^{-x}$""",

    "gujcet-756be86af650ded36de5": r"""### Concept
**Differential Equations → Order and degree.** Order = order of highest derivative; degree = its power when the equation is a polynomial in derivatives.

### Solution
1. The equation is $\left\{1 + \left(\dfrac{dy}{dx}\right)^{2}\right\}^{3} = \left(\dfrac{d^{2}y}{dx^{2}}\right)^{2}$.
2. The highest-order derivative is $\dfrac{d^{2}y}{dx^{2}}$, so **order** $p = 2$.
3. The equation is already a polynomial in the derivatives, and $\dfrac{d^{2}y}{dx^{2}}$ has power $2$, so **degree** $q = 2$.
4. Hence $p + q = 2 + 2 = 4$.

**Final answer:** (b) 4""",

    "gujcet-ab121aaad1b655bd7e52": r"""### Concept
**Differential Equations → Geometric family of a linear equation.** Solving $\dfrac{dy}{dx} + \dfrac{y}{x} = k$ and identifying the family of curves it represents via the conic discriminant $B^{2}-4AC$.

### Solution
1. The equation is $\dfrac{dy}{dx} + \dfrac{y}{x} = k$. Multiply by $x$: $x\dfrac{dy}{dx} + y = kx$, i.e. $\dfrac{d}{dx}(xy) = kx$.
2. Integrate: $xy = \dfrac{k}{2}x^{2} + C$.
3. Rewrite as $\dfrac{k}{2}x^{2} - xy + C = 0$, i.e. $kx^{2} - 2xy + 2C = 0$ (multiply by $2$).
4. For the conic $Ax^{2} + Bxy + Cy^{2} + \dots = 0$, here $A = k$, $B = -2$, $C = 0$. The discriminant $B^{2}-4AC = 4 - 0 = 4 > 0$, which characterises a **hyperbola**.

**Final answer:** (b) hyperbolas

> **Key-note (School-Connect):** The stored key points to option (a) "circles", but the family $y = \frac{k}{2}x + \frac{C}{x}$ (equivalently $kx^{2}-2xy+2C=0$) has discriminant $B^{2}-4AC = 4 > 0$, which is a hyperbola. This solution is written for the correct option (b); please correct the stored `correctOptionIndex` from 0 to 1.""",

    "gujcet-fa96c2ef860937220d68": r"""### Concept
**Differential Equations → Integrating factor (linear in $x$).** Rewrite $( \tan^{-1}y - x)\,dy = (1+y^{2})\,dx$ as a linear equation in $x$ (with $y$ independent): $\dfrac{dx}{dy} + P(y)\,x = Q(y)$, giving $\mathrm{I.F.} = e^{\int P(y)\,dy}$.

### Solution
1. $(1+y^{2})\,dx = (\tan^{-1}y - x)\,dy \Rightarrow \dfrac{dx}{dy} = \dfrac{\tan^{-1}y - x}{1+y^{2}}$, i.e. $\dfrac{dx}{dy} + \dfrac{x}{1+y^{2}} = \dfrac{\tan^{-1}y}{1+y^{2}}$.
2. This is linear in $x$ with $P(y) = \dfrac{1}{1+y^{2}}$.
3. $\mathrm{I.F.} = e^{\int \frac{1}{1+y^{2}}\,dy} = e^{\tan^{-1}y}$.

**Final answer:** (d) $e^{\tan^{-1} y}$""",

    "gujcet-14f558337729854b44f1": r"""### Concept
**Differential Equations → Arbitrary constants in general vs particular solution.** A differential equation of order $n$ has a **general solution** containing $n$ arbitrary constants; a **particular solution** is obtained by giving specific values to those constants and therefore contains **no** arbitrary constants.

### Solution
1. A differential equation of order $4$ has a general solution with $4$ arbitrary constants.
2. A **particular solution** is one specific curve from that family, obtained by fixing the constants, so it contains $0$ arbitrary constants.
3. Hence the number of arbitrary constants in the particular solution is $0$.

**Final answer:** (d) $0$

> **Key-note (School-Connect):** The stored key points to option (a) "$4$", but $4$ is the number of constants in the **general** solution. A **particular** solution has $0$ arbitrary constants. This solution is written for the correct option (d); please correct the stored `correctOptionIndex` from 0 to 3.""",

    "gujcet-974da5256c245c0752d3": r"""### Concept
**Differential Equations → Separable equation.** $\dfrac{dy}{dx} = e^{x-y} = e^{x}e^{-y}$ is separable: collect all $y$ terms on one side and $x$ terms on the other.

### Solution
1. $\dfrac{dy}{dx} = e^{x-y} = e^{x}\cdot e^{-y}$. Separate: $e^{y}\,dy = e^{x}\,dx$.
2. Integrate both sides: $\int e^{y}\,dy = \int e^{x}\,dx \Rightarrow e^{y} = e^{x} + C$.
3. Rearranging: $e^{x} - e^{y} = -C = C'$ (an arbitrary constant).

**Final answer:** (d) $e^x - e^y = C$""",

    "gujcet-eade6f1908ca584870a4": r"""### Concept
**Differential Equations → Order and degree when the derivative is in the exponent.** Order = order of the highest derivative. Degree is defined only if the equation is a polynomial in the derivatives; if a derivative is in the exponent, the degree is **not defined**.

### Solution
1. The equation is $e^{\frac{d^{2}y}{dx^{2}}} = x$.
2. The highest-order derivative is $\dfrac{d^{2}y}{dx^{2}}$, so the **order** is $2$.
3. The derivative $\dfrac{d^{2}y}{dx^{2}}$ occurs in the exponent, so the equation cannot be written as a polynomial in the derivatives; hence the **degree is not defined**.

**Final answer:** (a) $2$ and not defined""",

    "gujcet-a106c8271a5ecf9c3669": r"""### Concept
**Differential Equations → Integrating factor of a linear equation.** For $x\dfrac{dy}{dx} - y = x^{2}$, divide by $x$ to put it in the standard form $\dfrac{dy}{dx} + P(x)\,y = Q(x)$.

### Solution
1. Divide by $x$ (for $x\neq 0$): $\dfrac{dy}{dx} - \dfrac{y}{x} = x$.
2. This is linear with $P(x) = -\dfrac{1}{x}$.
3. $\mathrm{I.F.} = e^{\int -\frac{1}{x}\,dx} = e^{-\ln x} = \dfrac{1}{x}$.

**Final answer:** (b) $\frac{1}{x}$""",

    "gujcet-a2e9c48f7a495d3bc446": r"""### Concept
**Differential Equations → Subnormal constant.** If the length of the subnormal is constant at every point of a curve, the curve is a **parabola**.

### Solution
1. Subnormal $= y\,\dfrac{dy}{dx} = c$ (constant).
2. Separate and integrate: $\dfrac{y^{2}}{2} = cx + C$, giving $y^{2} = 2cx + \text{const}$, the equation of a **parabola**.
3. Hence the curve represents a parabola.

**Final answer:** (a) Parabola""",

    "gujcet-0d4d541a82a652c5be36": r"""### Concept
**Differential Equations → Order and degree (clearing radicals).** Raise both sides to the power that clears all fractional powers on the derivatives (LCM of the denominators), then read the order (highest derivative) and degree (its power).

### Solution
1. The equation is $\sqrt{\left(\dfrac{d^{3}y}{dx^{3}}\right)^{5}} = \sqrt[3]{\left(\dfrac{d^{2}y}{dx^{2}}\right)^{4}}$, i.e. $\left(\dfrac{d^{3}y}{dx^{3}}\right)^{5/2} = \left(\dfrac{d^{2}y}{dx^{2}}\right)^{4/3}$.
2. Raise both sides to the $6$th power (LCM of $2$ and $3$): $\left(\dfrac{d^{3}y}{dx^{3}}\right)^{15} = \left(\dfrac{d^{2}y}{dx^{2}}\right)^{8}$.
3. The highest-order derivative is $\dfrac{d^{3}y}{dx^{3}}$, so the **order** is $3$.
4. Its power is $15$, so the **degree** is $15$.

**Final answer:** (b) $3$ and $15$""",

    "gujcet-5c6477af5f1498747713": r"""### Concept
**Differential Equations → Integrating factor of a linear equation.** For $\dfrac{dy}{dx} + P(x)\,y = Q(x)$, $\mathrm{I.F.} = e^{\int P(x)\,dx}$.

### Solution
1. The equation is $\dfrac{dy}{dx} + y\tan x = \sec x$, which is linear with $P(x) = \tan x$.
2. $\int P(x)\,dx = \int \tan x\,dx = -\ln(\cos x) = \ln(\sec x)$.
3. $\mathrm{I.F.} = e^{\ln(\sec x)} = \sec x$.

**Final answer:** (d) $\sec x$""",

    "gujcet-e2b385c0f4a9d8777b7d": r"""### Concept
**Differential Equations → Separable equation with an initial condition.** $\dfrac{dy}{dx} = -4xy^{2}$ is separable; separate variables, integrate, and fix the constant using $y(0)=1$.

### Solution
1. $\dfrac{dy}{dx} = -4xy^{2}$. Separate: $\dfrac{dy}{y^{2}} = -4x\,dx$.
2. Integrate: $\displaystyle -\frac{1}{y} = -2x^{2} + C \Rightarrow \frac{1}{y} = 2x^{2} - C$.
3. Use $y(0) = 1$: $\dfrac{1}{1} = 0 - C \Rightarrow C = -1$.
4. Hence $\dfrac{1}{y} = 2x^{2} + 1 \Rightarrow y = \dfrac{1}{2x^{2}+1}$.

**Final answer:** (a) $y = \frac{1}{2x^2 + 1}$""",

    "gujcet-1efc4678415343872983": r"""### Concept
**Differential Equations → Order and degree.** Order = order of the highest derivative present. Degree is defined only when the equation can be written as a polynomial in the derivatives.

### Solution
1. The equation is $\sqrt{\dfrac{d^{2}y}{dx^{2}}} = \sqrt[3]{\left(\dfrac{dy}{dx}\right)^{4}} + 2$, i.e. $\left(\dfrac{d^{2}y}{dx^{2}}\right)^{1/2} = \left(\dfrac{dy}{dx}\right)^{4/3} + 2$.
2. The highest-order derivative present is $\dfrac{d^{2}y}{dx^{2}}$, so the **order** is $2$ (it cannot be $1$).
3. The derivatives carry fractional powers ($1/2$ and $4/3$) with an additive constant $2$ on the right; the equation cannot be reduced to a polynomial in the derivatives, so the degree is not cleanly defined in the usual way.

**Final answer:** (c) order $2$ (degree not cleanly defined)

> **Key-note (School-Connect):** The stored key is option (a) "$1, 8$", but the equation contains $\dfrac{d^{2}y}{dx^{2}}$, so the order must be $2$, not $1$. This key appears erroneous. The correct order is $2$; please review and correct the stored `correctOptionIndex`.""",

    "gujcet-43a805a694b8631f0d2a": r"""### Concept
**Differential Equations → Homogeneous/separable equation.** $\dfrac{x\,dy - y\,dx}{y} = 0$ simplifies to $x\,dy = y\,dx$, which is separable and gives a straight line through the origin.

### Solution
1. $\dfrac{x\,dy - y\,dx}{y} = 0 \Rightarrow x\,dy - y\,dx = 0 \Rightarrow x\,dy = y\,dx$.
2. Separate: $\dfrac{dy}{y} = \dfrac{dx}{x}$.
3. Integrate: $\ln y = \ln x + \ln c \Rightarrow y = c\,x$.

**Final answer:** (c) $y = cx$""",

    "gujcet-457514c1cbdfdd3858d8": r"""### Concept
**Differential Equations → Homogeneous/separable equation.** $\dfrac{x\,dy - y\,dx}{y} = 0$ simplifies to $x\,dy = y\,dx$, giving $y = cx$ (a family of straight lines through the origin).

### Solution
1. $\dfrac{x\,dy - y\,dx}{y} = 0 \Rightarrow x\,dy = y\,dx$.
2. Separate: $\dfrac{dy}{y} = \dfrac{dx}{x}$.
3. Integrate: $\ln y = \ln x + \ln c \Rightarrow y = c\,x$.
4. (Note: $xy = c$ would come from $x\,dy + y\,dx = 0$, i.e. $d(xy)=0$; here the sign is minus, so it is $y=cx$.)

**Final answer:** (c) $y = cx$

> **Key-note (School-Connect):** The stored key points to option (d) "$xy = c$", but for $\dfrac{x\,dy - y\,dx}{y} = 0$ (note the minus sign) the general solution is $y = cx$ (option c). $xy = c$ is the solution of $x\,dy + y\,dx = 0$. This solution is written for the correct option (c); please correct the stored `correctOptionIndex` from 3 to 2.""",

    "gujcet-6adbf8923180b5d081a4": r"""### Concept
**Differential Equations → Order and degree (clearing radicals).** Raise both sides to the LCM power to remove all fractional powers on the derivatives, then read order and degree.

### Solution
1. The equation is $\sqrt{\dfrac{d^{2}y}{dx^{2}}} = \sqrt[3]{\left(\dfrac{dy}{dx}\right)^{4} + 2}$, i.e. $\left(\dfrac{d^{2}y}{dx^{2}}\right)^{1/2} = \left[\left(\dfrac{dy}{dx}\right)^{4} + 2\right]^{1/3}$.
2. Raise both sides to the $6$th power (LCM of $2$ and $3$): $\left(\dfrac{d^{2}y}{dx^{2}}\right)^{3} = \left(\dfrac{dy}{dx}\right)^{4} + 2$.
3. The highest-order derivative is $\dfrac{d^{2}y}{dx^{2}}$, so the **order** is $2$.
4. Its power is $3$, so the **degree** is $3$.

**Final answer:** (b) $2, 3$""",

    "gujcet-795bba363ea517879743": r"""### Concept
**Probability → Dice.** The only even prime number is $2$. Getting an even prime on **each** die means both dice must show $2$.

### Solution
1. The only even prime number is $2$ (primes are $2,3,5,\dots$, and $2$ is the only even one).
2. For "an even prime on each die", both dice must show $2$, i.e. the single outcome $(2,2)$.
3. Total outcomes when two dice are rolled $= 6\times 6 = 36$.
4. Probability $= \dfrac{1}{36}$.

**Final answer:** (d) $\frac{1}{36}$""",

    "gujcet-aa1061533714b62ce690": r"""### Concept
**Differential Equations → Integrating factor (linear in $x$).** Rewrite $(\tan^{-1}y - x)\,dy = (1+y^{2})\,dx$ as a linear equation in $x$: $\dfrac{dx}{dy} + P(y)\,x = Q(y)$.

### Solution
1. $(1+y^{2})\,dx = (\tan^{-1}y - x)\,dy \Rightarrow \dfrac{dx}{dy} + \dfrac{x}{1+y^{2}} = \dfrac{\tan^{-1}y}{1+y^{2}}$.
2. Linear in $x$ with $P(y) = \dfrac{1}{1+y^{2}}$.
3. $\mathrm{I.F.} = e^{\int \frac{1}{1+y^{2}}\,dy} = e^{\tan^{-1}y}$.

**Final answer:** (a) $e^{\tan^{-1} y}$

> **Key-note (School-Connect):** The stored key points to option (d) "$\tan^{-1}y$", but the integrating factor is $e^{\tan^{-1}y}$ (option a). (The same equation appears elsewhere with the correct key $e^{\tan^{-1}y}$.) This solution is written for the correct option (a); please correct the stored `correctOptionIndex` from 3 to 0.""",

    "gujcet-b2f9646ad48e5e8db0cc": r"""### Concept
**Probability → Addition rule for independent events.** For independent events $A$ and $B$, $P(A\cup B) = P(A) + P(B) - P(A)P(B)$.

### Solution
1. $A$ and $B$ are independent, so $P(A\cap B) = P(A)P(B)$.
2. $P(A\cup B) = P(A) + P(B) - P(A)P(B) = p + \dfrac{1}{2} - p\cdot\dfrac{1}{2} = \dfrac{3}{5}$.
3. So $\dfrac{p}{2} + \dfrac{1}{2} = \dfrac{3}{5} \Rightarrow \dfrac{p}{2} = \dfrac{3}{5} - \dfrac{1}{2} = \dfrac{6-5}{10} = \dfrac{1}{10}$.
4. Hence $p = \dfrac{1}{5}$.

**Final answer:** (b) $\frac{1}{5}$""",

    "gujcet-b6fd813e1238ad58cbaf": r"""### Concept
**Determinants → Area of a triangle.** Area of $\Delta PQR$ with vertices $(x_1,y_1),(x_2,y_2),(x_3,y_3)$ is $\dfrac{1}{2}\left|x_1(y_2-y_3)+x_2(y_3-y_1)+x_3(y_1-y_2)\right|$.

### Solution
1. Vertices $P(k,1), Q(2,4), R(1,1)$; area $= 3$.
2. Area $= \dfrac{1}{2}\left|k(4-1) + 2(1-1) + 1(1-4)\right| = \dfrac{1}{2}|3k - 3| = 3$.
3. So $|3k-3| = 6 \Rightarrow 3k-3 = \pm 6$.
4. $3k-3 = 6 \Rightarrow k = 3$; or $3k-3 = -6 \Rightarrow k = -1$. Hence $k = -1,\,3$.

**Final answer:** (c) -1, 3""",

    "gujcet-d9a4bec6faf5f24ea094": r"""### Concept
**Differential Equations → Integrating factor (linear in $x$).** Rewrite $(\tan^{-1}y - x)\,dy = (1+y^{2})\,dx$ as a linear equation in $x$: $\dfrac{dx}{dy} + P(y)\,x = Q(y)$.

### Solution
1. $(1+y^{2})\,dx = (\tan^{-1}y - x)\,dy \Rightarrow \dfrac{dx}{dy} + \dfrac{x}{1+y^{2}} = \dfrac{\tan^{-1}y}{1+y^{2}}$.
2. Linear in $x$ with $P(y) = \dfrac{1}{1+y^{2}}$.
3. $\mathrm{I.F.} = e^{\int \frac{1}{1+y^{2}}\,dy} = e^{\tan^{-1}y}$.

**Final answer:** (d) $e^{\tan^{-1}y}$""",

    "gujcet-67bd18cfbfcede70f0a9": r"""### Concept
**Differential Equations → Separable equation.** $\dfrac{dy}{dx} = e^{x-y} = e^{x}e^{-y}$ is separable.

### Solution
1. $\dfrac{dy}{dx} = e^{x-y} = e^{x}\cdot e^{-y}$. Separate: $e^{y}\,dy = e^{x}\,dx$.
2. Integrate: $\int e^{y}\,dy = \int e^{x}\,dx \Rightarrow e^{y} = e^{x} + C$.
3. Rearranging: $e^{x} - e^{y} = -C = c$ (arbitrary constant).

**Final answer:** (b) $e^x - e^y = c$""",

    "gujcet-754004b2130fb28e8438": r"""### Concept
**Probability → Conditional probability for independent events.** If $E$ and $F$ are independent, then $P(E'|F) = P(E')$ and $P(F'|E) = P(F')$.

### Solution
1. $E$ and $F$ are independent, so conditioning does not change the complementary probabilities: $P(E'|F) = P(E') = 1 - P(E)$ and $P(F'|E) = P(F') = 1 - P(F)$.
2. $P(E'|F) + P(F'|E) = \left(1 - \dfrac{3}{5}\right) + \left(1 - \dfrac{3}{10}\right) = \dfrac{2}{5} + \dfrac{7}{10}$.
3. $\dfrac{2}{5} + \dfrac{7}{10} = \dfrac{4}{10} + \dfrac{7}{10} = \dfrac{11}{10}$.

**Final answer:** (b) $\frac{11}{10}$""",

    "gujcet-76d7276cd21ef0596076": r"""### Concept
**Differential Equations → Degree (clearing a fractional power).** To find the degree, remove the fractional power on the highest-order derivative by raising both sides to the appropriate power, then read the power of that derivative.

### Solution
1. The equation is $\left(1 + \dfrac{dy}{dx}\right)^{2} = \left(\dfrac{d^{2}y}{dx^{2}}\right)^{1/3}$.
2. The highest-order derivative is $\dfrac{d^{2}y}{dx^{2}}$, so the order is $2$.
3. To remove the fractional power $1/3$, raise both sides to the $3$rd power: $\left(1 + \dfrac{dy}{dx}\right)^{6} = \dfrac{d^{2}y}{dx^{2}}$.
4. Now $\dfrac{d^{2}y}{dx^{2}}$ appears with power $1$, so the **degree** is $1$.

**Final answer:** (d) $1$

> **Key-note (School-Connect):** The stored key points to option (b) "$2$", but clearing the fractional power $1/3$ (raising to the $3$rd power) gives $\dfrac{d^{2}y}{dx^{2}}$ to the power $1$, so the degree is $1$, not $2$. This solution is written for the correct option (d); please correct the stored `correctOptionIndex` from 1 to 3.""",

    "gujcet-deba1697d4cbe13f85d7": r"""### Concept
**Differential Equations → Integrating factor of a linear equation.** For $\dfrac{dy}{dx} + P(x)\,y = Q(x)$, $\mathrm{I.F.} = e^{\int P(x)\,dx}$.

### Solution
1. The equation is $x\dfrac{dy}{dx} + 2y = x^{2}$ ($x\neq 0$). Divide by $x$: $\dfrac{dy}{dx} + \dfrac{2}{x}\,y = x$.
2. This is linear with $P(x) = \dfrac{2}{x}$.
3. $\mathrm{I.F.} = e^{\int \frac{2}{x}\,dx} = e^{2\ln x} = x^{2}$.

**Final answer:** (d) $x^2$""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"]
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
        e = (q.get("explanation") or "").strip()
        if not ((not e) or len(e) < THIN or bool(STUB.match(e))):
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
        with open(PATH, "w", encoding="utf8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print(f"applied={applied} skipped_already_detailed={skipped} missing_ids={missing}")
    if dry:
        print("(dry-run: file not written)")


if __name__ == "__main__":
    main()
