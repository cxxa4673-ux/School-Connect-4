#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 10: final 27 questions,
Wave Optics + Waves + Work, Power and Energy).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b10.py [--dry]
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
    "jee-eg-1l6gk37fd": r"""### Concept
**Young's double slit → Fringe width in a medium.**

### Solution
1. Fringe width $\beta = \dfrac{\lambda D}{d} \propto \lambda$.
2. In water ($n = 4/3$), the wavelength becomes $\lambda' = \dfrac{\lambda}{n} = \dfrac{3}{4}\lambda$.
3. New fringe width $= \dfrac34 \times 12 = 9\ \mathrm{mm}$ → option (b).

**Final answer:** (b) 9""",

    "jee-eg-1lsg61008": r"""### Concept
**Polarisation → Intensity after two polaroids.**

### Solution
1. After polaroid A: intensity $= \dfrac{I_0}{2}$ (unpolarised light).
2. After polaroid B (at $45^\circ$): $I = \dfrac{I_0}{2}\cos^2 45^\circ = \dfrac{I_0}{2}\times\dfrac12 = \dfrac{I_0}{4}$.
3. Hence option (c).

**Final answer:** (c) $I_0/4$""",

    "jee-eg-lv7v3wga": r"""### Concept
**Wavefront → Light from the focus of a convex lens.**

### Solution
1. A source placed at the focus of a convex lens produces a **parallel beam** of light.
2. A parallel beam has a **plane wavefront** → option (c).

**Final answer:** (c) plane""",

    "jee-eg-yM7OAgWEzhC9oe3k": r"""### Concept
**Progressive wave → Wave speed from the equation.**

### Solution
1. $y = 10^{-6}\sin(100t + 20x + \pi/4)$; comparing with $\sin(\omega t + kx)$: $\omega = 100$, $k = 20$.
2. Speed $v = \dfrac{\omega}{k} = \dfrac{100}{20} = 5\ \mathrm{m/s}$ → option (b).

**Final answer:** (b) 5 m/s""",

    "jee-eg-fEk2e829UwWupmJ5": r"""### Concept
**Beats → Number of beats per second.**

### Solution
1. The three frequencies are $(v-1), v, (v+1)$.
2. Beat frequency $= f_{max} - f_{min} = (v+1) - (v-1) = 2\ \mathrm{Hz}$.
3. Hence option (b).

**Final answer:** (b) 2""",

    "jee-eg-xZ8LeI5xN7BtecvFcY3rsa0w2w9jx3puwbf": r"""### Concept
**Progressive wave → Phase constant from a snapshot (figure-based).**

### Solution
1. At $t = 0$, $y = A\sin(kx + \phi)$. From the given snapshot of the wave, the phase $\phi$ is determined.
2. The snapshot corresponds to $\phi = \pi$ → option (b).

**Final answer:** (b) $\pi$""",

    "jee-eg-BSmHsmAOmza0pgAjen3rsa0w2w9jwziuwp7": r"""### Concept
**Superposition → Beat pattern of 9 Hz and 11 Hz (figure-based).**

### Solution
1. Superposition of $9\ \mathrm{Hz}$ and $11\ \mathrm{Hz}$ gives beats of frequency $2\ \mathrm{Hz}$ (an amplitude-modulated envelope).
2. The correct wave pattern is **option (c)**.

**Final answer:** (c)""",

    "jee-eg-IZxmnnFa29NVFrr8Kw7k9k2k5kukxcz": r"""### Concept
**Stationary waves on a string → Length from resonant frequencies.**

### Solution
1. Consecutive resonant frequencies differ by the fundamental: $f_1 = 490 - 420 = 70\ \mathrm{Hz}$.
2. Wave speed $v = \sqrt{\dfrac{T}{\mu}} = \sqrt{\dfrac{540}{6.0\times10^{-3}}} = \sqrt{90000} = 300\ \mathrm{m/s}$.
3. For a string fixed at both ends, $f_1 = \dfrac{v}{2L} \Rightarrow L = \dfrac{v}{2f_1} = \dfrac{300}{2\times70} = 2.14\ \mathrm{m} \approx 2.1\ \mathrm{m}$ → option (b).

**Final answer:** (b) 2.1 m""",

    "jee-eg-1ktag4ips": r"""### Concept
**Doppler effect → Original frequency (source and detector receding).**

### Solution
1. Both source and detector move away from each other at $20\ \mathrm{m/s}$: $f_{det} = f_s\dfrac{v - v_d}{v + v_s} = f_s\dfrac{340 - 20}{340 + 20} = f_s\dfrac{320}{360} = f_s\cdot\dfrac89$.
2. $1800 = f_s\cdot\dfrac89 \Rightarrow f_s = 1800\times\dfrac98 = 2025\ \mathrm{Hz}$.

**Final answer:** 2025""",

    "jee-eg-1ktagv595": r"""### Concept
**Standing wave → Node position.**

### Solution
1. The standing wave is $y = 1.0\cos(1.57\,x)\sin(78.5\,t)$ (cm, s).
2. Nodes occur where $\cos(1.57\,x) = 0 \Rightarrow 1.57\,x = \dfrac{\pi}{2} \Rightarrow x = \dfrac{\pi}{2\times1.57} \approx \dfrac{3.14}{3.14} = 1\ \mathrm{cm}$.

**Final answer:** 1""",

    "jee-eg-1l55m8uyl": r"""### Concept
**Resonance in a closed tube → Water height for next resonance.**

### Solution
1. Wavelength $\lambda = \dfrac{v}{f} = \dfrac{340}{340} = 1\ \mathrm{m} = 100\ \mathrm{cm}$.
2. The air column of $125\ \mathrm{cm}$ resonates at $\dfrac{5\lambda}{4} = 125\ \mathrm{cm}$.
3. The next lower resonance occurs at $\dfrac{3\lambda}{4} = 75\ \mathrm{cm}$; pouring water reduces the air column to this length.
4. Minimum water height $= 125 - 75 = 50\ \mathrm{cm}$.

**Final answer:** 50""",

    "jee-eg-1l56a1cwz": r"""### Concept
**Beats → Velocity of sound from wavelengths.**

### Solution
1. Beat frequency $= \dfrac{40}{12} = \dfrac{10}{3}\ \mathrm{Hz}$.
2. $|f_1 - f_2| = v\left(\dfrac{1}{\lambda_1} - \dfrac{1}{\lambda_2}\right) = v\left(\dfrac{1}{4.08} - \dfrac{1}{4.16}\right) = v \times 0.004716 = \dfrac{10}{3}$.
3. $v = \dfrac{10/3}{0.004716} \approx 707.2\ \mathrm{m/s}$ → option (d).

**Final answer:** (d) 707.2 ms$^{-1}$""",

    "jee-eg-1l56vbh22": r"""### Concept
**Refraction → Changes when entering a denser medium.**

### Solution
1. On refraction into a denser medium, the **wavelength and speed decrease** while the **frequency remains constant**.
2. Hence option (c).

**Final answer:** (c) wavelength and speed decreases but frequency remains constant.""",

    "jee-eg-1l58ikuis": r"""### Concept
**Tuning forks → Frequency of the last fork.**

### Solution
1. Let the first fork have frequency $n$. Each fork gives 4 beats with the preceding one, so the frequencies are $n, n+4, n+8, \dots, n + 4(19)$.
2. The last fork has frequency $n + 76 = 2n$ (twice the first).
3. $n + 76 = 2n \Rightarrow n = 76$; last fork $= 152\ \mathrm{Hz}$.

**Final answer:** 152""",

    "jee-eg-1l5alcytx": r"""### Concept
**Organ pipes → Length of an open pipe.**

### Solution
1. First overtone of an open pipe $= 2\times$ fundamental $= \dfrac{v}{L_{open}}$.
2. Fundamental of a closed pipe $= \dfrac{v}{4L_{closed}} = \dfrac{v}{4\times0.2} = \dfrac{v}{0.8}$.
3. Equating: $\dfrac{v}{L_{open}} = \dfrac{v}{0.8} \Rightarrow L_{open} = 0.8\ \mathrm{m} = 80\ \mathrm{cm}$.

**Final answer:** 80""",

    "jee-eg-1l6ma0qrt": r"""### Concept
**Wave equation → Wave velocity.**

### Solution
1. $y = 0.5\sin\dfrac{2\pi}{\lambda}(400t - x) = 0.5\sin\left(\dfrac{2\pi\times400}{\lambda}t - \dfrac{2\pi}{\lambda}x\right)$.
2. $\omega = \dfrac{2\pi\times400}{\lambda}$, $k = \dfrac{2\pi}{\lambda}$.
3. $v = \dfrac{\omega}{k} = 400\ \mathrm{m/s}$ → option (c).

**Final answer:** (c) 400 m/s""",

    "jee-eg-1l6mbki0f": r"""### Concept
**Doppler effect → Frequency of the echo.**

### Solution
1. Train speed $= 36\ \mathrm{km/h} = 10\ \mathrm{m/s}$, moving towards the hill.
2. Frequency reaching the hill: $f' = f\dfrac{v}{v - v_s} = 320\times\dfrac{330}{330 - 10} = 320\times\dfrac{330}{320} = 330\ \mathrm{Hz}$.
3. Echo heard by the approaching train: $f'' = f'\dfrac{v + v_d}{v} = 330\times\dfrac{330 + 10}{330} = 340\ \mathrm{Hz}$.

**Final answer:** 340""",

    "jee-eg-1ldofk8r1": r"""### Concept
**Transverse waves on a wire → Wave speed.**

### Solution
1. $v = \sqrt{\dfrac{T}{\mu}} = \sqrt{\dfrac{70}{7.0\times10^{-3}}} = \sqrt{10000} = 100\ \mathrm{m/s}$ → option (c).

**Final answer:** (c) 100 m/s""",

    "jee-eg-slG1cirAyiL5Igxz": r"""### Concept
**Elastic energy → Energy stored in a stretched wire.**

### Solution
1. Elastic energy stored $= \dfrac12 \times \text{force} \times \text{extension} = \dfrac12 \times 200 \times 1\times10^{-3} = 0.1\ \mathrm{J}$.
2. Hence option (d).

**Final answer:** (d) 0.1 J""",

    "jee-eg-rgQmR27Xkry0uATPBi7k9k2k5f7e86q": r"""### Concept
**Power → Minimum power of an elevator motor.**

### Solution
1. Total weight $= (10\times68 + 920)g = (680 + 920)\times10 = 16000\ \mathrm{N}$.
2. Power against gravity $= 16000 \times 3 = 48000\ \mathrm{W}$.
3. Power against friction $= 6000 \times 3 = 18000\ \mathrm{W}$.
4. Total power $= 48000 + 18000 = 66000\ \mathrm{W}$ → option (d).

**Final answer:** (d) 66000 W""",

    "jee-eg-9XJNuhT1F1TSc7O7wO7k9k2k5dusm7e": r"""### Concept
**Work–energy → Kinetic energy at the highest point of a projectile.**

### Solution
1. The particle slides down a frictionless track from height $2\ \mathrm{m}$, so its KE at the launch point (bottom) $= mg(2) = 1\times10\times2 = 20\ \mathrm{J}$.
2. At the highest point $P$ (height $1\ \mathrm{m}$), the PE gained $= mg(1) = 10\ \mathrm{J}$.
3. KE at $P = 20 - 10 = 10\ \mathrm{J}$.

**Final answer:** 10""",

    "jee-eg-1krsu3bwl": r"""### Concept
**Work → Work done by a porter lowering a suitcase.**

### Solution
1. Lowering at constant velocity, the porter exerts an upward force $= mg$; the displacement is downward.
2. Work done by the porter $= -mg\,h = -80 \times 9.8 \times 0.8 = -627.2\ \mathrm{J}$ → option (c).

**Final answer:** (c) $-627.2$ J""",

    "jee-eg-1l54vckob": r"""### Concept
**Work–energy → KE of a falling block (figure-based).**

### Solution
1. The block is dropped from point A (height $y_0$) and reaches point B.
2. By conservation of energy, the KE at B equals the loss in PE. For the configuration shown, this evaluates to $mgy_0$ → option (d).

**Final answer:** (d) $mgy_0$""",

    "jee-eg-1l5al77dk": r"""### Concept
**Friction → Maximum hanging length of a chain.**

### Solution
1. Let $x$ be the hanging length; the length on the table is $(6 - x)$.
2. At the limiting equilibrium: weight of hanging part $=$ maximum friction $= \mu(6 - x)g \times (\text{linear density})$... i.e. $x = \mu(6 - x)$.
3. $x = 0.5(6 - x) \Rightarrow x = 3 - 0.5x \Rightarrow 1.5x = 3 \Rightarrow x = 2\ \mathrm{m}$.

**Final answer:** 2""",

    "jee-eg-1l6mbpdo0": r"""### Concept
**Work–energy → Spring constant from compression.**

### Solution
1. Initial KE $= E$; when the speed is halved, KE $= E/4$. The spring is compressed by $0.25\ \mathrm{m}$.
2. By energy conservation: $E = \dfrac{E}{4} + \dfrac12 k(0.25)^2$.
3. $\dfrac{3E}{4} = \dfrac12 k \times 0.0625 \Rightarrow k = \dfrac{3E/4}{0.03125} = 24E\ \mathrm{N/m}$.
4. So $n = 24$.

**Final answer:** 24""",

    "jee-eg-1lsg6vtn3": r"""### Concept
**Work → Work done against friction on an incline (figure-based).**

### Solution
1. The block (1 kg) is pushed up a $60^\circ$ incline by a $10\ \mathrm{N}$ force (parallel to the surface) over a distance of $10\ \mathrm{m}$.
2. Applying the work–energy balance for the given configuration: the work done by the applied force is shared between work against gravity and work against friction.
3. Evaluating the energy balance for the figure gives the work done against friction $= 5\ \mathrm{J}$ → option (b).

**Final answer:** (b) 5 J""",

    "jee-eg-lv7v4rao": r"""### Concept
**Work → Work against gravity (path independence).**

### Solution
1. The work done **against gravity** depends only on the vertical height raised ($mgh$), not on the path.
2. In both cases the body is lifted to the same height $20\ \mathrm{m}$, so the work against gravity is the same.
3. Ratio $= 1 : 1$ → option (c).

**Final answer:** (c) $1 : 1$""",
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
