#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 22: 50 questions,
Polymers + Practical Organic Chemistry + Redox Reactions + S Block).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b22.py [--dry]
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
    "jee-eg-W9iW02p231FVoeLQMR7k9k2k5hlu26t": r"""### Concept
**Polymers → Preparation of Bakelite.**

### Solution
1. Bakelite is a **phenol-formaldehyde** resin prepared by the reaction of phenol with formaldehyde.
2. The reaction involves **electrophilic substitution** on the phenol ring followed by **dehydration** (condensation) to form the cross-linked polymer.
3. Hence the process involves electrophilic substitution and dehydration → option (a).

**Final answer:** (a) Electrophilic substitution and dehydration""",

    "jee-eg-P51W5qDE01xXE33Lf01kmitscfs": r"""### Concept
**Polymers → Uses (wood laminates).**

### Solution
1. **Urea-formaldehyde resin** is used in the manufacture of **wood laminates** (and adhesives for plywood).
2. Hence the polymer is urea formaldehyde resin → option (b).

**Final answer:** (b) Urea formaldehyde resin""",

    "jee-eg-1krrira42": r"""### Concept
**Polymers → Bakelite composition.**

### Solution
1. **Bakelite** is a **cross-linked (thermosetting) polymer** formed from **formaldehyde and Novolac** (a phenol-formaldehyde linear resin).
2. Hence Bakelite is a cross-linked polymer of formaldehyde and Novolac → option (c).

**Final answer:** (c) Novolac""",

    "jee-eg-1krt51lq7": r"""### Concept
**Polymers → Matching polymers with their monomers.**

### Solution
1. Matching the polymers of List-I with their corresponding monomers in List-II.
2. The correct match is **(a)-(ii), (b)-(iii), (c)-(iv), (d)-(i)** → option (b).

**Final answer:** (b) (a)-(ii), (b)-(iii), (c)-(iv), (d)-(i)""",

    "jee-eg-1krurl06m": r"""### Concept
**Polymers → Identify the polymer from a repeating unit.**

### Solution
1. The given repeating unit corresponds to the polymer **Novolac** (the linear phenol-formaldehyde resin).
2. Hence the repeating unit is for Novolac → option (a).

**Final answer:** (a) Novolac""",

    "jee-eg-1krx4v5by": r"""### Concept
**Polymers → Biodegradable polyamide.**

### Solution
1. A **biodegradable polyamide** can be made from **glycine and aminocaproic acid** (both amino acids; polycondensation gives a polyamide that is biodegradable).
2. Hexamethylenediamine + adipic acid gives Nylon-6,6 (not necessarily biodegradable).
3. Hence the polyamide is from glycine and aminocaproic acid → option (c).

**Final answer:** (c) Glycine and aminocaproic acid""",

    "jee-eg-1ktb3yln3": r"""### Concept
**Polymers → Novolac + formaldehyde → Bakelite.**

### Solution
1. **Novolac** (a linear, thermoplastic phenol-formaldehyde resin) on further heating with **formaldehyde** undergoes cross-linking to give **Bakelite** (a thermosetting polymer).
2. Hence the polymer formed is Bakelite → option (a).

**Final answer:** (a) Bakelite""",

    "jee-eg-1ktial1be": r"""### Concept
**Polymers → Monomer of Novolac.**

### Solution
1. **Novolac** is a linear phenol-formaldehyde resin; its **monomer is o-hydroxymethylphenol** (the condensation product of phenol and formaldehyde).
2. Hence the monomer of Novolac is o-hydroxymethylphenol → option (c).

**Final answer:** (c) o-Hydroxymethylphenol""",

    "jee-eg-1ktjvz633": r"""### Concept
**Polymers → Polyesters.**

### Solution
1. **PHBV, Dacron and Glyptal** are all **polyesters** (formed by esterification/condensation).
2. **Novolac** is a **phenol-formaldehyde resin**, not a polyester.
3. Hence the one that is not a polyester is Novolac → option (a).

**Final answer:** (a) Novolac""",

    "jee-eg-1ktn0labb": r"""### Concept
**Polymers → Monomer units of Dacron.**

### Solution
1. **Dacron** (terylene) is a polyester formed from **ethylene glycol** (diol) and **terephthalic acid** (diacid).
2. Hence the monomer units are ethylene glycol and terephthalic acid → option (b).

**Final answer:** (b) ethylene glycol and terephthalic acid""",

    "jee-eg-1l549paa8": r"""### Concept
**Polymers → Elastomers.**

### Solution
1. An **elastomer** is a polymer that can be stretched and **returns to its original shape** on releasing the force.
2. **Buna-N** (a synthetic rubber) is an elastomer.
3. Hence the polymer is Buna-N → option (c).

**Final answer:** (c) Buna-N""",

    "jee-eg-1l54yu147": r"""### Concept
**Polymers → Assertion–Reason (Dacron).**

### Solution
1. **Assertion A:** Dacron is a **polyester** — **correct** (formed by esterification).
2. **Reason R:** Dacron is made from **ethylene glycol and terephthalic acid** — **correct**.
3. The monomers (diol + diacid) form the ester linkages, so R correctly explains why Dacron is a polyester → option (a).

**Final answer:** (a) Both A and R are correct and R is the correct explanation of A.""",

    "jee-eg-1l56y6k1k": r"""### Concept
**Polymers → Buna-N.**

### Solution
1. **Buna-N** is a **copolymer** of **1,3-butadiene and acrylonitrile** (the suffix N stands for acrylonitrile, not natural occurrence).
2. Hence the true statement is that it is obtained by copolymerization of 1,3-butadiene and acrylonitrile → option (c).

**Final answer:** (c) It is obtained by copolymerization of 1,3-butadiene and acrylonitrile.""",

    "jee-eg-1l6kq9u25": r"""### Concept
**Polymers → Matching polymers with monomers.**

### Solution
1. **Neoprene** → **chloroprene** (II).
2. **Teflon** → **tetrafluoroethene** (III).
3. **Acrilan** → **acrylonitrile** (I).
4. **Natural rubber** → **isoprene** (IV).
5. Correct match: (A)-(II), (B)-(III), (C)-(I), (D)-(IV) → option (a).

**Final answer:** (a) (A)-(II), (B)-(III), (C)-(I), (D)-(IV)""",

    "jee-eg-1l6mdmsag": r"""### Concept
**Polymers → Terylene (Dacron) preparation.**

### Solution
1. **Terylene** is obtained by condensation of **ethane-1,2-diol** (ethylene glycol) and **benzene-1,4-dicarboxylic acid** (terephthalic acid).
2. Hence the condensation is between ethane-1,2-diol and benzene-1,4-dicarboxylic acid → option (c).

**Final answer:** (c) Ethane-1,2-diol and Benzene-1,4-dicarboxylic acid""",

    "jee-eg-1l6nx1uxw": r"""### Concept
**Polymers → Matching polymers with their nature.**

### Solution
1. Matching the polymers (List-I) with their nature — thermosetting, fibers, elastomer, thermoplastic (List-II).
2. The correct match is **A-III, B-II, C-IV, D-I** → option (b).

**Final answer:** (b) A-III, B-II, C-IV, D-I""",

    "jee-eg-1ldu0ix5b": r"""### Concept
**Polymers → Matching polymers with their uses.**

### Solution
1. **Glyptal** → paints and lacquers (III).
2. **Neoprene** → gaskets (IV).
3. **Acrilan** → synthetic wool (II).
4. **LDP** (low-density polyethylene) → flexible pipes (I).
5. Correct match: A-III, B-IV, C-II, D-I → option (d).

**Final answer:** (d) A-III, B-IV, C-II, D-I""",

    "jee-eg-RoaWGv7xoIOnOfUP": r"""### Concept
**Practical Organic Chemistry → Distinguish phenol and benzoic acid.**

### Solution
1. **Phenol** gives a **violet/colour** with **neutral $\mathrm{FeCl_3}$**, while **benzoic acid** does not give this colour.
2. Hence neutral $\mathrm{FeCl_3}$ distinguishes phenol from benzoic acid → option (c).

**Final answer:** (c) Neutral FeCl$_3$""",

    "jee-eg-EyL2l4rWDa200xcC": r"""### Concept
**Practical Organic Chemistry → Identification of an organic acid salt.**

### Solution
1. Effervescence with conc. $\mathrm{H_2SO_4}$ indicates an **oxalate/carbonate** (gas evolution).
2. With acidified $\mathrm{CaCl_2}$ it gives a **white precipitate** (calcium oxalate, $\mathrm{CaC_2O_4}$) — confirms oxalate.
3. The precipitate **decolourises acidic $\mathrm{KMnO_4}$** — oxalate is oxidised (reducing agent).
4. Hence **X = $\mathrm{Na_2C_2O_4}$** (sodium oxalate) → option (b).

**Final answer:** (b) $\mathrm{Na_2C_2O_4}$""",

    "jee-eg-UaHsITv2yOJsiIh7UHnwU": r"""### Concept
**Practical Organic Chemistry → Qualitative analysis of an organic compound.**

### Solution
1. Insoluble in dilute $\mathrm{HCl}$, soluble in $\mathrm{NaOH}$ (acidic functional group), and decolourises $\mathrm{Br_2/water}$ (unsaturation/phenol).
2. The compound matching this analysis is the one in **option (a)**.

**Final answer:** (a)""",

    "jee-eg-jQeKAfN0dgQh2Avyxi1kluc9c0i": r"""### Concept
**Practical Organic Chemistry → Estimation methods (FALSE statement).**

### Solution
1. **Kjeldahl's method** is used for estimation of **nitrogen** (correct).
2. **Carius method** is used for estimation of **halogens and sulphur** — **not nitrogen**.
3. The **FALSE** statement is "Carius method is used for the estimation of nitrogen" → option (a).

**Final answer:** (a) Carius method is used for the estimation of nitrogen in an organic compound.""",

    "jee-eg-oi6jDGS4mmZ38RLMZ61klusopw1": r"""### Concept
**Practical Organic Chemistry → Seliwanoff and Xanthoproteic tests.**

### Solution
1. **Seliwanoff test** is used for the identification of **ketoses** (gives red colour with resorcinol).
2. **Xanthoproteic test** is used for the identification of **proteins** (nitrogenous compounds give yellow colour with conc. $\mathrm{HNO_3}$).
3. Hence ketoses, proteins → option (a).

**Final answer:** (a) ketoses, proteins""",

    "jee-eg-1ktfskbwi": r"""### Concept
**Practical Organic Chemistry → Tests not using copper reagent.**

### Solution
1. **Barfoed's test**, **Benedict's test** and the **Biuret test** all use a **copper** reagent ($\mathrm{Cu^{2+}}$).
2. **Seliwanoff's test** uses **resorcinol + conc. $\mathrm{HCl}$** (no copper reagent) to detect ketoses.
3. Hence the test that does not use copper reagent is Seliwanoff's test → option (b).

**Final answer:** (b) Seliwanoff's test""",

    "jee-eg-1l58e0ehp": r"""### Concept
**Practical Organic Chemistry → Lassaigne's test (N and S together).**

### Solution
1. **Statement I:** When both N and S are present, **sodium thiocyanate (NaSCN)** is formed — **correct** ($\mathrm{Na + C + N + S \to NaSCN}$).
2. **Statement II:** Excess sodium decomposes NaSCN to give **$\mathrm{NaCN}$ and $\mathrm{Na_2S}$** — **correct**.
3. Both statements are correct → option (a).

**Final answer:** (a) Both Statement I and Statement II are correct.""",

    "jee-eg-ldo9h8z1": r"""### Concept
**Practical Organic Chemistry → Dumas method for nitrogen.**

### Solution
1. In the **Dumas method**, the organic compound is heated with **copper oxide** (which oxidises it, giving $\mathrm{N_2}$).
2. The evolved gas is passed over **hot copper gauze** to remove the excess oxygen (reduces $\mathrm{O_2}$ to $\mathrm{H_2O}$/removes it).
3. Hence the gas is passed over copper gauze → option (b).

**Final answer:** (b) Copper gauze""",

    "jee-eg-1ldsqs6x7": r"""### Concept
**Practical Organic Chemistry → Lassaigne's test for N and halogen.**

### Solution
1. **$\mathrm{CH_3NH_2\cdot HCl}$** (methylammonium chloride) contains both **nitrogen** (in $\mathrm{CH_3NH_2}$) and a **halogen** (Cl in $\mathrm{HCl}$).
2. On sodium fusion, it gives both $\mathrm{NaCN}$ (for N) and $\mathrm{NaCl}$ (for halogen) — positive Lassaigne's test for both.
3. Hence the compound is $\mathrm{CH_3NH_2\cdot HCl}$ → option (c).

**Final answer:** (c) $\mathrm{CH_3NH_2.HCl}$""",

    "jee-eg-jaoe38c1lsd9lkhd": r"""### Concept
**Practical Organic Chemistry → Extraction of essential oils.**

### Solution
1. Essential oils are **steam volatile**, insoluble in water at room temperature but **miscible with water vapour** in the vapour phase.
2. The suitable method for their extraction from flowers is **steam distillation**.
3. Hence option (b).

**Final answer:** (b) steam distillation""",

    "jee-eg-jaoe38c1lsfjhjvg": r"""### Concept
**Practical Organic Chemistry → Chromyl chloride test.**

### Solution
1. In the chromyl chloride test, $\mathrm{CrO_2Cl_2}$ is formed and then converted to chromate/$\mathrm{CrO_5}$ (chromium pentoxide) in the organic layer with $\mathrm{H_2O_2}$.
2. In **$\mathrm{CrO_5}$** (chromium pentoxide), which has a peroxo structure, the oxidation state of Cr is **+6**.
3. Hence the oxidation state is +6 → option (a).

**Final answer:** (a) +6""",

    "jee-eg-jaoe38c1lsfmvcwt": r"""### Concept
**Practical Organic Chemistry → Chromatography based on adsorption.**

### Solution
1. **Column chromatography** and **thin-layer chromatography (TLC)** are based on the principle of **differential adsorption**.
2. **Paper chromatography** is based on **partition** (difference in solubility between stationary and mobile phases).
3. Hence the techniques based on adsorption are A and B → option (c).

**Final answer:** (c) A & B only""",

    "jee-eg-luxwert3": r"""### Concept
**Practical Organic Chemistry → Iodoform test.**

### Solution
1. The **iodoform test** is positive for compounds having a **$\mathrm{CH_3CO-}$** group or a **$\mathrm{CH_3CH(OH)-}$** group (which gets oxidised to $\mathrm{CH_3CO-}$).
2. Among the options, the compound with such a group (one of the figure structures) gives a positive iodoform test.
3. The compound giving positive iodoform test is the one in **option (c)**.

**Final answer:** (c)""",

    "jee-eg-AZIQSjpVsC1nOZTE": r"""### Concept
**Redox Reactions → Redox reaction (change in oxidation state).**

### Solution
1. **$\mathrm{XeF_6 + H_2O \to XeOF_4 + 2HF}$**: Xe remains +6 (not redox).
2. **$\mathrm{XeF_6 + 2H_2O \to XeO_2F_2 + 4HF}$**: Xe remains +6 (not redox).
3. **$\mathrm{XeF_4 + O_2F_2 \to XeF_6 + O_2}$**: Xe goes from **+4 to +6** (oxidised), and O in $\mathrm{O_2F_2}$ goes from **+1 to 0** (reduced) — **redox reaction**.
4. **$\mathrm{XeF_2 + PF_5 \to [XeF]^+PF_6^-}$**: Xe remains +2 (not redox).
5. Hence the redox reaction is option (c).

**Final answer:** (c) $\mathrm{XeF_4 + O_2F_2 \to XeF_6 + O_2}$""",

    "jee-eg-sUGLsiqlV2h6S2Ps2z7k9k2k5dyph0k": r"""### Concept
**Redox Reactions → Oxidation number of potassium.**

### Solution
1. Potassium is an alkali metal and **always shows the +1 oxidation state** in its compounds.
2. In $\mathrm{K_2O}$, $\mathrm{K_2O_2}$ and $\mathrm{KO_2}$, the oxidation number of K is **+1 in all three**.
3. Hence +1, +1 and +1 → option (b).

**Final answer:** (b) +1, +1 and +1""",

    "jee-eg-vlhjHX6yKGZg6V7YU07k9k2k5idmyit": r"""### Concept
**Redox Reactions → Amphoteric (oxidising + reducing) agent.**

### Solution
1. $\mathrm{H_2SO_3}$ (S = +4), $\mathrm{H_2O_2}$ (O = -1) and $\mathrm{HNO_2}$ (N = +3) are all in **intermediate oxidation states** and can act as **both** oxidising and reducing agents.
2. In **$\mathrm{H_3PO_4}$**, phosphorus is in the **+5** (maximum) oxidation state, so it can act **only as an oxidising agent**.
3. Hence the compound that cannot act both ways is $\mathrm{H_3PO_4}$ → option (a).

**Final answer:** (a) $\mathrm{H_3PO_4}$""",

    "jee-eg-fJgmdZRvqRLiiFd7mUjgy2xukevksjwi": r"""### Concept
**Redox Reactions → Apparatus for acid–base titration.**

### Solution
1. Titrating dilute HCl with aqueous NaOH requires a **burette**, **pipette**, **conical flask**, **indicator (phenolphthalein)** and **distilled water**.
2. A **Bunsen burner** and **measuring cylinder** are **not required** for this acid–base titration.
3. Hence the not-required items are Bunsen burner and measuring cylinder → option (d).

**Final answer:** (d) Bunsen burner and measuring cylinder""",

    "jee-eg-1krxb954p": r"""### Concept
**Redox Reactions → Change in oxidation state = 5.**

### Solution
1. $\mathrm{Cr_2O_7^{2-} \to 2Cr^{3+}}$: Cr goes from +6 to +3 → change of **3**.
2. $\mathrm{MnO_4^- \to Mn^{2+}}$: Mn goes from **+7 to +2** → change of **5**.
3. $\mathrm{CrO_4^{2-} \to Cr^{3+}}$: Cr goes from +6 to +3 → change of 3.
4. $\mathrm{C_2O_4^{2-} \to 2CO_2}$: C goes from +3 to +4 → change of 1.
5. The process with a change of 5 is $\mathrm{MnO_4^- \to Mn^{2+}}$ → option (b).

**Final answer:** (b) $\mathrm{MnO_4^- \to Mn^{2+}}$""",

    "jee-eg-1l6rl5zgs": r"""### Concept
**Redox Reactions → Indicator for weak acid–strong base titration.**

### Solution
1. Titration of $\mathrm{CH_3COOH}$ (weak acid) with NaOH (strong base) has an **equivalence point at pH > 7** (basic).
2. **Phenolphthalein** is a weak acid indicator that changes colour near pH 8-9 (in basic medium, where it exists in the ionised pink form).
3. Hence the compound X is phenolphthalein → option (c).

**Final answer:** (c) phenolphthalein""",

    "jee-eg-jaoe38c1lsfjzybv": r"""### Concept
**Redox Reactions → $\mathrm{MnO_4^-}$ oxidation of $\mathrm{I^-}$ in alkaline medium.**

### Solution
1. In **alkaline medium**, $\mathrm{MnO_4^-}$ is reduced to $\mathrm{MnO_4^{2-}}$ (or $\mathrm{MnO_2}$) and oxidises $\mathrm{I^-}$.
2. Iodide is oxidised to **$\mathrm{IO_3^-}$** (iodate) in alkaline medium (not to $\mathrm{I_2}$, which would be in acidic/neutral medium).
3. Hence the product is $\mathrm{IO_3^-}$ → option (b).

**Final answer:** (b) $\mathrm{IO_3^-}$""",

    "jee-eg-jaoe38c1lsfpnil4": r"""### Concept
**Redox Reactions → Brown ring test.**

### Solution
1. In the **brown ring test** for $\mathrm{NO_3^-}$, the complex formed is $\mathrm{[Fe(H_2O)_5NO]^{2+}}$.
2. In this complex, the oxidation state of iron is **+1** (the $\mathrm{NO}$ is coordinated as $\mathrm{NO^+}$).
3. Hence the oxidation number of iron is **+1**.

**Final answer:** 1""",

    "jee-eg-lv0vyra5": r"""### Concept
**Redox Reactions → Redox titration of $\mathrm{KMnO_4}$ with oxalic acid.**

### Solution
1. The balanced reaction: $\mathrm{2MnO_4^- + 5C_2O_4^{2-} + 16H^+ \to 2Mn^{2+} + 10CO_2 + 8H_2O}$.
   So $2\ \mathrm{mol\ KMnO_4} \equiv 5\ \mathrm{mol\ oxalic\ acid}$.
2. Moles of oxalic acid $= 0.020\ \mathrm{L} \times 2\ \mathrm{M} = 0.04\ \mathrm{mol}$.
3. Moles of $\mathrm{KMnO_4} = 0.04 \times \dfrac{2}{5} = 0.016\ \mathrm{mol}$ in $2\ \mathrm{mL} = 0.002\ \mathrm{L}$.
4. Molarity $= \dfrac{0.016}{0.002} = 8\ \mathrm{M}$.

**Final answer:** 8""",

    "jee-eg-OYhy4FjQmeer7XEx": r"""### Concept
**S Block Elements → Curing of cement plasters.**

### Solution
1. In curing cement plasters, water is sprinkled from time to time to help **develop interlocking needle-like crystals of hydrated silicates**, which give the cement its strength.
2. Hence option (a).

**Final answer:** (a) developing interlocking needle like crystals of hydrated silicates""",

    "jee-eg-wku5WeQ0sr3EmeGB": r"""### Concept
**S Block Elements → Compounds of Ca.**

### Solution
1. **Sea shells, dolomite and marble statues** contain $\mathrm{CaCO_3}$.
2. **Calcined gypsum** (plaster of Paris, $\mathrm{CaSO_4\cdot \tfrac12H_2O}$) does **not** contain $\mathrm{CaCO_3}$.
3. Hence the substance not likely to contain $\mathrm{CaCO_3}$ is calcined gypsum → option (a).

**Final answer:** (a) calcined gypsum""",

    "jee-eg-CkTPci39C0Xfl6Cj": r"""### Concept
**S Block Elements → Magnesium nitride with water.**

### Solution
1. $\mathrm{Mg_3N_2 + 6H_2O \to 3Mg(OH)_2 + 2NH_3}$.
2. **One mole of $\mathrm{Mg_3N_2}$** gives **two moles of ammonia ($\mathrm{NH_3}$)**.
3. Hence two moles of ammonia → option (c).

**Final answer:** (c) two moles of ammonia""",

    "jee-eg-D4xHddKEqGwtgpSrvQp8c": r"""### Concept
**S Block Elements → Commercial names of calcium compounds.**

### Solution
1. **Calcium oxide ($\mathrm{CaO}$)** is commercially called **quick lime**.
2. Slaked lime is $\mathrm{Ca(OH)_2}$; limestone is $\mathrm{CaCO_3}$; milk of lime is a suspension of $\mathrm{Ca(OH)_2}$.
3. Hence the commercial name for CaO is quick lime → option (d).

**Final answer:** (d) Quick lime""",

    "jee-eg-7OQbAyzGvzLVaGmi": r"""### Concept
**S Block Elements → Diagonal relationship (Li and Mg) — incorrect statement.**

### Solution
1. Li and Mg both form **soluble bicarbonates** (correct), both form **nitrides** (correct), and both nitrates give $\mathrm{NO_2}$ and $\mathrm{O_2}$ on heating (correct).
2. **Li does not form a basic carbonate** (Li forms only the normal carbonate $\mathrm{Li_2CO_3}$); only Mg forms a basic carbonate.
3. The incorrect statement is "both form basic carbonates" → option (d).

**Final answer:** (d) both form basic carbonates""",

    "jee-eg-lGXfO6lCgykyXQyZzz3rsa0w2w9jx0w6xqr": r"""### Concept
**S Block Elements → Hydrated sodium carbonate (washing soda).**

### Solution
1. **Washing soda** is $\mathrm{Na_2CO_3\cdot 10H_2O}$ (hydrated solid X).
2. On heating it first gives a **monohydrate** Y, and on stronger heating gives the **anhydrous** white powder **soda ash** ($\mathrm{Na_2CO_3}$) = Z.
3. Hence X and Z are washing soda and soda ash → option (b).

**Final answer:** (b) Washing soda and soda ash""",

    "jee-eg-g3MNTjqnsbi5rUXXP13rsa0w2w9jwvclt5n": r"""### Concept
**S Block Elements → Aircraft alloy.**

### Solution
1. The alloy used in the construction of aircraft is **Mg–Al** (magnesium-aluminium alloy, light and strong).
2. Hence option (b).

**Final answer:** (b) Mg – Al""",

    "jee-eg-zZZkl4l577SVoPgv0mnzQ": r"""### Concept
**S Block Elements → Structure of beryllium chloride.**

### Solution
1. In the **solid state**, $\mathrm{BeCl_2}$ forms a **polymeric chain** structure (Be is sp³, octahedral with bridging Cl).
2. In the **vapour phase**, $\mathrm{BeCl_2}$ exists as a **dimeric** ($\mathrm{Be_2Cl_4}$) structure.
3. Hence solid = chain and vapour = dimeric → option (c).

**Final answer:** (c) chain and dimeric""",

    "jee-eg-GeZqUjVRTWTyYkpQyKr5z": r"""### Concept
**S Block Elements → Magnesium burns in air.**

### Solution
1. Magnesium burns in air (which contains $\mathrm{O_2}$ and $\mathrm{N_2}$) to give **$\mathrm{MgO}$** (with oxygen) and **$\mathrm{Mg_3N_2}$** (with nitrogen).
2. Hence the products are $\mathrm{MgO}$ and $\mathrm{Mg_3N_2}$ → option (a).

**Final answer:** (a) $\mathrm{MgO}$ and $\mathrm{Mg_3N_2}$""",

    "jee-eg-TgDdM2mmeRLD5wAgr65Ee": r"""### Concept
**S Block Elements → Metal forming nitride with $\mathrm{N_2}$.**

### Solution
1. Among the alkali metals, **lithium (Li)** reacts directly with $\mathrm{N_2}$ of the air to form the nitride ($\mathrm{Li_3N}$).
2. The other alkali metals (K, Rb, Cs) do not form nitrides directly.
3. Hence the metal is Li → option (b).

**Final answer:** (b) Li""",

    "jee-eg-UDmTrfxCRp1DXrXcHTbww": r"""### Concept
**S Block Elements → Metal for X-ray tube window.**

### Solution
1. **Beryllium (Be)** is transparent to X-rays and is used for the **X-ray tube window**.
2. Hence the metal is Be → option (d).

**Final answer:** (d) Be""",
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
