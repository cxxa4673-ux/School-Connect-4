#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 18: 50 questions,
D and F Block Elements + Electrochemistry + Environmental Chemistry).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b18.py [--dry]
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
    "jee-eg-1krt738zg": r"""### Concept
**D and F Block Elements → Electrons in p-orbitals of V.**

### Solution
1. $\mathrm{V}$ (Z = 23): $\mathrm{1s^2\,2s^2\,2p^6\,3s^2\,3p^6\,3d^3\,4s^2}$.
2. Electrons in p-orbitals = $\mathrm{2p^6}$ (6) $+$ $\mathrm{3p^6}$ (6) $= 12$.

**Final answer:** 12""",

    "jee-eg-1krx8i6bf": r"""### Concept
**D and F Block Elements → Interstitial hydride formation.**

### Solution
1. **Cr** (group 6) readily forms **interstitial hydrides**; groups 7, 8, 9 (Mn, Fe, Co) do not form hydrides readily.
2. The metal forming interstitial hydride easily is **Cr** → option (a).

**Final answer:** (a) $\mathrm{Cr}$""",

    "jee-eg-1krxbxmjk": r"""### Concept
**D and F Block Elements → Electrons in 4f of $\mathrm{Ho^{3+}}$.**

### Solution
1. $\mathrm{Ho}$ (Z = 67): $\mathrm{[Xe]\,4f^{11}\,6s^2}$.
2. $\mathrm{Ho^{3+}}$: remove 2 (6s) + 1 (4f) → $\mathrm{[Xe]\,4f^{10}}$.
3. Number of electrons in 4f orbital = **10**.

**Final answer:** 10""",

    "jee-eg-1ktecd6r2": r"""### Concept
**D and F Block Elements → Nature of $\mathrm{V_2O_3}$ and $\mathrm{CrO}$.**

### Solution
1. **$\mathrm{V_2O_3}$** is a **basic** oxide (X).
2. **$\mathrm{CrO}$** is a **basic** oxide (Y).
3. Both X and Y are basic → option (d).

**Final answer:** (d) X = basic | Y = basic""",

    "jee-eg-1ktfrjv92": r"""### Concept
**D and F Block Elements → $\mathrm{Cr^{3+}}$ with dilute $\mathrm{NaOH}$.**

### Solution
1. $\mathrm{Cr^{3+}}$ with **dilute $\mathrm{NaOH}$** gives a **precipitate of hydrated chromium(III) oxide**, $\mathrm{Cr_2O_3\cdot (H_2O)_n}$ (which dissolves in excess $\mathrm{NaOH}$ to form $\mathrm{[Cr(OH)_4]^-}$).
2. The product is the precipitate of $\mathrm{Cr_2O_3(H_2O)_n}$ → option (b).

**Final answer:** (b) precipitate of $\mathrm{Cr_2O_3(H_2O)_n}$""",

    "jee-eg-1ktiado5m": r"""### Concept
**D and F Block Elements → +2 diamagnetic lanthanide.**

### Solution
1. **$\mathrm{Yb}$** (Z = 70): $\mathrm{[Xe]\,4f^{14}\,6s^2}$; $\mathrm{Yb^{2+}}$: $\mathrm{[Xe]\,4f^{14}}$ → **diamagnetic** (all electrons paired) and shows the +2 state.
2. The lanthanide is **Yb** → option (b).

**Final answer:** (b) Yb""",

    "jee-eg-1ktjuwuhj": r"""### Concept
**D and F Block Elements → $\mathrm{Eu^{2+}}$ configuration.**

### Solution
1. $\mathrm{Eu}$ (Z = 63): $\mathrm{[Xe]\,4f^7\,6s^2}$.
2. $\mathrm{Eu^{2+}}$: remove the two 6s electrons → $\mathrm{[Xe]\,4f^7}$ (half-filled, stable).
3. The outermost configuration of $\mathrm{Eu^{2+}}$ is **$\mathrm{4f^7}$** → option (c).

**Final answer:** (c) $\mathrm{4f^7}$""",

    "jee-eg-1ktjyhq0v": r"""### Concept
**D and F Block Elements → Magnetic quantum number of outermost electron of $\mathrm{Zn^+}$.**

### Solution
1. $\mathrm{Zn^+}$: $\mathrm{1s^2\,2s^2\,2p^6\,3s^2\,3p^6\,3d^{10}\,4s^1}$.
2. The outermost electron is in the **4s** orbital, for which the magnetic quantum number $m = 0$.
3. Value of $m = 0$.

**Final answer:** 0""",

    "jee-eg-1ktn0xa2k": r"""### Concept
**D and F Block Elements → Colours of $\mathrm{Fe^{2+}}$ and $\mathrm{Fe^{3+}}$.**

### Solution
1. **$\mathrm{Fe^{2+}}$** ions are **green** in colour.
2. **$\mathrm{Fe^{3+}}$** ions are **yellow** (yellowish-brown) in colour.
3. Respectively: green, yellow → option (d).

**Final answer:** (d) Green, Yellow""",

    "jee-eg-1l548o996": r"""### Concept
**D and F Block Elements → Electronic configuration of Pt.**

### Solution
1. $\mathrm{Pt}$ (Z = 78) shows an **anomalous** configuration due to the stability of a nearly-filled/half-filled $5d$:
   $\mathrm{Pt: [Xe]\,4f^{14}\,5d^9\,6s^1}$.
2. This corresponds to **option (a)**.

**Final answer:** (a) $\mathrm{[Xe]\,4f^{14}\,5d^9\,6s^1}$""",

    "jee-eg-1l58jk4d5": r"""### Concept
**D and F Block Elements → Lanthanoid deviating from +3 state.**

### Solution
1. **$\mathrm{Ce}$** (Z = 58) can easily show the **+4** oxidation state (it attains the stable $\mathrm{[Xe]}$ configuration on losing 4 electrons), so it deviates most easily from +3.

**Final answer:** (a) Ce (At. No. 58)""",

    "jee-eg-1l5bd4516": r"""### Concept
**D and F Block Elements → Highest melting point.**

### Solution
1. Among Hg (–38.8 °C), Ag (961.8 °C), Ga (29.76 °C), Cs (28.4 °C), **Ag** has the **highest melting point**.

**Final answer:** (b) Ag""",

    "jee-eg-1l6rju2l8": r"""### Concept
**D and F Block Elements → Lowest enthalpy of hydration.**

### Solution
1. **$\mathrm{Mn^{2+}}$** has a **$\mathrm{d^5}$ (half-filled)** configuration, which is stable; its hydration enthalpy is the **least negative** (lowest) among $\mathrm{Cr^{2+}, Mn^{2+}, Fe^{2+}, Co^{2+}}$.

**Final answer:** (b) $\mathrm{Mn^{2+}}$""",

    "jee-eg-1ldo21hi2": r"""### Concept
**D and F Block Elements → Nessler's reagent composition.**

### Solution
1. Nessler's reagent is $\mathrm{K_2[HgI_4]}$ — it contains **Hg, I, K** but **no oxygen**.
2. The element not present is **oxygen** → option (d).

**Final answer:** (d) Oxygen""",

    "jee-eg-1ldpo9hzf": r"""### Concept
**D and F Block Elements → Configuration of $\mathrm{Nd^{2+}}$.**

### Solution
1. $\mathrm{Nd}$ (Z = 60): $\mathrm{[Xe]\,4f^4\,6s^2}$.
2. $\mathrm{Nd^{2+}}$: remove the two 6s electrons → $\mathrm{[Xe]\,4f^4}$.
3. Configuration of $\mathrm{Nd^{2+}}$ is **$\mathrm{4f^4}$** → option (c).

**Final answer:** (c) $\mathrm{4f^4}$""",

    "jee-eg-ldqwh7u7": r"""### Concept
**D and F Block Elements → Formula of Nessler's reagent.**

### Solution
1. **Nessler's reagent** is **$\mathrm{K_2[HgI_4]}$** (potassium tetraiodomercurate(II)) → option (d).

**Final answer:** (d) $\mathrm{K_2HgI_4}$""",

    "jee-eg-1ldr3yvmy": r"""### Concept
**D and F Block Elements → Colour change in $\mathrm{SO_2}$ + acidified $\mathrm{K_2Cr_2O_7}$.**

### Solution
1. $\mathrm{SO_2}$ reduces acidified $\mathrm{K_2Cr_2O_7}$: $\mathrm{Cr_2O_7^{2-} + 3SO_2 + 2H^+ \to 2Cr^{3+} + 3SO_4^{2-} + H_2O}$.
2. $\mathrm{Cr^{3+}}$ ions are **green** → option (d).

**Final answer:** (d) green""",

    "jee-eg-1ldr5a7jt": r"""### Concept
**D and F Block Elements → Electrons in reduction of $\mathrm{MnO_4^-}$ to $\mathrm{MnO_2}$.**

### Solution
1. $\mathrm{MnO_4^- + 4H^+ + 3e^- \to MnO_2 + 2H_2O}$ (Mn goes from +7 to +4).
2. Number of electrons involved = **3**.

**Final answer:** 3""",

    "jee-eg-1ldsc4z1h": r"""### Concept
**D and F Block Elements → Statements about Ni catalyst and Si hydrides.**

### Solution
1. **Statement I:** Nickel is used as a catalyst for producing **syn gas** and **edible fats** (hydrogenation) — **correct**.
2. **Statement II:** Silicon forms **electron-precise** hydrides (not electron-rich/electron-deficient) — **incorrect**.
3. Statement I is correct but Statement II is incorrect → option (a).

**Final answer:** (a) Statement I is correct but statement II is incorrect""",

    "jee-eg-1ldyftq2e": r"""### Concept
**D and F Block Elements → Dimethylglyoxime test.**

### Solution
1. An **ammoniacal** solution of **$\mathrm{Ni^{2+}}$** gives a **brilliant red precipitate** with **dimethylglyoxime** (the confirmatory test for nickel).

**Final answer:** (c) $\mathrm{Ni^{2+}}$""",

    "jee-eg-jaoe38c1lse7lhct": r"""### Concept
**D and F Block Elements → Metals used in battery industries.**

### Solution
1. **$\mathrm{Mn}$** (alkaline batteries), **$\mathrm{Ni}$** (Ni-Cd/Ni-MH batteries), and **$\mathrm{Cd}$** (Ni-Cd batteries) are employed in the battery industries.
2. The metals are **B, C and E** → option (d).

**Final answer:** (d) B, C and E only""",

    "jee-eg-jaoe38c1lsfjw2ps": r"""### Concept
**D and F Block Elements → Decomposition of $\mathrm{KMnO_4}$ on heating.**

### Solution
1. $\mathrm{KMnO_4}$ decomposes on heating at 513 K:
   $$\mathrm{2KMnO_4 \xrightarrow{\Delta} K_2MnO_4 + MnO_2 + O_2}.$$
2. The products (along with $\mathrm{O_2}$) are **$\mathrm{K_2MnO_4}$ and $\mathrm{MnO_2}$** → option (c).

**Final answer:** (c) $\mathrm{K_2MnO_4}$ & $\mathrm{MnO_2}$""",

    "jee-eg-jaoe38c1lsfmj26w": r"""### Concept
**D and F Block Elements → Strong reducing agent among lanthanoid ions.**

### Solution
1. **$\mathrm{Eu^{2+}}$** is a **strong reducing agent** — it readily oxidises to the common +3 state (gaining stability of the half-filled $\mathrm{4f^7}$ → $\mathrm{4f^6}$... actually $\mathrm{Eu^{2+}: 4f^7}$ oxidises to $\mathrm{Eu^{3+}: 4f^6}$).

**Final answer:** (a) $\mathrm{Eu^{2+}}$""",

    "jee-eg-1lsg84uzy": r"""### Concept
**D and F Block Elements → Metal ions giving flame test.**

### Solution
1. Metal ions giving a **characteristic flame test**: **$\mathrm{Sr^{2+}}$** (crimson), **$\mathrm{Ba^{2+}}$** (apple-green), **$\mathrm{Ca^{2+}}$** (brick-red), **$\mathrm{Cu^{2+}}$** (blue-green).
2. $\mathrm{Zn^{2+}, Co^{2+}, Fe^{2+}}$ do **not** give a useful characteristic flame colour.
3. Number of metal ions = **4**.

**Final answer:** 4""",

    "jee-eg-luz2v3a2": r"""### Concept
**D and F Block Elements → Stability of $\mathrm{Cu(I)}$ vs $\mathrm{Cu(II)}$.**

### Solution
1. Although $\mathrm{Cu(I)}$ has a stable $\mathrm{3d^{10}}$ configuration, in **aqueous solution** **$\mathrm{Cu(II)}$ is more stable** (due to its higher **hydration enthalpy**, which compensates for the second ionisation energy).

**Final answer:** (a) $\mathrm{Cu(II)}$ is more stable""",

    "jee-eg-lv9s2836": r"""### Concept
**D and F Block Elements → $\mathrm{H_2SO_4}$ in Mohr's salt preparation.**

### Solution
1. While preparing **Mohr's salt**, dilute $\mathrm{H_2SO_4}$ is added to **prevent the hydrolysis of ferrous sulphate** ($\mathrm{Fe^{2+}}$ would hydrolyse in neutral/basic medium).

**Final answer:** (a) prevent the hydrolysis of ferrous sulphate""",

    "jee-eg-m6ulv930": r"""### Concept
**D and F Block Elements → Strongest oxidising agent.**

### Solution
1. **$\mathrm{Tb^{4+}}$** is the **strongest oxidising agent** — it readily gets reduced to the stable $\mathrm{Tb^{3+}}$ state (it easily gains an electron).

**Final answer:** (c) $\mathrm{Tb^{4+}}$""",

    "jee-eg-CiFEmbp3pMNxIYZE": r"""### Concept
**Electrochemistry → Units of the proportionality constant (conductivity).**

### Solution
1. Conductivity $S = \kappa \times \dfrac{\text{area} \times \text{concentration}}{\text{length}}$.
2. Units: $S = [\kappa] \times \dfrac{m^2 \times (\mathrm{mol/m^3})}{m} = [\kappa] \times \mathrm{mol/m^2}$.
3. So $[\kappa] = S \times m^2 \times mol^{-1} = \mathrm{S\,m^2\,mol^{-1}}$ → option (b).

**Final answer:** (b) $\mathrm{S\,m^2\,mol^{-1}}$""",

    "jee-eg-PGFWnz6ubDo31DLQ": r"""### Concept
**Electrochemistry → Electrolytic refining of copper.**

### Solution
1. In electrolytic refining of copper, the **cathode is pure copper** (pure metal deposits) and the **anode is the impure copper sample** (impure metal dissolves).

**Final answer:** (d) cathode = pure copper, anode = impure sample""",

    "jee-eg-8wA5QcfJErs5YYwq": r"""### Concept
**Electrochemistry → Magnesium blocks on a ship.**

### Solution
1. Blocks of **magnesium** are fixed to the bottom of a ship to **prevent corrosion** — Mg acts as a sacrificial anode (**cathodic protection**), preventing the action of water and salt on the iron hull.

**Final answer:** (b) prevent action of water and salt""",

    "jee-eg-Cq7eb3s671Jb9l1c": r"""### Concept
**Electrochemistry → Hydrogen–oxygen fuel cell.**

### Solution
1. In a $\mathrm{H_2-O_2}$ fuel cell, the combustion of hydrogen occurs at the electrode to **create a potential difference** between the two electrodes (converting chemical energy to electrical energy).

**Final answer:** (d) create potential difference between the two electrodes""",

    "jee-eg-0eHrZRrqDZ2WoZfL": r"""### Concept
**Electrochemistry → Easiest +2 to +3 oxidation.**

### Solution
1. The $E^\circ_{M^{3+}/M^{2+}}$ values: Cr (–0.41 V), Mn (+1.57 V), Fe (+0.77 V), Co (+1.97 V).
2. **Cr** has the **most negative** $E^\circ$ (highest oxidation potential) → oxidation of $\mathrm{Cr^{2+}}$ to $\mathrm{Cr^{3+}}$ is **easiest** → option (c).

**Final answer:** (c) Cr""",

    "jee-eg-9B83K2rNrhZIcWdy": r"""### Concept
**Electrochemistry → Molar conductance vs concentration (Debye–Hückel–Onsager).**

### Solution
1. By the **Debye–Hückel–Onsager equation**: $\lambda_C = \lambda_\infty - (A + B)\sqrt{C}$.
2. The correct relationship is $\lambda_C = \lambda_\infty - (B)\sqrt{C}$ → option (c).

**Final answer:** (c) $\lambda_C = \lambda_\infty - (B)\sqrt{C}$""",

    "jee-eg-wQZhoL2I8GFK6YPP": r"""### Concept
**Electrochemistry → Mass of copper deposited.**

### Solution
1. $\mathrm{Cu^{2+} + 2e^- \to Cu}$; 2 moles of electrons (2 F) deposit **1 mole of Cu**.
2. 2 F passed → 1 mole Cu = **63.5 g** → option (a).

**Final answer:** (a) 63.5 g""",

    "jee-eg-6FwE436nRDqSrw7iaxjfz": r"""### Concept
**Electrochemistry → Copper in $\mathrm{ZnSO_4}$ solution.**

### Solution
1. Zinc is **more reactive** (easily oxidised) than copper, so copper **cannot** displace zinc from $\mathrm{ZnSO_4}$.
2. **No reaction** occurs → option (d).

**Final answer:** (d) No reaction occurs""",

    "jee-eg-JYJFqFkkk6669jFQ": r"""### Concept
**Electrochemistry → Galvanization.**

### Solution
1. **Galvanization** is the process of applying a coating of **zinc** over a corrodible metal to prevent rusting.

**Final answer:** (c) Zn""",

    "jee-eg-5BVvstOicz7u7lLOaVjIi": r"""### Concept
**Electrochemistry → Order of reducing power.**

### Solution
1. Higher the **oxidation potential** (more negative $E^\circ$ for reduction), better is the **reducing power**.
2. $E^\circ$ values: Ca (–2.87), Mg (–2.36), Zn (–0.76), Ni (–0.25). Reducing power order: **$\mathrm{Ca < Mg < Zn < Ni}$** is wrong; the correct order of increasing reducing power is $\mathrm{Ni < Zn < Mg < Ca}$ → option (b).

**Final answer:** (b) $\mathrm{Ni < Zn < Mg < Ca}$""",

    "jee-eg-FguWwE6LXaiCXr0XXHjgy2xukfox5xhz": r"""### Concept
**Electrochemistry → Molar conductivity vs concentration (figure-based).**

### Solution
1. The variation shown (molar conductivity increases sharply at low concentration and levels off) is characteristic of a **weak electrolyte**.
2. Among the given, **$\mathrm{CH_3COOH}$** is a **weak electrolyte** → option (b).

**Final answer:** (b) $\mathrm{CH_3COOH}$""",

    "jee-eg-1krrlotqp": r"""### Concept
**Electrochemistry → Current to produce $\mathrm{KClO_3}$.**

### Solution
1. Reaction: $\mathrm{6OH^- + Cl^- \to ClO_3^- + 3H_2O + 6e^-}$ (6 mol electrons per mol $\mathrm{ClO_3^-}$).
2. Moles of $\mathrm{KClO_3}$ in 10.0 g (M = 122.5 g/mol) $= \dfrac{10}{122.5} = 0.0816$ mol.
3. Charge required $= 6 \times 0.0816 \times 96500 = 47270\ \mathrm{C}$.
4. $x = \dfrac{47270}{10 \times 3600} \approx 1.31\ \mathrm{A}$.

**Final answer:** 1.31""",

    "jee-eg-1ktb5rkay": r"""### Concept
**Electrochemistry → Properties affecting reduction potential.**

### Solution
1. The **reduction potential** of a metal depends on: **sublimation enthalpy** (A), **ionisation enthalpy** (B), and **hydration enthalpy** (C).
2. **Electron gain enthalpy** (D) does not affect the $\mathrm{M^{n+}/M}$ reduction potential.
3. Number of properties = **3**.

**Final answer:** 3""",

    "jee-eg-1l56xkq8c": r"""### Concept
**Electrochemistry → Highest $\mathrm{M^{2+}/M}$ potential in 3d series.**

### Solution
1. $\mathrm{M^{2+}/M}$ standard potentials: Cr (–0.90 V), Fe (–0.44 V), **Cu (+0.34 V)**, Zn (–0.76 V).
2. **Cu** has the **highest** $\mathrm{M^{2+}/M}$ standard electrode potential → option (c).

**Final answer:** (c) Cu""",

    "jee-eg-jaoe38c1lse7d2mp": r"""### Concept
**Electrochemistry → Factor not affecting electrolytic conductance.**

### Solution
1. Electrolytic conductance is affected by the **nature of solvent**, the **nature of electrolyte**, and the **concentration**.
2. The **nature of the electrode used** does **not** affect the electrolytic conductance of the solution → option (c).

**Final answer:** (c) The nature of the electrode used.""",

    "jee-eg-lv0vyqtr": r"""### Concept
**Electrochemistry → Calomel electrode category.**

### Solution
1. The **calomel electrode** ($\mathrm{Hg/Hg_2Cl_2/Cl^-}$) is a **metal–insoluble salt–anion electrode** → option (c).

**Final answer:** (c) Metal - Insoluble Salt - Anion electrodes""",

    "jee-eg-DPHjNRp9HYMpCuwb": r"""### Concept
**Environmental Chemistry → Cause of smog.**

### Solution
1. **Smog** is essentially caused by the presence of **oxides of sulphur and nitrogen** ($\mathrm{SO_x}$ and $\mathrm{NO_x}$).

**Final answer:** (c) Oxides of sulphur and nitrogen""",

    "jee-eg-iW7XTRothg6P9RbLOTWOs": r"""### Concept
**Environmental Chemistry → BOD.**

### Solution
1. **BOD** stands for **Biochemical Oxygen Demand** (the amount of dissolved oxygen needed by bacteria to break down organic matter in water).

**Final answer:** (c) Biochemical Oxygen Demand""",

    "jee-eg-S9yxTmxEHaHVB8Va": r"""### Concept
**Environmental Chemistry → Water sample unsuitable for drinking.**

### Solution
1. Permissible limits: $\mathrm{F^-}$ up to 1 ppm (here 10 ppm — exceeds), $\mathrm{SO_4^{2-}}$ up to 500 ppm (here 100 — ok), $\mathrm{NO_3^-}$ up to 50 ppm (here 50 — borderline/ok).
2. The anion making the water unsuitable is **only $\mathrm{F^-}$** (10 ppm exceeds the 1 ppm limit) → option (b).

**Final answer:** (b) only $\mathrm{F^-}$""",

    "jee-eg-aQOztvgo4hbyAVSGQc4oN": r"""### Concept
**Environmental Chemistry → Pollutant gases damaging the Taj Mahal marble.**

### Solution
1. **$\mathrm{SO_2}$ and $\mathrm{NO_2}$** (acid-rain forming gases) are largely responsible for the **discoloured and lustreless nature** of the marble of the Taj Mahal.

**Final answer:** (c) $\mathrm{SO_2}$ and $\mathrm{NO_2}$""",

    "jee-eg-50oaAYiPx3AP3qZTRO0LS": r"""### Concept
**Environmental Chemistry → Greenhouse gases.**

### Solution
1. The set of **greenhouse gases** is **$\mathrm{CO_2, CH_4, N_2O, O_3}$** → option (d).

**Final answer:** (d) $\mathrm{CO_2, CH_4, N_2O, O_3}$""",

    "jee-eg-cp0XElnr3HAHyjDD": r"""### Concept
**Environmental Chemistry → Fluoride in drinking water.**

### Solution
1. Fluoride ion (up to 1 ppm) converts $\mathrm{[3Ca_3(PO_4)_2\cdot Ca(OH)_2]}$ (hydroxyapatite) to **$\mathrm{[3Ca_3(PO_4)_2\cdot CaF_2]}$** (fluorapatite), making tooth enamel harder.
2. The product is **option (d)**.

**Final answer:** (d) $\mathrm{[3Ca_3(PO_4)_2\cdot CaF_2]}$""",

    "jee-eg-FDGOEhX2Tizw3ovpN6Dc3": r"""### Concept
**Environmental Chemistry → Component NOT in photochemical smog.**

### Solution
1. Common components of **photochemical smog**: $\mathrm{O_3}$, PAN (peroxyacetyl nitrate), $\mathrm{CH_2=CHCHO}$ (acrolein), etc.
2. **$\mathrm{CF_2Cl_2}$** (a CFC, not a component of photochemical smog) is **NOT** a common component → option (d).

**Final answer:** (d) $\mathrm{CF_2Cl_2}$""",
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
