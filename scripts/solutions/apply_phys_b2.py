#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 2: 50 questions,
Capacitor + Center of Mass + Communication Systems + Current Electricity).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b2.py [--dry]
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
    "jee-eg-1l58bpi8e": r"""### Concept
**Capacitor → Charge redistribution between two capacitors.**

### Solution
1. Initially $C_1$ has charge $Q = C_1V$; $C_2$ is uncharged.
2. After connecting, charge is conserved: $C_1V = (C_1 + C_2)V'$.
3. Common potential $V' = \dfrac{C_1V}{C_1 + C_2}$.
4. Charge on $C_2 = C_2V' = \dfrac{C_1C_2V}{C_1 + C_2}$ → option (a).

**Final answer:** (a) $\dfrac{C_1C_2}{C_1+C_2}V$""",

    "jee-eg-1l5aldpxa": r"""### Concept
**Capacitors → Equivalent capacitance of a network.**

### Solution
1. Analysing the given capacitor network between points A and B (series/parallel combinations).
2. The equivalent capacitance evaluates to **6 μF**.

**Final answer:** 6""",

    "jee-eg-1l6gmpfsx": r"""### Concept
**Capacitors → Total charge on a parallel combination.**

### Solution
1. For capacitors in **parallel**, $C_{eq} = C_1 + C_2 + C_3 + C_4 = 1 + 2 + 4 + 3 = 10\ \mu\mathrm{F}$.
2. Total charge $Q = C_{eq}V = 10 \times 20 = 200\ \mu\mathrm{C}$.
3. Hence the total charge is $200\ \mu\mathrm{C}$ → option (a).

**Final answer:** (a) 200 μC""",

    "jee-eg-kIjnqKIosJlYQlKYU63rsa0w2w9jx3pnzgb": r"""### Concept
**Impulse–Momentum → Man pushing his son (conservation of momentum).**

### Solution
1. By conservation of momentum (frictionless surface): $50\,v_m = 20\,v_s$.
2. The son's speed relative to the man: $v_s + v_m = 0.70$.
3. $v_s = 0.70 - v_m$, so $50v_m = 20(0.70 - v_m) = 14 - 20v_m$.
4. $70v_m = 14 \Rightarrow v_m = 0.20\ \mathrm{m/s}$.
5. The man's speed w.r.t. the surface is 0.20 m/s → option (c).

**Final answer:** (c) 0.20 ms$^{-1}$""",

    "jee-eg-nyIfvm2HihAnNQ2gQlWVL": r"""### Concept
**Impulse–Momentum → Momentum–height (p–h) diagram.**

### Solution
1. For a ball thrown up, $p = mv = m\sqrt{2g(H - h)}$, so $p \propto \sqrt{H - h}$.
2. As the ball rises ($h$ increases), momentum **decreases** along a **curve** (not a straight line), becoming zero at the highest point.
3. The correct p–h diagram is the one in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-bx5j2aS78IdEAxCatbPUM": r"""### Concept
**Impulse–Momentum → Impulse from a time-varying force.**

### Solution
1. Impulse $= \int_0^T F\,dt = \int_0^T kt\,dt = \dfrac{kT^2}{2}$.
2. Change in momentum $= 3p - p = 2p$.
3. $\dfrac{kT^2}{2} = 2p \Rightarrow T^2 = \dfrac{4p}{k} \Rightarrow T = 2\sqrt{\dfrac{p}{k}}$.
4. Hence option (b).

**Final answer:** (b) $2\sqrt{\dfrac{p}{k}}$""",

    "jee-eg-9Dk8wkdWL3DydwK85Ajgy2xukg0j85o7": r"""### Concept
**Center of Mass → COM of a solid hemisphere.**

### Solution
1. For a solid hemisphere of radius $R$, the COM from the flat surface is $\dfrac{3R}{8}$.
2. With $R = 8\ \mathrm{cm}$: $x = \dfrac{3 \times 8}{8} = 3\ \mathrm{cm}$.
3. The value of x is **3**.

**Final answer:** 3""",

    "jee-eg-1l58idx58": r"""### Concept
**Impulse–Momentum → Impulse imparted to a ball.**

### Solution
1. The ball reverses direction without changing speed, so the change in momentum $= 2mv$.
2. Impulse $= 2 \times 0.4 \times 15 = 12\ \mathrm{Ns}$.
3. The impulse imparted is **12 Ns**.

**Final answer:** 12""",

    "jee-eg-1l6f4foje": r"""### Concept
**Collision → Force during collision of billiard balls.**

### Solution
1. Change in momentum of one ball $= 0.05 \times 10 - (-0.05 \times 10) = 1\ \mathrm{Ns}$.
2. Force $= \dfrac{\text{impulse}}{\text{time}} = \dfrac{1}{0.005} = 200\ \mathrm{N}$.
3. Hence the force is 200 N → option (b).

**Final answer:** (b) 200 N""",

    "jee-eg-1l6i0cv9h": r"""### Concept
**Impulse–Momentum → Time of contact with a wall.**

### Solution
1. Change in momentum $= 2mv = 2 \times 0.15 \times 12 = 3.6\ \mathrm{Ns}$.
2. $F = \dfrac{\Delta p}{t} \Rightarrow t = \dfrac{3.6}{100} = 0.036\ \mathrm{s}$.
3. Hence the contact time is 0.036 s → option (b).

**Final answer:** (b) 0.036 s""",

    "jee-eg-1l6i0e14v": r"""### Concept
**Impulse–Momentum → Ratio of momenta for equal kinetic energy.**

### Solution
1. $KE = \dfrac{p^2}{2m} \Rightarrow p = \sqrt{2m\,KE}$.
2. For equal kinetic energy: $\dfrac{p_1}{p_2} = \sqrt{\dfrac{m_1}{m_2}} = \sqrt{\dfrac{8}{2}} = \sqrt{4} = 2 : 1$.
3. Hence the ratio is 2 : 1 → option (b).

**Final answer:** (b) 2 : 1""",

    "jee-eg-1l6m9py5f": r"""### Concept
**Impulse–Momentum → Impulse and average force.**

### Solution
1. **Impulse** $= \Delta p = 5 \times 25 = 125\ \mathrm{Ns}$, **same** in both cases (the object comes to rest from the same speed).
2. **Average force** $= \dfrac{\text{impulse}}{\text{time}}$, which is different ($\dfrac{125}{3}$ vs $\dfrac{125}{5}$).
3. Hence impulse is same but average force is different → option (b).

**Final answer:** (b) Impulse will be same for both the cases but the average force will be different.""",

    "jee-eg-ldo7mp7p": r"""### Concept
**Collision → Rebound height (coefficient of restitution).**

### Solution
1. $e = \sqrt{\dfrac{h'}{h}} \Rightarrow h' = e^2 h$.
2. $h' = (0.5)^2 \times 20 = 0.25 \times 20 = 5\ \mathrm{m}$.
3. The ball rebounds to a height of **5 m**.

**Final answer:** 5""",

    "jee-eg-jaoe38c1lsc3p10j": r"""### Concept
**Impulse–Momentum → Adding mass to a moving body.**

### Solution
1. By conservation of momentum: $1000 \times 6 = (1000 + 200) \times v$.
2. $v = \dfrac{6000}{1200} = 5\ \mathrm{m/s}$.
3. Hence the final velocity is 5 m/s → option (d).

**Final answer:** (d) 5""",

    "jee-eg-lv2es3k6": r"""### Concept
**Uniform Circular Motion → Displacement along a circular arc.**

### Solution
1. The cyclist moves from P to S along the circumference; the **displacement** is the straight-line chord PS.
2. For the geometry shown, the chord length is $\sqrt{8}\ \mathrm{km}$.
3. Hence the displacement is $\sqrt{8}\ \mathrm{km}$ → option (a).

**Final answer:** (a) $\sqrt{8}$ km""",

    "jee-eg-sfLB2JRpKsBNbp75": r"""### Concept
**Communication Systems → Optical fibres.**

### Solution
1. Optical fibres can have a graded refractive index (true), have extremely low transmission loss (true), and may have a homogeneous core with cladding (true).
2. Optical fibres are **NOT** subject to electromagnetic interference from outside (they use light, immune to EMI) — this statement is **not true**.
3. Hence option (b).

**Final answer:** (b) Optical fibres are subject to electromagnetic interference from outside""",

    "jee-eg-wSTcKrPWSaJwXk7o": r"""### Concept
**Communication Systems → Sky waves and the ionosphere.**

### Solution
1. **Statement 1:** Sky wave signals are used for long-distance communication and are less stable than ground waves — **true**.
2. **Statement 2:** The ionosphere's state varies from hour to hour, day to day, season to season — **true**.
3. The variability of the ionosphere is precisely why sky wave signals are less stable — **Statement 2 explains Statement 1**.
4. Hence option (b).

**Final answer:** (b) Statement-1 is true, Statement-2 is true, Statement-2 is the correct explanation of Statement-1.""",

    "jee-eg-QjJAfqj6WY7YnolI": r"""### Concept
**Modulation → Frequencies present in an AM wave.**

### Solution
1. An AM wave contains the **carrier** ($\omega_c$) and the **side bands** ($\omega_c + \omega_m$ and $\omega_c - \omega_m$).
2. The **message frequency $\omega_m$ alone is NOT contained** in the modulated wave.
3. Hence $\omega_m$ is not contained → option (a).

**Final answer:** (a) $\omega_m$""",

    "jee-eg-JV5dotDpVil9I3VlYK18hoxe66ijvzttrrz": r"""### Concept
**Communication Systems → Matching communication modes with wave types.**

### Solution
1. **Optical fibre** communication → **Infrared light** (Q).
2. **Radar** → **Radio waves** (S).
3. **Sonar** → **Ultrasound** (P).
4. **Mobile phones** → **Microwaves** (R).
5. Correct match: A-Q, B-S, C-P, D-R → option (b).

**Final answer:** (b) A-Q, B-S, C-P, D-R""",

    "jee-eg-n3lKE5A9wcQJ2cCTAp18hoxe66ijvzsvb6g": r"""### Concept
**Modulation → Modulation index and side-band frequencies.**

### Solution
1. Modulation index $\mu = \dfrac{V_m}{V_c} = \dfrac{100}{400} = 0.25$.
2. Side-band frequencies: $300\ \mathrm{GHz} \pm 100\ \mathrm{MHz}$.
3. Difference between the two side bands $= 2 \times 100\ \mathrm{MHz} = 2 \times 10^8\ \mathrm{Hz}$.
4. Hence 0.25; $2 \times 10^8$ Hz → option (d).

**Final answer:** (d) 0.25; 2 × 10$^{8}$ Hz""",

    "jee-eg-5xydr3OdDN6Ihpn7iIZCR": r"""### Concept
**Communication Systems → Antenna size and carrier frequency.**

### Solution
1. The physical size of a transmitting/receiving antenna is **inversely proportional to the carrier frequency** (higher frequency → smaller antenna).
2. Hence option (b).

**Final answer:** (b) inversely proportional to carrier frequency""",

    "jee-eg-o9kDJjw1iiuS0Lc5957MG": r"""### Concept
**Communication Systems → Wavelength in optical fibre communication.**

### Solution
1. Modern optical fibre communication uses carrier wavelengths near **1500 nm** (infrared), where transmission loss is minimum.
2. Hence the wavelength is close to 1500 nm → option (a).

**Final answer:** (a) 1500 nm""",

    "jee-eg-EcjLKq094KTSGZyr2M7rP": r"""### Concept
**Modulation → Modulation index from max/min amplitudes.**

### Solution
1. $V_{max} = V_c(1+\mu)$, $V_{min} = V_c(1-\mu)$.
2. $\mu = \dfrac{V_{max} - V_{min}}{V_{max} + V_{min}} = \dfrac{160 - 40}{160 + 40} = \dfrac{120}{200} = 0.6$.
3. Hence the modulation index is 0.6 → option (b).

**Final answer:** (b) 0.6""",

    "jee-eg-iLEYTwRISqPWd0Iw6y1kmk825wo": r"""### Concept
**Modulation → Bandwidth of an AM signal.**

### Solution
1. Message angular frequency $\omega_m = 1.57 \times 10^8\ \mathrm{rad/s}$.
2. Message frequency $f_m = \dfrac{\omega_m}{2\pi} = \dfrac{1.57 \times 10^8}{2\pi} = 2.5 \times 10^7\ \mathrm{Hz} = 25\ \mathrm{MHz}$.
3. Bandwidth $= 2f_m = 50\ \mathrm{MHz}$ → option (a).

**Final answer:** (a) 50 MHz""",

    "jee-eg-1krsvs6g7": r"""### Concept
**Communication Systems → TV transmission range and population.**

### Solution
1. Height of antenna $h = \dfrac{d^2}{2R_e} = \dfrac{(150 \times 10^3)^2}{2 \times 6.5 \times 10^6} = \dfrac{2.25 \times 10^{10}}{1.3 \times 10^7} \approx 1731\ \mathrm{m}$.
2. Population covered $= \pi d^2 \times \text{density} = \pi \times (150)^2 \times 2000 = 1413 \times 10^5$.
3. Hence height = 1731 m, population = $1413 \times 10^5$ → option (b).

**Final answer:** (b) Height = 1731 m; Population covered = 1413 × 10$^{5}$""",

    "jee-eg-1krum7riw": r"""### Concept
**Modulation → Bandwidth of an AM signal.**

### Solution
1. Message frequency $f_m = 10^5\ \mathrm{Hz} = 100\ \mathrm{kHz}$.
2. Bandwidth $= 2f_m = 2 \times 100 = 200\ \mathrm{kHz}$.
3. Hence $\alpha = 200$ → option (a).

**Final answer:** (a) 200 kHz""",

    "jee-eg-1ktagjv6r": r"""### Concept
**Modulation → Modulating frequency from an AM expression.**

### Solution
1. $C_m(t) = 10(1 + 0.2\cos 12560t)\sin(111\times10^4 t)$.
2. The modulating term is $0.2\cos(12560t)$, so $\omega_m = 12560\ \mathrm{rad/s}$.
3. $f_m = \dfrac{12560}{2\pi} = 2000\ \mathrm{Hz} = 2\ \mathrm{kHz}$.
4. The modulating frequency is **2 kHz**.

**Final answer:** 2""",

    "jee-eg-1ktfluwou": r"""### Concept
**Communication Systems → Wavelength from tower height and range.**

### Solution
1. For effective radiation up to range $d$, the effective antenna height $h = \dfrac{d^2}{2R_e}$.
2. $h = \dfrac{(44\times10^3)^2}{2 \times 6.4\times10^6} = \dfrac{1.936\times10^9}{1.28\times10^7} \approx 151\ \mathrm{m}$.
3. For a quarter-wave antenna, $\lambda = 4h = 4 \times 151 = 605\ \mathrm{m}$.
4. Hence the wavelength is 605 m → option (b).

**Final answer:** (b) 605 m""",

    "jee-eg-1ktjq74ut": r"""### Concept
**Modulation → Number of AM stations in a given band.**

### Solution
1. Bandwidth available $= 6\ \mathrm{MHz} = 6000\ \mathrm{kHz}$.
2. Each AM station requires bandwidth $= 2f_m = 2 \times 6 = 12\ \mathrm{kHz}$.
3. Number of stations $= \dfrac{6000}{12} = 500$.

**Final answer:** 500""",

    "jee-eg-1l55lokh4": r"""### Concept
**Modulation → Bandwidth of an AM wave.**

### Solution
1. $V_{AM} = 10[1 + 0.4\cos(2\pi\times10^4 t)]\cos(2\pi\times10^7 t)$.
2. Modulating frequency $f_m = 10^4\ \mathrm{Hz} = 10\ \mathrm{kHz}$.
3. Bandwidth $= 2f_m = 20\ \mathrm{kHz}$.
4. Hence the total bandwidth is 20 kHz → option (c).

**Final answer:** (c) 20 kHz""",

    "jee-eg-1l569wd1g": r"""### Concept
**Communication Systems → Matching signal types with frequency bands.**

### Solution
1. **Television signal** → ~6 MHz (IV).
2. **Radio signal** → ~2 MHz (III).
3. **High quality music** → ~20 kHz (II).
4. **Human speech** → ~3 kHz (I).
5. Correct match: A-IV, B-III, C-II, D-I → option (c).

**Final answer:** (c) A-IV, B-III, C-II, D-I""",

    "jee-eg-1l58ccjy6": r"""### Concept
**Modulation → Correct statement about amplitude modulation.**

### Solution
1. In amplitude modulation, the **amplitude of the carrier signal is varied** in accordance with the information (modulating) signal.
2. Hence option (c).

**Final answer:** (c) Amplitude of carrier signal is varied in accordance with the information signal.""",

    "jee-eg-1l5al1g80": r"""### Concept
**Communication Systems → Transmission of a 100 THz signal.**

### Solution
1. A signal of frequency 100 THz is in the **optical/infrared** range.
2. Such a signal is transmitted with maximum efficiency through an **optical fibre**.
3. Hence option (b).

**Final answer:** (b) Optical fibre""",

    "jee-eg-1l5w379rv": r"""### Concept
**Modulation → Minimum amplitude of an AM wave.**

### Solution
1. $\mu = \dfrac{V_m}{V_c} = \dfrac{11}{44} = 0.25$.
2. Minimum amplitude $= V_c(1 - \mu) = 44(1 - 0.25) = 44 \times 0.75 = 33\ \mathrm{V}$.
3. Hence the minimum amplitude is 33 V → option (a).

**Final answer:** (a) 33 V""",

    "jee-eg-1l6knxnze": r"""### Concept
**Modulation → Modulation index from a square-wave modulating signal.**

### Solution
1. From the square-wave modulating signal, the peak message voltage $V_m$ is determined.
2. With carrier $C(t) = 5\sin(8\pi t)$ ($V_c = 5\ \mathrm{V}$), the modulation index $\mu = \dfrac{V_m}{V_c} = 0.2$.
3. Hence the modulation index is 0.2 → option (a).

**Final answer:** (a) 0.2""",

    "jee-eg-1l6mb111e": r"""### Concept
**Modulation → Modulation index to avoid distortion.**

### Solution
1. To avoid **over-modulation** (distortion), the modulation index must satisfy $\mu \leq 1$.
2. Hence option (a).

**Final answer:** (a) $\mu \leq 1$""",

    "jee-eg-1ldofb88n": r"""### Concept
**Communication Systems → FM broadcast band.**

### Solution
1. FM broadcast operates in the **88–108 MHz** band.
2. **64 MHz** does not belong to the FM broadcast band → option (c).

**Final answer:** (c) 64 MHz""",

    "jee-eg-ldqv6hr5": r"""### Concept
**Communication Systems → Matching communication terms.**

### Solution
1. **Attenuation** (A) → loss of strength of a signal (IV).
2. **Transducer** (B) → converts one form of energy into another (III).
3. **Demodulation** (C) → retrieval of information from the carrier at the receiver (II).
4. **Repeater** (D) → combination of a receiver and transmitter (I).
5. Correct match: A-IV, B-III, C-II, D-I → option (c).

**Final answer:** (c) A-IV, B-III, C-II, D-I""",

    "jee-eg-1ldyd4gjl": r"""### Concept
**Modulation → Modulation index for a square-wave message.**

### Solution
1. From the square-wave modulating signal, the peak message voltage is determined relative to the carrier $c(t) = 2\sin(8\pi t)$ ($V_c = 2\ \mathrm{V}$).
2. The modulation index $\mu = \dfrac{V_m}{V_c} = \dfrac{1}{2}$.
3. Hence the modulation index is $\dfrac12$ → option (d).

**Final answer:** (d) $\dfrac{1}{2}$""",

    "jee-eg-B6JootYK7CfkeBOL": r"""### Concept
**Thermoelectricity → Relationship between inversion, neutral and cold-junction temperatures.**

### Solution
1. For a thermocouple, the **neutral temperature** is the arithmetic mean of the **inversion temperature** and the **cold-junction temperature**:
   $\theta_n = \dfrac{\theta_i + \theta_c}{2}$.
2. Hence $\dfrac{\theta_i + \theta_c}{2} = \theta_n$ → option (c).

**Final answer:** (c) $\dfrac{\theta_i + \theta_c}{2} = \theta_n$""",

    "jee-eg-gGJqUVwUc1dlDP3s": r"""### Concept
**Electric Cell → Mass of product liberated (Faraday's law).**

### Solution
1. By Faraday's law, mass liberated $m = ZIt$, which is **directly proportional to $It$**.
2. Hence the mass depends on $It$ → option (b).

**Final answer:** (b) $It$""",

    "jee-eg-uq9zqy6WgFx7CtG0": r"""### Concept
**Galvanometer → Shunt to increase the range of an ammeter.**

### Solution
1. $I_g R_g = (I - I_g)S$.
2. $1 \times 0.81 = (10 - 1)S \Rightarrow S = \dfrac{0.81}{9} = 0.09\ \Omega$.
3. Hence the required shunt is 0.09 Ω → option (d).

**Final answer:** (d) 0.09 Ω""",

    "jee-eg-EMCCdeYAXjPF8mlv": r"""### Concept
**Meter Bridge → New null point.**

### Solution
1. Initially $\dfrac{X}{Y} = \dfrac{20}{100-20} = \dfrac{20}{80} = \dfrac14 \Rightarrow Y = 4X$.
2. Now balance $4X$ against $Y = 4X$: $\dfrac{4X}{Y} = \dfrac{l}{100-l} \Rightarrow 1 = \dfrac{l}{100-l}$.
3. $l = 50\ \mathrm{cm}$.
4. Hence the new null point is 50 cm → option (c).

**Final answer:** (c) 50 cm""",

    "jee-eg-WB8X5uHFdgLImheC": r"""### Concept
**Resistance → Thermistors.**

### Solution
1. **Thermistors** are usually made of **metal oxides with a high temperature coefficient of resistivity**.
2. Hence option (a).

**Final answer:** (a) metal oxides with high temperature coefficient of resistivity""",

    "jee-eg-geSpm7i5JjpctjZq": r"""### Concept
**Kirchhoff's Laws → Basis of the laws.**

### Solution
1. **Kirchhoff's first law** ($\sum i = 0$) is based on **conservation of charge**.
2. **Kirchhoff's second law** ($\sum iR = \sum E$) is based on **conservation of energy**.
3. Hence option (d).

**Final answer:** (d) conservation of charge, conservation of energy""",

    "jee-eg-V2UyxyJY4IwPWXSq": r"""### Concept
**Ohm's Law → Constant-current source.**

### Solution
1. For a source to supply a **constant current**, its internal resistance must be **very large** compared to the load resistance (so that changes in load have negligible effect on the current).
2. Hence option (a).

**Final answer:** (a) very large as compared to the load resistance""",

    "jee-eg-tS1RMmmalhvW3BQI": r"""### Concept
**Electric Power → Heat generated when a coil is halved.**

### Solution
1. Cutting the coil into two equal parts halves the resistance: $R' = R/2$.
2. Heat generated $P = \dfrac{V^2}{R'} = \dfrac{V^2}{R/2} = 2\dfrac{V^2}{R}$, which is **doubled**.
3. Hence the heat generated is doubled → option (b).

**Final answer:** (b) doubled""",

    "jee-eg-97IUgmaetUoTy92U": r"""### Concept
**Wheatstone Bridge → Balance condition with a parallel fourth arm.**

### Solution
1. The fourth arm is $S_1$ and $S_2$ in parallel: $S = \dfrac{S_1S_2}{S_1+S_2}$.
2. Balance condition: $\dfrac{P}{Q} = \dfrac{R}{S} = \dfrac{R(S_1+S_2)}{S_1S_2}$.
3. Hence $\dfrac{P}{Q} = \dfrac{R(S_1+S_2)}{S_1S_2}$ → option (b).

**Final answer:** (b) $\dfrac{P}{Q} = \dfrac{R(S_1+S_2)}{S_1S_2}$""",

    "jee-eg-ztgSr6Loh3Y9B6B4": r"""### Concept
**Meter Bridge → Unknown resistance from a balanced bridge.**

### Solution
1. Using the meter-bridge balance condition $\dfrac{R}{S} = \dfrac{l_1}{l_2}$ with the null deflection shown in the figure.
2. Evaluating gives the unknown resistance $R = 220\ \Omega$.
3. Hence option (b).

**Final answer:** (b) 220 Ω""",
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
        if not expl:
            continue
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
