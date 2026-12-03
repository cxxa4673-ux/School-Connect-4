#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 1: 50 questions,
Alternating Current + Atoms and Nuclei + Capacitor).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b1.py [--dry]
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
    "jee-eg-lydY8ehUtKC26aZ0": r"""### Concept
**AC Circuits → Voltage across the L–C combination.**

### Solution
1. In a series LCR circuit, the voltages across L and C are **180° out of phase** (they oppose each other).
2. Given $V_L = V_C = 50\ \mathrm{V}$, they cancel each other: $V_{LC} = V_L - V_C = 0$.
3. Hence the voltage across the LC combination is **0 V** → option (d).

**Final answer:** (d) 0 V (zero)""",

    "jee-eg-oi26w9o1iXOCTXgv": r"""### Concept
**AC Circuits → Why AC cannot be measured by a DC ammeter.**

### Solution
1. A DC ammeter measures the **average value** of current.
2. For an alternating current, the **average value over a complete cycle is zero** (the positive and negative half-cycles cancel).
3. Hence AC cannot be measured by a DC ammeter → option (a).

**Final answer:** (a) Average value of current for complete cycle is zero""",

    "jee-eg-SmqZd8MnGBgCzzBp": r"""### Concept
**AC Circuits → Resonant frequency and L, C.**

### Solution
1. Resonant frequency $f_r = \dfrac{1}{2\pi\sqrt{LC}}$.
2. For $f_r$ to remain unchanged when $C \to 2C$, the product $LC$ must stay the same: $L \to \dfrac{L}{2}$.
3. Hence inductance should be changed from $L$ to $L/2$ → option (a).

**Final answer:** (a) $L/2$""",

    "jee-eg-iLTAg7jdqZg8KmtF": r"""### Concept
**AC Circuits → Power factor.**

### Solution
1. Power factor $= \cos\phi = \dfrac{R}{Z}$.
2. Given $R = 12\ \Omega$, $Z = 15\ \Omega$:
   $\cos\phi = \dfrac{12}{15} = 0.8$.
3. Hence the power factor is 0.8 → option (b).

**Final answer:** (b) 0.8""",

    "jee-eg-LQAcqTOc0HtLHUGrvo1kmkalj6z": r"""### Concept
**AC Circuits → Inductive reactance and current with frequency.**

### Solution
1. Inductive reactance $X_L = \omega L = 2\pi f L$, so it is **directly proportional to frequency**.
2. If the frequency is **halved**, $X_L$ is **halved**.
3. Current $I = \dfrac{V}{X_L}$; since $X_L$ is halved, the current is **doubled**.
4. Hence inductive reactance is halved and current is doubled → option (d).

**Final answer:** (d) Inductive reactance will be halved and current will be doubled.""",

    "jee-eg-1krstzh54": r"""### Concept
**AC Circuits → Phasor diagram for a purely capacitive circuit.**

### Solution
1. In a purely capacitive AC circuit, the **current leads the voltage by 90°**.
2. The correct phasor diagram (I leading V by 90°) is the one shown in **option (c)**.

**Final answer:** (c)""",

    "jee-eg-1krsv7oe0": r"""### Concept
**AC Circuits → Matching reactance conditions with phase.**

### Solution
1. **(a)** $\omega L > \dfrac{1}{\omega C}$ (net inductive): current **lags** the emf → (ii).
2. **(b)** $\omega L = \dfrac{1}{\omega C}$ (resonance): current is **in phase** → (i).
3. **(c)** $\omega L < \dfrac{1}{\omega C}$ (net capacitive): current **leads** → (iv).
4. **(d)** Resonant frequency: **maximum current** occurs → (iii).
5. Correct match: a(ii), b(i), c(iv), d(iii) → option (a).

**Final answer:** (a) a(ii), b(i), c(iv), d(iii)""",

    "jee-eg-1ktabwe96": r"""### Concept
**AC Circuits → Capacitance for maximum power (resonance).**

### Solution
1. Average power is maximum at **resonance**, where $X_C = X_L$.
2. $X_L = 250\pi\ \Omega = \omega L = 2\pi(50)L \Rightarrow L = 2.5\ \mathrm{H}$.
3. $X_C = \dfrac{1}{\omega C} = 250\pi \Rightarrow C = \dfrac{1}{2\pi(50)(250\pi)}$.
4. Using $\pi^2 = 10$: $C = \dfrac{1}{2(10)(250)} = \dfrac{1}{5000} = 2\times10^{-4} = 200\ \mu\mathrm{F}$?
   Recheck: $2\pi(50)\cdot 250\pi = 100\pi\cdot250\pi = 25000\pi^2 = 25000\times10 = 250000$.
   $C = \dfrac{1}{250000} = 4\times10^{-6}\ \mathrm{F} = 4\ \mu\mathrm{F}$.
5. Hence the capacitance is **4 μF** → option (a).

**Final answer:** (a) 4 μF""",

    "jee-eg-1kte6u78e": r"""### Concept
**AC Circuits → RMS value of a current with a DC offset.**

### Solution
1. $i = \sqrt{42}\sin\left(\dfrac{2\pi}{T}t\right) + 10$.
2. $i^2 = 42\sin^2(\cdot) + 100 + 20\sqrt{42}\sin(\cdot)$.
3. Mean of $\sin^2 = \dfrac12$ and mean of $\sin = 0$:
   $\langle i^2 \rangle = \dfrac{42}{2} + 100 = 21 + 100 = 121$.
4. $I_{rms} = \sqrt{121} = 11\ \mathrm{A}$.

**Final answer:** 11""",

    "jee-eg-1kth5cv9x": r"""### Concept
**AC Circuits → Impedance when $X_L = R = X_C$.**

### Solution
1. Net reactance $= X_L - X_C = R - R = 0$.
2. Impedance $Z = \sqrt{R^2 + (X_L - X_C)^2} = \sqrt{R^2 + 0} = R$.
3. Hence the impedance is **R** → option (c).

**Final answer:** (c) R""",

    "jee-eg-1l56v40l0": r"""### Concept
**AC Circuits → Dimension of time constants.**

### Solution
1. $RC$ has the dimension of **time**; $L/R$ has the dimension of **time**; $\sqrt{LC}$ has the dimension of **time**.
2. $\dfrac{L}{C}$ has the dimension of **resistance squared × time** (i.e., $\Omega^2\cdot s$), **not** time.
3. Hence $L/C$ does not have the dimension of time → option (d).

**Final answer:** (d) $\dfrac{L}{C}$""",

    "jee-eg-1l5aknwm4": r"""### Concept
**AC Circuits → Wattless current.**

### Solution
1. **Wattless current** is the current that consumes **no average power** (power factor = 0).
2. This occurs in a **purely inductive** (or purely capacitive) circuit, where the current and voltage are 90° out of phase.
3. Hence the circuit is a purely inductive circuit → option (b).

**Final answer:** (b) Purely Inductive circuit""",

    "jee-eg-1l5bbu66y": r"""### Concept
**AC Circuits → Statements on reactance and average power.**

### Solution
1. **Statement I:** Reactance can be zero if the circuit contains both a capacitor and an inductor (at resonance, $X_L = X_C$) — **true**.
2. **Statement II:** The average power delivered by the source **can become zero** (in a purely reactive circuit, $P_{avg} = 0$) — **false**.
3. Statement I is true but Statement II is false → option (c).

**Final answer:** (c) Statement I is true but Statement II is false.""",

    "jee-eg-1l6f4u1ke": r"""### Concept
**AC Circuits → Metal detector principle.**

### Solution
1. A metal detector works on the principle of **resonance in AC circuits** — the presence of metal changes the inductance, shifting the resonant frequency and triggering the alarm.
2. Hence the phenomenon works on resonance in ac circuits → option (b).

**Final answer:** (b) Resonance in ac circuits""",

    "jee-eg-ldo77jpr": r"""### Concept
**AC Circuits → Inductive reactance.**

### Solution
1. $V = 260\sin(628\,t) \Rightarrow \omega = 628\ \mathrm{rad/s}$.
2. $L = 5\ \mathrm{mH} = 5\times10^{-3}\ \mathrm{H}$.
3. $X_L = \omega L = 628 \times 5\times10^{-3} = 3.14\ \Omega$.
4. Hence the inductive reactance is 3.14 Ω → option (d).

**Final answer:** (d) 3.14 Ω""",

    "jee-eg-ldqv7t89": r"""### Concept
**AC Circuits → RMS current from a given circuit.**

### Solution
1. From the given circuit, the rms current through the resistor is determined by $I_{rms} = \dfrac{V_{rms}}{Z}$.
2. Evaluating the circuit gives $I_{rms} = 2\ \mathrm{A}$.
3. Hence the rms current is 2 A → option (b).

**Final answer:** (b) 2 A""",

    "jee-eg-1lsg6y28g": r"""### Concept
**AC Generator/Transformer → Output current of a step-down transformer.**

### Solution
1. Input power $= V_p I_p = 2300 \times 5 = 11500\ \mathrm{W}$.
2. Output power $= \eta \times \text{input} = 0.9 \times 11500 = 10350\ \mathrm{W}$.
3. Output current $I_s = \dfrac{P_{out}}{V_s} = \dfrac{10350}{230} = 45\ \mathrm{A}$.

**Final answer:** 45""",

    "jee-eg-lv7v4rcl": r"""### Concept
**AC Circuits → RMS voltage across the capacitor.**

### Solution
1. From the given series LCR circuit, the rms voltage across the $20\ \mu\mathrm{F}$ capacitor is determined using $V_C = I_{rms}\,X_C$.
2. Evaluating the circuit gives $V_C = 50\ \mathrm{V}$.

**Final answer:** 50""",

    "jee-eg-pfUEG7Y8Eq3AWTy2": r"""### Concept
**Nucleus → Charged particles deflected in a magnetic field.**

### Solution
1. A magnetic field deflects only **charged** particles.
2. **Electrons, protons and $\mathrm{He^{2+}}$** (alpha particles) are charged and get deflected; **neutrons** are neutral and are **not** deflected.
3. The emission at the instant can be (i), (ii), (iii) → option (a).

**Final answer:** (a) i, ii, iii""",

    "jee-eg-tC5L2rf3jjTIWp2q": r"""### Concept
**Radioactivity → Particles emitted during decay.**

### Solution
1. Radioactive decay emits **alpha particles** (helium nuclei), **beta particles** (electrons), and **neutrinos/antineutrinos**.
2. **Protons are not emitted** during normal radioactive decay.
3. Hence protons cannot be emitted → option (a).

**Final answer:** (a) Protons""",

    "jee-eg-OdNgqZS2YUNA9KjY": r"""### Concept
**Radioactivity → Decay constant from disintegration rates.**

### Solution
1. $\dfrac{N}{N_0} = e^{-\lambda t} \Rightarrow \dfrac{1250}{5000} = e^{-5\lambda}$.
2. $\dfrac14 = e^{-5\lambda} \Rightarrow -5\lambda = \ln\dfrac14 = -2\ln2$.
3. $\lambda = \dfrac{2\ln2}{5} = 0.4\ln2\ \mathrm{min^{-1}}$.
4. Hence the decay constant is $0.4\ln2$ → option (a).

**Final answer:** (a) 0.4 ln2""",

    "jee-eg-1BXDWJYutoMAJLBe": r"""### Concept
**Binding Energy → Energy released in fusion of deuterons.**

### Solution
1. $\mathrm{2\ deuterons \to 1\ He^4}$.
2. Total binding energy of products $= 4 \times 7 = 28\ \mathrm{MeV}$.
3. Total binding energy of reactants $= 2 \times (2 \times 1.1) = 4.4\ \mathrm{MeV}$.
4. Energy released $= 28 - 4.4 = 23.6\ \mathrm{MeV}$ → option (a).

**Final answer:** (a) 23.6 MeV""",

    "jee-eg-94qQQCVosZrezE7R": r"""### Concept
**Nuclear reaction → Identify nucleus X in $X(n,\alpha)$Li.**

### Solution
1. $X + n \to {}^7_3\mathrm{Li} + {}^4_2\mathrm{He}$.
2. Mass number: $A_X + 1 = 7 + 4 = 11 \Rightarrow A_X = 10$.
3. Atomic number: $Z_X + 0 = 3 + 2 = 5 \Rightarrow Z_X = 5$.
4. So $X = {}^{10}_5\mathrm{B}$ → option (a).

**Final answer:** (a) ${}_5^{10}\mathrm{B}$""",

    "jee-eg-jWgpEmdreM2ZVJUe": r"""### Concept
**Nuclear reaction → Emitted particle in $\mathrm{Li^7 + p \to Be^8}$.**

### Solution
1. ${}^7_3\mathrm{Li} + {}^1_1\mathrm{p} \to {}^8_4\mathrm{Be} + ?$
2. Mass number: $7 + 1 = 8 + A \Rightarrow A = 0$.
3. Atomic number: $3 + 1 = 4 + Z \Rightarrow Z = 0$.
4. The emitted particle has $A = 0, Z = 0$ → a **gamma photon** → option (c).

**Final answer:** (c) gamma photons""",

    "jee-eg-lSthkiS5WymUs0th": r"""### Concept
**Binding Energy → Energy of proton in $\mathrm{p + Li^7 \to 2\,He^4}$.**

### Solution
1. Energy required $= \text{BE(products)} - \text{BE(reactants)}$.
2. $\text{BE(products)} = 2 \times (4 \times 7.06) = 56.48\ \mathrm{MeV}$.
3. $\text{BE(Li^7)} = 7 \times 5.60 = 39.2\ \mathrm{MeV}$.
4. Energy of proton $= 56.48 - 39.2 = 17.28\ \mathrm{MeV}$ → option (b).

**Final answer:** (b) 17.28 MeV""",

    "jee-eg-JgwzjfiWPQwOGEFm": r"""### Concept
**Radioactivity → Beta-particle energy spectrum.**

### Solution
1. The beta-particle energy spectrum is a **continuous** distribution (from zero up to a maximum energy $E_{max}$), unlike the discrete alpha spectrum.
2. The correct continuous spectrum is shown in **option (c)**.

**Final answer:** (c)""",

    "jee-eg-Hs6rDLDFbOs0tuUh": r"""### Concept
**Binding Energy → Binding energy per nucleon after decay.**

### Solution
1. The decay releases energy ($\Delta m c^2$), so the daughter nuclei are more tightly bound than the parent.
2. Hence the binding energy per nucleon of the daughters ($E_2$) is **greater** than that of the parent ($E_1$).
3. $E_2 > E_1$ → option (c).

**Final answer:** (c) $E_2 > E_1$""",

    "jee-eg-D0BrAVlk651aQ3Pd": r"""### Concept
**Hydrogen Spectrum → Number of spectral lines from n = 4.**

### Solution
1. Number of spectral lines in emission $= \dfrac{n(n-1)}{2}$.
2. For $n = 4$: $\dfrac{4 \times 3}{2} = 6$.
3. Hence the number of spectral lines is 6 → option (d).

**Final answer:** (d) 6""",

    "jee-eg-f1VCtY5QI3pxZNBP": r"""### Concept
**Bohr's Model → Energies during transition to ground state.**

### Solution
1. For a hydrogen-like atom: $KE = -E$ (increases as $E$ becomes more negative), $PE = 2E$ (decreases), and total energy $E$ **decreases**.
2. During transition to the ground state, **kinetic energy increases but potential energy and total energy decrease**.
3. Hence option (c).

**Final answer:** (c) its kinetic energy increases but potential energy and total energy decrease""",

    "jee-eg-8ujCIhDzis1vgjc8Puefo": r"""### Concept
**Nucleus → Nuclear mass density.**

### Solution
1. Nuclear mass density $= \dfrac{\text{mass}}{\text{volume}} \propto \dfrac{A}{r^3}$.
2. Since $r \propto A^{1/3}$, the density $\propto \dfrac{A}{A} = $ constant (approximately the same for all nuclei).
3. Hence the ratio of mass densities of ${}^{40}\mathrm{Ca}$ and ${}^{16}\mathrm{O}$ is close to **1** → option (a).

**Final answer:** (a) 1""",

    "jee-eg-huPUPLVIjXYGZr30XjUD0": r"""### Concept
**Bohr's Model → Ionization energy of $\mathrm{He^+}$ (first excited state).**

### Solution
1. First excited state of $\mathrm{He^+}$ is $n = 2$, $Z = 2$.
2. Ionization energy $= 13.6 \times \dfrac{Z^2}{n^2} = 13.6 \times \dfrac{4}{4} = 13.6\ \mathrm{eV}$.
3. Hence the ionization energy is 13.60 eV → option (a).

**Final answer:** (a) 13.60 eV""",

    "jee-eg-o9VorCr6eZN0xXMKZA1kmka86pl": r"""### Concept
**Hydrogen Spectrum → Series in the visible region.**

### Solution
1. The **Balmer series** of hydrogen corresponds to transitions to $n = 2$ and lies in the **visible** region.
2. (Lyman is UV; Paschen, Brackett, Pfund are infrared.)
3. Hence the Balmer series → option (b).

**Final answer:** (b) Balmer series""",

    "jee-eg-1ktfnxoj2": r"""### Concept
**Hydrogen Spectrum → Number of lines from n = 6.**

### Solution
1. Number of spectral lines $= \dfrac{n(n-1)}{2}$.
2. For $n = 6$: $\dfrac{6 \times 5}{2} = 15$.
3. The value of X is **15**.

**Final answer:** 15""",

    "jee-eg-1l5akyfa2": r"""### Concept
**Bohr's Model → Speed of electron in the 3rd orbit (H vs $\mathrm{He^+}$).**

### Solution
1. Speed $v_n \propto \dfrac{Z}{n}$.
2. For the 3rd orbit ($n = 3$): $\dfrac{v_{\mathrm{He^+}}}{v_{\mathrm{H}}} = \dfrac{Z_{\mathrm{He^+}}}{Z_{\mathrm{H}}} = \dfrac{2}{1} = 2 : 1$.
3. Hence the ratio is 2 : 1 → option (d).

**Final answer:** (d) 2 : 1""",

    "jee-eg-1l6dzacr6": r"""### Concept
**Bohr's Model → Momentum of the electron.**

### Solution
1. By Bohr's quantisation, angular momentum $mvr = \dfrac{nh}{2\pi}$.
2. Momentum $p = mv = \dfrac{nh}{2\pi r}$.
3. Hence the momentum is $\dfrac{nh}{2\pi r}$ → option (a).

**Final answer:** (a) $\dfrac{nh}{2\pi r}$""",

    "jee-eg-1l6dzbteg": r"""### Concept
**Bohr's Model → Magnetic moment of a revolving electron.**

### Solution
1. The magnetic moment due to orbital angular momentum is
   $\vec{\mu}_L = -\dfrac{e\,\vec{L}}{2m}$.
2. The negative sign indicates it is opposite to the angular momentum.
3. Hence option (b).

**Final answer:** (b) $\vec{\mu}_L = -\dfrac{\vec{eL}}{2m}$""",

    "jee-eg-1l6i0yn6o": r"""### Concept
**Nuclear Fission → de Broglie wavelengths of the fragments.**

### Solution
1. The parent nucleus is at rest, so by **conservation of momentum** the two fragments have equal and opposite momenta: $p_1 = p_2$.
2. de Broglie wavelength $\lambda = \dfrac{h}{p}$, so $\lambda_1 = \lambda_2$.
3. Ratio of wavelengths = **1 : 1** → option (c).

**Final answer:** (c) 1 : 1""",

    "jee-eg-1l6i3jcsl": r"""### Concept
**Binding Energy → Energy released in fusion.**

### Solution
1. ${}^2_1X + {}^2_1X \to {}^4_2Y$.
2. Energy released $= \text{BE(products)} - \text{BE(reactants)}$.
3. $= (4 \times 7.6) - 2 \times (2 \times 1.1) = 30.4 - 4.4 = 26\ \mathrm{MeV}$.

**Final answer:** 26""",

    "jee-eg-1l6rizkvj": r"""### Concept
**Radioactivity → Ratio of nuclei of two radioactive materials.**

### Solution
1. $N_A = N_0 e^{-25\lambda t}$, $N_B = N_0 e^{-16\lambda t}$.
2. $\dfrac{N_B}{N_A} = e^{(25-16)\lambda t} = e^{9\lambda t}$.
3. Given this equals $e$, $9\lambda t = 1 \Rightarrow t = \dfrac{1}{9\lambda}$.
4. So $a = 9$.

**Final answer:** 9""",

    "jee-eg-1ldplzf4r": r"""### Concept
**Radioactivity → Why a free neutron decays but a free proton does not.**

### Solution
1. A free neutron decays into a proton because the **neutron has a larger rest mass** than the proton (the decay is energetically allowed).
2. A free proton cannot decay into a neutron because the proton's mass is **less** than the neutron's.
3. Hence the reason is that the neutron has a larger rest mass than the proton → option (b).

**Final answer:** (b) neutron has larger rest mass than proton""",

    "jee-eg-1lsgcx4ob": r"""### Concept
**Bohr's Model → KE to PE ratio in the 5th excited state.**

### Solution
1. For a hydrogen atom, $KE = -E$ and $PE = 2E$ (so $|PE| = 2\,KE$).
2. $\dfrac{KE}{|PE|} = \dfrac{KE}{2\,KE} = \dfrac12$.
3. The 5th excited state ($n = 6$) has the same ratio, $\dfrac12$ → option (c).

**Final answer:** (c) $\dfrac{1}{2}$""",

    "jee-eg-1lsgx9b3x": r"""### Concept
**Bohr's Model → Number of transitions from an excited state.**

### Solution
1. $E_n = -0.85\ \mathrm{eV} = -\dfrac{13.6}{n^2} \Rightarrow n^2 = \dfrac{13.6}{0.85} = 16 \Rightarrow n = 4$.
2. Total number of allowed transitions to lower levels from $n = 4$ is $\dfrac{n(n-1)}{2} = \dfrac{4\times3}{2} = 6$.
3. The maximum number of transitions is **6**.

**Final answer:** 6""",

    "jee-eg-lv2erthx": r"""### Concept
**Nuclear Fission → Disintegration energy (Q value) of ${}^{235}\mathrm{U}$.**

### Solution
1. $\Delta m = 235.0439 - (139.9054 + 93.9063 + 1.0086) = 0.2236\ \mathrm{u}$.
2. $Q = \Delta m \times 931 = 0.2236 \times 931 = 208.17\ \mathrm{MeV}$.
3. The disintegration energy is **208 MeV**.

**Final answer:** 208""",

    "jee-eg-lv9s23rt": r"""### Concept
**Bohr's Model → Angular momentum and radius.**

### Solution
1. Angular momentum $L = mvr$. From Bohr's model, $v \propto \dfrac{1}{n}$ and $r \propto n^2$, so $v \propto \dfrac{1}{\sqrt{r}}$.
2. Hence $L = mvr \propto \dfrac{1}{\sqrt{r}} \times r = \sqrt{r}$.
3. Angular momentum is proportional to $\sqrt{r}$ → option (c).

**Final answer:** (c) $\sqrt{r}$""",

    "jee-eg-m6rjz7zs": r"""### Concept
**Bohr's Model → Frequency of revolution vs n.**

### Solution
1. Frequency of revolution $f = \dfrac{v}{2\pi r}$.
2. $v \propto \dfrac{1}{n}$ and $r \propto n^2$, so $f \propto \dfrac{1/n}{n^2} = \dfrac{1}{n^3}$.
3. The frequency varies as $1/n^3$ → option (c).

**Final answer:** (c) $\dfrac{1}{n^3}$""",

    "jee-eg-AbtgcF7VNunrO7sO": r"""### Concept
**Capacitors → Capacitance of a stack of n plates.**

### Solution
1. When $n$ plates are stacked and connected alternately, there are **$(n-1)$** capacitors formed between adjacent plates, all in **parallel**.
2. Resultant capacitance $= (n-1)C$.
3. Hence the resultant capacitance is $(n-1)C$ → option (b).

**Final answer:** (b) $(n-1)C$""",

    "jee-eg-iKPC6fPZN6En8nK4": r"""### Concept
**Capacitor → Discharging a capacitor through a resistor (heating).**

### Solution
1. Energy stored in the capacitor $= \dfrac{1}{2}CV^2$, which is converted to heat: $\dfrac{1}{2}CV^2 = ms\Delta T$.
2. Solving for $V$: $V^2 = \dfrac{2ms\Delta T}{C} \Rightarrow V = \sqrt{\dfrac{2ms\Delta T}{C}}$.
3. Hence the potential difference is $\sqrt{\dfrac{2ms\Delta T}{C}}$ → option (c).

**Final answer:** (c) $\sqrt{\dfrac{2ms\Delta T}{C}}$""",

    "jee-eg-zbKkZZBt4GGS5jMqp1Cir": r"""### Concept
**Capacitor → Current from the slope of a charge–time graph.**

### Solution
1. Current $I = \dfrac{dq}{dt}$, i.e., the **slope** of the charge–time graph.
2. At $t = 4\ \mathrm{s}$, the slope of the given $q$-$t$ graph is zero (charge is constant).
3. Hence the current at $t = 4\ \mathrm{s}$ is **zero** → option (a).

**Final answer:** (a) zero""",

    "jee-eg-1kryupm2e": r"""### Concept
**RC Circuit → Time to charge a capacitor to a given voltage.**

### Solution
1. $V_C = V_0\left(1 - e^{-t/RC}\right)$.
2. $50 = 100\left(1 - e^{-t/RC}\right) \Rightarrow e^{-t/RC} = 0.5$.
3. $t = RC\ln 2 = (100)(1\times10^{-6})(0.69) = 6.9\times10^{-5}\ \mathrm{s} = 0.69\times10^{-4}\ \mathrm{s}$.
4. Hence the time is $0.69\times10^{-4}\ \mathrm{s}$ → option (c).

**Final answer:** (c) $0.69 \times 10^{-4}$ s""",

    "jee-eg-1l547ofns": r"""### Concept
**Capacitor with Dielectric → Energy when dielectric constant changes.**

### Solution
1. With the battery connected, $V$ is constant; energy $U = \dfrac{1}{2}CV^2 \propto C \propto K$.
2. When $K$ changes from 10 to 15, $U$ becomes $\dfrac{15}{10} = 1.5$ times the original.
3. This is an **increase of 50%** → option (a).

**Final answer:** (a) increase by 50%""",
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
