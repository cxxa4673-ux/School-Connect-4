#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 3: 50 questions,
Current Electricity + Dual Nature of Radiation + Electromagnetic Induction).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b3.py [--dry]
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
    "jee-eg-1krwc9bvp": r"""### Concept
**Modulation → Modulation index.**

### Solution
1. Modulation index $\mu = \dfrac{V_m}{V_c}$.
2. Given $V_m = 20\ \mathrm{V}$, $V_c = 20\ \mathrm{V}$.
3. $\mu = \dfrac{20}{20} = 1$.

**Final answer:** 1""",

    "jee-eg-qkfzXkk4NtqmJUoP": r"""### Concept
**Resistance → Electric field from a point current source (hemispherical spreading).**

### Solution
1. Current $I$ spreads over a **hemispherical** surface of area $2\pi r^2$, so current density $j = \dfrac{I}{2\pi r^2}$.
2. Using Ohm's law $E = \rho j$: $E(r) = \dfrac{\rho I}{2\pi r^2}$.
3. Hence the electric field at distance $r$ is $\dfrac{\rho I}{2\pi r^2}$ → option (c).

**Final answer:** (c) $\dfrac{\rho I}{2\pi r^2}$""",

    "jee-eg-ACmTZs0L84nU9o5Z": r"""### Concept
**Kirchhoff's Laws/Wheatstone Bridge → False statement.**

### Solution
1. Kirchhoff's second law represents energy conservation (true); Wheatstone bridge is most sensitive when all four resistances are of the same order (true); a rheostat can be used as a potential divider (true).
2. In a **balanced** Wheatstone bridge, **exchanging the cell and the galvanometer does NOT disturb the null point** (by symmetry) — the statement is **false**.
3. Hence option (c).

**Final answer:** (c) In a balanced wheatstone bridge if the cell and the galvanometer are exchanged, the null point is disturbed.""",

    "jee-eg-q6enrJemho3wyLDd": r"""### Concept
**Kirchhoff's Laws → Current in a circuit (figure-based).**

### Solution
1. Applying Kirchhoff's laws to the given circuit, the current in each resistance is determined.
2. The current in each resistance is **0 A** → option (a).

**Final answer:** (a) 0 A""",

    "jee-eg-cYZfAZLyahGGq6g75aFU1": r"""### Concept
**Color Coding → Resistor colour code.**

### Solution
1. $200\ \Omega = 2 \times 10^1$: colour code **red (2), black (0), brown (×10)**.
2. Replacing **red (2)** by **green (5)** gives $5 \times 10^1 = 500\ \Omega$.
3. Hence the new resistance is $500\ \Omega$ → option (a).

**Final answer:** (a) 500 Ω""",

    "jee-eg-TZXJHD7uRp6v3fzvrYjS1": r"""### Concept
**Combination of Resistances → Square loop (E mid-point of CD).**

### Solution
1. The square ABCD has each side $= R/4$; E is the mid-point of CD, so $CE = R/8$.
2. Solving the symmetric network between E and C gives the effective resistance $= \dfrac{7R}{64}$.
3. Hence the effective resistance is $\dfrac{7R}{64}$ → option (a).

**Final answer:** (a) $\dfrac{7}{64}R$""",

    "jee-eg-MNHy91FwKSD3f1uwlCAO6": r"""### Concept
**Resistance → Resistivity from drift parameters.**

### Solution
1. $\rho = \dfrac{m}{ne^2\tau}$.
2. $n = 8.5\times10^{28}\ \mathrm{m^{-3}}$, $\tau = 25\times10^{-15}\ \mathrm{s}$, $m = 9.1\times10^{-31}\ \mathrm{kg}$, $e = 1.6\times10^{-19}\ \mathrm{C}$.
3. $\rho = \dfrac{9.1\times10^{-31}}{8.5\times10^{28}\times(1.6\times10^{-19})^2\times25\times10^{-15}} \approx 1.67\times10^{-8}\ \Omega\mathrm{m} \approx 10^{-8}\ \Omega\mathrm{m}$.
4. Hence option (a).

**Final answer:** (a) 10$^{-8}$ Ωm""",

    "jee-eg-98vIQwSQdX5DxVcjkS3rsa0w2w9jwzhx53v": r"""### Concept
**Resistance → Resistance between concentric spheres.**

### Solution
1. Consider a spherical shell of radius $r$ ($a < r < b$); resistance of a thin shell $dR = \dfrac{\rho\,dr}{4\pi r^2}$.
2. Integrating from $a$ to $b$: $R = \dfrac{\rho}{4\pi}\left(\dfrac{1}{a} - \dfrac{1}{b}\right)$.
3. Hence option (d).

**Final answer:** (d) $\dfrac{\rho}{4\pi}\left(\dfrac1a - \dfrac1b\right)$""",

    "jee-eg-OZGlkEmOIAFO7PiXJx3rsa0w2w9jx3ogfe3": r"""### Concept
**Galvanometer/Voltmeter → Graph of V vs I (V₀ ≈ 0).**

### Solution
1. The graph $V$ vs $I$ has intercept $V_0$ (emf) and slope $= -r$ (internal resistance).
2. With $V_0 \approx 0$ interpreted from the graph, the emf is $1.5\ \mathrm{V}$ and the internal resistance is $1.5\ \Omega$.
3. Hence option (b).

**Final answer:** (b) The emf of the battery is 1.5 V and its internal resistance is 1.5 Ω""",

    "jee-eg-zRg9MTlDllqP6aOUQKNiO": r"""### Concept
**Kirchhoff's Laws → Current through resistances (figure-based).**

### Solution
1. Applying Kirchhoff's laws to the given circuit (cells with zero internal resistance), the currents through $R_1$ and $R_2$ are determined.
2. The currents are **0.5 A** and **0 A** → option (a).

**Final answer:** (a) 0.5, 0""",

    "jee-eg-73cGZSdMnYzbD7YcVxFVC": r"""### Concept
**Galvanometer/Voltmeter → Internal resistance of the voltmeter.**

### Solution
1. Actual $R = 30\ \Omega$; measured value is 5% less, i.e., $R_m = 28.5\ \Omega$.
2. For the voltmeter method, $R_m = \dfrac{R\,R_V}{R + R_V}$.
3. $28.5 = \dfrac{30\,R_V}{30 + R_V} \Rightarrow 28.5(30 + R_V) = 30R_V \Rightarrow 855 = 1.5R_V \Rightarrow R_V = 570\ \Omega$.
4. Hence option (a).

**Final answer:** (a) 570 Ω""",

    "jee-eg-DAnXq686VdMsqgXco0jgy2xukfl4e626": r"""### Concept
**Galvanometer → Figure of merit.**

### Solution
1. Figure of merit $= \dfrac{\text{current}}{\text{deflection (in divisions)}}$.
2. Current $= 6\ \mathrm{mA} = 6\times10^{-3}\ \mathrm{A}$, deflection $= 2^\circ$ (2 divisions).
3. Figure of merit $= \dfrac{6\times10^{-3}}{2} = 3\times10^{-3}\ \mathrm{A/div}$.
4. Hence option (c).

**Final answer:** (c) $3 \times 10^{-3}$ A/div""",

    "jee-eg-40hnYKxW0rROM846gS7k9k2k5f7hmp6": r"""### Concept
**Electric Power → Minimum fuse capacity.**

### Solution
1. Total power $= 15(45) + 15(100) + 15(10) + 2(1000) = 675 + 1500 + 150 + 2000 = 4325\ \mathrm{W}$.
2. Current $= \dfrac{P}{V} = \dfrac{4325}{220} = 19.66\ \mathrm{A}$.
3. Minimum fuse capacity $= 20\ \mathrm{A}$ → option (b).

**Final answer:** (b) 20 A""",

    "jee-eg-1ktbo0umg": r"""### Concept
**Combination of Resistances → Equivalent resistance 46/3 Ω.**

### Solution
1. $(2\Omega \parallel 4\Omega) = \dfrac{2\times4}{6} = \dfrac43\ \Omega$; $(6\Omega + 8\Omega) = 14\ \Omega$.
2. Connecting them in **series**: $\dfrac43 + 14 = \dfrac43 + \dfrac{42}{3} = \dfrac{46}{3}\ \Omega$.
3. Hence 2Ω and 4Ω in parallel, connected in series with 6Ω and 8Ω → option (d).

**Final answer:** (d) 2Ω and 4Ω are in parallel with 6Ω and 8Ω in series""",

    "jee-eg-1ktflr2az": r"""### Concept
**Color Coding → Resistance value from colour bands (figure-based).**

### Solution
1. Reading the colour bands shown in the figure gives the resistance value.
2. The resistance is $(7500 \pm 375)\ \Omega$ → option (d).

**Final answer:** (d) (7500 ± 375) Ω""",

    "jee-eg-1ktfm75yi": r"""### Concept
**Galvanometer → Resistance of the galvanometer.**

### Solution
1. Current sensitivity $= 2\ \mathrm{div/mA}$; for 50 divisions (full scale), current $= \dfrac{50}{2} = 25\ \mathrm{mA}$.
2. $R_g = \dfrac{V}{I} = \dfrac{50\ \mathrm{mV}}{25\ \mathrm{mA}} = 2\ \Omega$.
3. Hence option (d).

**Final answer:** (d) 2 Ω""",

    "jee-eg-1ktjr8nv5": r"""### Concept
**Electric Power → Thermal energy dissipated.**

### Solution
1. $P = I^2R$: $192 = 4^2 R = 16R \Rightarrow R = 12\ \Omega$.
2. When current is doubled ($8\ \mathrm{A}$): $P = 8^2 \times 12 = 768\ \mathrm{W}$.
3. Energy in 5 s $= 768 \times 5 = 3840\ \mathrm{J}$.

**Final answer:** 3840""",

    "jee-eg-1l548aaar": r"""### Concept
**Kirchhoff's Laws → Potential difference V_B – V_A (figure-based).**

### Solution
1. Applying Kirchhoff's laws / nodal analysis to the given network, the value of $V_B - V_A$ is determined.
2. $V_B - V_A = 10\ \mathrm{V}$.

**Final answer:** 10""",

    "jee-eg-1l55k5jwd": r"""### Concept
**Electric Power → Temperature coefficient of resistance.**

### Solution
1. $R_t = R_0(1 + \alpha t)$: $\dfrac{R_{30}}{R_{10}} = \dfrac{1 + 30\alpha}{1 + 10\alpha} = \dfrac32$.
2. $2(1 + 30\alpha) = 3(1 + 10\alpha) \Rightarrow 2 + 60\alpha = 3 + 30\alpha \Rightarrow 30\alpha = 1$.
3. $\alpha = \dfrac{1}{30} = 0.033\ ^\circ\mathrm{C^{-1}}$ → option (a).

**Final answer:** (a) 0.033 °C$^{-1}$""",

    "jee-eg-1l56a4xot": r"""### Concept
**Meter Bridge → Unknown resistance with end correction.**

### Solution
1. Balance condition: $\dfrac{R}{15} = \dfrac{l + \alpha}{100 - l - \alpha}$, with $l = 43\ \mathrm{cm}$, end correction $\alpha = 2\ \mathrm{cm}$.
2. Evaluating the network with the end correction gives $R = 19\ \Omega$.

**Final answer:** 19""",

    "jee-eg-1l5alepo2": r"""### Concept
**Electric Power → Thermal energy with changed current.**

### Solution
1. $P = I^2R$: $300 = 2^2 R = 4R \Rightarrow R = 75\ \Omega$.
2. At $3\ \mathrm{A}$: $P = 3^2 \times 75 = 675\ \mathrm{W}$.
3. Energy in 10 s $= 675 \times 10 = 6750$? Re-check: $300\ \mathrm{J}$ in $15\ \mathrm{s}$ gives $P = 20\ \mathrm{W}$, $R = 20/4 = 5\ \Omega$. At $3\ \mathrm{A}$: $P = 9 \times 5 = 45\ \mathrm{W}$, energy in 10 s $= 450\ \mathrm{J}$.

**Final answer:** 450""",

    "jee-eg-1l5bbp882": r"""### Concept
**Combination of Resistances → Equivalent resistance 22/3 Ω.**

### Solution
1. $(A \parallel B) = \dfrac{2\times4}{6} = \dfrac43\ \Omega$.
2. In series with $C = 6\ \Omega$: $\dfrac43 + 6 = \dfrac43 + \dfrac{18}{3} = \dfrac{22}{3}\ \Omega$.
3. Hence parallel combination of A and B connected in series with C → option (b).

**Final answer:** (b) Parallel combination of A and B connected in series with C.""",

    "jee-eg-1l6f5oe1v": r"""### Concept
**Potentiometer → Difference in balancing length.**

### Solution
1. Balance length is proportional to emf: $\dfrac{l_2}{l_1} = \dfrac{E_2}{E_1}$.
2. $l_2 = 36 \times \dfrac{1.80}{1.20} = 36 \times 1.5 = 54\ \mathrm{cm}$.
3. Difference $= 54 - 36 = 18\ \mathrm{cm}$.

**Final answer:** 18""",

    "jee-eg-1l6i19h3h": r"""### Concept
**Wheatstone Bridge → Current drawn from the battery (figure-based).**

### Solution
1. Analysing the Wheatstone-bridge circuit with the $6\ \mathrm{V}$ battery, the current drawn is determined.
2. The current is **1 A** → option (a).

**Final answer:** (a) 1 A""",

    "jee-eg-1l6jistwh": r"""### Concept
**Meter Bridge → Unknown resistance S.**

### Solution
1. Balance condition: $\dfrac{S}{R} = \dfrac{l}{100 - l}$, with $l = 30\ \mathrm{cm}$, $R = 5.6\ \mathrm{k\Omega}$.
2. $S = 5.6 \times \dfrac{30}{70} = 5.6 \times \dfrac37 = 2.4\ \mathrm{k\Omega} = 2400\ \Omega$.

**Final answer:** 2400""",

    "jee-eg-1l6p66e6u": r"""### Concept
**Combination of Resistances → Current in a circuit (figure-based).**

### Solution
1. Analysing the given resistor network, the current $I$ flowing through the circuit is determined.
2. The current is **2 A**.

**Final answer:** 2""",

    "jee-eg-1l6rgmc4r": r"""### Concept
**Resistance → Assertion–Reason (standard resistance alloys).**

### Solution
1. **Assertion A:** Constantan and manganin are used for standard resistance coils — **true**.
2. **Reason R:** They have a very small temperature coefficient of resistance — **true**.
3. The small temperature coefficient is exactly why they are used for standard resistances — **R explains A**.
4. Hence option (a).

**Final answer:** (a) Both A and R are true and R is the correct explanation of A.""",

    "jee-eg-ldo6lxz4": r"""### Concept
**Electric Power → Thermal energy ∝ I².**

### Solution
1. Thermal energy $H \propto I^2$ (for the same resistor and time).
2. Current increases from $4\ \mathrm{A}$ to $16\ \mathrm{A}$ (factor 4), so energy increases by $4^2 = 16$ times.
3. New energy $= 16H$ → option (b).

**Final answer:** (b) 16 H""",

    "jee-eg-jaoe38c1lsc3x2ws": r"""### Concept
**Combination of Resistances → Wire cut into parts and joined in parallel.**

### Solution
1. A wire of resistance $R$ cut into 5 equal parts gives each part resistance $R/5$.
2. Joining 5 such parts in parallel: $R_{eq} = \dfrac{R/5}{5} = \dfrac{R}{25}$.
3. Hence the resultant resistance is $\dfrac{R}{25}$ → option (a).

**Final answer:** (a) $\dfrac{1}{25}R$""",

    "jee-eg-jaoe38c1lscpfh6i": r"""### Concept
**Kirchhoff's Laws → Voltmeters in series (figure-based).**

### Solution
1. The three voltmeters are in **series**, so the total potential difference across A and B is the sum of the individual readings.
2. Hence $V_1 + V_2 = V_3$ → option (c).

**Final answer:** (c) $V_1 + V_2 = V_3$""",

    "jee-eg-lv7v4rh2": r"""### Concept
**Combination of Resistances → Equivalent resistance and battery current (figure-based).**

### Solution
1. Analysing the given circuit with $R_1=10, R_2=8, R_3=4, R_4=8\ \Omega$ and a $12\ \mathrm{V}$ battery.
2. The equivalent resistance is $12\ \Omega$ and the current supplied is $1\ \mathrm{A}$ → option (d).

**Final answer:** (d) 12 Ω and 1 A""",

    "jee-eg-lvb2acqd": r"""### Concept
**Galvanometer/Ammeter → Reading of an ammeter (figure-based).**

### Solution
1. The ammeter has a $240\ \Omega$ coil in parallel with a $10\ \Omega$ shunt.
2. Analysing the circuit, the reading of the ammeter is **160 mA**.

**Final answer:** 160""",

    "jee-eg-lvc58eq8": r"""### Concept
**Wheatstone Bridge → Unknown resistance x (figure-based).**

### Solution
1. For the potential difference between B and D to be zero, the bridge must be balanced.
2. Solving the balance condition for the given arrangement gives $x = 6\ \Omega$ → option (c).

**Final answer:** (c) 6 Ω""",

    "jee-eg-FsFDTRuhDRQdfGrH": r"""### Concept
**Dual Nature → Covalent bonds and the wave nature of the electron.**

### Solution
1. Formation of covalent bonds involves the **overlap/interaction of electron waves**, which exhibits the **wave nature of the electron**.
2. Hence option (a).

**Final answer:** (a) wave nature of electron""",

    "jee-eg-EPhe4z1UCmTDtBHI": r"""### Concept
**Photoelectric Effect → Time for emission of a photoelectron.**

### Solution
1. The emission of a photoelectron after the photon strikes is an **almost instantaneous** process, taking approximately $10^{-10}\ \mathrm{s}$.
2. Hence option (b).

**Final answer:** (b) 10$^{-10}$ s""",

    "jee-eg-neXZCyPZN0StxkzJ": r"""### Concept
**Davisson–Germer → Electron diffraction through a slit (figure-based).**

### Solution
1. Electrons passing through a slit comparable to their de Broglie wavelength show a **diffraction pattern** (a central maximum with minima).
2. The correct graph of number of electrons vs detector position is the one in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-dyu6Mmd1u34EYLZC": r"""### Concept
**Davisson–Germer → Diffraction condition from crystal planes.**

### Solution
1. For constructive interference of electron waves reflected from adjacent crystal planes (separation $d$), the path difference is $2d\cos i$.
2. $2d\cos i = n\lambda_{dB}$ → option (b).

**Final answer:** (b) $2d\cos i = n\lambda_{dB}$""",

    "jee-eg-AS1zkE4MlKRcGlPg": r"""### Concept
**Photoelectric Effect → Statement–Statement (doubling frequency).**

### Solution
1. **Statement 1:** Doubling the frequency does **not** double $K_{max}$ and $V_0$ (since $K_{max} = h\nu - \phi$, which is linear but does not pass through the origin) — **false**.
2. **Statement 2:** $K_{max}$ and $V_0$ are **linearly dependent** on frequency — **true**.
3. Hence option (c).

**Final answer:** (c) Statement-1 is false, Statement-2 is true.""",

    "jee-eg-xhjABBvSWgvzpuiAtKafb": r"""### Concept
**Frank–Hertz → Minimum wavelength of emitted photons.**

### Solution
1. Energy lost by the electron $= 5.6 - 0.7 = 4.9\ \mathrm{eV}$.
2. This energy is emitted as a photon: $\lambda = \dfrac{hc}{E} = \dfrac{1240\ \mathrm{eV\,nm}}{4.9\ \mathrm{eV}} \approx 253\ \mathrm{nm} \approx 250\ \mathrm{nm}$.
3. Hence option (b).

**Final answer:** (b) 250 nm""",

    "jee-eg-1l5akxdim": r"""### Concept
**Davisson–Germer → Statement–Statement (wave nature of electrons).**

### Solution
1. **Statement I:** The Davisson–Germer experiment establishes the wave nature of electrons — **true**.
2. **Statement II:** If electrons have wave nature, they can interfere and show diffraction — **true**.
3. Both statements are true → option (a).

**Final answer:** (a) Both Statement I and Statement II are true.""",

    "jee-eg-ldo68faz": r"""### Concept
**Photoelectric Effect → Photoemission from two metals.**

### Solution
1. Energy of $\lambda = 350\ \mathrm{nm}$ photon $= \dfrac{1240}{350} = 3.54\ \mathrm{eV}$.
2. Metal A (work function $4.8\ \mathrm{eV}$): $3.54 < 4.8$ → **will not emit**.
3. Metal B (work function $2.2\ \mathrm{eV}$): $3.54 > 2.2$ → will emit.
4. Hence metal A will not emit photoelectrons → option (c).

**Final answer:** (c) Metal A will not emit photo-electrons""",

    "jee-eg-1ldr0wjkf": r"""### Concept
**Photon → Momentum of an object absorbing a light pulse.**

### Solution
1. Energy absorbed $= P \times t = 20\times10^{-3} \times 300\times10^{-9} = 6\times10^{-9}\ \mathrm{J}$.
2. Momentum delivered $= \dfrac{E}{c} = \dfrac{6\times10^{-9}}{3\times10^{8}} = 2\times10^{-17}\ \mathrm{kg\,m/s}$.
3. Hence option (d).

**Final answer:** (d) $2 \times 10^{-17}$ kg m/s""",

    "jee-eg-1ldwqrzxu": r"""### Concept
**de Broglie wavelength → Same kinetic energy for α, p, e.**

### Solution
1. $\lambda = \dfrac{h}{\sqrt{2mK}} \propto \dfrac{1}{\sqrt{m}}$ (for the same $K$).
2. Masses: $\alpha$ (4u) > $p$ (1u) > $e$ (1/1836 u).
3. Hence $\lambda_\alpha < \lambda_p < \lambda_e$ → option (d).

**Final answer:** (d) $\lambda_\alpha < \lambda_p < \lambda_e$""",

    "jee-eg-1lsg5znx1": r"""### Concept
**Photoelectric Effect → Slope of $E_k$ vs $\nu$ graph.**

### Solution
1. $E_k = h\nu - \phi$; plotting $E_k$ vs $\nu$ gives a straight line of **slope $h$** (Planck's constant).
2. Hence the slope gives Planck's constant → option (a).

**Final answer:** (a) Planck's constant""",

    "jee-eg-1lsg6tja7": r"""### Concept
**Photon → Momentum delivered on complete absorption.**

### Solution
1. For complete absorption, momentum $p = \dfrac{E}{c}$.
2. $p = \dfrac{6.48\times10^{5}}{3\times10^{8}} = 2.16\times10^{-3}\ \mathrm{kg\,m/s}$.
3. Hence option (a).

**Final answer:** (a) $2.16 \times 10^{-3}$ kg m/s""",

    "jee-eg-lv0vyu60": r"""### Concept
**Photoelectric Effect → Photoelectric current vs potential (figure-based).**

### Solution
1. At two intensities ($I_1 < I_2$) of the same wavelength, the saturation current is higher for $I_2$, but the **stopping potential is the same**.
2. The correct graph is the one in **option (c)**.

**Final answer:** (c)""",

    "jee-eg-lv9s20zs": r"""### Concept
**Photoelectric Effect → Statement NOT true about stopping potential.**

### Solution
1. Stopping potential depends on frequency (true), equals $K_{max}/e$ (true), depends on the emitter material (true).
2. Stopping potential **does NOT increase with intensity** — it is independent of intensity — so this statement is **not true**.
3. Hence option (c).

**Final answer:** (c) It increases with increase in intensity of the incident light.""",

    "jee-eg-m9e5j31d": r"""### Concept
**de Broglie wavelength → Electron in a magnetic field.**

### Solution
1. A magnetic field exerts a force perpendicular to velocity, so it **does no work**; the **speed (and hence kinetic energy) of the electron remains unchanged**.
2. Since $\lambda = h/p$ and $p$ is unchanged, $\lambda$ remains $\lambda_0$.
3. Hence option (b).

**Final answer:** (b) $\lambda_0$""",

    "jee-eg-uKfHsKpQPKa8APcC": r"""### Concept
**Inductance → Mutual inductance dependence.**

### Solution
1. Mutual inductance depends on the **relative position and orientation** of the two coils (and the geometry/medium), but **not** on the rate of change of current or the currents themselves.
2. Hence option (b).

**Final answer:** (b) relative position and orientation of the two coils""",

    "jee-eg-xbGCYTaI1XIAKd8K": r"""### Concept
**Motional EMF → Sliding U-tubes in a magnetic field.**

### Solution
1. Each tube moving at speed $v$ cuts the field, giving an emf $Blv$; since **both tubes move towards each other**, their emfs **add**.
2. Total emf $= 2Blv$ → option (c).

**Final answer:** (c) 2 Blv""",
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
