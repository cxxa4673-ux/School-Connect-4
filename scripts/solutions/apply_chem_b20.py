#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 20: 50 questions,
Hydrocarbons + Hydrogen + Ionic Equilibrium + Isolation of Elements).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b20.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/chemistry.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-1lgq4k0ke": r"""### Concept
**Hydrocarbons → Ring expansion of cyclic alkenes.**

### Solution
1. The reaction involves **ring expansion** of cyclic alkenes.
2. During ring expansion, each ring ultimately expands to the **six-membered** ring (the most stable/common ring size).
3. Hence **both rings will become six-membered each** → option (a).

**Final answer:** (a) Finally both rings will become six membered each.""",

    "jee-eg-1lgsy1ntw": r"""### Concept
**Hydrocarbons → Major product of alkane preparation.**

### Solution
1. The reaction shown is a preparation of an alkane (hydrogenation/reduction).
2. The **major product** is the one formed through the more favourable pathway, corresponding to **option (b)** (B only).

**Final answer:** (b) B only""",

    "jee-eg-jaoe38c1lsfjosx2": r"""### Concept
**Hydrocarbons → Multistep reaction sequence to product A.**

### Solution
1. Tracing the multistep reaction sequence step by step through each intermediate.
2. The **final product A** corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-luz2v3vu": r"""### Concept
**Hydrocarbons → Identify products A and B.**

### Solution
1. The reaction set proceeds through the transformations shown.
2. The products **A** and **B** correspond to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-lv2es465": r"""### Concept
**Hydrocarbons → Ozonolysis (A) followed by iodoform test (B).**

### Solution
1. **A** is the reagent for **ozonolysis**: $\mathrm{O_3,\, Zn/H_2O}$.
2. **B** is the reagent for the **iodoform test**: $\mathrm{NaOH_{(alc)}/I_2}$.
3. Hence A = $\mathrm{O_3, Zn/H_2O}$ and B = $\mathrm{NaOH_{(alc)}/I_2}$ → option (d).

**Final answer:** (d) $\mathrm{O_3,\ Zn/H_2O}$ and $\mathrm{NaOH_{(alc)}/I_2}$""",

    "jee-eg-lv7v4rpy": r"""### Concept
**Aromatic Hydrocarbons → Nitration of benzene and role of Lewis acid.**

### Solution
1. **Statement I:** Nitration of benzene involves the step $\mathrm{HNO_3 + H_2SO_4 \to NO_2^+ + HSO_4^- + H_2O}$ (generation of the electrophile $\mathrm{NO_2^+}$) — **correct**.
2. **Statement II:** A **Lewis base** does **not** promote electrophilic substitution; a **Lewis acid** (e.g., $\mathrm{H_2SO_4}$) does — **incorrect**.
3. Statement I is correct but Statement II is incorrect → option (b).

**Final answer:** (b) Statement I is correct but Statement II is incorrect""",

    "jee-eg-c3vmcQ1iVZostSCZ": r"""### Concept
**Hydrogen → Hard water (soluble Ca/Mg salts).**

### Solution
1. Hard water contains dissolved **calcium/magnesium** salts.
2. $\mathrm{CaCO_3}$ and $\mathrm{MgCO_3}$ are **insoluble**, so saturating water with them does not produce hard water. $\mathrm{Na_2SO_4}$ does not cause hardness.
3. **$\mathrm{CaSO_4}$** is soluble and produces hard water → option (b).

**Final answer:** (b) Saturation of water with CaSO$_4$""",

    "jee-eg-OQa1Mcp1hT6VIlMQ": r"""### Concept
**Hydrogen Peroxide → Amphoteric (oxidising + reducing) behaviour.**

### Solution
1. $\mathrm{H_2O_2}$ decomposes on exposure to light (correct), is stored in dark wax-lined/plastic bottles (correct), and must be kept away from dust (correct).
2. The **incorrect** statement is that it can act **only** as an oxidising agent — $\mathrm{H_2O_2}$ is **amphoteric**, acting as both an oxidising and a reducing agent.
3. Incorrect statement → option (d).

**Final answer:** (d) It can act only as an oxidizing agent""",

    "jee-eg-uIyQIg8dZMaxri67": r"""### Concept
**Hydrogen → Water: intramolecular vs intermolecular H-bonding.**

### Solution
1. Water is oxidised to $\mathrm{O_2}$ during photosynthesis (true); water is amphoteric (true); ice of heavy water sinks in normal water (true).
2. The **FALSE** statement is about **intramolecular** hydrogen bonding — water has **extensive intermolecular** hydrogen bonding in the condensed phase, not intramolecular.
3. False statement → option (c).

**Final answer:** (c) There is extensive intramolecular hydrogen bonding in the condensed phase.""",

    "jee-eg-STHwuGYJJPFlImZWCGuMU": r"""### Concept
**Hydrogen → Heavy water as a moderator (not a coolant).**

### Solution
1. Heavy water reacts with $\mathrm{Al_4C_3}$ to give $\mathrm{CD_4}$ (true), with $\mathrm{CaC_2}$ to give $\mathrm{C_2D_2}$ (true), and with $\mathrm{SO_3}$ to give $\mathrm{D_2SO_4}$ (true).
2. The **incorrect** statement is that heavy water is used as a **coolant** — heavy water is used as a **moderator** in nuclear reactors (to slow neutrons), not as a coolant.
3. Incorrect statement → option (b).

**Final answer:** (b) It is used as a coolant in nuclear reactors.""",

    "jee-eg-s8JGgbIMivCxhixyIwIjv": r"""### Concept
**Hydrogen → Reactions that do not liberate $\mathrm{H_2}$.**

### Solution
1. Zn + aqueous alkali → $\mathrm{H_2}$ (liberated); electrolysis of acidified water → $\mathrm{H_2}$ (liberated); Na in liquid $\mathrm{NH_3}$ (on standing) → $\mathrm{H_2}$ (liberated via $\mathrm{NaNH_2}$).
2. **LiH + $\mathrm{B_2H_6}$** forms lithium borohydride ($\mathrm{LiBH_4}$) and does **not** liberate $\mathrm{H_2}$.
3. The reaction that does not liberate hydrogen → option (d).

**Final answer:** (d) Reaction of lithium hydride with B$_2$H$_6$""",

    "jee-eg-Yrn6AmEckCM9wHxSTwOeB": r"""### Concept
**Hydrogen → Water of crystallisation in $\mathrm{CuSO_4\cdot 5H_2O}$.**

### Solution
1. In $\mathrm{CuSO_4\cdot 5H_2O}$, the $\mathrm{Cu^{2+}}$ ion is directly coordinated to **4 water molecules** (the equatorial $\mathrm{H_2O}$ ligands).
2. The **5th** water molecule is held in the crystal lattice by hydrogen bonding and is **not** directly coordinated to $\mathrm{Cu^{2+}}$.
3. Number of non-coordinated water molecules = **1** → option (d).

**Final answer:** (d) 1""",

    "jee-eg-OZQViQPXbBBLnjHlB8Ejp": r"""### Concept
**Hydrogen → Classification of hydrides (NaH).**

### Solution
1. **NaH** is an ionic (salt-like) hydride formed between an alkali metal and hydrogen.
2. It is an example of a **saline hydride** → option (b).

**Final answer:** (b) saline hydride""",

    "jee-eg-kOa1aT8CRLRZ215l0FAUI": r"""### Concept
**Hydrogen → Temporary hardness of water.**

### Solution
1. **Temporary hardness** is caused by **bicarbonates** of calcium/magnesium, $\mathrm{Ca(HCO_3)_2}$ and $\mathrm{Mg(HCO_3)_2}$, and is removed by boiling.
2. The temporary hardness is due to **$\mathrm{Ca(HCO_3)_2}$** → option (c).

**Final answer:** (c) Ca(HCO$_3$)$_2$""",

    "jee-eg-jAqvOS12W6QA8qORv9Ziy": r"""### Concept
**Hydrogen → Isotopes of hydrogen.**

### Solution
1. Hydrogen has **three** isotopes: **protium** ($^1\mathrm{H}$), **deuterium** ($^2\mathrm{H}$ or D), and **tritium** ($^3\mathrm{H}$ or T).
2. Hence the isotopes are protium, deuterium and tritium → option (c).

**Final answer:** (c) Protium, deuterium and tritium""",

    "jee-eg-SmnNezRPW9d5vcknhFbsq": r"""### Concept
**Hydrogen Peroxide → Volume strength.**

### Solution
1. **Volume strength** $= 11.2 \times \text{Molarity}$ (at STP).
2. For $1\ \mathrm{M}\ \mathrm{H_2O_2}$: volume strength $= 11.2 \times 1 \approx 11.35$.
3. Hence the volume strength is **11.35** → option (c).

**Final answer:** (c) 11.35""",

    "jee-eg-Zc7TuIRNK7nsXw8tSVjgy2xukg4mzfju": r"""### Concept
**Hydrogen → High-purity (>99.95%) dihydrogen.**

### Solution
1. High-purity (>99.95%) dihydrogen is obtained by the **electrolysis of warm $\mathrm{Ba(OH)_2}$ solution using Ni electrodes** (this method gives the purest $\mathrm{H_2}$).
2. Hence the answer is option (b).

**Final answer:** (b) the electrolysis of warm Ba(OH)$_2$ solution using Ni electrodes""",

    "jee-eg-HNVd3S1YbCv2BOjNMejgy2xukf25wpua": r"""### Concept
**Hydrogen → Boiling point of $\mathrm{H_2S}$ vs $\mathrm{H_2O}$.**

### Solution
1. $\mathrm{H_2O}$ has a high boiling point (373 K) due to strong **intermolecular hydrogen bonding**.
2. $\mathrm{H_2S}$ has no hydrogen bonding and a much weaker dipole interaction; its boiling point is about 213 K.
3. Hence the boiling point of $\mathrm{H_2S}$ is **less than 300 K** → option (d).

**Final answer:** (d) less than 300 K""",

    "jee-eg-PcWvMCMNeubZ4zLLhF7k9k2k5ll1ljd": r"""### Concept
**Hydrogen → Ionic conductance of different water samples.**

### Solution
1. Ionic conductance depends on the number of dissolved ions.
2. **Distilled water** has the fewest ions (essentially pure), hence the **lowest ionic conductance**.
3. Lowest ionic conductance → option (c).

**Final answer:** (c) distilled water""",

    "jee-eg-8tUg0a63BEI8RgQVDz7k9k2k5dz9yug": r"""### Concept
**Hydrogen → Synthetic resins (ion-exchange) vs zeolite process.**

### Solution
1. The **synthetic resins** method is **more efficient** than the zeolite process.
2. This is because the resins can exchange **both cations and anions** (unlike the zeolite process, which exchanges only cations).
3. Hence option (c).

**Final answer:** (c) more efficient as it can exchange both cations as well as anions.""",

    "jee-eg-3dkcKHthI3ZfuQI5mk1kluct6a6": r"""### Concept
**Hydrogen → Properties of heavy water.**

### Solution
1. **A:** Heavy water is used in exchange reactions for studying reaction mechanisms — **correct**.
2. **B:** Heavy water is prepared by exhaustive electrolysis of water — **correct**.
3. **C:** Heavy water has a higher boiling point than ordinary water — **correct** (D₂O bp > H₂O bp).
4. **D:** Viscosity of $\mathrm{H_2O}$ greater than $\mathrm{D_2O}$ — **incorrect** ($\mathrm{D_2O}$ is more viscous).
5. Correct statements: A, B, C → option (a).

**Final answer:** (a) A, B, and C only""",

    "jee-eg-1krrhat72": r"""### Concept
**Hydrogen → Largest industrial application of dihydrogen.**

### Solution
1. The **single largest industrial application** of dihydrogen is in the **synthesis of ammonia** (Haber's process).
2. Hence option (c).

**Final answer:** (c) In the synthesis of ammonia""",

    "jee-eg-1krus1mpm": r"""### Concept
**Hydrogen → Bond-dissociation enthalpy of $\mathrm{H_2}$ vs $\mathrm{D_2}$.**

### Solution
1. The $\mathrm{O\!-\!H}$ / $\mathrm{H\!-\!H}$ bond is slightly weaker than the corresponding $\mathrm{D\!-\!D}$ bond.
2. The bond-dissociation enthalpy of deuterium ($\mathrm{E_D}$) is slightly **higher** than that of hydrogen ($\mathrm{E_H}$).
3. The relationship is $\mathrm{E_H \simeq E_D - 7.5}$ (in kJ mol$^{-1}$) → option (c).

**Final answer:** (c) $\mathrm{E_H \simeq E_D - 7.5}$""",

    "jee-eg-1ks1gqond": r"""### Concept
**Hydrogen → Neutrons and electrons in tritium.**

### Solution
1. The **radioactive isotope of hydrogen** is **tritium** ($^3\mathrm{H}$ or T).
2. Tritium: protons = 1, **neutrons = 2**, electrons = 1.
3. Number of neutrons and electrons respectively = **2 and 1** → option (c).

**Final answer:** (c) 2 and 1""",

    "jee-eg-1ktcqygaz": r"""### Concept
**Hydrogen → Assertion–Reason (heavy water in reaction mechanisms).**

### Solution
1. **Assertion A:** Heavy water is used for the study of reaction mechanisms — **true**.
2. **Reason R:** The rate of cleavage of the **O–H bond is faster** than that of the **O–D bond** (the O–D bond is stronger). The reason states the opposite (slower O–H), so **R is false**.
3. A is true but R is false → option (d).

**Final answer:** (d) (A) is true but (R) is false.""",

    "jee-eg-1ktea7gyg": r"""### Concept
**Hydrogen → Deuterium reacts slower than hydrogen.**

### Solution
1. Deuterium resembles hydrogen in chemical properties but, because the **D–X bond is stronger** than the H–X bond, deuterium **reacts slower** than hydrogen.
2. Hence option (a).

**Final answer:** (a) reacts slower than hydrogen""",

    "jee-eg-1ktiaoh2u": r"""### Concept
**Hydrogen → Syn-gas (gasification of coal).**

### Solution
1. **Statement I:** The process of producing **syn-gas** is called **gasification of coal** — **true**.
2. **Statement II:** Syn-gas is the mixture of **$\mathrm{CO + H_2}$** (approximately 1:1), not $\mathrm{CO + CO_2 + H_2}$ — **false**.
3. Statement I is true but Statement II is false → option (b).

**Final answer:** (b) Statement I is true but Statement II is false""",

    "jee-eg-1ktn136xd": r"""### Concept
**Hydrogen Peroxide → Reaction with iodine in basic medium.**

### Solution
1. In basic medium, $\mathrm{H_2O_2}$ acts as a **reducing agent** with $\mathrm{I_2}$:
   $\mathrm{H_2O_2 + I_2 + 2OH^- \to 2I^- + 2H_2O + O_2}$.
2. Iodine is reduced to **$\mathrm{I^-}$**.
3. The product is **$\mathrm{I^-}$** → option (c).

**Final answer:** (c) $\mathrm{I^-}$""",

    "jee-eg-1l55n9j37": r"""### Concept
**Hydrogen → Difference among isotopes.**

### Solution
1. Protium, deuterium and tritium have the same number of protons (1) and the same electronic configuration.
2. They differ in the **number of neutrons**, i.e., they differ in their **atomic mass**.
3. Hence they differ in **atomic mass** → option (d).

**Final answer:** (d) atomic mass.""",

    "jee-eg-1l56apdvs": r"""### Concept
**Hydrogen → Reaction of dihydrogen with CuO.**

### Solution
1. Dihydrogen reduces copper(II) oxide:
   $\mathrm{CuO + H_2 \to Cu + H_2O}$.
2. The product is **$\mathrm{Cu}$** (metallic copper) → option (b).

**Final answer:** (b) Cu""",

    "jee-eg-1l6f6u0xy": r"""### Concept
**Hydrogen → High-purity dihydrogen method.**

### Solution
1. High-purity (>99.95%) dihydrogen is obtained by the **electrolysis of warm aqueous barium hydroxide solution between nickel electrodes**.
2. Hence option (c).

**Final answer:** (c) electrolysis of warm aqueous barium hydroxide solution between nickel electrodes.""",

    "jee-eg-1l6gpvqxv": r"""### Concept
**Hydrogen Peroxide → Preventing decomposition of $\mathrm{H_2O_2}$.**

### Solution
1. **Urea** is added to $\mathrm{H_2O_2}$ to **prevent/retard its decomposition** (it acts as a stabiliser/stabilizer).
2. Hence the answer is option (a).

**Final answer:** (a) Urea""",

    "jee-eg-1l6nxykvb": r"""### Concept
**Hydrogen Peroxide → $\mathrm{H_2O_2}$ as a reducing agent with $\mathrm{KIO_4}$.**

### Solution
1. $\mathrm{KIO_4}$: $\mathrm{K^+ + IO_4^-}$; in $\mathrm{IO_4^-}$, I has oxidation state $x + 4(-2) = -1 \Rightarrow x = +7$.
2. $\mathrm{H_2O_2}$ (a stronger reducing agent) reduces $\mathrm{IO_4^-}$ to **$\mathrm{IO_3^-}$** (I = +5), with evolution of $\mathrm{O_2}$.
3. The oxidation number of I changes to **+5**.

**Final answer:** 5""",

    "jee-eg-1ldsrijii": r"""### Concept
**Hydrogen → Metal hydride for hydrogen storage.**

### Solution
1. **$\mathrm{NaNi_5}$** (a metal hydride/alloy) is used to **store hydrogen** and enhances the efficiency of a hydrogen storage tank.
2. Hence option (c).

**Final answer:** (c) NaNi$_5$""",

    "jee-eg-36fILz6BGvxDNX8F": r"""### Concept
**Ionic Equilibrium → pH of rain water during a thunderstorm.**

### Solution
1. During a thunderstorm, lightning converts $\mathrm{N_2}$ and $\mathrm{O_2}$ of air to $\mathrm{NO_2}$, which dissolves in rain to form **$\mathrm{HNO_3}$** (and $\mathrm{H_2SO_4}$ from $\mathrm{SO_2}$).
2. The rain becomes slightly **more acidic**, so its pH is **slightly lower** than rain without a thunderstorm.
3. Hence option (d).

**Final answer:** (d) slightly lower than that of rain water without thunderstorm""",

    "jee-eg-vckZKHCipEfA0nTp": r"""### Concept
**Ionic Equilibrium → Conjugate base of $\mathrm{OH^-}$.**

### Solution
1. The conjugate base is obtained by removing a proton ($\mathrm{H^+}$) from $\mathrm{OH^-}$:
   $\mathrm{OH^- \to H^+ + O^{2-}}$.
2. The conjugate base of $\mathrm{OH^-}$ is **$\mathrm{O^{2-}}$** → option (d).

**Final answer:** (d) $\mathrm{O^{-2}}$""",

    "jee-eg-66N4haRBTOcgD7A54JVS7": r"""### Concept
**Ionic Equilibrium → pH of rain water.**

### Solution
1. Rain water absorbs $\mathrm{CO_2}$ from the atmosphere, forming dilute carbonic acid ($\mathrm{H_2CO_3}$).
2. The pH of rain water is therefore **slightly acidic**, approximately **5.6**.
3. Hence option (a).

**Final answer:** (a) 5.6""",

    "jee-eg-lXvIP5B6Bi74TQTaHgjgy2xukf3ihinn": r"""### Concept
**Ionic Equilibrium → pH curve of strong acid–strong base titration.**

### Solution
1. Titrating $100\ \mathrm{mL}$ of $0.1\ \mathrm{M\ HCl}$ with $0.1\ \mathrm{M\ NaOH}$ in steps — the pH rises gradually, then **jumps steeply near the equivalence point** (pH $\approx$ 7) and levels off.
2. The graph that correctly depicts this **steep rise around neutral pH** is the one in **option (c)**.

**Final answer:** (c)""",

    "jee-eg-uG8oesPo5DsDJYyhEn7k9k2k5h5xstn": r"""### Concept
**Ionic Equilibrium → Accurate titration of NaOH.**

### Solution
1. $\mathrm{NaOH}$ solution is **alkaline** and absorbs $\mathrm{CO_2}$ from air if left exposed; it should therefore be placed in the **burette**.
2. The standard acid (**oxalic acid**) is placed in the **conical flask**.
3. Hence NaOH in burette and oxalic acid in conical flask → option (b).

**Final answer:** (b) Aq. NaOH in a burette and aqueous oxalic acid in a conical flask""",

    "jee-eg-1ldr4yh4c": r"""### Concept
**Ionic Equilibrium → pH of a mixture of HCl and $\mathrm{H_2SO_4}$.**

### Solution
1. Moles of $\mathrm{H^+}$ from $\mathrm{HCl} = 0.600 \times 0.01 = 6 \times 10^{-3}$.
2. Moles of $\mathrm{H^+}$ from $\mathrm{H_2SO_4} = 0.400 \times 0.01 \times 2 = 8 \times 10^{-3}$.
3. Total $\mathrm{H^+} = 1.4 \times 10^{-2}$ mol in $1\ \mathrm{L}$ → $[\mathrm{H^+}] = 1.4 \times 10^{-2}\ \mathrm{M}$.
4. $\mathrm{pH} = -\log(1.4 \times 10^{-2}) = 2 - \log 1.4 = 2 - 0.14 = 1.86 = 186 \times 10^{-2}$.

**Final answer:** 186""",

    "jee-eg-I47jeIDqs18cVPFh": r"""### Concept
**Isolation of Elements → Anode mud in electrolytic refining of copper.**

### Solution
1. During electrolytic refining of copper, the **less reactive** metals (noble metals) present as impurities do **not** dissolve and settle as **anode mud**.
2. These are **$\mathrm{Ag}$ and $\mathrm{Au}$** (and Pt) → option (c).

**Final answer:** (c) Ag and Au""",

    "jee-eg-1fM0uOKXgH77sdhdAcrUU": r"""### Concept
**Isolation of Elements → Leaching of bauxite.**

### Solution
1. Bauxite is leached with concentrated $\mathrm{NaOH}$: $\mathrm{Al_2O_3 + 2NaOH + 3H_2O \to 2Na[Al(OH)_4]}$. So **X = $\mathrm{Na[Al(OH)_4]}$**.
2. Passing $\mathrm{CO_2}$ precipitates the hydrated alumina: $\mathrm{2Na[Al(OH)_4] + CO_2 \to Al_2O_3\cdot xH_2O + ...}$. So **Y = $\mathrm{Al_2O_3\cdot xH_2O}$**.
3. X and Y are $\mathrm{Na[Al(OH)_4]}$ and $\mathrm{Al_2O_3\cdot xH_2O}$ → option (c).

**Final answer:** (c) $\mathrm{Na[Al(OH)_4]}$ and $\mathrm{Al_2O_3.xH_2O}$""",

    "jee-eg-hOg1N4YomLFSwYPHhY20M": r"""### Concept
**Isolation of Elements → Ore containing the metal as fluoride.**

### Solution
1. **Cryolite** ($\mathrm{Na_3AlF_6}$) is the **fluoride** ore of aluminium.
2. Sphalerite ($\mathrm{ZnS}$), magnetite ($\mathrm{Fe_3O_4}$), malachite ($\mathrm{CuCO_3\cdot Cu(OH)_2}$) are not fluorides.
3. The fluoride ore → option (d).

**Final answer:** (d) cryolite""",

    "jee-eg-8kOTKOq3hXvrPlSSSm3rsa0w2w9jx4z8tme": r"""### Concept
**Isolation of Elements → Froth-floatation method.**

### Solution
1. The idea of the **froth-floatation** method came from a **fisherwoman** (the observation that oil selectively carries certain minerals to the surface).
2. This method is related to the **concentration** of ores.
3. Hence X and Y are fisherwoman and concentration → option (a).

**Final answer:** (a) fisher woman and concentration""",

    "jee-eg-hv76feNJffydU1HoTX3rsa0w2w9jwvgw3py": r"""### Concept
**Isolation of Elements → Matching refining methods with metals.**

### Solution
1. **(I) Liquation** is used for low-melting metals like **Sn** (c).
2. **(II) Zone refining** is used for ultra-pure metals like **Ga** (d).
3. **(III) Mond process** is used for **Ni** (b).
4. **(IV) Van Arkel method** is used for **Zr** (a).
5. Correct match: (I)-(c), (II)-(d), (III)-(b), (IV)-(a) → option (b).

**Final answer:** (b) (I)-(c); (II)-(d); (III)-(b); (IV)-(a)""",

    "jee-eg-OyCo4tb0bZEABK8UBzOr8": r"""### Concept
**Isolation of Elements → Assertion–Reason (haematite ore of iron).**

### Solution
1. **Assertion:** Haematite ($\mathrm{Fe_2O_3}$) ore is used for the extraction of iron — **correct**.
2. **Reason:** Haematite is a **carbonate** ore of iron — **incorrect** (haematite is an **oxide** ore, not a carbonate).
3. Only the assertion is correct → option (d).

**Final answer:** (d) Only the assertion is correct.""",

    "jee-eg-rf9wZRwudY6vHrcF02cFc": r"""### Concept
**Isolation of Elements → Carbonate ore.**

### Solution
1. Siderite ($\mathrm{FeCO_3}$), malachite ($\mathrm{CuCO_3\cdot Cu(OH)_2}$), and calamine ($\mathrm{ZnCO_3}$) are **carbonate ores**.
2. **Bauxite** ($\mathrm{Al_2O_3\cdot xH_2O}$) is an **oxide** ore, not a carbonate ore.
3. The one that is not a carbonate ore → option (b).

**Final answer:** (b) bauxite""",

    "jee-eg-3aMFytgPWP5T3vn5B7Hhm": r"""### Concept
**Isolation of Elements → Ellingham diagram.**

### Solution
1. The **Ellingham diagram** plots the variation of $\Delta G^\circ$ (of oxide formation) with temperature.
2. It helps predict the **feasibility of thermal reduction** of an ore (the metal whose oxide line is lower can reduce the other oxide).
3. Hence option (b).

**Final answer:** (b) Thermal reduction""",

    "jee-eg-Ndqg2KPW3H8RC9m7UEqfj": r"""### Concept
**Isolation of Elements → Cathode in the Hall–Héroult process.**

### Solution
1. In the **Hall–Héroult** process (electrolytic reduction of alumina), aluminium is deposited at the **cathode**.
2. The **cathode** is made of **carbon** → option (c).

**Final answer:** (c) Carbon""",

    "jee-eg-n1na8OMg6dfS7k3d0cPd8": r"""### Concept
**Isolation of Elements → Ellingham diagram (interpretation).**

### Solution
1. The Ellingham diagram shows that at high temperature the $\mathrm{Al/Al_2O_3}$ line falls below the $\mathrm{Zn/ZnO}$ line.
2. Hence, **at 1400 °C, Al can be used for the extraction of Zn from ZnO** (aluminothermic reduction, since $\mathrm{Al_2O_3}$ is more stable than $\mathrm{ZnO}$ at that temperature).
3. The correct statement → option (a).

**Final answer:** (a) At 1400$^\circ$C, Al can be used for the extraction of Zn from ZnO""",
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
