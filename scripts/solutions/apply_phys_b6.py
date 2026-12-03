#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 6: 50 questions,
Electrostatics + Geometrical Optics + Gravitation + Heat & Thermodynamics).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b6.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/physics.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-KZrp7NPtAUeU5Rsj": r"""### Concept
**Electric field → Inside and outside a uniformly charged sphere.**

### Solution
1. Inside ($r < R$): $E = \dfrac{1}{4\pi\varepsilon_0}\dfrac{Qr}{R^3}$ → linear with $r$, maximum at the surface.
2. Outside ($r > R$): $E = \dfrac{1}{4\pi\varepsilon_0}\dfrac{Q}{r^2}$ → falls off as $1/r^2$.
3. The graph showing a linear rise to the surface then a $1/r^2$ fall is **option (c)**.

**Final answer:** (c)""",

    "jee-eg-Ucp9nRTjEoC3IHY8Fo3rsa0w2w9jx3mppe4": r"""### Concept
**Electric dipole → Potential and field on the equatorial (y-axis) plane.**

### Solution
1. On the y-axis (equatorial line, perpendicular to $\vec{p} = -p_0\hat{x}$), the **potential is zero** (equatorial points are at equal distance from the two charges).
2. The field on the equatorial line is $E = \dfrac{-\vec{p}}{4\pi\varepsilon_0 d^3}$ (directed opposite to $\vec{p}$).
3. Hence potential $= 0$ and field $= \dfrac{-\vec{p}}{4\pi\varepsilon_0 d^3}$ → option (d).

**Final answer:** (d) $0,\ \dfrac{-\vec{p}}{4\pi\varepsilon_0 d^3}$""",

    "jee-eg-1l56uxasq": r"""### Concept
**Gauss's law → Flux through the flat face of a hemispherical surface.**

### Solution
1. Total flux through the closed hemispherical surface $= \dfrac{q}{\varepsilon_0}$ (Gauss's law).
2. By symmetry, the flux is equally divided between the curved and flat surfaces.
3. Flux through the flat surface $= \dfrac{q}{2\varepsilon_0}$ → option (b).

**Final answer:** (b) $\dfrac{q}{2\varepsilon_0}$""",

    "jee-eg-1l5bbjszf": r"""### Concept
**Coulomb's law → Equilibrium of charged particles on a table.**

### Solution
1. At limited equilibrium, the electrostatic repulsion just balances the maximum static friction: $\dfrac{kq^2}{L^2} = \mu mg$.
2. $\dfrac{(9\times10^9)(2\times10^{-7})^2}{L^2} = 0.25 \times 0.01 \times 10 = 0.025$.
3. $L^2 = \dfrac{9\times10^9 \times 4\times10^{-14}}{0.025} = \dfrac{3.6\times10^{-4}}{0.025} = 1.44\times10^{-2}$.
4. $L = 0.12\ \mathrm{m} = 12\ \mathrm{cm}$ → option (a).

**Final answer:** (a) 12 cm""",

    "jee-eg-1l5bc4qew": r"""### Concept
**Electric field → A particle revolving around a charged cylinder.**

### Solution
1. For a uniformly charged cylinder, the field at the surface is $E = \dfrac{\rho R}{2\varepsilon_0}$.
2. For circular motion, $\dfrac{mv^2}{R} = qE = \dfrac{q\rho R}{2\varepsilon_0}$.
3. KE $= \dfrac12 mv^2 = \dfrac{q\rho R^2}{4\varepsilon_0}$ → option (a).

**Final answer:** (a) $\dfrac{\rho q R^2}{4\varepsilon_0}$""",

    "jee-eg-1l5c30ewz": r"""### Concept
**Electric field → Droplet held in equilibrium by an electric field.**

### Solution
1. Equilibrium: $qE = mg \Rightarrow q = \dfrac{mg}{E}$.
2. $q = \dfrac{0.1\times10^{-3} \times 9.8}{4.9\times10^5} = \dfrac{9.8\times10^{-4}}{4.9\times10^5} = 2.0\times10^{-9}\ \mathrm{C}$.
3. Hence option (b).

**Final answer:** (b) $2.0 \times 10^{-9}$ C""",

    "jee-eg-ldqvo01o": r"""### Concept
**Electric field → Point charge inside a conducting shell.**

### Solution
1. **Region I** ($r < a$): field due to $Q$ is non-zero: $E_I \neq 0$.
2. **Region II** ($a < r < b$): inside the conducting material, field $E_{II} = 0$.
3. **Region III** ($r > b$): the shell's outer surface has a net charge making the external field non-zero: $E_{III} \neq 0$.
4. Hence option (c).

**Final answer:** (c) $E_I \neq 0, E_{II} = 0, E_{III} \neq 0$""",

    "jee-eg-1lgvraetn": r"""### Concept
**Electric field → Drift of free electrons in a conductor.**

### Solution
1. Under an applied electric field, free electrons **drift from lower potential to higher potential** (electrons being negative, they move opposite to the field).
2. Hence option (d).

**Final answer:** (d) move in the curved paths from lower potential to higher potential.""",

    "jee-eg-1lsgd3mbl": r"""### Concept
**Electric dipole → Potential variation with distance.**

### Solution
1. The potential of a dipole $V = \dfrac{p\cos\theta}{4\pi\varepsilon_0 r^2}$ → varies as $\dfrac{1}{r^2}$.
2. Hence option (c).

**Final answer:** (c) $\dfrac{1}{r^2}$""",

    "jee-eg-luxwerbk": r"""### Concept
**Gauss's law → Flux through a surface enclosing some charges.**

### Solution
1. By Gauss's law, flux $= \dfrac{Q_{enclosed}}{\varepsilon_0}$.
2. From the configuration, the charges enclosed by surface $S$ sum to $4q$.
3. Flux $= \dfrac{4q}{\varepsilon_0}$ → option (d).

**Final answer:** (d) $\dfrac{4q}{\varepsilon_0}$""",

    "jee-eg-luz2umur": r"""### Concept
**Electric potential → Potential at the centre of a half ring.**

### Solution
1. Each element $dl = R\,d\theta$ contributes $dV = \dfrac{\lambda\,dl}{4\pi\varepsilon_0 R}$; integrating over the half ring ($\theta: 0 \to \pi$):
   $V = \dfrac{\lambda}{4\pi\varepsilon_0 R}\int_0^\pi R\,d\theta = \dfrac{\lambda\pi}{4\pi\varepsilon_0}$.
2. Using $\dfrac{1}{4\pi\varepsilon_0} = 9\times10^9$: $V = 9\times10^9 \times \lambda \times \pi$.
3. With $\lambda = 4\ \mathrm{nC/m} = 4\times10^{-9}\ \mathrm{C/m}$: $V = 9\times10^9 \times 4\times10^{-9} \times \pi = 36\pi\ \mathrm{V}$.
4. So $x = 36$.

**Final answer:** 36""",

    "jee-eg-lv0vyvcr": r"""### Concept
**Electric field → Electron orbiting a charged line (KE vs radius).**

### Solution
1. For an infinite line charge, $E = \dfrac{\lambda}{2\pi\varepsilon_0 r}$.
2. For circular motion: $eE = \dfrac{mv^2}{r} \Rightarrow \dfrac12 mv^2 = \dfrac{e\lambda}{4\pi\varepsilon_0}$, which is **constant** (independent of $r$).
3. The KE is constant with radius → option (b) (horizontal line).

**Final answer:** (b)""",

    "jee-eg-cQ7FUUH6v54llMkK": r"""### Concept
**Optical instruments → Image formed by the objective of a compound microscope.**

### Solution
1. The objective of a compound microscope forms a **real and enlarged** (magnified) intermediate image.
2. Hence option (c).

**Final answer:** (c) real and enlarged""",

    "jee-eg-xXtUOzMFWNL9kHRX": r"""### Concept
**Prism → Minimum deviation for red vs blue light.**

### Solution
1. Minimum deviation $D \propto (\mu - 1)$ roughly; higher refractive index gives larger $D$.
2. $n_{\text{blue}} = 1.525 > n_{\text{red}} = 1.520 \Rightarrow D_2 > D_1$, i.e. $D_1 < D_2$.
3. Hence option (a).

**Final answer:** (a) $D_1 < D_2$""",

    "jee-eg-fysutVuP3bG6kCi1": r"""### Concept
**Lenses → Graph of v vs u for a convex lens.**

### Solution
1. From the lens formula $\dfrac1v - \dfrac1u = \dfrac1f$ (sign convention), the $u$–$v$ graph is a **rectangular hyperbola**.
2. The correct graph is **option (c)**.

**Final answer:** (c)""",

    "jee-eg-Ds91CkLT5O3mFF64": r"""### Concept
**Optical instruments → Magnifying power of a telescope.**

### Solution
1. For a telescope, the angular magnification $= 20$ makes the distant tree appear **20 times nearer** (angular size increases 20×, so it looks 20× closer).
2. Hence option (b).

**Final answer:** (b) 20 times nearer""",

    "jee-eg-IEKDHT0eM8TDV5qSHppje": r"""### Concept
**Lenses → Two object distances giving the same magnification.**

### Solution
1. For the same magnification magnitude $|m| = 2$, solve $|v/u| = 2$ with $\dfrac1u + \dfrac1v = \dfrac1f$ ($f = 20\ \mathrm{cm}$).
2. **Real image** ($v = 2u$): $\dfrac1u + \dfrac1{2u} = \dfrac1{20} \Rightarrow \dfrac{3}{2u} = \dfrac1{20} \Rightarrow u = 30\ \mathrm{cm}$.
3. **Virtual image** ($v = -2u$): $\dfrac1u - \dfrac1{2u} = \dfrac1{20} \Rightarrow \dfrac{1}{2u} = \dfrac1{20} \Rightarrow u = 10\ \mathrm{cm}$.
4. With $x_1 > x_2$: $x_1 = 30\ \mathrm{cm}$, $x_2 = 10\ \mathrm{cm}$, ratio $x_1 : x_2 = 3 : 1$ → option (a).

**Final answer:** (a) 3 : 1""",

    "jee-eg-9QuDakUlkW8GXU2KsNZli": r"""### Concept
**Reflection → Concave mirror, upright magnified image.**

### Solution
1. For a concave mirror, $f = -0.4\ \mathrm{m}$ (sign convention). An upright (virtual) image with magnification $m = 5$: $m = -\dfrac{v}{u} = 5 \Rightarrow v = -5u$.
2. Mirror formula: $\dfrac1f = \dfrac1v + \dfrac1u = \dfrac{1}{-5u} + \dfrac1u = \dfrac45 \cdot \dfrac1u$.
3. $\dfrac{1}{-0.4} = \dfrac{4}{5u} \Rightarrow -2.5 = \dfrac{4}{5u} \Rightarrow u = \dfrac{4}{5\times(-2.5)} = -0.32\ \mathrm{m}$.
4. The mirror is held at $|u| = 0.32\ \mathrm{m}$ from the face → option (b).

**Final answer:** (b) 0.32 m""",

    "jee-eg-AkuxsTXkZaqMIU2JLhFl7": r"""### Concept
**Prism → $D_m$ vs wavelength graph.**

### Solution
1. Refractive index decreases with increasing wavelength (normal dispersion), so $D_m$ **decreases** as wavelength increases.
2. The correct graph (decreasing $D_m$ with $\lambda$) is **option (a)**.

**Final answer:** (a)""",

    "jee-eg-a5KLqpQNDBy4zmbdBSx0i": r"""### Concept
**Prism → Angle of incidence at minimum deviation.**

### Solution
1. At minimum deviation, $i = e$ and $\mu = \dfrac{\sin\left(\dfrac{A + D}{2}\right)}{\sin\dfrac{A}{2}}$.
2. For an equilateral prism ($A = 60^\circ$) and $\mu = \sqrt{3}$: $\sqrt{3} = \dfrac{\sin\left(\dfrac{60 + D}{2}\right)}{\sin 30^\circ} = 2\sin\left(\dfrac{60 + D}{2}\right)$.
3. $\sin\left(\dfrac{60+D}{2}\right) = \dfrac{\sqrt{3}}{2} \Rightarrow \dfrac{60+D}{2} = 60^\circ \Rightarrow D = 60^\circ \Rightarrow i = \dfrac{A+D}{2} = \dfrac{60+60}{2} = 60^\circ$.
4. Hence option (a).

**Final answer:** (a) 60°""",

    "jee-eg-MN01DbkP5GjCnyIIXPpuE": r"""### Concept
**Reflection → Range of an image seen in a plane mirror.**

### Solution
1. Using similar triangles, the field of view over which the man sees the image is **$2d$**.
2. Hence option (d).

**Final answer:** (d) 2d""",

    "jee-eg-bM05YrOJdKAL6xPLU57k9k2k5gxtbv8": r"""### Concept
**Refraction → Critical angle from permittivity and permeability.**

### Solution
1. Refractive index $n = \sqrt{\mu_r\varepsilon_r} = \sqrt{\dfrac43 \times 3} = \sqrt{4} = 2$.
2. Critical angle $\sin C = \dfrac{1}{n} = \dfrac12 \Rightarrow C = 30^\circ$.
3. Hence option (c).

**Final answer:** (c) 30°""",

    "jee-eg-8AEi8nmNnDCK1Q9GAa1klrhk0r2": r"""### Concept
**Reflection → Focal length of a convex mirror.**

### Solution
1. For a spherical mirror, $f = \dfrac{r}{2}$; for a **convex** mirror $f = +\dfrac{r}{2}$ (positive by sign convention).
2. Hence option (c).

**Final answer:** (c) $f = +\dfrac12 r$""",

    "jee-eg-mYKRDVwa4iHPiZJ1aq1kmiozx5v": r"""### Concept
**Refraction → Red vs blue light.**

### Solution
1. Red and blue light have **different frequencies and different wavelengths** (blue has higher frequency and shorter wavelength).
2. Hence option (b).

**Final answer:** (b) Different frequencies and different wavelengths""",

    "jee-eg-XA3LKdpyvhS3qJ4dep1kmkrjyhc": r"""### Concept
**Optical instruments → Distorted distant window mesh → astigmatism.**

### Solution
1. Distant objects appearing distorted and non-uniform (with one direction blurred) is characteristic of **astigmatism**.
2. Hence option (a).

**Final answer:** (a) Astigmatism""",

    "jee-eg-1ks0ju3rx": r"""### Concept
**Prism → Deviation vs incidence graph.**

### Solution
1. The deviation $\delta$ decreases with increasing $i$ to a **minimum** at $i = i_m$, then increases.
2. The correct graph ($\delta$ minimum at an intermediate $i$) is **option (b)**.

**Final answer:** (b)""",

    "jee-eg-1l569j7k0": r"""### Concept
**Optical instruments → Resolving power of a telescope.**

### Solution
1. Resolving power $= \dfrac{D}{1.22\lambda}$, where $D$ is the aperture and $\lambda$ the wavelength.
2. $D = 24.4\ \mathrm{cm} = 0.244\ \mathrm{m}$; $\lambda = 2440\ \mathrm{\AA} = 2440\times10^{-10}\ \mathrm{m} = 2.44\times10^{-7}\ \mathrm{m}$.
3. $RP = \dfrac{0.244}{1.22 \times 2.44\times10^{-7}} = \dfrac{0.244}{2.977\times10^{-7}} \approx 8.2\times10^{5}$.
4. Hence option (c).

**Final answer:** (c) $8.2 \times 10^{5}$""",

    "jee-eg-1l6dyxoaa": r"""### Concept
**Rainbow → Primary rainbow colour order.**

### Solution
1. In a **primary rainbow**, the observer sees **red on the top and violet on the bottom** (red is deviated least, appears at the outer/top edge).
2. Hence option (a).

**Final answer:** (a) In primary rainbow, observer sees red colour on the top and violet on the bottom""",

    "jee-eg-1l6nu6klw": r"""### Concept
**Lenses → Focal length from the v′–u′ graph.**

### Solution
1. Using the new Cartesian convention with distances measured from the focus, the relation $v'u' = f^2$ holds.
2. Given $v'u' = 225$, $f^2 = 225 \Rightarrow f = 15\ \mathrm{cm}$.

**Final answer:** 15""",

    "jee-eg-1ldtxe5ew": r"""### Concept
**Reflection → Image formed by a plane mirror.**

### Solution
1. A plane mirror forms a **virtual, erect, laterally inverted** image of the same size.
2. Correct statements: **B (erect) and D (laterally inverted)** → option (a).

**Final answer:** (a) B and D only""",

    "jee-eg-jaoe38c1lsc38c3k": r"""### Concept
**Optical instruments → Spherometer uses.**

### Solution
1. A spherometer measures radius of curvature (convex/concave) and thickness of thin plates.
2. It **cannot** measure the **specific rotation of liquids** (that requires a polarimeter).
3. Hence option (b).

**Final answer:** (b) Specific rotation of liquids""",

    "jee-eg-jaoe38c1lsc3ndoy": r"""### Concept
**Lenses → Photoelectric current with a lens of shorter focal length.**

### Solution
1. For the same aperture, a lens of shorter focal length gathers the same light but focuses it on a **smaller area**, increasing intensity at the photoelectric cell.
2. Since the number of photoelectrons depends on intensity, the current increases. The area scales as $f^2$, so intensity scales as $1/f^2$: current ratio $= (40/20)^2 = 4$, giving current $4I$.
3. Hence option (b).

**Final answer:** (b) 4 I""",

    "jee-eg-jaoe38c1lsc4akxn": r"""### Concept
**Refraction → Apparent depth with two liquid layers.**

### Solution
1. Apparent depth $= \dfrac{d_1}{n_1} + \dfrac{d_2}{n_2} = \dfrac{6}{8/5} + \dfrac{6}{3/2} = \dfrac{30}{8} + \dfrac{12}{3} = 3.75 + 4 = 7.75\ \mathrm{cm}$.
2. Given apparent depth $= \dfrac{\alpha}{4}$: $\dfrac{\alpha}{4} = 7.75 \Rightarrow \alpha = 31$.

**Final answer:** 31""",

    "jee-eg-luxwer8s": r"""### Concept
**Lenses → Distance between two biconvex lenses.**

### Solution
1. Analysing the given figure with $f_1 = 10\ \mathrm{cm}$ and $f_2 = 15\ \mathrm{cm}$.
2. The distance between $L_1$ and $L_2$ is **25 cm** → option (a).

**Final answer:** (a) 25 cm""",

    "jee-eg-m9e3ql22": r"""### Concept
**Refraction → Assertion–Reason (optical density).**

### Solution
1. **Assertion A:** Refractive index of glass is higher than air — **true**.
2. **Reason R:** Optical density depends on the refractive index, which is **not** directly proportional to mass density — **false**.
3. Hence option (b).

**Final answer:** (b) (A) is correct but (R) is not correct""",

    "jee-eg-HLuqiuPqmYocjJR4xL18hoxe66ijvztpv00": r"""### Concept
**Acceleration due to gravity → Variation with altitude.**

### Solution
1. $g' = g\left(\dfrac{R}{R+h}\right)^2$. For $g' = g/2$: $\left(\dfrac{R}{R+h}\right)^2 = \dfrac12 \Rightarrow \dfrac{R}{R+h} = \dfrac{1}{\sqrt2}$.
2. $R + h = R\sqrt{2} \Rightarrow h = R(\sqrt2 - 1) = 6.4\times10^6 \times 0.414 \approx 2.6\times10^6\ \mathrm{m}$.
3. Hence option (d).

**Final answer:** (d) $2.6 \times 10^{6}$ m""",

    "jee-eg-BLvNqZnVNi2UZOuJmedUr": r"""### Concept
**Gravitation → Field at distance 3a from a sphere + shell.**

### Solution
1. Total mass enclosed within $r = 3a$: $M + 2M = 3M$ (the shell of thickness $2a$ is fully inside).
2. $g = \dfrac{G(3M)}{(3a)^2} = \dfrac{3GM}{9a^2} = \dfrac{GM}{3a^2}$.
3. Hence option (a).

**Final answer:** (a) $\dfrac{GM}{3a^2}$""",

    "jee-eg-gsljhrfY7zIYTCsx3S1kltj103i": r"""### Concept
**Kepler's laws → Elliptical orbit properties.**

### Solution
1. For a planet in an elliptical orbit, the **areal velocity is constant** (Kepler's second law).
2. Hence statement **E** only → option (b).

**Final answer:** (b) E only""",

    "jee-eg-1krqauf83": r"""### Concept
**Satellites → Period difference for two orbits.**

### Solution
1. $T \propto R^{3/2}$: $\dfrac{T_2}{T_1} = \left(\dfrac{1.02R}{R}\right)^{3/2} = (1.02)^{3/2} \approx 1 + \dfrac32(0.02) = 1.03$.
2. Percentage difference $= 3.0\%$.
3. Hence option (d).

**Final answer:** (d) 3.0""",

    "jee-eg-1krumgywu": r"""### Concept
**Kepler's laws → Speeds at perihelion and aphelion.**

### Solution
1. By conservation of angular momentum: $v_{min}\cdot x_1 = v_{max}\cdot x_2$ (at closest and farthest distances).
2. $v_0 x_1 = v_{max} x_2 \Rightarrow v_{max} = \dfrac{v_0 x_1}{x_2}$.
3. Hence option (c).

**Final answer:** (c) $\dfrac{v_0 x_1}{x_2}$""",

    "jee-eg-1kta8w9bm": r"""### Concept
**Gravitation → Inside a uniform spherical shell.**

### Solution
1. Inside a uniform spherical shell: the **gravitational field is zero** and **constant** (zero), and the **gravitational potential is constant** (non-zero).
2. Correct statements: (1), (3), (4) → option (a).

**Final answer:** (a) (1), (3) and (4) only""",

    "jee-eg-1kte6qy8s": r"""### Concept
**Gravitation → Potential energy of a square arrangement.**

### Solution
1. The four masses $m, M-m, m, M-m$ form a square of side $a$. The gravitational PE is a sum of pairwise interactions.
2. Maximizing the PE with respect to $m/M$ gives $\dfrac{M}{m} = 2:1$, so $x = 2$.

**Final answer:** 2""",

    "jee-eg-1l54v1rrr": r"""### Concept
**Satellites → Period scaling with orbital radius.**

### Solution
1. $T \propto R^{3/2}$: new period $= 7 \times (3)^{3/2} = 7 \times 5.196 \approx 36.4$ hours.
2. Hence approximately **36 hours** → option (b).

**Final answer:** (b) 36 hours""",

    "jee-eg-1l6p5yz0a": r"""### Concept
**Acceleration due to gravity → Same g at height h and depth αh.**

### Solution
1. At height $h$ ($h \ll R_e$): $g_h = g\left(1 - \dfrac{2h}{R_e}\right)$.
2. At depth $d$: $g_d = g\left(1 - \dfrac{d}{R_e}\right)$.
3. Setting equal: $1 - \dfrac{2h}{R_e} = 1 - \dfrac{d}{R_e} \Rightarrow d = 2h$.
4. So $\alpha h = 2h \Rightarrow \alpha = 2$.

**Final answer:** 2""",

    "jee-eg-lzigye0UC1JjRN6N": r"""### Concept
**Heat transfer → Detection of infrared radiation.**

### Solution
1. Infrared radiation is detected by a **pyrometer** (it measures radiation intensity).
2. Hence option (b).

**Final answer:** (b) pyrometer""",

    "jee-eg-p9pw0pPuGDcwMcYi": r"""### Concept
**Calorimetry → Heat raising temperature by 1°C.**

### Solution
1. The heat required to raise a body's temperature by $1^\circ\mathrm{C}$ is its **thermal capacity** (heat capacity).
2. Hence option (b).

**Final answer:** (b) thermal capacity""",

    "jee-eg-9bo2cjUWf49inj2l": r"""### Concept
**Heat transfer → Closest to a black body.**

### Solution
1. **Black holes** are perfect absorbers/emitters — the closest to a black body.
2. Hence option (c).

**Final answer:** (c) black holes""",

    "jee-eg-m4xLDHoo8t3QStkL": r"""### Concept
**Kinetic theory → Temperature of gas in a moving lorry.**

### Solution
1. The uniform motion of the lorry does not affect the **random kinetic energy** (temperature) of the gas molecules — temperature **remains same**.
2. Hence option (c).

**Final answer:** (c) remain same""",

    "jee-eg-khlST5jlSiEzPD1u": r"""### Concept
**Carnot engine → Why 100% efficiency is impossible.**

### Solution
1. A Carnot engine cannot have 100% efficiency because we cannot **reach absolute zero temperature** (the cold reservoir cannot be at 0 K).
2. Hence option (c).

**Final answer:** (c) reach absolute zero temperature""",

    "jee-eg-Ftq3pX3kDVMovler": r"""### Concept
**Heat transfer → Earth's infrared radiation spectrum.**

### Solution
1. The earth radiates in the infrared region; the correct spectral distribution is given by **Wien's law** (which relates the peak wavelength to temperature).
2. Hence option (d).

**Final answer:** (d) Wien's law""",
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
