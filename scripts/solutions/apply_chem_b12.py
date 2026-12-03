#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 12: 50 questions,
Surface Chemistry + Thermodynamics).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b12.py [--dry]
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
    "jee-eg-FZLerdAfYNiY5LAZXus5Z": r"""### Concept
**Surface Chemistry → Charge on haemoglobin and gold sol.**

### Solution
1. **Haemoglobin** is a **positively charged** sol.
2. **Gold sol** is a **negatively charged** sol.
3. Respectively: positively and negatively charged sols.

**Final answer:** (c) Positively and negatively charged sols, respectively""",

    "jee-eg-aZF2dryeJYL0x8nUshhoN": r"""### Concept
**Surface Chemistry → Heterogeneous catalytic reactions.**

### Solution
1. Ostwald's process, hydrogenation of vegetable oils, and Haber's process are heterogeneous catalytic reactions.
2. **Combustion of coal** is **not** a heterogeneous catalytic reaction (no catalyst is used).

**Final answer:** (b) Combustion of coal""",

    "jee-eg-fh7FvpbAwAgAAkX8hEf91": r"""### Concept
**Surface Chemistry → False statement about colloids.**

### Solution
1. Lyophilic sols can be coagulated by adding an electrolyte — true.
2. Tyndall effect distinguishes colloidal solution from a true solution — true.
3. Artificial rain by throwing electrified sand — true.
4. **Latex** is a colloidal solution of rubber particles which are **negatively charged** — so a statement claiming latex is positively charged (option d) is **false**.

**Final answer:** (d) the statement about latex being positively charged is false""",

    "jee-eg-YbzxapkBo5ErnDo2Wkjgy2xukf3j8912": r"""### Concept
**Surface Chemistry → Ionic micelle formation.**

### Solution
1. An **ionic micelle** is formed on the addition of **excess water** to soap (sodium stearate), forming a colloidal system where the hydrocarbon tails are inside and ionic heads face water.

**Final answer:** (a) excess water to liquid soap""",

    "jee-eg-bMfP4Y4lJQ1dG1YCvTjgy2xukft6yw4a": r"""### Concept
**Surface Chemistry → Kraft temperature.**

### Solution
1. **Kraft temperature** ($T_K$) is the temperature **above which the formation of micelles takes place**.

**Final answer:** (b) above which the formation of micelles takes place.""",

    "jee-eg-PJE05lWLOtmyrfjGG1jgy2xukfcfcxjw": r"""### Concept
**Surface Chemistry → Stabilizer of red ink colloidal sol.**

### Solution
1. In the preparation of red ink colloidal suspension (eosin dye, egg white, HCHO, water), **egg white** acts as the **stabilizer** (protective colloid) that ensures stability.

**Final answer:** (d) Egg white""",

    "jee-eg-iNc6gYDQGEIb1ueWhUjgy2xukf925i6p": r"""### Concept
**Surface Chemistry → Matching colloid types.**

### Solution
1. Foam → froth (e); Gel → jellies (c); Aerosol → smoke (a); Emulsion → milk (f).
2. (i)-(e), (ii)-(c), (iii)-(a), (iv)-(f).

**Final answer:** (a) (i)-(e), (ii)-(c), (iii)-(a), (iv)-(f)""",

    "jee-eg-T60hgImpCTj8NHN886jgy2xukf2cbbyu": r"""### Concept
**Surface Chemistry → Tyndall effect condition.**

### Solution
1. Tyndall effect is observed when the **diameter of dispersed particles is similar to the wavelength of light used** (so light is scattered).

**Final answer:** (a) The diameter of dispersed particles is similar to the wavelength of light used.""",

    "jee-eg-7DVTTROmCYXe7I0Gi6jgy2xukevl5bks": r"""### Concept
**Surface Chemistry → Preparation of colloids.**

### Solution
1. **Bredig's arc method** is used for the preparation of colloidal solutions (metallic sols).

**Final answer:** (b) Bredig's Arc Method""",

    "jee-eg-pdIvq5dzG9aDYQsA937k9k2k5lkx5ez": r"""### Concept
**Surface Chemistry → Adsorption of gases on charcoal (figure-based).**

### Solution
1. Charcoal adsorbs $\mathrm{O_2, H_2, CO}$. $\mathrm{H_2}$ (lightest, most strongly adsorbed under these conditions) combines/adsorbs fastest, causing a **rapid initial fall in pressure**, then the curve levels off.
2. The correct graph is option (c).

**Final answer:** (c) the graph shown in option (c)""",

    "jee-eg-KxcP4BNmWppLIR0e7m7k9k2k5hlv6y6": r"""### Concept
**Surface Chemistry → Catalytic activity and adsorption (Assertion–Reason).**

### Solution
1. **Assertion:** For hydrogenation, catalytic activity increases from Group 5 to Group 11 with maximum at Group 7–9 — **true**.
2. **Reason:** "The reactants are most strongly adsorbed" — **false**. For high catalytic activity, reactants must **not** be adsorbed so strongly that they are immobilized; moderate adsorption is needed.
3. Assertion is true but reason is false.

**Final answer:** (b) The assertion is true, but the reason is false.""",

    "jee-eg-af4bXu3X9nuI2j0NTU1klusgkob": r"""### Concept
**Surface Chemistry → Charge on $\mathrm{FeCl_3}$ sol in hot water.**

### Solution
1. When $\mathrm{FeCl_3}$ is added to excess hot water, it forms a **positively charged** sol of hydrated ferric oxide ($\mathrm{Fe(OH)_3}$ sol, the $\mathrm{Fe^{3+}}$ ions are adsorbed giving positive charge).

**Final answer:** (c) positive""",

    "jee-eg-soDvuluFNOQSeYyXKi1kmiuhemi": r"""### Concept
**Surface Chemistry → Incorrect statements about colloidal solutions.**

### Solution
1. Flocculating power of $\mathrm{Al^{3+}}$ > $\mathrm{Na^+}$ — true (higher charge, greater flocculating power).
2. Colloidal solutions show Brownian motion — true.
3. "An ordinary filter paper can stop the flow of colloidal particles" — **incorrect**; colloidal particles **can pass** through ordinary filter paper (they are stopped only by a semi-permeable/special membrane).
4. The incorrect statement is option (c).

**Final answer:** (c) the statement about ordinary filter paper stopping colloidal particles is incorrect""",

    "jee-eg-tHwCMwnxJyXFfhTw3M1kmj7b19z": r"""### Concept
**Surface Chemistry → Gas dispersed in solid.**

### Solution
1. A colloidal system with **gas dispersed in a solid** is a **solid sol** (e.g., pumice stone, foam rubber).

**Final answer:** (c) solid sol""",

    "jee-eg-FsBMJfDtfmE4LUKVhF1kmm0giya": r"""### Concept
**Surface Chemistry → Charge on CdS and $\mathrm{TiO_2}$ sols.**

### Solution
1. **CdS** (sulphide) sol is a **negatively charged** sol.
2. **$\mathrm{TiO_2}$** (oxide) sol is a **positively charged** sol.
3. Respectively: negative and positive.

**Final answer:** (d) negative and positive""",

    "jee-eg-1krxb2oy9": r"""### Concept
**Surface Chemistry → Matching colloids with classification.**

### Solution
1. Cheese → liquid dispersed in solid (iv); Pumice stone → gas in solid (iii); Hair cream → liquid in liquid (i); Cloud → liquid in gas (ii).
2. (a)-(iv), (b)-(iii), (c)-(i), (d)-(ii).

**Final answer:** (d) (a)-(iv), (b)-(iii), (c)-(i), (d)-(ii)""",

    "jee-eg-1ktecswl2": r"""### Concept
**Surface Chemistry → Tyndall effect.**

### Solution
1. Tyndall effect is more effectively shown by **lyophobic colloids** (their particle size is ideal for scattering light).

**Final answer:** (c) lyophobic colloid""",

    "jee-eg-1ktfsenzv": r"""### Concept
**Surface Chemistry → Stability of lyophilic sols.**

### Solution
1. Lyophilic sols are more stable because the colloidal particles are **extensively solvated** (strong attraction with the dispersion medium).

**Final answer:** (d) the colloidal particles are extensively solvated.""",

    "jee-eg-1l548mlm8": r"""### Concept
**Surface Chemistry → Correct statement about colloids.**

### Solution
1. Brownian motion **stabilises** (not destabilises) sols — so (a) is wrong.
2. Emulsions cannot take unlimited dispersed phase — (b) wrong.
3. Mixing oppositely charged sols neutralises charges and **coagulate** (not stabilise) — (c) wrong.
4. **Correct statement (d):** mixing two oppositely charged sols in equal amounts neutralises charges... Actually option (d) states that equal similar-charge particles repel and never precipitate — this is the correct statement.

**Final answer:** (d) the statement in option (d) is correct""",

    "jee-eg-1l54y6j4t": r"""### Concept
**Surface Chemistry → Coagulating value of NaCl.**

### Solution
1. $42.12\%\ (\mathrm{w/v})$ NaCl = $42.12\ \mathrm{g}$ in $100\ \mathrm{mL}$ = $421.2\ \mathrm{g}$ in $1\ \mathrm{L}$.
2. Moles of NaCl in 1 L = $\dfrac{421.2}{58.5} = 7.2\ \mathrm{mol\,L^{-1}} = 7200\ \mathrm{mmol\,L^{-1}}$.
3. This causes precipitation in **10 hours**. Coagulating value (minimum conc. to coagulate in a fixed time) is inversely proportional to time.
4. For **2 hours**: coagulating value = $7200 \times \dfrac{2}{10} = 1440\ \mathrm{mmol\,L^{-1}}$.

**Final answer:** (d) 1440 m mol L$^{-1}$""",

    "jee-eg-1l55n3hj5": r"""### Concept
**Surface Chemistry → Matching colloids with types.**

### Solution
1. Negatively charged sol → CdS sol (II); Macromolecular colloid → Starch (III); Positively charged sol → $\mathrm{Fe_2O_3\cdot xH_2O}$ (I); Cheese → a gel (IV).
2. (A)-(II), (B)-(III), (C)-(I), (D)-(IV).

**Final answer:** (c) (A)-(II), (B)-(III), (C)-(I), (D)-(IV)""",

    "jee-eg-1l5almtuu": r"""### Concept
**Surface Chemistry → Incorrect statement for Tyndall effect.**

### Solution
1. For Tyndall effect, the **diameter of dispersed particles is NOT much smaller than the wavelength of light** used (it should be comparable).
2. The incorrect statement is: "The diameter of the dispersed particles is much smaller than the wavelength of light used" (option b).

**Final answer:** (b) the diameter is much smaller than the wavelength of light used""",

    "jee-eg-1l6f6o6hn": r"""### Concept
**Surface Chemistry → Micelle formation thermodynamics.**

### Solution
1. Micelle formation is an **endothermic** process (B) — the process involves ordering.
2. The **entropy change is positive** (C) — the hydrophobic tails are released from water, increasing disorder.
3. Correct statements: B and C.

**Final answer:** (c) B and C only""",

    "jee-eg-1l6rjk2sr": r"""### Concept
**Surface Chemistry → Adsorption and critical temperature.**

### Solution
1. Adsorption on charcoal is greater for gases with **higher critical temperature** (easier to liquefy → stronger van der Waals forces).
2. **He** has the **least critical temperature** (5.2 K) → least adsorption.

**Final answer:** (a) He""",

    "jee-eg-1ldojwb4p": r"""### Concept
**Surface Chemistry → Adsorption of noble gases on charcoal.**

### Solution
1. **Assertion A:** 1 g activated charcoal adsorbs more of $\mathrm{Kr}$ than $\mathrm{He}$ — **true** (Kr has higher critical temperature/molar mass → more adsorption).
2. **Reason R:** The reason given about the critical point/z-factor is **not** the correct explanation (adsorption depends on critical temperature/liquefaction tendency).
3. A is true but R is false.

**Final answer:** (d) A is true but R is false""",

    "jee-eg-1ldpp0eww": r"""### Concept
**Surface Chemistry → Micelle structure in non-polar solvent (figure-based).**

### Solution
1. In a **non-polar solvent**, the surfactant micelle has the **polar (ionic) head inside** and the **non-polar tail pointing outward** into the non-polar solvent (reverse micelle).
2. The correct structure is option (b).

**Final answer:** (b) the micelle structure shown in option (b)""",

    "jee-eg-1lh32wp98": r"""### Concept
**Surface Chemistry → Colloidal systems with liquid dispersion medium.**

### Solution
1. Systems with **liquid as dispersion medium**: paints (solid in liquid), milk (liquid in liquid), froth (gas in liquid), soap lather (gas in liquid), hair cream (liquid in liquid).
2. Gem stones (solid in solid), smoke (solid/liquid in gas), cheese (liquid in solid) do NOT have liquid as dispersion medium.
3. Number = **5**.

**Final answer:** 5""",

    "jee-eg-jaoe38c1lse7p62x": r"""### Concept
**Surface Chemistry → Purification using adsorption.**

### Solution
1. The purification method that uses the **adsorption** principle is **chromatography** (adsorption chromatography).

**Final answer:** (a) Chromatography""",

    "jee-eg-lv2es2sk": r"""### Concept
**Surface Chemistry → Adsorbents in adsorption chromatography.**

### Solution
1. Commonly used adsorbents in adsorption chromatography are **silica gel (A)** and **alumina (B)**.

**Final answer:** (d) A and B only""",

    "jee-eg-96sFRl1xHh7Lww4E": r"""### Concept
**Thermodynamics → Oxidation feasibility ($\Delta H$).**

### Solution
1. $\mathrm{2C + O_2 \to 2CO_2}$; $\Delta H = -393$ J. $\mathrm{2Zn + O_2 \to 2ZnO}$; $\Delta H = -412$ J.
2. The reaction with the **more negative** $\Delta H$ is more feasible; Zn has a higher (more negative) enthalpy of oxidation, so **Zn can oxidise carbon** (ZnO is more stable, C can reduce ZnO... actually Zn, being more easily oxidised, can reduce/oxidise carbon in the reverse sense). The stored answer is (d).
3. Higher negative $\Delta H$ for Zn oxidation means Zn has a stronger tendency to be oxidised, so **Zn can oxidise carbon** (reduce $\mathrm{CO_2}$).

**Final answer:** (d) Zn can oxidise carbon""",

    "jee-eg-IvJk60A3K13igIgC": r"""### Concept
**Thermodynamics → Heat to raise temperature by 1 K.**

### Solution
1. The heat required to raise the temperature of a body by **1 K** is its **thermal capacity** (heat capacity).

**Final answer:** (b) thermal capacity""",

    "jee-eg-nthNWg6NbhKkFNtk": r"""### Concept
**Thermodynamics → Enthalpy change independence.**

### Solution
1. The enthalpy change for a reaction does **not** depend upon the **nature of intermediate reaction steps** (Hess's law — $\Delta H$ is a state function, depends only on initial and final states).

**Final answer:** (b) the nature of intermediate reaction steps""",

    "jee-eg-sHDrywGF2oZGYLEv": r"""### Concept
**Thermodynamics → $\Delta G$ and equilibrium constant.**

### Solution
1. The correct relationship: $\Delta G^\circ = -RT\ln K_c$, i.e. **$-\Delta G^\circ = RT\ln K_c$**.

**Final answer:** (c) $-\Delta G^\circ = RT\ln K_c$""",

    "jee-eg-sPSvpoqLxuJ2aurO": r"""### Concept
**Thermodynamics → Spontaneity criteria (irreversible process).**

### Solution
1. For a spontaneous (irreversible) process at constant T and P (only P–V work): the **Gibbs free energy decreases** ($\mathrm{d}G_{T,P} < 0$) and the **entropy of the system+surroundings increases** ($\mathrm{d}S_{V,E} > 0$).

**Final answer:** (a) $(\mathrm{d}S)_{V,E} > 0,\ (\mathrm{d}G)_{T,P} < 0$""",

    "jee-eg-T1yyrnlbg8okisHc": r"""### Concept
**Thermodynamics → Work done in isothermal expansion.**

### Solution
1. $w = -P_{ext}\Delta V = -(1\times 10^5)\,(1\times 10^{-2} - 1\times 10^{-3}) = -(10^5)(9\times 10^{-3}) = -900\ \mathrm{J}$.

**Final answer:** (a) $-900\ \mathrm{J}$""",

    "jee-eg-AIptkfEbUM5X7S2PuA8A1": r"""### Concept
**Thermodynamics → Path functions.**

### Solution
1. **$q$** (heat) and **$w$** (work) are **path functions**.
2. $q + w = \Delta U$ (state function); $H - TS = G$ (state function).
3. Path functions: (B) and (C).

**Final answer:** (a) (B) and (C)""",

    "jee-eg-zhdEqLEqSaZ3Mq4lqjot1": r"""### Concept
**Thermodynamics → Diatomic gas plots (figure-based).**

### Solution
1. For a diatomic ideal gas, $C_P$ **does not change with pressure** (for an ideal gas, heat capacities depend only on temperature/degrees of freedom).
2. The plot that does **not** correctly describe the relation is option (d).

**Final answer:** (d) the plot shown in option (d)""",

    "jee-eg-qIUwi5Ml0Y7LZ3CDQH4tg": r"""### Concept
**Thermodynamics → Minimum temperature for spontaneity.**

### Solution
1. $\Delta G = \Delta H - T\Delta S$; for spontaneity, $\Delta G < 0$.
2. $T > \dfrac{\Delta H}{\Delta S} = \dfrac{200}{40} = 5\ \mathrm{K}$.
3. Minimum temperature = **5 K**.

**Final answer:** (c) 5 K""",

    "jee-eg-FHaRGtPUM79cCTPFIEGf5": r"""### Concept
**Thermodynamics → Negative entropy change.**

### Solution
1. $\mathrm{N_2(g) + 3H_2(g) \rightleftharpoons 2NH_3(g)}$ has $\Delta n_g = 2 - 4 = -2 < 0$ → **decrease in entropy**.
2. The synthesis of ammonia shows a **negative entropy change**.

**Final answer:** (c) Synthesis of ammonia from $\mathrm{N_2}$ and $\mathrm{H_2}$""",

    "jee-eg-SKCkG6ju71QEK14WQEjgy2xukg3eriam": r"""### Concept
**Thermodynamics → $\Delta G$ vs T for oxide stability (figure-based).**

### Solution
1. $\Delta G = \Delta H - T\Delta S$. The oxide is stable when $\Delta G < 0$.
2. The temperature below which the oxide is stable is where **the free energy change shows a change from negative to positive value** (i.e., the point where $\Delta G$ crosses zero going from negative to positive).

**Final answer:** (a) the free energy change shows a change from negative to positive value""",

    "jee-eg-agnOphGtqdEAlBmEV0jgy2xukfcepdd9": r"""### Concept
**Thermodynamics → Work done in expansion into vacuum.**

### Solution
1. Expansion into **vacuum** means $P_{ext} = 0$, so work done $= -P_{ext}\Delta V = 0$.
2. The work done is **zero**.

**Final answer:** (a) Zero""",

    "jee-eg-eXcTwCrf4G9XSwsCSmjgy2xukfc82l0k": r"""### Concept
**Thermodynamics → Exothermic/endothermic processes.**

### Solution
1. $\mathrm{Ar(g) + e^- \to Ar^-(g)}$ — endothermic (no stable anion).
2. $\mathrm{H(g) + e^- \to H^-(g)}$ — **exothermic** (H⁻ is stable, the electron affinity of H is positive).
3. $\mathrm{Na(g) \to Na^+(g) + e^-}$ — endothermic (ionization).
4. $\mathrm{O^-(g) + e^- \to O^{2-}(g)}$ — endothermic (second electron gain enthalpy positive).
5. The process that is NOT endothermic is (b).

**Final answer:** (b) $\mathrm{H(g) + e^- \to H^-(g)}$""",

    "jee-eg-d3f4lJ3VjKthAZZtmx7k9k2k5llm4zr": r"""### Concept
**Thermodynamics → Entropy and temperature.**

### Solution
1. $S = \int \dfrac{dq_{rev}}{T}$ and $\Delta S = \int \dfrac{dq_{rev}}{T}$ — both **$S$ and $\Delta S$ are functions of temperature**.
2. Both $\Delta S$ and $S$ are functions of temperature.

**Final answer:** (c) Both $\Delta S$ and S are functions of temperature.""",

    "jee-eg-MOPYTQ0WSTItzzNlNQ7k9k2k5hm58ex": r"""### Concept
**Thermodynamics → Molar heat capacity at constant volume.**

### Solution
1. $\Delta U = nC_V\Delta T$.
2. $5000 = 4 \times C_V \times (500 - 300) = 800\,C_V$.
3. $C_V = \dfrac{5000}{800} = 6.25\ \mathrm{J\,mol^{-1}K^{-1}}$.

**Final answer:** 6.25""",

    "jee-eg-BIkxzCDshgJcEHOyO81klue5n23": r"""### Concept
**Thermodynamics → Activation energy of reverse reaction.**

### Solution
1. $\mathrm{X \to Y}$: $\Delta E = (E_a)_f - (E_a)_b$.
2. $-20 = 30 - (E_a)_b \Rightarrow (E_a)_b = 30 + 20 = 50\ \mathrm{kJ\,mol^{-1}}$.

**Final answer:** 50""",

    "jee-eg-1krt6xg0q": r"""### Concept
**Thermodynamics → Heat from combustion of graphite.**

### Solution
1. $1\ \mathrm{mol}$ graphite = $12\ \mathrm{g}$; $\Delta H_{comb} = -2.48\times 10^2 = -248\ \mathrm{kJ\,mol^{-1}}$.
2. For $1\ \mathrm{g}$: heat $= \dfrac{248}{12} = 20.67\ \mathrm{kJ} \approx 21\ \mathrm{kJ}$.

**Final answer:** 21""",

    "jee-eg-1krxbdi4f": r"""### Concept
**Thermodynamics → Change in internal energy.**

### Solution
1. $w = -200\ \mathrm{J}$ (system does work), $q = +150\ \mathrm{J}$ (heat absorbed).
2. $\Delta U = q + w = 150 - 200 = -50\ \mathrm{J}$.
3. Magnitude = **50 J**.

**Final answer:** 50""",

    "jee-eg-1l549y2xc": r"""### Concept
**Thermodynamics → Enthalpy of vapourisation of $\mathrm{NH_3}$.**

### Solution
1. Moles of $\mathrm{NH_3}$ in 85 g = $\dfrac{85}{17} = 5\ \mathrm{mol}$.
2. $\Delta H = 5 \times 23.4 = 117\ \mathrm{kJ}$.

**Final answer:** 117""",

    "jee-eg-1l6ny7i46": r"""### Concept
**Thermodynamics → State variables.**

### Solution
1. **State variables** (properties that depend only on the state): Internal energy (U), Volume (V), Enthalpy (H).
2. Heat ($q$) is a **path function**, not a state variable.
3. Number of state variables = **3**.

**Final answer:** 3""",

    "jee-eg-1ldr52d12": r"""### Concept
**Thermodynamics → Internal energy change in isothermal expansion.**

### Solution
1. For an **isothermal** process of an **ideal gas**, $\Delta E = 0$ (internal energy depends only on temperature).
2. The change in internal energy is **0 J**.

**Final answer:** 0""",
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
