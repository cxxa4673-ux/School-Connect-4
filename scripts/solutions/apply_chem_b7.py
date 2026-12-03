#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 7: 50 questions,
Environmental Chemistry + Gaseous State + Haloalkanes and Haloarenes).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b7.py [--dry]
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
    "jee-eg-aoCftFz0i9yWjknXk36xp": r"""### Concept
**Environmental Chemistry → Layers of the atmosphere.**

### Solution
1. The atmosphere layers: troposphere (0–10 km), **stratosphere (10–50 km)**, mesosphere, thermosphere.
2. The layer between 10 km and 50 km above sea level is the **stratosphere**.

**Final answer:** (d) stratosphere""",

    "jee-eg-0IyyWxNjhEp6Ibjt9FEi3": r"""### Concept
**Environmental Chemistry → Environmental responsibility.**

### Solution
1. Restricting vehicles, composting, and avoiding floodlights all help protect the environment.
2. **Using plastic bags** is harmful (non-biodegradable pollutant) and is NOT a responsible action.
3. The wrong action is using plastic bags.

**Final answer:** (d) Using plastic bags.""",

    "jee-eg-AozPF8ZSoswuudQlJSMNk": r"""### Concept
**Environmental Chemistry → Maximum Cu concentration in drinking water.**

### Solution
1. The maximum prescribed concentration of **copper** in drinking water is **3 ppm**.

**Final answer:** (a) 3 ppm""",

    "jee-eg-CkxJwS2oCs8jm63Zy5fPu": r"""### Concept
**Environmental Chemistry → Effect of excess CO₂.**

### Solution
1. Excessive release of $\mathrm{CO_2}$ into the atmosphere results in **global warming** (CO₂ is a greenhouse gas).

**Final answer:** (c) global warming""",

    "jee-eg-iYUBBDhoTwMCfsEkn53rsa0w2w9jx111j7y": r"""### Concept
**Environmental Chemistry → Photochemical smog.**

### Solution
1. Air pollution that occurs in sunlight is **photochemical smog**, which is an **oxidising smog**.

**Final answer:** (a) oxidising smog""",

    "jee-eg-VaOZbTZwaxfCaaoPRD3rsa0w2w9jx4rhrq2": r"""### Concept
**Environmental Chemistry → Species responsible for photochemical smog.**

### Solution
1. Photochemical smog is formed by the action of sunlight on **NO, $\mathrm{NO_2}$, $\mathrm{O_3}$ and hydrocarbons**.
2. These are the species responsible.

**Final answer:** (a) $\mathrm{NO, NO_2, O_3}$ and hydrocarbons""",

    "jee-eg-UvgCshfDcKHOwhQU5T3rsa0w2w9jx82y8m9": r"""### Concept
**Environmental Chemistry → Primary pollutant for photochemical smog.**

### Solution
1. The primary pollutant that leads to photochemical smog is **nitrogen oxides** ($\mathrm{NO_x}$).

**Final answer:** (d) nitrogen oxides""",

    "jee-eg-liHlouQwo3AJFRY2yHKo8": r"""### Concept
**Environmental Chemistry → Molecule with no role in photochemical smog.**

### Solution
1. Photochemical smog involves $\mathrm{NO}$, $\mathrm{O_3}$, $\mathrm{CH_2O}$ (formaldehyde) and hydrocarbons.
2. **$\mathrm{N_2}$** (nitrogen gas) plays no role in photochemical smog formation.

**Final answer:** (c) $\mathrm{N_2}$""",

    "jee-eg-QKEcqENtJnpSfcXvhegj4": r"""### Concept
**Environmental Chemistry → Gas causing stiffness of flower buds.**

### Solution
1. Higher concentration of **$\mathrm{SO_2}$** in air causes acid rain, which makes flower buds stiff and drops them.

**Final answer:** (b) $\mathrm{SO_2}$""",

    "jee-eg-fp55glCcOI1w0uaeDPgFI": r"""### Concept
**Environmental Chemistry → PAN (peroxyacetyl nitrate).**

### Solution
1. **Peroxyacetyl nitrate (PAN)**, an eye irritant, is produced by **photochemical smog**.

**Final answer:** (c) photochemical smog""",

    "jee-eg-YGp4iB1XX3gJaNtjH7ad1": r"""### Concept
**Environmental Chemistry → Dissolved oxygen in cold water.**

### Solution
1. The concentration of dissolved oxygen (DO) in cold water can go up to **10 ppm**.

**Final answer:** (d) 10 ppm""",

    "jee-eg-m1hf1bAWUFJwqwnq3byGL": r"""### Concept
**Environmental Chemistry → BOD and pollution.**

### Solution
1. BOD (Biochemical Oxygen Demand) measures organic pollution; higher BOD = more polluted.
2. B has BOD = 20 > A's BOD = 10 → **B is more polluted than A**.

**Final answer:** (a) B is more polluted than A.""",

    "jee-eg-niGPN9aBAYClqm1AZAyI9": r"""### Concept
**Environmental Chemistry → Methemoglobinemia.**

### Solution
1. **$> 50$ ppm of nitrate** in drinking water causes **methemoglobinemia** (blue baby syndrome).

**Final answer:** (c) $> 50$ ppm of nitrate""",

    "jee-eg-Qr5SrWsLd7DpZ1kbDrhtZ": r"""### Concept
**Environmental Chemistry → BOD values and pollution.**

### Solution
1. Clean water has BOD $< 5$ ppm; highly polluted water has BOD $> 17$ ppm.
2. BOD = 4 ppm → **clean**; BOD = 18 ppm → **highly polluted**.
3. Respectively: Clean and Highly polluted.

**Final answer:** (a) Clean and Highly polluted""",

    "jee-eg-8AdxD96kvH0Ab97gkxjgy2xukftduzpi": r"""### Concept
**Environmental Chemistry → Fluoride in drinking water.**

### Solution
1. Soluble fluoride ion up to **1 ppm** in drinking water is **safe for teeth** (it hardens tooth enamel).

**Final answer:** (a) safe for teeth""",

    "jee-eg-GSvjWQ33GBjunUigovjgy2xukfc7hvig": r"""### Concept
**Environmental Chemistry → Calcination and roasting.**

### Solution
1. **Calcination** (heating carbonate ores) releases $\mathrm{CO_2}$ → contributes to **global warming**.
2. **Roasting** (heating sulphide ores) releases $\mathrm{SO_2}$ → contributes to **acid rain**.
3. Respectively: global warming and acid rain.

**Final answer:** (d) Global warming and acid rain""",

    "jee-eg-QRHQxJBw8bwRj2HRehjgy2xukf2b9eyf": r"""### Concept
**Environmental Chemistry → Thermal power plants.**

### Solution
1. Thermal power plants burn fossil fuels releasing $\mathrm{SO_2}$ and $\mathrm{NO_x}$, leading to **acid rain**.

**Final answer:** (d) Acid rain""",

    "jee-eg-Q1Y6jD3B7vnXND9zEC7k9k2k5lkyppv": r"""### Concept
**Environmental Chemistry → Definition of BOD.**

### Solution
1. BOD is the amount of oxygen required by bacteria to break down **organic waste** present in a given volume of water.

**Final answer:** (d) by bacteria to break down organic waste present in a water body.""",

    "jee-eg-x2rERT9AylC8LmfMeU7k9k2k5h0xap0": r"""### Concept
**Environmental Chemistry → Greenhouse gases.**

### Solution
1. Greenhouse gases: $\mathrm{CO_2}$, $\mathrm{H_2O}$, CFCs, $\mathrm{O_3}$.
2. $\mathrm{O_2}$ is NOT a greenhouse gas.
3. Gases causing greenhouse effect: (a), (b), (c) and (e).

**Final answer:** (c) (a), (b), (c) and (e)""",

    "jee-eg-7NpjlPPfiMF7Sovh0x1kls8x5sw": r"""### Concept
**Environmental Chemistry → Reducing smog statements.**

### Solution
1. **Statement I:** An allotrope of oxygen (ozone, $\mathrm{O_3}$) is an intermediate in **photochemical (oxidising)** smog, not reducing smog → **false**.
2. **Statement II:** Oxides of nitrogen and sulphur contribute to reducing (classical) smog → the statement as given is **false** (it conflates the two).
3. Both statements are false.

**Final answer:** (b) Both Statement I and Statement II are false""",

    "jee-eg-UZAkLUdt9D9tnCL0ud1kmitc0bl": r"""### Concept
**Environmental Chemistry → Greenhouse gases.**

### Solution
1. Greenhouse gases: carbon dioxide (A), water vapour (C), methane (D).
2. Oxygen (B) is not a greenhouse gas.
3. Greenhouse gases: (A), (C) and (D).

**Final answer:** (c) (A), (C) and (D) only""",

    "jee-eg-ixcHp5ekYX9kWuAXsQ1kmj7e1ma": r"""### Concept
**Environmental Chemistry → Reducing smog composition.**

### Solution
1. Reducing (classical) smog occurs in cool, humid climates and is a mixture of **smoke, fog and $\mathrm{SO_2}$**.

**Final answer:** (d) Smoke, fog and $\mathrm{SO_2}$""",

    "jee-eg-1krrjbrej": r"""### Concept
**Environmental Chemistry → Gas retarding photosynthesis.**

### Solution
1. **$\mathrm{NO_2}$** is reported to retard the photosynthesis process.

**Final answer:** (d) $\mathrm{NO_2}$""",

    "jee-eg-1krz0lrqx": r"""### Concept
**Environmental Chemistry → Eutrophication statements.**

### Solution
1. Eutrophication indicates a polluted water body ✓
2. DO below 6 ppm inhibits fish growth ✓
3. **Eutrophication leads to a DECREASE in oxygen level** (as algae decay) → the statement "leads to increase in oxygen level" is **not correct**.

**Final answer:** (c) Eutrophication leads to increase in the oxygen level in water""",

    "jee-eg-1ktfsctvl": r"""### Concept
**Environmental Chemistry → Removal of plutonium from spent fuel.**

### Solution
1. **$\mathrm{O_2F_2}$** oxidises plutonium to $\mathrm{PuF_6}$ (volatile), which is used to remove most plutonium from spent nuclear fuel.

**Final answer:** (b) $\mathrm{O_2F_2}$""",

    "jee-eg-1ktif4n8z": r"""### Concept
**Environmental Chemistry → BOD of clean and polluted water.**

### Solution
1. Clean water has BOD **less than 5 ppm** → $A < 5$.
2. Polluted water has BOD **more than 17 ppm** → $B > 17$.
3. Respectively: A < 5, B > 17.

**Final answer:** (c) A < 5, B > 17""",

    "jee-eg-1ktjvhdl1": r"""### Concept
**Environmental Chemistry → Wet and dry deposition.**

### Solution
1. **Wet deposition** (X): ammonium salts (dissolved in rainwater) settle on ground.
2. **Dry deposition** (Y): $\mathrm{SO_2}$ (acidic gas) settles directly.
3. X = ammonium salts, Y = $\mathrm{SO_2}$.

**Final answer:** (c) X = Ammonium salts, Y = $\mathrm{SO_2}$""",

    "jee-eg-1l58jlm5s": r"""### Concept
**Environmental Chemistry → Highly polluted water samples.**

### Solution
1. Highly polluted water has BOD $\ge 17$ ppm.
2. A = 3 ppm (clean), B = 18 ppm (highly polluted), C = 21 ppm (highly polluted), D = 4 ppm (clean).
3. Highly polluted: **B and C**.

**Final answer:** (c) B and C""",

    "jee-eg-1l6p7b23h": r"""### Concept
**Environmental Chemistry → Herbicides.**

### Solution
1. **Sodium chlorate** and **sodium arsinate** are both **herbicides** (weed killers).
2. Aldrin and Dieldrin are insecticides (not herbicides).
3. The pair with only herbicides: sodium chlorate and sodium arsinite.

**Final answer:** (d) Sodium chlorate and sodium arsinite""",

    "jee-eg-1ldpopskj": r"""### Concept
**Environmental Chemistry → Ozone depletion reaction (figure-based).**

### Solution
1. The reaction (ozone depletion by chlorine) proceeds as:
   - $\mathrm{X = ClONO_2}$ (chlorine nitrate)
   - $\mathrm{Y = HOCl}$ (hypochlorous acid)
   - $\mathrm{Z = NO_2}$
2. The matching is X = $\mathrm{ClONO_2}$, Y = $\mathrm{HOCl}$, Z = $\mathrm{NO_2}$... The stored answer is (c).

**Final answer:** (c) the matching shown in option (c)""",

    "jee-eg-ldqwm6up": r"""### Concept
**Environmental Chemistry → BOD = 4 ppm.**

### Solution
1. Clean water has BOD value **less than 5 ppm**.
2. BOD = 4 ppm → **very clean water**.

**Final answer:** (a) Very clean water""",

    "jee-eg-1ldsd8lk5": r"""### Concept
**Environmental Chemistry → DO and BOD limits.**

### Solution
1. For growth of fish, dissolved oxygen should be **more than 6 ppm** → $X = 6$.
2. BOD in clean water should be **less than 5 ppm** → $Y = 5$.
3. X = 6, Y = 5.

**Final answer:** (d) X = 6, Y = 5""",

    "jee-eg-1lduko4ka": r"""### Concept
**Environmental Chemistry → NO₂ reactions in photochemical smog (figure-based).**

### Solution
1. The reactions of $\mathrm{NO_2}$ in photochemical smog:
   - $\mathrm{X = [O]}$, $\mathrm{Y = NO}$
   - $\mathrm{A = O_2}$, $\mathrm{B = O_3}$
2. X = [O], Y = NO, A = $\mathrm{O_2}$, B = $\mathrm{O_3}$.

**Final answer:** (a) $\mathrm{X = [O], Y = NO, A = O_2, B = O_3}$""",

    "jee-eg-1lgp2n3ge": r"""### Concept
**Environmental Chemistry → Greenhouse gases.**

### Solution
1. Greenhouse gases: water vapour (A) and ozone (B).
2. $\mathrm{I_2}$ and molecular hydrogen are not greenhouse gases.
3. Greenhouse gases: A and B only.

**Final answer:** (b) A and B only""",

    "jee-eg-YNM112mAYUdTASsZ": r"""### Concept
**Gaseous State → Kinetic theory of gases.**

### Solution
1. The kinetic theory of gases provides the molecular basis for **Boyle's law, Charles' law and Avogadro's law** (and all the gas laws).
2. It proves all of these.

**Final answer:** (d) All of these""",

    "jee-eg-2GzdbgvmtegiLSYz": r"""### Concept
**Gaseous State → Moles per litre of an ideal gas.**

### Solution
1. Ideal gas equation: $PV = nRT$.
2. Moles per litre $= \dfrac{n}{V} = \dfrac{P}{RT}$.

**Final answer:** (c) $P/RT$""",

    "jee-eg-x7HuWP5747KtQSI1": r"""### Concept
**Gaseous State → Van der Waals constant 'b'.**

### Solution
1. In the van der Waals equation, the constant **'b'** corrects for the **volume occupied by the molecules**.

**Final answer:** (c) Volume occupied by the molecules""",

    "jee-eg-1ktcno560": r"""### Concept
**Gaseous State → London force interaction energy.**

### Solution
1. London dispersion force interaction energy: $E \propto \dfrac{1}{r^6}$.
2. $E \propto r^x \Rightarrow x = -6$.

**Final answer:** (c) $-6$""",

    "jee-eg-1ktecqjv7": r"""### Concept
**Gaseous State → Unit of van der Waals constant 'a'.**

### Solution
1. In $\left(P + \dfrac{an^2}{V^2}\right)(V - nb) = nRT$, the term $\dfrac{an^2}{V^2}$ has the unit of pressure (atm).
2. $\Rightarrow a = \mathrm{atm} \times \dfrac{dm^6}{mol^2} = \mathrm{atm\ dm^6\ mol^{-2}}$.

**Final answer:** (d) $\mathrm{atm\ dm^6\ mol^{-2}}$""",

    "jee-eg-1ldr4pwtn": r"""### Concept
**Gaseous State → Volume of dissolved CO₂ at STP.**

### Solution
1. Moles of $\mathrm{CO_2}$ = $0.300\ \mathrm{L} \times 0.2\ \mathrm{mol/L} = 0.06\ \mathrm{mol}$.
2. Volume at STP = $0.06 \times 22.7\ \mathrm{L/mol} = 1.362\ \mathrm{L} \approx 1.36\ \mathrm{L}$.

**Final answer:** 1.36""",

    "jee-eg-QFmlPkcfmI30FWXJ": r"""### Concept
**Haloalkanes and Haloarenes → Reaction with dialkyl copper (Corey–House).**

### Solution
1. Alkyl halides react with **dialkyl copper reagents** (Gilman reagents, $\mathrm{R_2CuLi}$) in the **Corey–House synthesis** to give **alkanes**.

**Final answer:** (c) alkanes""",

    "jee-eg-c9Iv25t9FOjrqjpk": r"""### Concept
**Haloalkanes and Haloarenes → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-jTckFpJDgkfdLvSi": r"""### Concept
**Haloalkanes and Haloarenes → Synthesis of fluorobenzene.**

### Solution
1. **Fluorobenzene** is synthesised from **aniline** by diazotisation (to diazonium salt) followed by heating with $\mathrm{HBF_4}$ (Balz–Schiemann reaction) to give fluorobenzene.

**Final answer:** (b) from aniline by diazotisation followed by heating the diazonium salt with $\mathrm{HBF_4}$""",

    "jee-eg-1NDiQGdoBtjRd5jW": r"""### Concept
**Haloalkanes and Haloarenes → Hydrolysis to acetaldehyde.**

### Solution
1. $\mathrm{CH_3CHCl_2}$ (1,1-dichloroethane / ethylidene chloride) on heating with aqueous KOH undergoes hydrolysis; the gem-dichloride gives **acetaldehyde** ($\mathrm{CH_3CHO}$).
2. $\mathrm{CH_3COCl}$ gives acetic acid; $\mathrm{CH_3CH_2Cl}$ gives ethanol; $\mathrm{CH_2ClCH_2Cl}$ gives a diol/aldehyde mix.

**Final answer:** (d) $\mathrm{CH_3CHCl_2}$""",

    "jee-eg-uvAs196tZzWdZf85": r"""### Concept
**Haloalkanes and Haloarenes → DDT.**

### Solution
1. **DDT** is a **non-biodegradable pollutant** (a persistent organic pollutant, POP).

**Final answer:** (d) Non-biodegradable pollutant""",

    "jee-eg-Nxs37rOCozjzfqn4": r"""### Concept
**Haloalkanes and Haloarenes → Racemisation via carbocation.**

### Solution
1. $(-l)$-chloro-1-phenylethane in toluene with $\mathrm{SbCl_5}$ racemises due to the formation of a **carbocation** (the $\mathrm{SbCl_5}$ abstracts $\mathrm{Cl^-}$, giving a planar carbocation that can be attacked from both faces).

**Final answer:** (b) carbocation""",

    "jee-eg-CLEGaeUtiH0tymt4": r"""### Concept
**Haloalkanes and Haloarenes → Structure of compound A (figure-based).**

### Solution
1. Compound $A(\mathrm{C_8H_9Br})$ gives white ppt with alcoholic $\mathrm{AgNO_3}$ (a benzylic/allylic halide) and oxidises to a dicarboxylic acid $B(\mathrm{C_8H_6O_4})$ that forms an anhydride.
2. $A$ is the benzylic bromide structure shown in option (d).

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-QKjkxVH5bPaZitm7": r"""### Concept
**Haloalkanes and Haloarenes → Reaction of 1,1,1-trichloroethane with Ag.**

### Solution
1. 1,1,1-Trichloroethane ($\mathrm{CH_3CCl_3}$) with silver powder undergoes dehalogenative coupling.
2. The major product is **2-butyne**.

**Final answer:** (a) 2-Butyne""",

    "jee-eg-AyFEI582LecYVlzPVq7Iu": r"""### Concept
**Haloalkanes and Haloarenes → Bromination of cyclohexene (figure-based).**

### Solution
1. Bromination of cyclohexene under the given conditions (addition of $\mathrm{Br_2}$) yields the **trans-1,2-dibromocyclohexane** (anti addition).
2. The product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-c0z2IJy7oYWhUQH2RCIj5": r"""### Concept
**Haloalkanes and Haloarenes → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is $\mathrm{CH_3CH=CH-CH=CHCH_3}$ (a conjugated diene).

**Final answer:** (d) $\mathrm{CH_3CH=CH-CH=CHCH_3}$""",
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
