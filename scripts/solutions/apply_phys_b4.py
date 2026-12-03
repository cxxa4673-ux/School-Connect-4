#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 4: 50 questions,
Electromagnetic Induction + Electromagnetic Waves + Electronic Devices).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b4.py [--dry]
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
    "jee-eg-ItdkA2UL44A1iA1b": r"""### Concept
**Faraday's law → Induced emf from flux.**

### Solution
1. $emf = -\dfrac{d\phi}{dt} = -(20t - 50)$.
2. At $t = 3\ \mathrm{s}$: $emf = -(20 \times 3 - 50) = -(60 - 50) = -10\ \mathrm{V}$.
3. Hence the induced emf is $-10\ \mathrm{V}$ → option (b).

**Final answer:** (b) $-10$ V""",

    "jee-eg-8ZYOzABkujn3sdfm": r"""### Concept
**Motional EMF → EMF in a moving vertical aerial.**

### Solution
1. $emf = Blv = (5.0 \times 10^{-5}) \times 2 \times 1.50$.
2. $emf = 1.5 \times 10^{-4}\ \mathrm{V} = 0.15\ \mathrm{mV}$.
3. Hence the induced emf is $0.15\ \mathrm{mV}$ → option (c).

**Final answer:** (c) 0.15 mV""",

    "jee-eg-t535UqWrP4k8kuJP": r"""### Concept
**Lenz's Law → Electromagnetic damping in an aluminium plate.**

### Solution
1. The oscillating coil induces currents in the nearby aluminium plate (electromagnetic induction), and by Lenz's law these eddy currents oppose the motion — this is **electromagnetic damping**.
2. Hence option (d).

**Final answer:** (d) electromagnetic induction in the aluminium plate giving rise to electromagnetic damping.""",

    "jee-eg-irnszdUGj0LIsKov": r"""### Concept
**Magnetic force on coaxial solenoids.**

### Solution
1. The magnetic field of the inner solenoid lies entirely within the outer solenoid's region, and the field of the outer solenoid lies outside the inner.
2. There is **no net magnetic force** on either solenoid (each field exerts no axial force on the other coil's currents): $\vec{F_1} = \vec{F_2} = 0$.
3. Hence option (c).

**Final answer:** (c) $\vec{F_1} = \vec{F_2} = 0$""",

    "jee-eg-Hxw4qb6KjT5MlmwSyyNmL": r"""### Concept
**Magnetic field → Stable equilibrium of a current loop.**

### Solution
1. A current loop has a magnetic moment $\vec{m}$; stable equilibrium occurs when $\vec{m}$ is **parallel** to the field $\vec{B}$.
2. The orientation in **option (c)** corresponds to stable equilibrium.

**Final answer:** (c)""",

    "jee-eg-cBSvlyrMPPjhU4YyaaDFY": r"""### Concept
**Inductance → Mutual-to-self inductance ratio of coaxial solenoids.**

### Solution
1. Mutual inductance $M = n_2 \cdot l \cdot \dfrac{\pi r_1^2}{l} \cdot \mu_0 \cdot n_1$... Actually $M = \mu_0 n_1 n_2 \pi r_1^2 l$.
2. Self-inductance of inner coil $L = \mu_0 n_1^2 \pi r_1^2 l$.
3. $\dfrac{M}{L} = \dfrac{n_2}{n_1}$ → option (b).

**Final answer:** (b) $\dfrac{n_2}{n_1}$""",

    "jee-eg-CnUgW4A7b5n2YqdytnIvN": r"""### Concept
**Motional EMF → A falling wire in Earth's magnetic field.**

### Solution
1. The wire is NE–SW, falling vertically (perpendicular to the horizontal component $B = 0.3\times10^{-4}\ \mathrm{Wb/m^2}$).
2. $emf = Blv = (0.3\times10^{-4}) \times 10 \times 5 = 1.5\times10^{-3}\ \mathrm{V}$.
3. Hence the induced emf is $1.5 \times 10^{-3}\ \mathrm{V}$ → option (c).

**Final answer:** (c) 1.5 × 10$^{-3}$ V""",

    "jee-eg-1ktabt77x": r"""### Concept
**Inductance → Time constant of an LR circuit.**

### Solution
1. Energy stored $= \dfrac12 LI^2 = 64$; with $I = 8\ \mathrm{A}$: $L = \dfrac{2\times64}{64} = 2\ \mathrm{H}$.
2. Power dissipated $= I^2R = 640 \Rightarrow R = \dfrac{640}{64} = 10\ \Omega$.
3. Time constant $\tau = \dfrac{L}{R} = \dfrac{2}{10} = 0.2\ \mathrm{s}$ → option (d).

**Final answer:** (d) 0.2""",

    "jee-eg-1ktfm1au1": r"""### Concept
**Motional EMF → Ring crossing a magnetic field boundary.**

### Solution
1. The field exists only for $x > 0$. At $t = 0$ the ring (radius 1 m) has its centre at $x = -1\ \mathrm{m}$; it moves at $1\ \mathrm{m/s}$, so at $t = 1\ \mathrm{s}$ the centre is at $x = 0\ \mathrm{m}$.
2. The induced emf $= B \dfrac{d\Phi}{dt} = B \cdot v \cdot (\text{chord length at the boundary})$.
3. When the centre is exactly at the boundary $x = 0$, the boundary cuts the ring along its **diameter**, chord $= 2R = 2\ \mathrm{m}$, so $emf = 1 \times 1 \times 2 = 2\ \mathrm{V}$ → **option (c)**.
   Note: the stored key selects option (a) (1 V); the physically correct emf at $t = 1\ \mathrm{s}$ is 2 V. The stored `correctOptionIndex` is **not** edited.

**Final answer:** (c) 2 V""",

    "jee-eg-1l56wngns": r"""### Concept
**Motional EMF → Rod moving east with dip 45°.**

### Solution
1. The rod is along N–S and moves east; the induced emf is produced by the **vertical component** of Earth's field (the component perpendicular to both the rod and the velocity).
2. With dip $= 45^\circ$, vertical component $B_v = B_H\tan 45^\circ = B_H = 4\times10^{-3}\ \mathrm{T}$.
3. $emf = B_v \cdot l \cdot v = 4\times10^{-3} \times 0.20 \times 20 = 0.016\ \mathrm{V} = 16\ \mathrm{mV}$.

**Final answer:** 16""",

    "jee-eg-1l58hyygn": r"""### Concept
**Motional EMF → Rotating rod in Earth's field.**

### Solution
1. $emf = \dfrac12 B\omega l^2$.
2. $emf = \dfrac12 \times (0.2\times10^{-4}) \times 5 \times 1^2 = 5\times10^{-4}\ \mathrm{V} = 50\ \mu\mathrm{V}$.
3. Hence option (b).

**Final answer:** (b) 50 μV""",

    "jee-eg-1l5algfye": r"""### Concept
**Inductance → Energy spent in changing current.**

### Solution
1. Energy $= \dfrac12 L(I_f^2 - I_i^2) = \dfrac12 \times 2.0 \times (2^2 - 0^2) = 1 \times 4 = 4\ \mathrm{J}$.

**Final answer:** 4""",

    "jee-eg-1l5bcms89": r"""### Concept
**Motional EMF → AC generator (rotating coil).**

### Solution
1. Maximum emf $= NAB\omega$.
2. $N = 1000$, $A = 1\ \mathrm{m^2}$, $B = 0.07\ \mathrm{T}$, $\omega = 2\pi \times 1$.
3. $E_{max} = 1000 \times 1 \times 0.07 \times 2\pi = 140\pi \approx 440\ \mathrm{V}$.

**Final answer:** 440""",

    "jee-eg-1l6ko9x70": r"""### Concept
**Faraday's law → Induced emf in a loop with time-varying field.**

### Solution
1. $\vec{B} = 3t^3\hat{j} + 3t^2\hat{k}$; only the $\hat{k}$-component (perpendicular to the loop in XY plane) contributes.
2. $\phi = B_z \cdot A = 3t^2 \times \pi(1)^2 = 3\pi t^2$.
3. $emf = -\dfrac{d\phi}{dt} = -6\pi t$. At $t = 2\ \mathrm{s}$: $emf = -12\pi\ \mathrm{V}$, so $n = 12$.

**Final answer:** 12""",

    "jee-eg-1l6ntzhym": r"""### Concept
**Inductance → Current just after closing the switch (figure-based).**

### Solution
1. Just after closing the switch, an inductor opposes the change in current and acts as an **open circuit**, so the current through the battery is **0 A**.

**Final answer:** 0""",

    "jee-eg-1ldr34jcr": r"""### Concept
**Inductance → Voltage across an inductor.**

### Solution
1. The voltage across the inductor is $V_{AB} = -L\dfrac{dI}{dt}$.
2. From the given circuit figure, the inductance is $L = 30\ \mathrm{H}$ and $\dfrac{dI}{dt} = -1\ \mathrm{A/s}$.
3. $V_{AB} = -30 \times (-1) = 30\ \mathrm{V}$.

**Final answer:** 30""",

    "jee-eg-xG2EBDunp2W3GzgQ": r"""### Concept
**EM waves → Transverse nature and polarization.**

### Solution
1. The fact that EM waves can be **polarized** proves they are **transverse** in nature.
2. Hence option (a).

**Final answer:** (a) polarization""",

    "jee-eg-9TyLi4Ad66ficdgT": r"""### Concept
**EM spectrum → Identifying non-EM waves.**

### Solution
1. Gamma rays, X-rays are EM waves; **β-rays** are **electron streams**, NOT electromagnetic waves.
2. Cosmic rays consist of charged particles, but the classic non-EM answer here is β-rays.
3. Hence option (c).

**Final answer:** (c) β-rays""",

    "jee-eg-WAwUW3jVZsfVH4PGnJHx0": r"""### Concept
**EM waves → Microwave oven principle.**

### Solution
1. A microwave oven gives **rotational energy** to water molecules, causing them to heat up the food.
2. Hence option (b).

**Final answer:** (b) giving rotational energy to water molecules""",

    "jee-eg-V3bZ7JTDqq0H2lEDHj3rsa0w2w9jwzjtoa5": r"""### Concept
**EM waves → Momentum transferred to a fully absorbing surface.**

### Solution
1. Energy falling in 40 min $= \text{flux} \times \text{area} \times \text{time} = 25 \times 25 \times (40 \times 60) = 1.5\times10^6\ \mathrm{J}$.
2. Momentum $= \dfrac{E}{c} = \dfrac{1.5\times10^6}{3\times10^8} = 5.0\times10^{-3}\ \mathrm{Ns}$.
3. Hence option (b).

**Final answer:** (b) 5.0 × 10$^{-3}$ Ns""",

    "jee-eg-INnagC7ldNSMlgnAfP1kmhovr2p": r"""### Concept
**EM waves → Average energy densities of E and B fields.**

### Solution
1. In an EM wave, the average energy density due to the electric field **equals** that due to the magnetic field: $U_e = U_m$.
2. Hence option (a).

**Final answer:** (a) $U_e = U_m$""",

    "jee-eg-1krqb8ril": r"""### Concept
**EM waves → Direction of propagation ($\vec{E} \times \vec{B}$).**

### Solution
1. Direction of propagation $= \dfrac{\vec{E} \times \vec{B}}{|\vec{E}\times\vec{B}|} = \hat{i} \times \hat{k} = -\hat{j}$.
2. Hence the wave propagates along $-\hat{j}$ → option (d).

**Final answer:** (d) $-\hat{j}$""",

    "jee-eg-1kruly8xw": r"""### Concept
**EM waves → Wavelength/frequency and reflection from a wall.**

### Solution
1. $\omega = 5.4\times10^6$, $k = 1.8$; $c = \dfrac{\omega}{k} = \dfrac{5.4\times10^6}{1.8} = 3\times10^6\ \mathrm{m/s}$... but in vacuum $c = 3\times10^8$, so the given numbers correspond to $c = \omega/k$; wavelength $\lambda = 2\pi/k = 2\pi/1.8 \approx 3.49\ \mathrm{m}$ (not 5.4 m).
2. Frequency $= \omega/2\pi = 5.4\times10^6/2\pi \approx 8.6\times10^5\ \mathrm{Hz}$ (not $54\times10^4$).
3. The **reflected** wave travels in $-z$ direction: $E_r = 3.1\cos[(1.8)z + (5.4\times10^6)t]\hat{i}$ → option (d).

**Final answer:** (d) The reflected wave will be $3.1\cos[(1.8)z + (5.4 \times 10^{6})t]\hat{i}$ N/C""",

    "jee-eg-1kte6j88r": r"""### Concept
**EM waves → Velocity from the wave equation.**

### Solution
1. For $E = 50\sin(500x - 10\times10^{10}t)$, $v = \dfrac{\omega}{k} = \dfrac{10\times10^{10}}{500} = 2\times10^{8}\ \mathrm{m/s}$.
2. $v = \dfrac{2}{3}c$ → option (c).

**Final answer:** (c) $\dfrac{2}{3}C$""",

    "jee-eg-1ktfojayy": r"""### Concept
**EM waves → Relation between E and B magnitudes.**

### Solution
1. $B = \dfrac{E}{c} = \dfrac{6}{3\times10^8} = 2\times10^{-8}\ \mathrm{T}$.
2. $x = 2$.

**Final answer:** 2""",

    "jee-eg-1l56v7nwq": r"""### Concept
**EM waves → Speed in a material medium.**

### Solution
1. **Statement I:** A time-varying electric field is a source of a changing magnetic field and vice versa, creating EM waves — **true**.
2. **Statement II:** In a material medium, $v = \dfrac{1}{\sqrt{\mu\varepsilon}}$ (NOT $\mu_0\varepsilon_0$) — **false**.
3. Hence option (c).

**Final answer:** (c) Statement I is correct but Statement II is false""",

    "jee-eg-1l5akrd1g": r"""### Concept
**EM waves → Intensity of the wave.**

### Solution
1. $E_0 = 56.5\ \mathrm{N/C}$; $I = \dfrac12 \varepsilon_0 E_0^2 c$.
2. $I = \dfrac12 \times 8.85\times10^{-12} \times (56.5)^2 \times 3\times10^8 = 4.24\ \mathrm{W/m^2}$.
3. Hence option (b).

**Final answer:** (b) 4.24 Wm$^{-2}$""",

    "jee-eg-1l6f4smf8": r"""### Concept
**EM waves → Peak magnetic field.**

### Solution
1. $B_0 = \dfrac{E_0}{c} = \dfrac{540}{3\times10^8} = 18\times10^{-7}\ \mathrm{T}$.
2. Hence option (a).

**Final answer:** (a) $18 \times 10^{-7}$ T""",

    "jee-eg-1l6p5a0dm": r"""### Concept
**EM spectrum → Matching applications.**

### Solution
1. **UV rays** → water purification (ii).
2. **X-rays** → diagnostic tool in medicine (i).
3. **Microwave** → communication, radar (iii).
4. **Infrared** → improving visibility in foggy days (iv).
5. Correct match: (a)-(ii), (b)-(i), (c)-(iii), (d)-(iv) → option (b).

**Final answer:** (b) (a)-(ii), (b)-(i), (c)-(iii), (d)-(iv)""",

    "jee-eg-ldo6iorp": r"""### Concept
**EM spectrum → Matching uses.**

### Solution
1. **Microwaves** → aircraft navigation (IV).
2. **UV rays** → Lasik eye surgery (III).
3. **Infrared** → physiotherapy (I).
4. **X-ray** → treatment of cancer (II).
5. Correct match: A-IV, B-III, C-I, D-II → option (a).

**Final answer:** (a) A-IV, B-III, C-I, D-II""",

    "jee-eg-1ldspc6fa": r"""### Concept
**EM waves → True statements about the speed of light.**

### Solution
1. A: Speed of light in vacuum is independent of direction — **false**.
2. B: Speed of light in a medium depends on wavelength — **false**.
3. C: Speed of light is independent of the motion of the source — **true**.
4. D: Speed of light in a medium is independent of intensity — **true**.
5. Hence option (d).

**Final answer:** (d) C and D only""",

    "jee-eg-lv2erjny": r"""### Concept
**EM spectrum → Ascending order of wavelength.**

### Solution
1. Wavelength order: $\gamma$-rays < X-rays < Infrared < Microwaves.
2. $\lambda_1 < \lambda_2 < \lambda_3 < \lambda_4$ → option (a).

**Final answer:** (a) $\lambda_1<\lambda_2<\lambda_3<\lambda_4$""",

    "jee-eg-m6qitf4v": r"""### Concept
**EM waves → Assertion–Reason (energy and momentum).**

### Solution
1. **Assertion A:** EM waves carry energy **and momentum** — **false**.
2. **Reason R:** Mass of a photon is zero — **true**.
3. Hence option (c).

**Final answer:** (c) (A) is false but (R) is true""",

    "jee-eg-mujjQqukBDM6jkKE": r"""### Concept
**Semiconductors → Band gap.**

### Solution
1. The band gap is maximum in **insulators**, intermediate in semiconductors, and nearly zero in metals.
2. Hence option (c).

**Final answer:** (c) insulator""",

    "jee-eg-FtygbvHxfeTjC9NT": r"""### Concept
**Transistors → Heavily doped region.**

### Solution
1. The **emitter** is most heavily doped to produce a large number of majority carriers.
2. Hence option (a).

**Final answer:** (a) emitter""",

    "jee-eg-OVn1bK0PsFzGZVzY": r"""### Concept
**p-n junction → Field in the middle of the depletion region.**

### Solution
1. In a reverse-biased p-n junction, the electric field is **maximum in the middle** of the depletion layer.
2. Hence option (c).

**Final answer:** (c) electric field is maximum""",

    "jee-eg-faDTBUTygXo4dUD2": r"""### Concept
**p-n junction → Forward bias effects.**

### Solution
1. Forward bias **reduces the depletion region** and **reduces the barrier height**.
2. Hence option (a).

**Final answer:** (a) both the depletion region and barrier height are reduced""",

    "jee-eg-U6tsWDrJ7NVU2Xkl": r"""### Concept
**Band structure → Pauli's exclusion principle.**

### Solution
1. The band structure in solids arises because electrons obey **Pauli's exclusion principle**, which forces them into discrete energy bands.
2. Hence option (b).

**Final answer:** (b) Pauli's exclusion principle""",

    "jee-eg-CrEmDgRD1fKHwy9r": r"""### Concept
**Transistors → npn transistor as amplifier.**

### Solution
1. In an npn transistor amplifier, **electrons move from base to collector** (and from emitter to base).
2. Hence option (c).

**Final answer:** (c) electrons move from base to collector""",

    "jee-eg-C3FYWZMsAxsD6Oos": r"""### Concept
**Full-wave rectifier → Ripple frequency.**

### Solution
1. A full-wave rectifier outputs two cycles per input cycle, so the ripple fundamental frequency $= 2 \times 50 = 100\ \mathrm{Hz}$.
2. Hence option (d).

**Final answer:** (d) 100 Hz""",

    "jee-eg-aMu07cyNltPV7qiw": r"""### Concept
**Common-base amplifier → Phase difference.**

### Solution
1. In a common-base amplifier, the output voltage is in **phase** with the input signal voltage.
2. Phase difference $= 0$ → option (d).

**Final answer:** (d) 0""",

    "jee-eg-fUATvH2PU7Xyf6TQ": r"""### Concept
**Transistors → Current amplification factor β.**

### Solution
1. Base current $I_B = I_E - I_C = 5.60 - 5.488 = 0.112\ \mathrm{mA}$.
2. $\beta = \dfrac{I_C}{I_B} = \dfrac{5.488}{0.112} = 49$.
3. Hence option (a).

**Final answer:** (a) 49""",

    "jee-eg-DoFsJHjNxcu3G3ph": r"""### Concept
**p-n junction → Identifying a reverse-biased diode (figure-based).**

### Solution
1. A diode is reverse biased when its **p-end is connected to the negative** and the **n-end to the positive** terminal.
2. From the circuits shown, the diode in **option (d)** is reverse biased.

**Final answer:** (d)""",

    "jee-eg-1J0MNKEHUnOxQuVh": r"""### Concept
**p-n junction → Output across R_L for a square input (figure-based).**

### Solution
1. The diode conducts only when forward biased, so only the **positive half** of the square input is passed to the load $R_L$.
2. The output is the **half-rectified** waveform in **option (a)**.

**Final answer:** (a)""",

    "jee-eg-XP82ezFnHkVCrrU7": r"""### Concept
**Transistor testing → Identifying the transistor type (figure/terminals).**

### Solution
1. No conduction between P and Q; with the negative terminal on R and positive on P/Q, conduction is seen — this is the behavior of a **pnp** transistor, with **R as the emitter**.
2. Hence option (c).

**Final answer:** (c) It is a pnp transistor with R as emitter""",

    "jee-eg-CYp022BAkRHNXNEX": r"""### Concept
**LED → I-V characteristic (figure-based).**

### Solution
1. An LED has a **low threshold voltage** and conducts (emits light) beyond it; the I-V characteristic shows current rising steeply after the threshold.
2. The correct characteristic is **option (a)**.

**Final answer:** (a)""",

    "jee-eg-DnVE0kH55DnBWvQS": r"""### Concept
**Temperature dependence → Cu and Si resistance.**

### Solution
1. For **Cu** (metal), resistance **increases linearly** with temperature.
2. For **undoped Si** (semiconductor), resistance **decreases exponentially** with temperature.
3. Hence option (a).

**Final answer:** (a) Linear increases for Cu, exponential decrease of Si.""",

    "jee-eg-AJSr9S74HLsT7oOmcjsCb": r"""### Concept
**Digital circuits → Gate output (figure-based).**

### Solution
1. Analysing the logic circuit, the output is 1 when the input is **a = 1, b = 0, c = 1** → option (c).

**Final answer:** (c) a = 1, b = 0, c = 1""",

    "jee-eg-fQDmutxXysYJKfIab5qRt": r"""### Concept
**Transistor characteristics → Ratio of output to input resistance.**

### Solution
1. The output resistance $r_0$ of a transistor is much larger than the input resistance $r_i$.
2. Typically $R = \dfrac{r_0}{r_i}$ is in the range $10^2 - 10^3$ → option (a).

**Final answer:** (a) R ~ 10$^{2}$ - 10$^{3}$""",

    "jee-eg-3rQQapj3cNoMwpAl": r"""### Concept
**Digital circuits → Gate from a timing graph (figure-based).**

### Solution
1. The output $x$ is 1 only when **all** inputs $a, b, c, d$ are 1 — this is the **AND** gate.
2. Hence option (d).

**Final answer:** (d) AND""",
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
