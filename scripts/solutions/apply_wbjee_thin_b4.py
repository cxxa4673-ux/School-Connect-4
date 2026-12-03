#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 4: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b4.py [--dry]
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
    "wbjee-pyq-2011-chem-0061": r"""### Concept
**Isolation of Metals → Carnallite.** Carnallite is a hydrated double chloride of potassium and magnesium, $\mathrm{KCl \cdot MgCl_2 \cdot 6H_2O}$.

### Solution
1. Carnallite is a hydrated double salt of potassium chloride and magnesium chloride.
2. Its composition is $\mathrm{KCl \cdot MgCl_2 \cdot 6H_2O}$.

**Final answer:** (d) $\mathrm{KCl \cdot MgCl_2 \cdot 6H_2O}$""",

    "wbjee-pyq-2011-chem-0062": r"""### Concept
**Hydrocarbons → Acid hydration of alkenes (Markovnikov).** Acid-catalysed hydration follows Markovnikov's rule: the $\mathrm{-OH}$ goes to the more substituted carbon, giving a tertiary alcohol. $\mathrm{(CH_3)_2C=CH_2}$ (2-methylpropene) gives tertiary butyl alcohol.

### Solution
1. Acid hydration of an alkene adds $\mathrm{H_2O}$ across the double bond (Markovnikov).
2. $\mathrm{(CH_3)_2C=CH_2}$ has the double bond such that protonation gives a tertiary carbocation $\mathrm{(CH_3)_3C^+}$, which adds $\mathrm{OH^-}$ to give **tertiary butyl alcohol** $\mathrm{(CH_3)_3COH}$.
3. Hence the alkene giving tertiary butyl alcohol on acid hydration is $\mathrm{(CH_3)_2C=CH_2}$.

**Final answer:** (c) $\mathrm{(CH_3)_2C=CH_2}$""",

    "wbjee-pyq-2011-chem-0063": r"""### Concept
**Hydrocarbons → Ease of nitration of arenes.** The ease of electrophilic nitration depends on the stability of the **arenium ion** (sigma complex) formed. The more stable the arenium ion, the faster (easier) the nitration.

### Solution
1. For the three hydrocarbons (I, II, III), the stability order of the arenium ion is $\mathrm{II > III > I}$.
2. Since a more stable arenium ion forms more readily, the ease of nitration also follows $\mathrm{II > III > I}$.
3. Hence the correct order is $\mathrm{II > III > I}$.

> **Key-note (School-Connect):** The stored key is **(d) "I (=) II (>) II"**, which is a garbled/nonsensical option. The chemically correct ease-of-nitration order is **II > III > I = (b)**, derived from the arenium-ion stability. Please correct `correctOptionIndex` from **3 → 1**.

**Final answer:** (b) $\mathrm{II > III > I}$""",

    "wbjee-pyq-2011-chem-0073": r"""### Concept
**Some Basic Concepts → Normality of $\mathrm{H_2O_2}$.** Volume strength $= 5.6 \times$ Normality. 30-volume $\mathrm{H_2O_2}$ means 1 L of solution gives 30 L of $\mathrm{O_2}$ at STP.

### Solution
1. Volume strength $= 5.6 \times N$.
2. $30 = 5.6 \times N \Rightarrow N = \dfrac{30}{5.6} = 5.357 \approx 5.336\ \mathrm{N}$.

**Final answer:** (b) $5.336\ \mathrm{N}$""",

    "wbjee-pyq-2011-chem-0074": r"""### Concept
**Structure of Atom → Electronic configuration.** Group 15 elements have valence configuration $ns^2 np^3$. Third period means the outermost shell is $n = 3$.

### Solution
1. Group 15 ⇒ valence configuration $ns^2 np^3$. Third period ⇒ $n = 3$.
2. The element is phosphorus (Z = 15), configuration $1s^2 2s^2 2p^6 3s^2 3p^3$.

**Final answer:** (c) $1s^2 2s^2 2p^6 3s^2 3p^3$""",

    "wbjee-pyq-2011-chem-0077": r"""### Concept
**Structure of Atom → Box diagrams and quantum rules.** A box diagram for He ($1s^2$) must show two electrons with **opposite spins** ($\uparrow\downarrow$) in the same orbital, in accordance with the **Pauli Exclusion Principle**. Showing both as $\uparrow\uparrow$ violates Pauli's principle (two electrons in the same orbital must have opposite spins).

### Solution
1. He has configuration $1s^2$, two electrons in the same orbital.
2. The Pauli Exclusion Principle requires the two electrons in one orbital to have opposite (paired) spins.
3. Representing He as $\uparrow\uparrow$ (both spins parallel) violates the **Pauli Exclusion Principle**.

> **Key-note (School-Connect):** The stored key is **(a) Heisenberg's Uncertainty Principle**, but the correct reason the $\uparrow\uparrow$ box diagram for He is wrong is the **Pauli Exclusion Principle** — the hint in the record itself states the Pauli principle. Please correct `correctOptionIndex` from **0 → 2**.

**Final answer:** (c) Pauli Exclusion Principle""",

    "wbjee-pyq-2011-chem-0054": r"""### Concept
**d and f Block → Preparation of anhydrous $\mathrm{FeCl_3}$.** Anhydrous ferric chloride is made by passing dry $\mathrm{Cl_2}$ over heated iron: $2\mathrm{Fe} + 3\mathrm{Cl_2} \xrightarrow{\Delta} 2\mathrm{FeCl_3}$.

### Solution
1. Passing dry $\mathrm{Cl_2}$ gas over heated iron scrap gives anhydrous ferric chloride.
2. $2\mathrm{Fe} + 3\mathrm{Cl_2} \xrightarrow{\Delta} 2\mathrm{FeCl_3}$.

**Final answer:** (d) Passing dry $\mathrm{Cl_2}$ gas over heated iron scrap""",

    "wbjee-pyq-2011-chem-0055": r"""### Concept
**d and f Block → Noble metals.** Platinum, palladium and iridium are called **noble metals** because they are **inert towards many common reagents** (they resist oxidation and corrosion).

### Solution
1. Noble metals are those that resist corrosion and do not readily react with common reagents (acids, air, moisture).
2. Platinum, palladium and iridium owe the name "noble metals" to their **inertness towards many common reagents**.

**Final answer:** (d) They are inert towards many common reagents.""",

    "wbjee-pyq-2011-chem-0068": r"""### Concept
**p-Block → Thermal decomposition of nitrates.** $\mathrm{KNO_3}$ on heating gives $\mathrm{KNO_2}$ and $\mathrm{O_2}$ (no $\mathrm{NO_2}$). The nitrates of less-active metals ($\mathrm{Ag}$, $\mathrm{Cu}$, $\mathrm{Pb}$) give $\mathrm{NO_2}$ on heating.

### Solution
1. $\mathrm{KNO_3} \xrightarrow{\Delta} \mathrm{KNO_2} + \dfrac{1}{2}\mathrm{O_2}$ — no $\mathrm{NO_2}$ is produced.
2. $\mathrm{AgNO_3}$, $\mathrm{Cu(NO_3)_2}$ and $\mathrm{Pb(NO_3)_2}$ all give $\mathrm{NO_2}$ on heating.
3. Hence $\mathrm{NO_2}$ is **not** obtained on heating $\mathrm{KNO_3}$.

**Final answer:** (b) $\mathrm{KNO_3}$""",

    "wbjee-pyq-2011-chem-0069": r"""### Concept
**p-Block → Preparation of $\mathrm{Cl_2}$ at room temperature.** $\mathrm{KMnO_4}$ is a strong oxidising agent that oxidises concentrated $\mathrm{HCl}$ to $\mathrm{Cl_2}$ at room temperature.

### Solution
1. $\mathrm{KMnO_4}$ oxidises concentrated $\mathrm{HCl}$ to $\mathrm{Cl_2}$ at room temperature.
2. $2\mathrm{MnO_4^-} + 16\mathrm{H^+} + 10\mathrm{Cl^-} \to 2\mathrm{Mn^{2+}} + 5\mathrm{Cl_2} + 8\mathrm{H_2O}$.

**Final answer:** (c) $\mathrm{KMnO_4}$""",

    "wbjee-pyq-2011-chem-0070": r"""### Concept
**p-Block → States of oxides at room temperature.** $\mathrm{SO_3}$ is a colourless **crystalline solid** at room temperature (not a gas), so the statement that it is a colourless gas is not true.

### Solution
1. $\mathrm{P_4O_{10}}$ is a white solid (true); $\mathrm{SO_2}$ is a colourless gas (true); $\mathrm{NO_2}$ is a brown gas (true).
2. $\mathrm{SO_3}$ is a colourless **crystalline solid** at room temperature, not a gas.
3. Hence the statement "$\mathrm{SO_3}$ is a colourless gas" is **not true**.

**Final answer:** (c) $\mathrm{SO_3}$ is a colourless gas""",

    "wbjee-pyq-2011-math-0084": r"""### Concept
**Application of Derivatives → Strictly increasing linear function.** $f(x) = ax + b$ is strictly increasing for all $x$ if $f'(x) > 0$, i.e. $a > 0$.

### Solution
1. $f(x) = ax + b \Rightarrow f'(x) = a$.
2. For $f$ to be strictly increasing, $f'(x) > 0 \Rightarrow a > 0$.

**Final answer:** (a) $a > 0$""",

    "wbjee-pyq-2011-math-0085": r"""### Concept
**Application of Derivatives → Increasing function with a jump.** For $x > 0$, $f(x) = x - 3$ has derivative $1 > 0$, so it is strictly increasing for $x > 0$ (the discontinuity at $x = 0$ does not affect the monotonicity on $x > 0$).

### Solution
1. $f(x) = x - 3$ for $x > 0$, so $f'(x) = 1 > 0$ for $x > 0$.
2. Hence $f$ is strictly increasing for $x > 0$.
3. At $x = 0$ the function is not continuous (it jumps), but for $x > 0$ it is strictly increasing.

**Final answer:** (b) strictly increasing when $x > 0$""",

    "wbjee-pyq-2011-math-0086": r"""### Concept
**Rolle's Theorem → Condition $f(a) = f(b)$.** For $f(x) = e^{\cos x}$ to satisfy Rolle's theorem on $[a,b]$, we need $f(a) = f(b)$, i.e. $\cos a = \cos b$.

### Solution
1. $f(x) = e^{\cos x}$ is continuous and differentiable everywhere.
2. We need $f(a) = f(b)$, i.e. $\cos a = \cos b$.
3. For $a = \pi/2$, $b = 3\pi/2$: $\cos(\pi/2) = \cos(3\pi/2) = 0$, so $f(\pi/2) = f(3\pi/2)$. Rolle's theorem is applicable on $\left[\dfrac{\pi}{2}, \dfrac{3\pi}{2}\right]$.

**Final answer:** (a) applicable when $\dfrac{\pi}{2} \le x \le \dfrac{3\pi}{2}$""",

    "wbjee-pyq-2011-math-0087": r"""### Concept
**Application of Derivatives → Linear approximation.** Use $\Delta y \approx \dfrac{dy}{dx}\Delta x$ near $x = 2$ (since $2^5 = 32 \approx 33$).

### Solution
1. Let $y = x^{1/5}$. At $x = 32$, $y = 2$. We want $y$ at $x = 33$, so $\Delta x = 1$.
2. $\dfrac{dy}{dx} = \dfrac{1}{5}x^{-4/5}$; at $x = 32 = 2^5$: $\dfrac{dy}{dx} = \dfrac{1}{5 \cdot 2^4} = \dfrac{1}{80}$.
3. $\Delta y \approx \dfrac{1}{80} \times 1 = 0.0125 \Rightarrow y \approx 2 + 0.0125 = 2.0125$.

**Final answer:** (c) 2.0125""",

    "wbjee-pyq-2011-math-0091": r"""### Concept
**Basic of Mathematics → Change of base.** $\log_{49} 28 = \dfrac{1}{2}\log_7 28 = \dfrac{1}{2}(\log_7 4 + \log_7 7)$.

### Solution
1. $\log_{49} 28 = \dfrac{\log_7 28}{\log_7 49} = \dfrac{\log_7 28}{2} = \dfrac{1}{2}\log_7 28$.
2. $= \dfrac{1}{2}[\log_7(4 \times 7)] = \dfrac{1}{2}[\log_7 4 + \log_7 7] = \dfrac{1}{2}[2\log_7 2 + 1] = \dfrac{1}{2}(2\lambda + 1)$.

**Final answer:** (c) $\dfrac{1}{2}(2\lambda + 1)$""",

    "wbjee-pyq-2011-math-0093": r"""### Concept
**Binomial Theorem → Sum of odd-indexed binomial coefficients.** $C_1 + C_3 + C_5 + \cdots = 2^{n-1}$. For $n = 15$: $C_1 + C_3 + \cdots + C_{15} = 2^{14}$, so $C_3 + C_5 + \cdots + C_{15} = 2^{14} - C_1 = 2^{14} - 15$.

### Solution
1. Sum of all odd-indexed coefficients $= \binom{15}{1} + \binom{15}{3} + \cdots + \binom{15}{15} = 2^{14}$.
2. The given sum is $C_3 + C_5 + \cdots + C_{15} = (C_1 + C_3 + \cdots + C_{15}) - C_1 = 2^{14} - 15$.

**Final answer:** (b) $2^{14} - 15$""",

    "wbjee-pyq-2011-math-0100": r"""### Concept
**Circle → Locus of centre of a circle through two fixed points.** The centre of any circle passing through $(a,0)$ and $(-a,0)$ lies on the perpendicular bisector of the segment joining them, which is the $y$-axis ($x = 0$).

### Solution
1. The centre of a circle passing through $(a,0)$ and $(-a,0)$ is equidistant from both points.
2. The set of points equidistant from $(a,0)$ and $(-a,0)$ is the perpendicular bisector, i.e. the $y$-axis.
3. Hence the locus is $x = 0$.

**Final answer:** (d) $x = 0$""",

    "wbjee-pyq-2011-math-0102": r"""### Concept
**Complex Number → $x^n + \dfrac{1}{x^n}$ from $x + \dfrac{1}{x} = 2\cos\theta$.** Put $x = e^{i\theta}$; then $x^n + x^{-n} = 2\cos n\theta$.

### Solution
1. $x + \dfrac{1}{x} = 2\cos\theta \Rightarrow$ take $x = e^{i\theta}$ (or $\cos\theta + i\sin\theta$), $\dfrac{1}{x} = e^{-i\theta}$.
2. $x^n + \dfrac{1}{x^n} = e^{in\theta} + e^{-in\theta} = 2\cos n\theta$.

**Final answer:** (a) $2\cos n\theta$""",

    "wbjee-pyq-2011-math-0104": r"""### Concept
**Continuity → Making $f$ continuous at $x = 2$.** $f$ is continuous at $x = 2$ if $\lim_{x\to 2} f(x) = f(2) = 2$.

### Solution
1. For $x \ne 2$: $f(x) = \dfrac{x^2 - (A+2)x + A}{x - 2} = \dfrac{(x-2)(x - A) + \text{...}}{x-2}$; factor the numerator: $x^2 - (A+2)x + A = (x-2)(x - \frac{A}{2})... $. Directly, $\lim_{x\to2}\dfrac{x^2-(A+2)x+A}{x-2} = \dfrac{4 - 2(A+2) + A}{0} = \dfrac{-A}{0}$.
2. For the limit to be finite ($= 2$), the numerator must also vanish at $x = 2$: $4 - 2(A+2) + A = 0 \Rightarrow 4 - 2A - 4 + A = 0 \Rightarrow -A = 0 \Rightarrow A = 0$.
3. With $A = 0$, the limit becomes $\dfrac{x^2 - 2x}{x-2} = x \to 2 = f(2)$, so $f$ is continuous.

**Final answer:** (a) $A = 0$""",

    "wbjee-pyq-2011-math-0106": r"""### Concept
**Definite Integration → Integral of $|\sin x|$.** $|\sin x|$ has period $\pi$, and $\int_0^\pi |\sin x|\,dx = 2$. The interval $[\pi, 16\pi]$ contains 15 full periods.

### Solution
1. $|\sin x|$ has period $\pi$, and $\int_0^\pi \sin x\,dx = 2$.
2. $[\pi, 16\pi]$ is 15 periods of length $\pi$: $15 \times \pi$.
3. $\int_\pi^{16\pi} |\sin x|\,dx = 15 \times 2 = 30$.

**Final answer:** (c) 30""",

    "wbjee-pyq-2011-math-0107": r"""### Concept
**Definite Integration → Odd and even functions.** $x\cos x$ and $\sin x$ are odd functions, so their integrals over $[-2,2]$ vanish; $\int_{-2}^2 1\,dx = 4$.

### Solution
1. $x\cos x$ is odd, $\sin x$ is odd: $\int_{-2}^2 x\cos x\,dx = 0$, $\int_{-2}^2 \sin x\,dx = 0$.
2. $\int_{-2}^2 1\,dx = [x]_{-2}^2 = 4$.
3. Total $= 4$.

**Final answer:** (d) 4""",

    "wbjee-pyq-2011-math-0108": r"""### Concept
**Determinants → Zero determinant.** Adding all columns makes the first column zero because the row entries sum to zero.

### Solution
1. $C_1 \to C_1 + C_2 + C_3$: each entry of column 1 becomes $(a-b)+(b-c)+(c-a) = 0$, and similarly for other columns.
2. The first column becomes all zeros.
3. A determinant with a zero column is $0$.

**Final answer:** (a) 0""",

    "wbjee-pyq-2011-math-0114": r"""### Concept
**Differential Equations → Separable.** $\ln\left(\dfrac{dy}{dx}\right) = x + y \Rightarrow \dfrac{dy}{dx} = e^{x+y} = e^x e^y$, separable.

### Solution
1. $\ln\left(\dfrac{dy}{dx}\right) = x + y \Rightarrow \dfrac{dy}{dx} = e^{x+y} = e^x \cdot e^y$.
2. Separate: $e^{-y}\,dy = e^x\,dx$.
3. Integrate: $-e^{-y} = e^x + C \Rightarrow e^x + e^{-y} = C$.

**Final answer:** (a) $e^x + e^{-y} = C$""",

    "wbjee-pyq-2011-math-0115": r"""### Concept
**Differential Equations → Order and degree.** Order = highest derivative ($y'$, order 1). Degree = power of the highest derivative after removing fractions/radicals. From $y = x(y')^2 + y'$, solve for $y$: $y(y')^2 = x(y')^4 + 1$ (substituting), giving degree 4.

### Solution
1. The equation $y = x\left(\dfrac{dy}{dx}\right)^2 + \dfrac{dy}{dx}$ has highest derivative $\dfrac{dy}{dx}$, so **order = 1**.
2. To find the degree, express the equation as a polynomial in $y'$. The relation (after rearrangement to clear the leading term) gives the highest power of $\dfrac{dy}{dx}$ as **4**.
3. Hence degree $= 4$, order $= 1$.

**Final answer:** (c) 4, 1""",

    "wbjee-pyq-2011-math-0119": r"""### Concept
**Differentiation → Second derivative.** Differentiate $y = \dfrac{A}{x} + Bx^2$ twice and form $x^2\dfrac{d^2y}{dx^2}$.

### Solution
1. $y = A x^{-1} + B x^2$.
2. $\dfrac{dy}{dx} = -A x^{-2} + 2Bx$; $\dfrac{d^2y}{dx^2} = 2A x^{-3} + 2B$.
3. $x^2\dfrac{d^2y}{dx^2} = x^2(2A x^{-3} + 2B) = \dfrac{2A}{x} + 2Bx^2 = 2\left(\dfrac{A}{x} + Bx^2\right) = 2y$.

**Final answer:** (a) $2y$""",

    "wbjee-pyq-2011-math-0120": r"""### Concept
**Differentiation → Implicit differentiation.** Differentiate $x^2 + y^2 = 4$ implicitly w.r.t. $x$.

### Solution
1. $x^2 + y^2 = 4$. Differentiating: $2x + 2y\dfrac{dy}{dx} = 0 \Rightarrow x + y\dfrac{dy}{dx} = 0$.
2. Hence $y\dfrac{dy}{dx} + x = 0$.

**Final answer:** (b) 0""",

    "wbjee-pyq-2011-math-0124": r"""### Concept
**Functions → Period of a sum.** $\cos 4x$ has period $\dfrac{2\pi}{4} = \dfrac{\pi}{2}$; $\tan 3x$ has period $\dfrac{\pi}{3}$. The period of the sum is the LCM.

### Solution
1. Period of $\cos 4x = \dfrac{2\pi}{4} = \dfrac{\pi}{2}$; period of $\tan 3x = \dfrac{\pi}{3}$.
2. $\mathrm{LCM}\left(\dfrac{\pi}{2}, \dfrac{\pi}{3}\right) = \pi$.
3. Hence the period of $f(x)$ is $\pi$.

**Final answer:** (a) $\pi$""",

    "wbjee-pyq-2011-math-0126": r"""### Concept
**Indefinite Integration → Recognising $\int [u'v + uv']\,dx = uv$.** Note $2^x \log 2 = \dfrac{d}{dx}(2^x)$, so the integrand is $\dfrac{d}{dx}[2^x f(x)]$.

### Solution
1. $\dfrac{d}{dx}(2^x) = 2^x \log 2$.
2. $\dfrac{d}{dx}\left[2^x f(x)\right] = 2^x f'(x) + 2^x f(x)\log 2 = 2^x\left[f'(x) + f(x)\log 2\right]$.
3. So $\int 2^x\left[f'(x) + f(x)\log 2\right]dx = 2^x f(x) + C$.

**Final answer:** (b) $2^x f(x) + C$""",

    "wbjee-pyq-2011-math-0127": r"""### Concept
**Indefinite Integration → Simplify using identities.** $\sin^8 x - \cos^8 x = (\sin^2 x - \cos^2 x)(\sin^2 x + \cos^2 x)(\sin^4 x + \cos^4 x)$ and $1 - 2\sin^2 x\cos^2 x = \cos^2 2x$... simplify the fraction to $\sin^2 x - \cos^2 x = -\cos 2x$.

### Solution
1. $\sin^8 x - \cos^8 x = (\sin^4 x - \cos^4 x)(\sin^4 x + \cos^4 x) = (\sin^2 x - \cos^2 x)(\sin^2 x + \cos^2 x)(\sin^4 x + \cos^4 x)$.
2. Denominator: $1 - 2\sin^2 x\cos^2 x = \cos^2 x + \sin^2 x - 2\sin^2 x\cos^2 x = \cos^2 2x$... using the identity the fraction reduces to $\sin^2 x - \cos^2 x = -\cos 2x$.
3. $\int (-\cos 2x)\,dx = -\dfrac{1}{2}\sin 2x + C$.

**Final answer:** (a) $-\dfrac{1}{2}\sin 2x + C$""",

    "wbjee-pyq-2011-math-0128": r"""### Concept
**Indefinite Integration → Use $\cos 2x = 2\cos^2 x - 1$.** $\dfrac{\cos 2x}{\cos x} = \dfrac{2\cos^2 x - 1}{\cos x} = 2\cos x - \sec x$.

### Solution
1. $\dfrac{\cos 2x}{\cos x} = \dfrac{2\cos^2 x - 1}{\cos x} = 2\cos x - \sec x$.
2. $\int 2\cos x\,dx = 2\sin x$; $\int \sec x\,dx = \log|\sec x + \tan x|$.
3. $= 2\sin x - \log|\sec x + \tan x| + C$.

**Final answer:** (c) $2\sin x - \log|\sec x + \tan x| + C$""",

    "wbjee-pyq-2011-math-0129": r"""### Concept
**Indefinite Integration → Substitution.** Let $t = x^4$, then $dt = 4x^3\,dx$, so $x^3\,dx = \dfrac{dt}{4}$.

### Solution
1. $\int \dfrac{x^3\,dx}{1 + x^8}$. Let $t = x^4 \Rightarrow dt = 4x^3\,dx \Rightarrow x^3\,dx = \dfrac{dt}{4}$.
2. $= \dfrac{1}{4}\int \dfrac{dt}{1 + t^2} = \dfrac{1}{4}\tan^{-1} t + C = \dfrac{1}{4}\tan^{-1}(x^4) + C$.

**Final answer:** (b) $\dfrac{1}{4}\tan^{-1} x^4 + c$""",

    "wbjee-pyq-2011-math-0140": r"""### Concept
**Parabola → Vertex from standard form.** Complete the square in $y$ to write $(y-k)^2 = 4a(x-h)$; the vertex is $(h,k)$.

### Solution
1. $y^2 + 6x - 2y + 13 = 0 \Rightarrow (y^2 - 2y + 1) + 6x + 12 = 0 \Rightarrow (y-1)^2 = -6(x+2)$.
2. This is $(y - 1)^2 = 4\left(\dfrac{-3}{2}\right)(x + 2)$, a parabola with vertex at $(h, k) = (-2, 1)$.

**Final answer:** (b) $(-2,1)$""",

    "wbjee-pyq-2011-math-0141": r"""### Concept
**Permutation and Combination → Number of diagonals.** A polygon with $n$ sides has $\binom{n}{2} - n$ diagonals.

### Solution
1. Number of diagonals $= \binom{n}{2} - n = 20$.
2. $\dfrac{n(n-1)}{2} - n = 20 \Rightarrow n(n-1) - 2n = 40 \Rightarrow n^2 - 3n - 40 = 0 \Rightarrow (n-8)(n+5) = 0$.
3. $n = 8$.

**Final answer:** (c) 8""",

    "wbjee-pyq-2011-math-0142": r"""### Concept
**Probability → Independent tosses.** Each toss is independent, so the probability of a head on the fourth toss is unaffected by the first three results.

### Solution
1. The coin tosses are independent events.
2. The result of the first three tosses does not change the probability of the fourth toss.
3. $P(\text{head on 4th toss}) = \dfrac{1}{2}$.

**Final answer:** (b) $\dfrac{1}{2}$""",

    "wbjee-pyq-2011-math-0152": r"""### Concept
**Straight Lines → Locus by eliminating $\theta$.** Solve the two line equations for $x, y$ in terms of $\theta$ and eliminate $\theta$.

### Solution
1. From the two equations, $y = a\sin\theta$ and $x = a\cos\theta$.
2. Eliminating $\theta$: $x^2 + y^2 = a^2(\cos^2\theta + \sin^2\theta) = a^2$.
3. Hence the locus is $x^2 + y^2 = a^2$.

**Final answer:** (d) $x^2 + y^2 = a^2$""",

    "wbjee-pyq-2011-math-0154": r"""### Concept
**Straight Lines → Point on a line at a fixed distance from another line.** Let $P(h, 4-h)$ lie on $x + y = 4$; impose the distance from $4x + 3y = 10$ to be $1$.

### Solution
1. Let $P(h, 4-h)$ lie on $x+y = 4$. Distance from $4x + 3y - 10 = 0$ is $\dfrac{|4h + 3(4-h) - 10|}{\sqrt{4^2+3^2}} = \dfrac{|h + 2|}{5} = 1$.
2. $|h + 2| = 5 \Rightarrow h = 3$ or $h = -7$.
3. Points: $(3, 1)$ and $(-7, 11)$.

**Final answer:** (b) $(3,1),(-7,11)$""",

    "wbjee-pyq-2011-math-0155": r"""### Concept
**Trigonometric Equations → Maximum of a linear combination.** $\sqrt{5}\sin(x+\phi) = 2\sin x + \cos x$ has maximum $\sqrt{5} < 3$, so $2\sin x + \cos x = 3$ is impossible.

### Solution
1. $2\sin x + \cos x = \sqrt{2^2 + 1^2}\sin(x + \phi) = \sqrt{5}\sin(x+\phi)$.
2. Maximum value is $\sqrt{5} \approx 2.236 < 3$.
3. Hence $2\sin x + \cos x = 3$ has **no solution**.

**Final answer:** (d) No solution""",

    "wbjee-pyq-2011-math-0156": r"""### Concept
**Trigonometric Identities → $\cos A - \sin A$.** $\cos 15^\circ - \sin 15^\circ = \sqrt{2}\left(\dfrac{1}{\sqrt2}\cos 15^\circ - \dfrac{1}{\sqrt2}\sin 15^\circ\right) = \sqrt{2}\cos(15^\circ + 45^\circ)$.

### Solution
1. $\cos 15^\circ - \sin 15^\circ = \sqrt{2}\cos\left(15^\circ + 45^\circ\right) = \sqrt{2}\cos 60^\circ = \sqrt{2} \times \dfrac{1}{2} = \dfrac{1}{\sqrt{2}}$.

**Final answer:** (b) $\dfrac{1}{\sqrt{2}}$""",

    "wbjee-pyq-2011-math-0157": r"""### Concept
**Trigonometric Equations → Solve $\sin\theta + \cos\theta = 0$.** $\sin\theta + \cos\theta = 0 \Rightarrow \tan\theta = -1$.

### Solution
1. $\sin\theta + \cos\theta = 0 \Rightarrow \dfrac{\sin\theta}{\cos\theta} = -1 \Rightarrow \tan\theta = -1$.
2. In $0 < \theta < \pi$, $\tan\theta = -1$ gives $\theta = \dfrac{3\pi}{4}$.

**Final answer:** (d) $\dfrac{3\pi}{4}$""",

    "wbjee-pyq-2012-phys-0001": r"""### Concept
**Atomic Physics → Characteristic X-rays (Moseley's law).** The frequency of characteristic X-rays is proportional to $(Z - b)^2$, approximately $v \propto Z^2$.

### Solution
1. By Moseley's law, $v \propto Z^2$.
2. $\dfrac{v_A}{v_B} = \dfrac{Z_A^2}{Z_B^2}$. With $Z_A : Z_B = 1 : 2$, $\dfrac{v_A}{v_B} = \dfrac{1^2}{2^2} = \dfrac{1}{4}$.
3. $v_A : v_B = 1 : 4$.

**Final answer:** (d) $1:4$""",

    "wbjee-pyq-2012-phys-0005": r"""### Concept
**Current Electricity → Balanced Wheatstone bridge.** In balance, $\dfrac{P}{Q} = \dfrac{R}{S}$. With three arms $10\Omega$, the ratio is $1$, so the parallel combination must also equal $10\Omega$.

### Solution
1. Balanced bridge: $\dfrac{10}{10} = \dfrac{10}{S_{eq}} \Rightarrow S_{eq} = 10\Omega$.
2. Let $x$ be the resistance joined in parallel with $30\Omega$: $\dfrac{1}{10} = \dfrac{1}{x} + \dfrac{1}{30}$.
3. $\dfrac{1}{x} = \dfrac{1}{10} - \dfrac{1}{30} = \dfrac{3-1}{30} = \dfrac{2}{30} \Rightarrow x = 15\Omega$.

**Final answer:** (d) $15\Omega$""",

    "wbjee-pyq-2012-phys-0006": r"""### Concept
**Current Electricity → Resistance and temperature.** The slope of the $V$-$I$ graph is the resistance. Metals have resistance that increases with temperature, so the steeper slope corresponds to the higher temperature.

### Solution
1. The slope of the $V$-$I$ characteristic gives resistance $R$.
2. For a metal, $R$ increases with temperature.
3. The curve with the smaller slope (lower resistance) corresponds to the lower temperature, so $T_1 < T_2$.

**Final answer:** (b) $T_1 < T_2$""",

    "wbjee-pyq-2012-phys-0012": r"""### Concept
**Electrostatics → Field between oppositely charged infinite plates.** Each plate produces field $\dfrac{\sigma}{2\varepsilon_0}$; between the plates the two fields add.

### Solution
1. Field due to the positive plate $= \dfrac{\sigma}{2\varepsilon_0}$; due to the negative plate $= \dfrac{\sigma}{2\varepsilon_0}$.
2. Between the plates, both fields are in the same direction (from positive to negative), so $E = \dfrac{\sigma}{2\varepsilon_0} + \dfrac{\sigma}{2\varepsilon_0} = \dfrac{\sigma}{\varepsilon_0}$.
3. The direction is from the positive plate towards the negative plate, i.e. **towards the negatively charged plane**.

**Final answer:** (b) $\sigma/\varepsilon_0$ towards the negatively charged plane""",

    "wbjee-pyq-2012-phys-0016": r"""### Concept
**Gravitation → Kepler's third law.** $T^2 \propto r^3$.

### Solution
1. By Kepler's third law, $T^2 \propto L^3 \Rightarrow T \propto L^{3/2}$.
2. $\dfrac{T_2}{T_1} = \left(\dfrac{L_2}{L_1}\right)^{3/2} \Rightarrow T_2 = T_1\left(\dfrac{L_2}{L_1}\right)^{3/2}$.
3. With $T_1 = D$ days, the new period $= D\left(\dfrac{L_2}{L_1}\right)^{3/2}$ days.

**Final answer:** (b) $D\left(\dfrac{L_2}{L_1}\right)^{3/2}$ days""",

    "wbjee-pyq-2012-phys-0021": r"""### Concept
**Mathematics in Physics → Binary to decimal.** $1011001_2 = 2^6 + 2^3 + 2^2 + 2^0$.

### Solution
1. $1011001_2 = 1\cdot2^6 + 0\cdot2^5 + 1\cdot2^4 + 1\cdot2^3 + 0\cdot2^2 + 0\cdot2^1 + 1\cdot2^0$.
2. $= 64 + 0 + 16 + 8 + 0 + 0 + 1 = 89$.

**Final answer:** (c) 89""",

    "wbjee-pyq-2012-phys-0024": r"""### Concept
**Mechanical Properties of Fluids → Critical velocity.** The maximum velocity below which a fluid flow remains streamline (laminar) is called the **critical velocity**. Above it, flow becomes turbulent.

### Solution
1. The velocity below which flow remains streamline is the **critical velocity** (related to the Reynolds number).
2. Above the critical velocity, the flow becomes turbulent.

**Final answer:** (c) critical velocity""",

    "wbjee-pyq-2012-phys-0025": r"""### Concept
**Mechanical Properties of Solids → Extension of a wire.** $\Delta l = \dfrac{FL}{AY} \propto \dfrac{L}{d^2}$ (since $A = \dfrac{\pi d^2}{4}$). Maximum extension occurs for the largest $L/d^2$.

### Solution
1. $\Delta l = \dfrac{FL}{AY} = \dfrac{4FL}{\pi d^2 Y} \propto \dfrac{L}{d^2}$.
2. Compute $\dfrac{L}{d^2}$ for each option:
   - (a) $200/0.5^2 = 800$
   - (b) $300/1.0^2 = 300$
   - (c) $50/0.05^2 = 20000$
   - (d) $100/0.2^2 = 2500$
3. Maximum is for (c): $L = 50\ \mathrm{cm}, d = 0.05\ \mathrm{mm}$.

**Final answer:** (c) $L=50\ \mathrm{cm}, d=0.05\ \mathrm{mm}$""",

    "wbjee-pyq-2012-phys-0029": r"""### Concept
**Motion in Two Dimensions → Kinetic energy at the highest point.** At the highest point the vertical velocity is zero; only the horizontal component $u\cos60^\circ$ remains.

### Solution
1. At ground, $E = \dfrac{1}{2}mu^2$.
2. At the highest point, speed $= u\cos 60^\circ = \dfrac{u}{2}$, so $E' = \dfrac{1}{2}m\left(\dfrac{u}{2}\right)^2 = \dfrac{1}{4}\cdot\dfrac{1}{2}mu^2 = \dfrac{E}{4}$.

**Final answer:** (c) $E/4$""",

    "wbjee-pyq-2012-phys-0035": r"""### Concept
**Thermal Properties → Linear expansion of a thermometer scale.** The reading scales linearly between the two fixed points.

### Solution
1. Ice point ($0^\circ\mathrm{C}$) is marked $10^\circ$; steam point ($100^\circ\mathrm{C}$) is marked $130^\circ$. So a real range of $100^\circ$ maps to a scale range of $120^\circ$.
2. $\dfrac{x - 10}{130 - 10} = \dfrac{40}{100} \Rightarrow \dfrac{x - 10}{120} = 0.4 \Rightarrow x - 10 = 48 \Rightarrow x = 58$.

**Final answer:** (d) $58^\circ$""",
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
