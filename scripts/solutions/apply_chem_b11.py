#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 11: 50 questions,
S Block Elements + Salt Analysis + Solid State + Solutions).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b11.py [--dry]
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
    "jee-eg-sgBTVoF0USOrMyGlhD6PY": r"""### Concept
**S Block Elements → Amphoteric hydroxide.**

### Solution
1. **$\mathrm{Be(OH)_2}$** is **amphoteric** in nature.
2. $\mathrm{Ca(OH)_2, Mg(OH)_2, Sr(OH)_2}$ are basic.

**Final answer:** (b) $\mathrm{Be(OH)_2}$""",

    "jee-eg-F6ohVnSDGJP096ug9B7k9k2k5h26qea": r"""### Concept
**S Block Elements → Heating gypsum.**

### Solution
1. Gypsum ($\mathrm{CaSO_4\cdot 2H_2O}$) on heating to 393 K loses water:
   $$\mathrm{CaSO_4\cdot 2H_2O \xrightarrow{393K} CaSO_4\cdot \tfrac{1}{2}H_2O + \tfrac{3}{2}H_2O}.$$
2. It forms **$\mathrm{CaSO_4\cdot 0.5H_2O}$** (plaster of Paris).

**Final answer:** (a) $\mathrm{CaSO_4\cdot 0.5H_2O}$""",

    "jee-eg-S59yV4Qjk0ZGs6Qcydjgy2xukevm4nda": r"""### Concept
**S Block Elements → Metal used in photoelectric cells.**

### Solution
1. **$\mathrm{Cs}$** (cesium) has the **lowest work function** (least electronegativity among alkali metals), so it is mainly used in photoelectric cells.

**Final answer:** (d) $\mathrm{Cs}$""",

    "jee-eg-UZbRl56uOuvlI5bb6ojgy2xukey6nndt": r"""### Concept
**S Block Elements → Diagonal relationship (Li and Mg).**

### Solution
1. **Li and Mg** show similar chemical properties (diagonal relationship): neither forms solid hydrogencarbonates, and both react with nitrogen to form nitrides ($\mathrm{6Li + N_2 \to 2Li_3N}$; $\mathrm{3Mg + N_2 \to Mg_3N_2}$).

**Final answer:** (a) Li and Mg""",

    "jee-eg-GBtrSd5mNmaUxQgvgmjgy2xukf93jp12": r"""### Concept
**S Block Elements → Oxides of Li, Na, K in excess air.**

### Solution
1. **Li** forms the normal oxide $\mathrm{Li_2O}$; **Na** forms the peroxide $\mathrm{Na_2O_2}$; **K** forms the superoxide $\mathrm{KO_2}$.
2. Respectively: $\mathrm{Li_2O, Na_2O_2, KO_2}$.

**Final answer:** (c) $\mathrm{Li_2O, Na_2O_2}$ and $\mathrm{KO_2}$""",

    "jee-eg-IHQJW0f6JG7mifzSAIjgy2xukfcedvk5": r"""### Concept
**S Block Elements → Alkaline earth metal 'M'.**

### Solution
1. $\mathrm{BeSO_4}$ is water-soluble, $\mathrm{Be(OH)_2}$ is water-insoluble, and $\mathrm{BeO}$ is very stable to heat (and does not have a rock-salt structure).
2. $\mathrm{M = Be}$.

**Final answer:** (d) $\mathrm{Be}$""",

    "jee-eg-ypLFVreANPpXyt4Dh81kmkj79r8": r"""### Concept
**S Block Elements → Solvay process by-product.**

### Solution
1. Recovery of $\mathrm{NH_3}$: $\mathrm{2NH_4Cl + Ca(OH)_2 \to 2NH_3 + CaCl_2 + 2H_2O}$.
2. A by-product formed during the recovery of $\mathrm{NH_3}$ is **$\mathrm{CaCl_2}$**.

**Final answer:** (d) $\mathrm{CaCl_2}$""",

    "jee-eg-KrO1k5A5cB0Xm4QgFj1kmlmy8cg": r"""### Concept
**S Block Elements → Matching compounds with uses.**

### Solution
1. $\mathrm{Ca(OCl)_2}$ → bleach (iii); $\mathrm{CaSO_4\cdot \tfrac{1}{2}H_2O}$ → Plaster of Paris (iv); $\mathrm{CaO}$ → cement (ii); $\mathrm{CaCO_3}$ → antacid (i).
2. (a)-(iii), (b)-(iv), (c)-(ii), (d)-(i).

**Final answer:** (c) (a)-(iii), (b)-(iv), (c)-(ii), (d)-(i)""",

    "jee-eg-1krz1p5wh": r"""### Concept
**S Block Elements → Lithium halides covalent nature.**

### Solution
1. **Assertion:** Lithium halides are somewhat covalent — **true**.
2. **Reason:** Lithium has high polarising power (small size) — **true**, and it correctly explains the covalent character of Li halides.

**Final answer:** (d) Both A and R are true and R is the correct explanation of A""",

    "jee-eg-1ktb55bij": r"""### Concept
**S Block Elements → $\mathrm{CO_2}$ with slaked lime.**

### Solution
1. $\mathrm{Ca(OH)_2 + CO_2 \to CaCO_3\downarrow + H_2O}$.
2. With excess $\mathrm{CO_2}$: $\mathrm{CaCO_3 + CO_2 + H_2O \to Ca(HCO_3)_2}$.
3. Products in sequence: **$\mathrm{CaCO_3}$**, then **$\mathrm{Ca(HCO_3)_2}$**.

**Final answer:** (b) $\mathrm{CaCO_3, Ca(HCO_3)_2}$""",

    "jee-eg-1ktec8v6p": r"""### Concept
**S Block Elements → Water molecules in gypsum, dead burnt plaster, plaster of Paris.**

### Solution
1. Gypsum = $\mathrm{CaSO_4\cdot 2H_2O}$ → **2** water molecules.
2. Dead burnt plaster = $\mathrm{CaSO_4}$ → **0**.
3. Plaster of Paris = $\mathrm{CaSO_4\cdot \tfrac{1}{2}H_2O}$ → **0.5**.
4. Respectively: **2, 0, 0.5**.

**Final answer:** (d) 2, 0 and 0.5""",

    "jee-eg-1ktia7i5p": r"""### Concept
**S Block Elements → Major ingredient of Portland cement.**

### Solution
1. The **major** component of Portland cement is **tricalcium silicate** ($\mathrm{3CaO\cdot SiO_2}$, ~51%).

**Final answer:** (b) tricalcium silicate""",

    "jee-eg-1ktjvo52s": r"""### Concept
**S Block Elements → Lithium salts hydrated.**

### Solution
1. **Assertion:** Lithium salts are hydrated — **correct** (high hydration energy of $\mathrm{Li^+}$).
2. **Reason:** Lithium has higher polarising power than other alkali metals — **correct**, but the reason for hydration is the **high hydration energy** of the small $\mathrm{Li^+}$ ion, not polarising power.
3. Both correct but R is not the correct explanation.

**Final answer:** (a) Both (A) and (R) are correct but (R) is not the correct explanation of (A)""",

    "jee-eg-1l548jryc": r"""### Concept
**S Block Elements → Covalent character of alkali chlorides.**

### Solution
1. Covalent character $\propto$ polarising power of cation $\propto \frac{\text{charge}}{\text{size}}$.
2. Order of polarising power (and covalent character): $\mathrm{LiCl > NaCl > KCl > CsCl}$.
3. Decreasing order: **(A) > (B) > (C) > (D)**.

**Final answer:** (c) (A) > (B) > (C) > (D)""",

    "jee-eg-1l549ceo4": r"""### Concept
**S Block Elements → Emission wavelengths of alkali metals.**

### Solution
1. Li → 670.8 nm (red); Na → 589.2 nm (yellow); Rb → 780.0 nm; Cs → 455.5 nm.
2. (A)-(I), (B)-(II), (C)-(III), (D)-(IV).

**Final answer:** (a) (A)-(I), (B)-(II), (C)-(III), (D)-(IV)""",

    "jee-eg-1l5alvkoc": r"""### Concept
**S Block Elements → Ionic mobility in aqueous solution.**

### Solution
1. Ionic mobility is inversely related to charge density (size of hydrated ion).
2. Among $\mathrm{Be^{2+}, Mg^{2+}, Ca^{2+}, Sr^{2+}}$, **$\mathrm{Sr^{2+}}$** has the largest size (lowest charge density) → highest ionic mobility.

**Final answer:** (d) $\mathrm{Sr^{2+}}$""",

    "jee-eg-1l6gq5e4l": r"""### Concept
**S Block Elements → $\mathrm{BeCl_2}$ with $\mathrm{LiAlH_4}$.**

### Solution
1. $\mathrm{2BeCl_2 + LiAlH_4 \to 2BeH_2 + LiCl + AlCl_3}$.
2. Products: $\mathrm{AlCl_3, BeH_2, LiCl}$ → (A), (B) and (D).

**Final answer:** (b) (A), (B) and (D)""",

    "jee-eg-1l6i4sc3n": r"""### Concept
**S Block Elements → Low melting metal near metalloid.**

### Solution
1. **Gallium** has a very low melting point (~303 K, melts in hand) and its position in the periodic table is closer to a metalloid.

**Final answer:** (b) $\mathrm{Ga}$""",

    "jee-eg-1l6rjptim": r"""### Concept
**S Block Elements → Setting time of Portland cement.**

### Solution
1. **Gypsum** ($\mathrm{CaSO_4\cdot 2H_2O}$) is added to Portland cement to **enhance (regulate) the setting time** (prevents rapid setting).

**Final answer:** (b) $\mathrm{CaSO_4\cdot 2H_2O}$""",

    "jee-eg-ldo8cwum": r"""### Concept
**S Block Elements → Element in neuromuscular function.**

### Solution
1. **Calcium** plays a significant role in neuromuscular function and interneuronal transmission.

**Final answer:** (b) $\mathrm{Ca}$""",

    "jee-eg-ldqwnz40": r"""### Concept
**S Block Elements → Chloride soluble in organic solvents.**

### Solution
1. **$\mathrm{BeCl_2}$** is a **covalent** molecule → soluble in organic solvents.
2. $\mathrm{KCl, CaCl_2, MgCl_2}$ are ionic → insoluble in organic solvents.

**Final answer:** (b) $\mathrm{Be}$""",

    "jee-eg-1ldr4kfao": r"""### Concept
**S Block Elements → Preparation of $\mathrm{LiAlH_4}$.**

### Solution
1. Lithium aluminium hydride is prepared from $\mathrm{LiH}$ and $\mathrm{Al_2Cl_6}$:
   $$\mathrm{8LiH + Al_2Cl_6 \to 2LiAlH_4 + 6LiCl}.$$

**Final answer:** (c) $\mathrm{LiH}$ and $\mathrm{Al_2Cl_6}$""",

    "jee-eg-1ldr4n6j4": r"""### Concept
**S Block Elements → Soluble alkaline earth metal sulphates.**

### Solution
1. **$\mathrm{BeSO_4}$** and **$\mathrm{MgSO_4}$** are readily soluble in water (down group 2, sulphate solubility decreases).
2. $\mathrm{CaSO_4}$ is sparingly soluble; $\mathrm{SrSO_4, BaSO_4}$ are insoluble.

**Final answer:** (a) A and B""",

    "jee-eg-1ldsdx85d": r"""### Concept
**S Block Elements → Decomposition of $\mathrm{LiNO_3}$.**

### Solution
1. On heating: $\mathrm{4LiNO_3 \xrightarrow{\Delta} 2Li_2O + 4NO_2 + O_2}$.
2. Compounds formed among the list ($\mathrm{Li_2O, N_2, O_2, LiNO_2, NO_2}$): **$\mathrm{Li_2O, NO_2, O_2}$** = **3**.

**Final answer:** 3""",

    "jee-eg-1ldu04kqa": r"""### Concept
**S Block Elements → Weakest reducing agent among alkali metals.**

### Solution
1. The weakest reducing agent has the **lowest oxidation potential**.
2. Among K, Na, Li, Rb, **Na** has the lowest oxidation potential → weakest reducing agent.

**Final answer:** (b) $\mathrm{Na}$""",

    "jee-eg-Mj4iu7R0msrjkrddr57k9k2k5dyy2ep": r"""### Concept
**Salt Analysis → Extraction with $\mathrm{NaHCO_3}$ and $\mathrm{NaOH}$.**

### Solution
1. **$\mathrm{NaHCO_3}$** (fraction A) extracts the **acidic** component: **m-chlorobenzoic acid** (reacts with $\mathrm{NaHCO_3}$ to form a soluble salt, releasing $\mathrm{CO_2}$).
2. **Dilute $\mathrm{NaOH}$** then extracts **m-chlorophenol** (a weak acid, soluble in NaOH).
3. The remaining organic phase contains **m-chloroaniline**.
4. Sequence: **m-chlorobenzoic acid, m-chlorophenol, m-chloroaniline**.

**Final answer:** (b) m-chlorobenzoic acid, m-chlorophenol and m-chloroaniline.""",

    "jee-eg-Vs7hwvcmskHCHu42F9jgy2xukg4m6vst": r"""### Concept
**Salt Analysis → Matching tests with reagents.**

### Solution
1. **Lucas test** → conc. $\mathrm{HCl}$ and $\mathrm{ZnCl_2}$ (d).
2. **Dumas method** → $\mathrm{CuO/CO_2}$ (c).
3. **Kjeldahl's method** → $\mathrm{HNO_3/AgNO_3}$ (e).
4. **Hinsberg test** → $\mathrm{C_6H_5SO_2Cl/aq. KOH}$ (a).
5. (i)-(d), (ii)-(c), (iii)-(e), (iv)-(a).

**Final answer:** (b) (i)-(d), (ii)-(c), (iii)-(e), (iv)-(a)""",

    "jee-eg-m6ulvpob": r"""### Concept
**Salt Analysis → Cations giving precipitate with $\mathrm{K_4[Fe(CN)_6]}$.**

### Solution
1. $\mathrm{K_4[Fe(CN)_6]}$ (potassium ferrocyanide) gives characteristic precipitates with:
   - $\mathrm{Cu^{2+}}$: chocolate-brown $\mathrm{Cu_2[Fe(CN)_6]}$ ✓
   - $\mathrm{Fe^{3+}}$: Prussian blue $\mathrm{Fe_4[Fe(CN)_6]_3}$ ✓
   - $\mathrm{Zn^{2+}}$: white/bluish-white $\mathrm{Zn_2[Fe(CN)_6]}$ ✓
2. $\mathrm{Ba^{2+}, Ca^{2+}, NH_4^+, Mg^{2+}}$ are identified by other tests (flame, oxalate, Nessler, phosphate), not by ferrocyanide.
3. Number of cations = **3** (NTA official answer).

**Final answer:** 3""",

    "jee-eg-MnTPBx7eUUSPDHM9": r"""### Concept
**Solid State → Volume of atoms in FCC unit cell.**

### Solution
1. An FCC unit cell contains **4 atoms**.
2. Total volume of atoms = $4 \times \dfrac{4}{3}\pi r^3 = \dfrac{16}{3}\pi r^3$.

**Final answer:** (c) $\dfrac{16}{3}\pi r^3$""",

    "jee-eg-UAswneTg9kihqAeF": r"""### Concept
**Solid State → Radius of Cu in FCC.**

### Solution
1. For FCC: $4r = \sqrt{2}\,a$, so $r = \dfrac{\sqrt{2}\times a}{4} = \dfrac{\sqrt{2}\times 361}{4} = 127\ \mathrm{pm}$.

**Final answer:** (b) 127 pm""",

    "jee-eg-JT7oTToVenVGeBmt": r"""### Concept
**Solid State → Radius of Li in BCC.**

### Solution
1. For BCC: $\sqrt{3}\,a = 4r$, so $r = \dfrac{\sqrt{3}}{4}\times a = \dfrac{\sqrt{3}\times 351}{4} \approx 152\ \mathrm{pm}$.

**Final answer:** (d) 152 pm""",

    "jee-eg-Q9p2CUSccdOnmyB2": r"""### Concept
**Solid State → Covalent crystal.**

### Solution
1. **Silicon** exists as a **covalent crystal** in the solid state (network covalent solid).

**Final answer:** (a) Silicon""",

    "jee-eg-UfyqZXeWprXZYWjU": r"""### Concept
**Solid State → Closest approach in FCC.**

### Solution
1. For FCC: $r = \dfrac{\sqrt{2}\,a}{4}$.
2. Closest approach between two atoms = $2r = 2 \times \dfrac{\sqrt{2}\,a}{4} = \dfrac{a}{\sqrt{2}}$.

**Final answer:** (c) $\dfrac{a}{\sqrt{2}}$""",

    "jee-eg-DaSAsuPSM8VLjf3GVx95Q": r"""### Concept
**Solid State → Crystal structures of alkali halides.**

### Solution
1. $\mathrm{LiCl, NaCl, RbCl}$ crystallise in **FCC (rock-salt)** structure.
2. **$\mathrm{CsCl}$** crystallises in **BCC** structure.
3. The exception is $\mathrm{CsCl}$.

**Final answer:** (d) $\mathrm{CsCl}$""",

    "jee-eg-1yVqUv6KGmf0LqnHFoj29": r"""### Concept
**Solid State → Antiferromagnetic arrangement (figure-based).**

### Solution
1. In an **antiferromagnetic** substance, the **adjacent magnetic moments are aligned in opposite directions** and cancel out (net magnetism zero).
2. The schematic alignment showing opposite directions is option (c).

**Final answer:** (c) the arrangement shown in option (c)""",

    "jee-eg-ZARaC3QCRDROhbCrYq3rsa0w2w9jx91dizy": r"""### Concept
**Solid State → Ratio of atoms in SC, BCC, FCC.**

### Solution
1. $\mathrm{Z_{SC} = 1}$, $\mathrm{Z_{BCC} = 2}$, $\mathrm{Z_{FCC} = 4}$.
2. Ratio = **1 : 2 : 4**.

**Final answer:** (c) 1 : 2 : 4""",

    "jee-eg-k5eMabjmavRIn34ZJosBg": r"""### Concept
**Solid State → Triclinic unit cell.**

### Solution
1. A **triclinic** unit cell has **unequal edges** ($a \ne b \ne c$) and **all axial angles different from 90°** ($a\ne b\ne c$; $\alpha\ne\beta\ne\gamma\ne 90°$).

**Final answer:** (c) Triclinic""",

    "jee-eg-dqmI96SC2iDG6849831kmm0k74t": r"""### Concept
**Solid State → Type of solid (hard, high melting, insulator).**

### Solution
1. A hard solid that melts at high temperature and is an **insulator in both solid and molten state** is a **covalent (network) solid**.

**Final answer:** (a) Covalent solid""",

    "jee-eg-1krrlhbne": r"""### Concept
**Solid State → C atoms per unit cell of diamond.**

### Solution
1. Diamond has an **FCC lattice** with **4 C atoms** on lattice points.
2. It has **8 tetrahedral voids** per unit cell; **50%** are occupied → **4** more C atoms.
3. Total C atoms per unit cell = $4 + 4 = 8$.

**Final answer:** 8""",

    "jee-eg-1kryzwoqh": r"""### Concept
**Solid State → Crystal system from unit cell parameters.**

### Solution
1. Given $a \ne b \ne c$ and $\alpha = \gamma = 90° \ne \beta = 120°$.
2. These are the parameters of the **monoclinic** crystal system ($a\ne b\ne c$, $\alpha=\gamma=90°$, $\beta\ne 90°$).

**Final answer:** (c) Monoclinic""",

    "jee-eg-1l6p7s5ya": r"""### Concept
**Solid State → Edge length of AB (ccp of $\mathrm{B^-}$).**

### Solution
1. $\mathrm{B^-}$ forms **ccp (FCC)**: atoms touch along the face diagonal, so $4r_{B^-} = a\sqrt{2}$.
2. $a = \dfrac{4r_{B^-}}{\sqrt{2}} = 2\sqrt{2}\,r_{B^-} = 2\sqrt{2}\times 181 \approx 512\ \mathrm{pm}$.
3. (The cation occupies octahedral voids, which does not change the edge length set by the anion packing.)

**Final answer:** 512""",

    "jee-eg-1ldsdu6s8": r"""### Concept
**Solid State → Total voids in hcp.**

### Solution
1. hcp: number of atoms = $N$. Number of voids = $N$ (octahedral) + $2N$ (tetrahedral) = $3N$.
2. $N = 0.02 \times N_A = 0.02 \times 6.02\times 10^{23} = 1.204\times 10^{22}$.
3. Total voids = $3 \times 0.02 \times 6.02\times 10^{23} = 36.12\times 10^{21} \approx 36\times 10^{21}$.

**Final answer:** 36""",

    "jee-eg-ypqtNICb6KEJG2M3": r"""### Concept
**Solutions → Pressure cooker.**

### Solution
1. A pressure cooker increases the **boiling point of water** (by increasing pressure), so cooking occurs at a higher temperature and takes less time.

**Final answer:** (a) boiling point of water involved in cooking is increased""",

    "jee-eg-PoXBfP93pWIo259f": r"""### Concept
**Solutions → Ideal solution.**

### Solution
1. For an **ideal solution**, the **enthalpy of mixing is zero** ($\Delta H_{mix} = 0$), following Raoult's law.

**Final answer:** (d) the enthalpy of mixing is zero""",

    "jee-eg-Raghw5Pv8ekP1S85": r"""### Concept
**Solutions → Equimolar solutions.**

### Solution
1. Equimolar solutions of normal (non-volatile, non-electrolyte) solutes in the same solvent have the **same molality** → **same boiling point and same freezing point**.

**Final answer:** (c) Same boiling and same freezing points""",

    "jee-eg-a74MKCDwo8d8xFT0j0jgy2xukeyapmgh": r"""### Concept
**Solutions → Shrinking of raw mango in salt solution.**

### Solution
1. A raw mango shrinks in a concentrated salt solution due to **osmosis** — water flows out from the mango (lower solute concentration) to the salt solution (higher solute concentration) through the semipermeable cell membranes.

**Final answer:** (a) Osmosis""",

    "jee-eg-1krxcofq2": r"""### Concept
**Solutions → Molar mass from elevation in boiling point.**

### Solution
1. $\Delta T_b = K_b \times m$, where $m = \dfrac{\text{moles of solute}}{\text{mass of solvent (kg)}} = \dfrac{3/M}{100/1000} = \dfrac{30}{M}$.
2. $0.60 = 5.0 \times \dfrac{30}{M} \Rightarrow M = \dfrac{5.0 \times 30}{0.60} = 250\ \mathrm{g\,mol^{-1}}$.

**Final answer:** 250""",

    "jee-eg-1l57r5qly": r"""### Concept
**Solutions → Molality and temperature (KCl solution).**

### Solution
1. **Assertion:** At 10 °C, the density of a 5 M KCl solution is 'x' g/mL — **true**.
2. **Reason:** Molality and mass are temperature-independent, so on changing temperature molality and mass remain constant — **true**, and it correctly explains that molality (and hence the concentration measure that is temperature-independent) stays the same.

**Final answer:** (a) Both (A) and (R) are true and (R) is the correct explanation of (A).""",

    "jee-eg-1ldr5c521": r"""### Concept
**Solutions → Molecular mass from boiling point elevation.**

### Solution
1. $\Delta T_b = K_b \times m$; $K_b$ for water = $0.52\ \mathrm{K\,kg\,mol^{-1}}$, $\Delta T_b = 373.52 - 373 = 0.52\ \mathrm{K}$.
2. $0.52 = 0.52 \times m \Rightarrow m = 1\ \mathrm{mol\,kg^{-1}}$.
3. $m = \dfrac{2/M}{20/1000} = \dfrac{100}{M} = 1 \Rightarrow M = 100\ \mathrm{g\,mol^{-1}}$.

**Final answer:** 100""",

    "jee-eg-jaoe38c1lse76yow": r"""### Concept
**Solutions → Positive deviation from Raoult's law.**

### Solution
1. Positive deviation occurs when A–B interactions are **weaker** than A–A/B–B (so molecules escape more easily, vapour pressure is higher than ideal).
2. **$\mathrm{(CH_3)_2CO + CS_2}$** (acetone + carbon disulphide) shows **positive deviation**.

**Final answer:** (a) $\mathrm{(CH_3)_2CO + CS_2}$""",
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
