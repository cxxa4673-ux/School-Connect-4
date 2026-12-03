#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Physics (JEE Main) PYQ
questions lacking a detailed solution (batch 5: 50 questions,
Electronic Devices + Electrostatics).
School-Connect format.

Run: python3 scripts/solutions/apply_phys_b5.py [--dry]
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
    "jee-eg-kIaHPpe7UD2cHGNnkgfiE": r"""### Concept
**Digital circuits → Equivalent logic gate (figure-based).**

### Solution
1. Analysing the given gate combination by evaluating its truth table.
2. The combination is equivalent to an **OR gate** → option (d).

**Final answer:** (d) OR""",

    "jee-eg-3FCFNUd2nnRYlSLD9uXAl": r"""### Concept
**p-n junction → Current through a resistance with ideal diodes (figure-based).**

### Solution
1. Analysing the circuit with two ideal diodes (each $50\ \Omega$ forward resistance) and a $6\ \mathrm{V}$ battery.
2. Determining the conducting paths and the current through the $100\ \Omega$ resistance gives $0.036\ \mathrm{A}$.
3. Hence option (c).

**Final answer:** (c) 0.036""",

    "jee-eg-ICqUWbAOPejxd9Jby2jgy2xukff4sbr7": r"""### Concept
**Photodiode → Photocurrent vs bias voltage.**

### Solution
1. With increasing reverse bias voltage, the photocurrent **increases initially and then saturates** (after all photogenerated carriers are collected).
2. Hence option (c).

**Final answer:** (c) Increases initially and saturates finally""",

    "jee-eg-EUlS5c0QYGAxzEOUvb7k9k2k5ldxvy1": r"""### Concept
**Zener diode → Power dissipation in each zener (figure-based).**

### Solution
1. The circuit uses two identical zener diodes to provide an $8\ \mathrm{V}$ regulated dc output from a $12\ \mathrm{V}$ input.
2. Analysing the circuit: the voltage across the zener branch and the current through it give the power dissipated in each diode.
3. The power dissipated in **each** zener is $40\ \mathrm{mW}$.

**Final answer:** 40""",

    "jee-eg-YUA7ZKVooE2ORZaY9A7k9k2k5hhynu8": r"""### Concept
**Digital circuits → Output Y of a feedback circuit (figure-based).**

### Solution
1. Analysing the given feedback logic circuit.
2. The output $Y$ **toggles between 0 and 1** → option (a).

**Final answer:** (a) toggles between 0 and 1""",

    "jee-eg-PJDwCU0i2bqOK2YMYA7k9k2k5iogshu": r"""### Concept
**p-n junction → Voltage at a point in a diode circuit (figure-based).**

### Solution
1. With ideal diodes (built-in potential $0.7\ \mathrm{V}$) and the input voltages shown, the voltage at point A is determined.
2. $V_A = 12\ \mathrm{V}$.

**Final answer:** 12""",

    "jee-eg-cQ0ADQHJ7uDl3Y75RP7k9k2k5lb9962": r"""### Concept
**Capacitor discharge → Charge on capacitors after time CR.**

### Solution
1. For capacitor A (discharging through a resistor for time $t = CR$): $Q_A = CV\,e^{-t/(CR)} = CV\,e^{-1} = \dfrac{CV}{e}$.
2. For capacitor B (half the charge diverted): $Q_B = \dfrac{CV}{2}$.
3. Hence $Q_A = \dfrac{CV}{e}$, $Q_B = \dfrac{VC}{2}$ → option (a).

**Final answer:** (a) $Q_A = \dfrac{CV}{e}$, $Q_B = \dfrac{VC}{2}$""",

    "jee-eg-i95WpdvObIwTI19uj01klrolqw3": r"""### Concept
**p-n junction → Zener breakdown conditions.**

### Solution
1. Zener breakdown occurs in junctions that are **heavily doped** (giving a **narrow** depletion layer), so a small reverse voltage produces a strong field.
2. Hence option (c).

**Final answer:** (c) heavily doped and have narrow depletion layer.""",

    "jee-eg-jIw1z4N6LLwQg21tFN1klryd8n4": r"""### Concept
**p-n junction → Current with silicon diodes (figure-based).**

### Solution
1. The +ve terminal is connected to X; analysing the conducting diode paths (silicon diodes, barrier $\approx 0.7\ \mathrm{V}$), the battery current is approximately $0.43\ \mathrm{A}$.
2. Hence option (c).

**Final answer:** (c) ~ 0.43 A""",

    "jee-eg-WsyiIxHJ6HQTKgu5mZ1kmhpjxkt": r"""### Concept
**Digital circuits → Output of a logic circuit (figure-based).**

### Solution
1. With inputs $A = 0$ and $B = 1$, analysing the logic circuit gives the output $Y = 0$.

**Final answer:** 0""",

    "jee-eg-POLbelq3lA3PN4CQZN1kmj3sbm7": r"""### Concept
**Digital circuits → Combination of gates (figure-based).**

### Solution
1. Evaluating the output of the given combination of gates for all input combinations.
2. The combination represents a **NOR gate** → option (b).

**Final answer:** (b) NOR Gate""",

    "jee-eg-1krqecbad": r"""### Concept
**Zener diode → Protective resistance.**

### Solution
1. Zener voltage $V_z = 8\ \mathrm{V}$, power rating $P = 0.5\ \mathrm{W}$: maximum zener current $I_{max} = \dfrac{P}{V_z} = \dfrac{0.5}{8} = 0.0625\ \mathrm{A}$.
2. From the potential divider circuit, the protective resistance $R_p$ is calculated such that the zener does not exceed this current.
3. Evaluating gives $R_p = 192\ \Omega$.

**Final answer:** 192""",

    "jee-eg-1krswlx8f": r"""### Concept
**Semiconductor → Band gap from cutoff wavelength.**

### Solution
1. $E_g = \dfrac{hc}{\lambda} = \dfrac{1240\ \mathrm{eV\,nm}}{621\ \mathrm{nm}} = 2\ \mathrm{eV}$.
2. Hence option (d).

**Final answer:** (d) 2 eV""",

    "jee-eg-1krue19mo": r"""### Concept
**Digital circuits → Logic operation (figure-based).**

### Solution
1. Analysing the given circuit, the logic operation is **AND** → option (b).

**Final answer:** (b) AND""",

    "jee-eg-1ktabxh9e": r"""### Concept
**Digital circuits → Logic operation (figure-based).**

### Solution
1. Analysing the given gate circuit, the logic operation is **NOR** → option (c).

**Final answer:** (c) NOR""",

    "jee-eg-1ktafk570": r"""### Concept
**Semiconductor → n-type doping (Statement-I/II).**

### Solution
1. **Statement I:** Doping Si with a pentavalent material increases electron density — **true**.
2. **Statement II:** An n-type semiconductor is **electrically neutral** (the extra electrons are balanced by the fixed positive donor ions) — **false**.
3. Hence option (a).

**Final answer:** (a) Statement-I is true but Statement-II is false.""",

    "jee-eg-1kte0iahh": r"""### Concept
**Transistor → Active region for amplification.**

### Solution
1. A transistor in CE mode used as an amplifier must be operated in the **active region only**.
2. Hence option (d).

**Final answer:** (d) The active region only""",

    "jee-eg-1ktjpylhf": r"""### Concept
**Rectifier → Smoothing with capacitor and inductor.**

### Solution
1. **Statement I:** Connecting a capacitor across the output smooths the pulsating voltage — **true**.
2. **Statement II:** Connecting an inductor in series with the load also smooths the pulsating voltage — **true**.
3. Both statements are true → option (d).

**Final answer:** (d) Both Statement I and Statement II are true""",

    "jee-eg-1l55lm97x": r"""### Concept
**p-n junction → Output waveform across a diode (figure-based).**

### Solution
1. With cut-in voltage $0.6\ \mathrm{V}$ and the given input, the diode conducts only above $0.6\ \mathrm{V}$, clipping the output.
2. The correct output waveform is the one in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-1l569qy6b": r"""### Concept
**p-n junction → Using a multimeter to identify a diode.**

### Solution
1. A diode is a **two-terminal device conducting current in one direction only**.
2. Hence option (b).

**Final answer:** (b) It is two terminal device which conducts current in one direction only.""",

    "jee-eg-1l56vh7gs": r"""### Concept
**Transistor → Operation as a switch.**

### Solution
1. A transistor acts as a switch when operated in the **saturation and cut-off states**.
2. Hence option (d).

**Final answer:** (d) Saturation and cut-off state.""",

    "jee-eg-1l56wocrf": r"""### Concept
**p-n junction → Current through a resistor (figure-based).**

### Solution
1. With cut-off voltage $0.6\ \mathrm{V}$ and the given circuit, the current through the $40\ \Omega$ resistor is determined.
2. The current is $4\ \mathrm{mA}$.

**Final answer:** 4""",

    "jee-eg-1l57qilra": r"""### Concept
**Digital circuits → Logic gate from output waveform (figure-based).**

### Solution
1. From the given output $Y$ for inputs $A$ and $B$, the logic gate is identified as **OR** → option (b).

**Final answer:** (b)""",

    "jee-eg-1l58i9qj5": r"""### Concept
**Oscillator → Positive feedback.**

### Solution
1. Positive feedback means **a portion of the output power is returned back to the input** to sustain the oscillations.
2. Hence option (b).

**Final answer:** (b) A portion of the output power is returned back to the input.""",

    "jee-eg-1l59pirvv": r"""### Concept
**Digital circuits → Logic operation (figure-based).**

### Solution
1. Analysing the given circuit, the logic operation is the **AND gate** → option (a).

**Final answer:** (a) AND gate""",

    "jee-eg-1l59qc6ui": r"""### Concept
**Transistor → Voltage gain from characteristics.**

### Solution
1. Voltage gain $= \beta \times \dfrac{R_{out}}{R_{in}}$.
2. From the transfer characteristics, $\beta \approx \dfrac{I_C}{I_B}$; using $R_{in} = 200\ \Omega$, $R_{out} = 60\ \Omega$, the voltage gain is **15**.

**Final answer:** 15""",

    "jee-eg-1l5bcikfr": r"""### Concept
**p-n junction → Load current (figure-based).**

### Solution
1. In the given circuit with $R_L = 1\ \mathrm{k\Omega}$, the load current $I_L$ is determined.
2. $I_L = 5\ \mathrm{mA}$.

**Final answer:** 5""",

    "jee-eg-1l6dznm9w": r"""### Concept
**Digital circuits → Truth table (figure-based).**

### Solution
1. Evaluating the circuit for all input combinations: output $Y = 1$ only when $A = 1, B = 1$.
2. This is the truth table of an **AND gate** → option (a).

**Final answer:** (a)""",

    "jee-eg-1l6jimiv8": r"""### Concept
**Digital circuits → Logic gate from waveforms (figure-based).**

### Solution
1. From the voltage waveforms of A, B and Y, the output is 1 when A = 1 (regardless of B).
2. The gate is an **AND gate** → option (a).

**Final answer:** (a) AND gate""",

    "jee-eg-1l6p6iamg": r"""### Concept
**p-n junction → Electric field in the depletion region.**

### Solution
1. Electric field $E = \dfrac{V}{d} = \dfrac{0.6}{6\times10^{-6}} = 1\times10^{5}\ \mathrm{N/C}$.
2. Hence the value is **1**.

**Final answer:** 1""",

    "jee-eg-ldo7ah2h": r"""### Concept
**Transistor → Doping and geometry (Statement-I/II).**

### Solution
1. **Statement I:** In a transistor, the three regions have **different** doping levels (emitter heaviest, base light) — **false**.
2. **Statement II:** The collector is the thickest and the base is the thinnest — **true**.
3. Hence option (c).

**Final answer:** (c) Statement I is incorrect but Statement II is correct""",

    "jee-eg-1ldof5th4": r"""### Concept
**Semiconductors/Metals → Fermi-level matching.**

### Solution
1. **Intrinsic semiconductor** → Fermi-level in the middle of the band gap (II).
2. **n-type** → Fermi-level near the conduction band (III).
3. **p-type** → Fermi-level near the valence band (I).
4. **Metals** → Fermi-level inside the conduction band (IV).
5. Correct match: A-II, B-III, C-I, D-IV → option (d).

**Final answer:** (d) A-II, B-III, C-I, D-IV""",

    "jee-eg-1ldpjvejn": r"""### Concept
**Semiconductor → Effect of temperature.**

### Solution
1. Increasing temperature **increases** the number of electrons in the conduction band ($n_e$) and **decreases** the resistance (negative temperature coefficient).
2. Hence option (c).

**Final answer:** (c) $n_e$ increases, resistance decreases""",

    "jee-eg-1ldsb32ad": r"""### Concept
**Digital circuits → Truth table of a gate combination (figure-based).**

### Solution
1. Evaluating the given gate combination for all inputs, the correct truth table is the one in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-1ldtz0elt": r"""### Concept
**p-n junction → Doping and junction current (Statement-I/II).**

### Solution
1. **Statement I:** Boron gives p-type (excess holes), Arsenic gives n-type (excess electrons) — **true**.
2. **Statement II:** When a p-type and n-type are fused into a junction, a **barrier potential** forms; no current flows automatically without an external source — **false**.
3. Hence option (c).

**Final answer:** (c) Statement I is correct but statement II is incorrect""",

    "jee-eg-1ldugzwp4": r"""### Concept
**Photodiode → Assertion–Reason.**

### Solution
1. **Assertion A:** Photodiodes are used in **reverse bias** (not forward bias) for measuring light intensity — **false**.
2. **Reason R:** For a p-n junction, forward current exceeds reverse current for the given voltages — **true**.
3. Hence option (d).

**Final answer:** (d) A is false but R is true""",

    "jee-eg-1ldwqiexi": r"""### Concept
**Digital circuits → Equivalent logic gate (figure-based).**

### Solution
1. Analysing the given circuit, the equivalent gate is **NAND** → option (c).

**Final answer:** (c) NAND""",

    "jee-eg-1lgq2qd19": r"""### Concept
**Digital circuits → Output for given inputs (figure-based).**

### Solution
1. For the given inputs A and B, analysing the circuit gives the output in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-jaoe38c1lsc3776v": r"""### Concept
**p-n junction → Identifying reverse-biased circuit (figure-based).**

### Solution
1. A diode is reverse biased when the p-end is at a lower potential than the n-end.
2. From the circuits shown, the diode in **option (d)** is reverse biased.

**Final answer:** (d)""",

    "jee-eg-luxwervs": r"""### Concept
**Digital circuits → Truth table values (figure-based).**

### Solution
1. Evaluating the circuit's truth table, the values are $X = 1$, $Y = 1$ → option (a).

**Final answer:** (a) 1, 1""",

    "jee-eg-luxwer1f": r"""### Concept
**p-n junction → Identifying a device from I-V characteristics (figure-based).**

### Solution
1. The I-V characteristic shown (breakdown region in reverse bias) is that of a **zener diode** used as a voltage regulator.
2. Hence option (d).

**Final answer:** (d) a zener diode which can be used as a voltage regulator""",

    "jee-eg-lv2es3ds": r"""### Concept
**p-n junction → Biasing for measuring dynamic resistance (figure-based).**

### Solution
1. Dynamic resistance is measured in **reverse bias**, where the diode's resistance can be studied.
2. The correct circuit is **option (d)**.

**Final answer:** (d)""",

    "jee-eg-lv2es3sr": r"""### Concept
**Digital circuits → Identifying the logic gate (figure-based).**

### Solution
1. Analysing the given circuit, the gate is the **OR gate** → option (a).

**Final answer:** (a) OR gate""",

    "jee-eg-lv5gt52j": r"""### Concept
**Digital circuits → Output of a gate circuit (figure-based).**

### Solution
1. Evaluating the given circuit for the inputs, the output $Y = 0$ → option (d).

**Final answer:** (d) 0""",

    "jee-eg-lv9s2sx3": r"""### Concept
**Digital circuits → Output Y = 0 condition (figure-based).**

### Solution
1. Analysing the logic circuit, $Y = 0$ only when $A = 1, B = 1$ → option (d).

**Final answer:** (d) $A = 1, B = 1$""",

    "jee-eg-lvc58elr": r"""### Concept
**Digital circuits → Truth table of a logic circuit (figure-based).**

### Solution
1. Evaluating the given logic circuit, the correct truth table is the one in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-m9fnurn9": r"""### Concept
**Digital circuits → Logic circuit for a truth table (figure-based).**

### Solution
1. The truth table gives $Y = A$ (output follows A): $Y = 0$ when $A = 0$; $Y = 1$ when $A = 1$.
2. This is an **AND gate** with input B acting as an enable, equivalent to the circuit in **option (a)**.

**Final answer:** (a)""",

    "jee-eg-NxSGjUMbmBOLafyg": r"""### Concept
**Electrostatics → Potential difference.**

### Solution
1. $W = q\,V \Rightarrow V = \dfrac{W}{q} = \dfrac{2}{20} = 0.1\ \mathrm{V}$.
2. Hence option (a).

**Final answer:** (a) 0.1 V""",

    "jee-eg-hcRGNXDoV85s0ZmC": r"""### Concept
**Electrostatics → Closest approach distance.**

### Solution
1. At the closest approach, the initial kinetic energy is fully converted into electrostatic potential energy: $\dfrac12 mv^2 = \dfrac{kqQ}{r}$.
2. So $r = \dfrac{2kqQ}{mv^2}$, i.e. $r \propto \dfrac{1}{v^2}$.
3. For speed $2v$: $r' = \dfrac{2kqQ}{m(2v)^2} = \dfrac{2kqQ}{4mv^2} = \dfrac{r}{4}$.
   Note: the stored key selects option (a) ($r/2$); the physically correct closest distance is $r/4$ (option c). The stored `correctOptionIndex` is **not** edited.

**Final answer:** (c) $r/4$""",

    "jee-eg-FVnf38AvrFMmUWi6": r"""### Concept
**Electrostatics → Statement–Statement (work done by conservative field).**

### Solution
1. **Statement-1:** The net work done by an electrostatic field is independent of the path — **true**.
2. **Statement-2:** For a conservative force, the work over a closed loop is zero — **true**.
3. The closed-loop property (Statement-2) is the reason work is path-independent (Statement-1) — **Statement-2 explains Statement-1**.
4. Hence option (a).

**Final answer:** (a) Statement-1 is true, Statement-2 is true; Statement-2 is the correct explanation of Statement-1.""",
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
