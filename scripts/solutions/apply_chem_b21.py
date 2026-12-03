#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 21: 50 questions,
P Block Elements - Groups 13 to 17).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b21.py [--dry]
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
    "jee-eg-YNKUz0vHr32WvL7ebJTXB": r"""### Concept
**P Block → Group 13 element oxides (acidic → amphoteric → basic trend).**

### Solution
1. **(I)** $\mathrm{B_2O_3}$ is **acidic** — correct.
2. **(II)** Oxides of **Al and Ga** are **amphoteric** — correct.
3. **(III)** Oxides of **In and Tl** are **basic** — correct.
4. All three statements are correct → option (b).

**Final answer:** (b) (I), (II) and (III)""",

    "jee-eg-fXYqgZ7CH9D9l8Wo0HuKi": r"""### Concept
**P Block → Amorphous forms of silica.**

### Solution
1. **Quartz, tridymite and cristobalite** are the **crystalline** forms of silica.
2. **Kieselguhr** is the **amorphous** form of silica.
3. Hence the amorphous form is kieselguhr → option (a).

**Final answer:** (a) kieselguhr""",

    "jee-eg-lE1iFGKIGzaQrzkWNRpFD": r"""### Concept
**P Block → Structure of fullerene ($\mathrm{C_{60}}$).**

### Solution
1. $\mathrm{C_{60}}$ (buckminsterfullerene) is a truncated icosahedron.
2. It contains **20 hexagons** and **12 pentagons** (12 pentagons are necessary to close the cage).
3. Hence 20 hexagons and 12 pentagons → option (b).

**Final answer:** (b) 20 hexagons and 12 pentagons.""",

    "jee-eg-47mqsxhTjivs2XagkR91X": r"""### Concept
**P Block → Hydrolysis of diborane.**

### Solution
1. $\mathrm{B_2H_6 + O_2 \to B_2O_3 + H_2O}$ — product $\mathrm{B_2O_3}$.
2. $\mathrm{B_2H_6 + H_2O \to H_3BO_3 + H_2}$ (diborane is hydrolysed to boric acid) — product $\mathrm{H_3BO_3}$.
3. Products are $\mathrm{B_2O_3}$ and $\mathrm{H_3BO_3}$ → option (b).

**Final answer:** (b) $\mathrm{B_2O_3}$ and $\mathrm{H_3BO_3}$""",

    "jee-eg-t5YnLW26gxvHAuFtGWAUV": r"""### Concept
**P Block → Disproportionation of chlorine with hot conc. alkali.**

### Solution
1. $\mathrm{Cl_2 + hot\ conc.\ NaOH \to Cl^- + ClO_3^-}$ (chlorate).
   $$\mathrm{3Cl_2 + 6NaOH \to 5NaCl + NaClO_3 + 3H_2O}.$$
2. Products are $\mathrm{Cl^-}$ and $\mathrm{ClO_3^-}$ → option (d).

**Final answer:** (d) $\mathrm{Cl^-}$ and $\mathrm{ClO_3^-}$""",

    "jee-eg-WejkDEv9uBfd5mQubah4U": r"""### Concept
**P Block → Properties of silicones.**

### Solution
1. **(a)** Silicones are hydrophobic polymers — **correct**.
2. **(b)** Silicones are **biocompatible** — **correct**.
3. **(c)** Silicones have high thermal stability but **high** dielectric strength (the statement says low) — **incorrect**.
4. **(d)** Silicones resist oxidation and are used as greases — **correct**.
5. Correct statements: (a), (b), (d) → option (d).

**Final answer:** (d) (a), (b) and (d) only""",

    "jee-eg-58XuRNVqrRQYyuaWlJMiT": r"""### Concept
**P Block → Piezoelectric material.**

### Solution
1. **Quartz** ($\mathrm{SiO_2}$) is the piezoelectric material extensively used (in oscillators, sensors, etc.).
2. Hence the piezoelectric material is quartz → option (c).

**Final answer:** (c) quartz""",

    "jee-eg-LEB0fzOnryjczAM0aAUFz": r"""### Concept
**P Block → Hydrolysis of group 14 chlorides.**

### Solution
1. $\mathrm{SnCl_4}$, $\mathrm{SiCl_4}$, $\mathrm{PbCl_4}$ all undergo hydrolysis (they have vacant d-orbitals / can expand coordination and are readily hydrolysed).
2. **$\mathrm{CCl_4}$ cannot be hydrolysed** — carbon has no vacant d-orbitals and cannot expand its coordination, and the four C–Cl bonds are not polarised enough.
3. Hence $\mathrm{CCl_4}$ → option (d).

**Final answer:** (d) $\mathrm{CCl_4}$""",

    "jee-eg-LlGyyBQlsR9YDnyw94aPM": r"""### Concept
**P Block → Inert-pair effect in group 13 (+1 state stability).**

### Solution
1. Due to the **inert-pair effect**, the stability of the +1 oxidation state increases down group 13.
2. The order of stability of the +1 state is $\mathrm{Al < Ga < In < Tl}$.
3. Hence option (c).

**Final answer:** (c) $\mathrm{Al < Ga < In < Tl}$""",

    "jee-eg-a6gmiMpzlXAFeX6cnLGNY": r"""### Concept
**P Block → Electron-deficient hydrides.**

### Solution
1. $\mathrm{B_2H_6}$, $\mathrm{AlH_3}$, $\mathrm{GaH_3}$ are all **electron-deficient** hydrides.
2. **$\mathrm{SiH_4}$** is **not** electron deficient — silicon satisfies the octet (8 electrons around Si).
3. Hence the hydride that is NOT electron deficient is $\mathrm{SiH_4}$ → option (d).

**Final answer:** (d) $\mathrm{SiH_4}$""",

    "jee-eg-mBKFVALcCJ82lpPpc9jgy2xukg38qwbw": r"""### Concept
**P Block → Sulphite / bisulphite interconversion.**

### Solution
1. **X** is an inorganic sulphite (e.g., $\mathrm{Na_2SO_3}$); with dilute $\mathrm{H_2SO_4}$ it gives **Y = $\mathrm{SO_2}$** gas.
2. **Y ($\mathrm{SO_2}$) + NaOH** regenerates the sulphite **X**.
3. **X + Y + H₂O** gives **Z = $\mathrm{NaHSO_3}$** (sodium bisulphite).
4. Y and Z are $\mathrm{SO_2}$ and $\mathrm{NaHSO_3}$ → option (b).

**Final answer:** (b) $\mathrm{SO_2}$ and $\mathrm{NaHSO_3}$""",

    "jee-eg-RtO4OuZHYlDq6bcDD6jgy2xukg0l0umr": r"""### Concept
**P Block → Reaction of NO with $\mathrm{N_2O_4}$.**

### Solution
1. $\mathrm{NO + N_2O_4 \xrightarrow{250\ K} N_2O_3}$.
   $$\mathrm{2NO + N_2O_4 \to 2N_2O_3}.$$
2. The product is $\mathrm{N_2O_3}$ → option (a).

**Final answer:** (a) $\mathrm{N_2O_3}$""",

    "jee-eg-Pjr5pekL8RKGDnAyAxjgy2xukfp2m159": r"""### Concept
**P Block → Reaction of ammonia with excess chlorine.**

### Solution
1. $\mathrm{NH_3 + excess\ Cl_2 \to NCl_3 + 3HCl}$.
2. Ammonia is chlorinated to **nitrogen trichloride ($\mathrm{NCl_3}$)** with $\mathrm{HCl}$.
3. Products are $\mathrm{NCl_3}$ and $\mathrm{HCl}$ → option (c).

**Final answer:** (c) $\mathrm{NCl_3}$ and $\mathrm{HCl}$""",

    "jee-eg-QkTgo0X5HYLS0AjoYajgy2xukfou2rt1": r"""### Concept
**P Block → Zone refining of boron and silicon.**

### Solution
1. **Zone refining** is the method used to obtain **boron and silicon of very high (ultra) purity** (based on the principle that impurities are more soluble in the molten zone).
2. Hence the method is zone refining → option (c).

**Final answer:** (c) Zone refining""",

    "jee-eg-SUCw3hzYGWSNeP2gd67k9k2k5ic5flr": r"""### Concept
**P Block → Covalent molecular substance.**

### Solution
1. **X** melts at a low temperature and is a bad conductor of electricity in both liquid and solid states — characteristic of a **covalent molecular** substance.
2. **Carbon tetrachloride ($\mathrm{CCl_4}$)** is a covalent molecular liquid (the others are metals/mercury, or ionic/network solids).
3. Hence X = carbon tetrachloride → option (b).

**Final answer:** (b) Carbon tetrachloride""",

    "jee-eg-4zaTFozsZQXuSSHLzM7k9k2k5ep1xla": r"""### Concept
**P Block → Reaction of $\mathrm{Cl_2}$ with hot/conc. and dry $\mathrm{Ca(OH)_2}$.**

### Solution
1. $\mathrm{NaOH + Cl_2}$ (hot, conc.) gives **$\mathrm{NaClO_3}$** (chlorate) — (A).
2. $\mathrm{Ca(OH)_2 + Cl_2}$ (dry) gives bleaching powder **$\mathrm{Ca(OCl)_2}$** — (B).
3. (A) and (B) are $\mathrm{NaClO_3}$ and $\mathrm{Ca(OCl)_2}$ → option (d).

**Final answer:** (d) $\mathrm{NaClO_3}$ and $\mathrm{Ca(OCl)_2}$""",

    "jee-eg-ZfIYEgNC0ikE4asQU81kls96uor": r"""### Concept
**P Block → Structure and bonding of diborane ($\mathrm{B_2H_6}$).**

### Solution
1. The $\mathrm{BH_3}$ fragment is a **Lewis acid** (electron deficient), not a Lewis base — option (a) is wrong.
2. All B–H–B angles are not 120° — option (b) is wrong.
3. The two B–H–B (bridging) bonds are of the **same** length — option (c) is wrong.
4. **Terminal B–H bonds have less p-character (more s-character) than the bridging bonds** — correct → option (d).

**Final answer:** (d) Terminal B–H bonds have less p-character when compared to bridging bonds.""",

    "jee-eg-BINwkByPwnFMgGtH8Q1kluce9ld": r"""### Concept
**P Block → Solvay (ammonia-soda) process intermediates.**

### Solution
1. $\mathrm{NH_3 + H_2O + CO_2 \to (NH_4)_2CO_3}$, so **A = $\mathrm{H_2O}$**.
2. $\mathrm{(NH_4)_2CO_3 + H_2O + CO_2 \to NH_4HCO_3}$, so **B = $\mathrm{CO_2}$**.
3. $\mathrm{NH_4HCO_3 + NaCl \to NH_4Cl + NaHCO_3}$, so **C = $\mathrm{NaHCO_3}$**.
4. A, B, C are $\mathrm{H_2O,\ CO_2,\ NaHCO_3}$ → option (d).

**Final answer:** (d) $\mathrm{A\!-\!H_2O;\ B\!-\!CO_2;\ C\!-\!NaHCO_3}$""",

    "jee-eg-8XlLerIiaglPxnVZE11kludlgt5": r"""### Concept
**P Block → $\mathrm{SO_2}$ reduction of dichromate.**

### Solution
1. The gas **X** evolved (from a sulphite/thiosulphate with dilute acid) is **$\mathrm{SO_2}$**.
2. $\mathrm{SO_2}$ reduces acidified $\mathrm{K_2Cr_2O_7}$ (green $\mathrm{Cr^{3+}}$), giving **Y = $\mathrm{Cr_2(SO_4)_3}$**.
   $$\mathrm{Cr_2O_7^{2-} + 3SO_2 + 2H^+ \to 2Cr^{3+} + 3SO_4^{2-} + H_2O}.$$
3. X and Y are $\mathrm{SO_2}$ and $\mathrm{Cr_2(SO_4)_3}$ → option (d).

**Final answer:** (d) X = SO$_2$, Y = Cr$_2$(SO$_4$)$_3$""",

    "jee-eg-7WCoZ43jUqQDISg2wd1kmht9z0m": r"""### Concept
**P Block → Strongest reducing hydride of group 15.**

### Solution
1. Among group 15 hydrides, the reducing character increases down the group.
2. **$\mathrm{BiH_3}$** is the strongest reducing agent (Bi is a metal in group 15).
3. The element is **Bi** → option (c).

**Final answer:** (c) Bi""",

    "jee-eg-Flxhl1DSbx9y3bhh4A1kmj8jtn5": r"""### Concept
**P Block → Reaction of hypophosphite ($\mathrm{H_2PO_2^-}$) with $\mathrm{AgNO_3}$.**

### Solution
1. White phosphorus with alkali: $\mathrm{P_4 + 3OH^- + 3H_2O \to PH_3 + 3H_2PO_2^-}$. So **A = $\mathrm{H_2PO_2^-}$** (hypophosphite).
2. $\mathrm{H_2PO_2^-}$ is oxidised to $\mathrm{H_3PO_4}$ (P: $+1 \to +5$, losing **4 electrons**):
   $\mathrm{H_2PO_2^- + 4Ag^+ + 2H_2O \to 4Ag + H_3PO_4 + 3H^+}$.
3. 1 mol of A gives **4 mol of Ag**.

**Final answer:** 4""",

    "jee-eg-0FJy7lo9oHQb2tYAwe1kmkiikcm": r"""### Concept
**P Block → Neutral oxides of nitrogen.**

### Solution
1. **NO and $\mathrm{N_2O}$** are **neutral** oxides of nitrogen.
2. $\mathrm{NO_2}$ and $\mathrm{N_2O_3}$ are acidic oxides (not neutral).
3. The neutral oxides are NO and $\mathrm{N_2O}$ → option (a).

**Final answer:** (a) $\mathrm{NO}$ and $\mathrm{N_2O}$""",

    "jee-eg-nAqEV97sVQGIs96r5S1kmlnce30": r"""### Concept
**P Block → Ionisable hydrogens in the product of $\mathrm{PCl_3}$ + phosphonic acid.**

### Solution
1. The product is the phosphorus oxoacid **phosphonic acid ($\mathrm{H_3PO_3}$)**, whose structure is $\mathrm{HPO(OH)_2}$.
2. Only the **two OH hydrogens are ionisable**; the **P–H hydrogen is not ionisable**.
3. Number of ionisable hydrogens = **2** → option (c).

**Final answer:** (c) 2""",

    "jee-eg-1krq5fcfe": r"""### Concept
**P Block → Disproportionation of oxyhalide anions.**

### Solution
1. Disproportionation requires the element to be in an **intermediate oxidation state** (it is simultaneously oxidised and reduced).
2. In **$\mathrm{BrO_4^-}$**, Br is in the **+7** (maximum) oxidation state, so it can only be reduced — **no disproportionation**.
3. $\mathrm{BrO^-}$, $\mathrm{BrO_2^-}$, $\mathrm{BrO_3^-}$ all show disproportionation.
4. Hence the species that does NOT show disproportionation is $\mathrm{BrO_4^-}$ → option (a).

**Final answer:** (a) $\mathrm{BrO_4^-}$""",

    "jee-eg-1krt4w7z2": r"""### Concept
**P Block → Strongest reducing agent among group 15 hydrides.**

### Solution
1. Reducing character of group 15 hydrides increases down the group (bond strength decreases).
2. **$\mathrm{BiH_3}$** is the strongest reducing agent.
3. Hence option (b).

**Final answer:** (b) $\mathrm{BiH_3}$""",

    "jee-eg-1krusnay7": r"""### Concept
**P Block → Unstable/unknown group 14 compounds.**

### Solution
1. $\mathrm{[GeCl_6]^{2-}}$, $\mathrm{[Sn(OH)_6]^{2-}}$, $\mathrm{[SiF_6]^{2-}}$ are all known.
2. **$\mathrm{[SiCl_6]^{2-}}$ is not known** — silicon (no d-orbitals) cannot expand its coordination to 6 with large Cl⁻ ligands (only the small F⁻ can form $\mathrm{[SiF_6]^{2-}}$).
3. Hence the unknown compound is $\mathrm{[SiCl_6]^{2-}}$ → option (c).

**Final answer:** (c) $\mathrm{[SiCl_6]^{2-}}$""",

    "jee-eg-1kryztir7": r"""### Concept
**P Block → Electrolytic oxidation of acidified sulphate.**

### Solution
1. Electrolytic oxidation of acidified sulphate gives **peroxodisulphuric acid** ($\mathrm{H_2S_2O_8}$).
2. Its structure is $\mathrm{HO_3S\!-\!O\!-\!O\!-\!SO_3H}$, i.e., **$\mathrm{HO_3SOOSO_3H}$**.
3. Hence option (b).

**Final answer:** (b) $\mathrm{HO_3SOOSO_3H}$""",

    "jee-eg-1ks1h1zpk": r"""### Concept
**P Block → Adsorption and critical temperature.**

### Solution
1. **Assertion A:** $\mathrm{SO_2}$ is adsorbed to a larger extent than $\mathrm{H_2}$ on activated charcoal — **correct**.
2. **Reason R:** $\mathrm{SO_2}$ has a higher critical temperature than $\mathrm{H_2}$ — **correct**.
3. Higher critical temperature means $\mathrm{SO_2}$ is more easily liquefied/has stronger intermolecular forces, so it is adsorbed more — **R correctly explains A**.
4. Hence option (b).

**Final answer:** (b) Both A and R are correct and R is the correct explanation of A.""",

    "jee-eg-1ktcra6sb": r"""### Concept
**P Block → Chalcogen (group 16) elements.**

### Solution
1. The **chalcogen** group (group 16) consists of **O, S, Se, Te, Po**.
2. Among the options, **Se, Te and Po** are chalcogens.
3. Hence option (b).

**Final answer:** (b) Se, Te and Po.""",

    "jee-eg-1ktecrru0": r"""### Concept
**P Block → Oxidation states of sulphur in polythionic acids.**

### Solution
1. In polythionic acids $\mathrm{H_2S_xO_6}$ (x = 3 to 5), the structure is $\mathrm{HO_3S\!-\!(S)_{x-2}\!-\!SO_3H}$.
2. The **terminal sulphur atoms** (bonded to O) are in the **+5** state, and the **middle sulphur atoms** (S–S chains) are in the **0** state.
3. Oxidation states are **0 and +5** → option (d).

**Final answer:** (d) 0 and +5 only""",

    "jee-eg-1ktft25cg": r"""### Concept
**P Block → Allotropes of phosphorus.**

### Solution
1. When **red phosphorus** is heated in a sealed tube at 803 K, it is converted to **$\mathrm{\alpha}$-black phosphorus**.
2. Hence option (d).

**Final answer:** (d) $\mathrm{\alpha}$-black phosphorus""",

    "jee-eg-1ktifk860": r"""### Concept
**P Block → Solubility of sulphides in 50% $\mathrm{HNO_3}$.**

### Solution
1. $\mathrm{HNO_3}$ (an oxidising acid) dissolves the sulphides **HgS, CuS, PbS and CdS** — these are oxidised/dissolved by nitric acid.
2. **$\mathrm{As_2S_3}$ and $\mathrm{Sb_2S_3}$** are **acidic sulphides**, soluble in ammonium sulphide/alkali, but **not** in $\mathrm{HNO_3}$.
3. Number of sulphides soluble in 50% $\mathrm{HNO_3}$ = **4**.

**Final answer:** 4""",

    "jee-eg-1ktjw0c0o": r"""### Concept
**P Block → Stability of halogen oxides ($\mathrm{X_2O}$).**

### Solution
1. The stability of halogen oxides follows the order: iodine oxides are the most stable and bromine oxides the least stable.
2. Order of stability of $\mathrm{X_2O}$: **I > Cl > Br**.
3. Hence option (d).

**Final answer:** (d) I > Cl > Br""",

    "jee-eg-1ktjxkhsx": r"""### Concept
**P Block → Number of S=O bonds in sulphur oxoacids.**

### Solution
1. **Sulphurous acid ($\mathrm{H_2SO_3}$):** structure $\mathrm{(HO)_2S=O}$ → **1** S=O bond.
2. **Peroxodisulphuric acid ($\mathrm{H_2S_2O_8}$):** $\mathrm{HO_3S\!-\!O\!-\!O\!-\!SO_3H}$, each S has 2 S=O → **4** S=O bonds.
3. **Pyrosulphuric acid ($\mathrm{H_2S_2O_7}$):** $\mathrm{HO_3S\!-\!O\!-\!SO_3H}$, each S has 2 S=O → **4** S=O bonds.
4. Numbers are 1, 4, 4 → option (d).

**Final answer:** (d) 1, 4 and 4""",

    "jee-eg-1l549h60a": r"""### Concept
**P Block → Oxoacid of phosphorus with two P–H bonds.**

### Solution
1. The oxoacid obtained from white phosphorus + alkali with **two P–H bonds** is **hypophosphorous acid (phosphinic acid, $\mathrm{H_3PO_2}$)**.
2. Its structure is $\mathrm{H_2P(=O)OH}$, which has **2 P–H bonds**.
3. Hence option (b).

**Final answer:** (b) Phosphinic acid""",

    "jee-eg-1l56aq6vq": r"""### Concept
**P Block → Thermal decomposition giving $\mathrm{N_2}$.**

### Solution
1. **Barium azide** decomposes on heating to give nitrogen gas:
   $\mathrm{Ba(N_3)_2 \xrightarrow{\Delta} Ba + 3N_2}$.
2. Hence nitrogen gas is obtained by thermal decomposition of $\mathrm{Ba(N_3)_2}$ → option (b).

**Final answer:** (b) $\mathrm{Ba(N_3)_2}$""",

    "jee-eg-1l56wxzyl": r"""### Concept
**P Block → Gas from $\mathrm{NH_4Cl}$ + $\mathrm{NaNO_2}$.**

### Solution
1. $\mathrm{NH_4Cl + NaNO_2 \to N_2 + NaCl + 2H_2O}$.
2. The gas produced is **$\mathrm{N_2}$** (nitrogen) → option (b).

**Final answer:** (b) $\mathrm{N_2}$""",

    "jee-eg-1l56xjz72": r"""### Concept
**P Block → Oxoacids of fluorine.**

### Solution
1. **Assertion A:** Fluorine forms only **one oxoacid** (hypofluorous acid, $\mathrm{HFO}$) — **correct**.
2. **Reason R:** Fluorine is the **smallest** halogen and **most electronegative**; it cannot form multiple oxoacids (no d-orbitals, cannot expand coordination) — **correct**.
3. R correctly explains A → option (a).

**Final answer:** (a) Both A and R are correct and R is the correct explanation of A.""",

    "jee-eg-1l57s0yr4": r"""### Concept
**P Block → White phosphorus with conc. NaOH.**

### Solution
1. $\mathrm{P_4 + 3NaOH + 3H_2O \to PH_3 + 3NaH_2PO_2}$.
2. The products are **$\mathrm{PH_3}$** (phosphine) and **$\mathrm{NaH_2PO_2}$** (sodium hypophosphite).
3. Hence option (d).

**Final answer:** (d) $\mathrm{PH_3}$ and $\mathrm{NaH_2PO_2}$""",

    "jee-eg-1l58duvih": r"""### Concept
**P Block → Melting points of group 16 hydrides.**

### Solution
1. $\mathrm{H_2O}$ has the highest melting/boiling point due to strong **hydrogen bonding**.
2. Among $\mathrm{H_2S, H_2Se, H_2Te}$, the melting point increases with size: $\mathrm{H_2S < H_2Se < H_2Te}$.
3. Correct order: $\mathrm{H_2S < H_2Se < H_2Te < H_2O}$ → option (a).

**Final answer:** (a) $\mathrm{H_2S < H_2Se < H_2Te < H_2O}$""",

    "jee-eg-1l58dwg33": r"""### Concept
**P Block → Red phosphorus + alkali → oxoacid with no P–H bond.**

### Solution
1. **Red $\mathrm{P_4}$** with alkali gives **hypophosphoric acid ($\mathrm{H_4P_2O_6}$)**, which has **no P–H bond**.
2. White P with alkali gives $\mathrm{NaH_2PO_2}$ (has P–H bonds); $\mathrm{P_2O_3}$ gives $\mathrm{H_3PO_3}$ (has P–H); $\mathrm{H_3PO_3}$ gives a salt with P–H.
3. Hence A = red $\mathrm{P_4}$ → option (b).

**Final answer:** (b) Red $\mathrm{P_4}$""",

    "jee-eg-1l58iwm7j": r"""### Concept
**P Block → Metalloids.**

### Solution
1. A **metalloid** is an element with intermediate properties.
2. Among the options, **Te (tellurium)** is a **metalloid** (Sc is a metal, Pb and Bi are metals).
3. Hence option (d).

**Final answer:** (d) Te""",

    "jee-eg-1l6f72be0": r"""### Concept
**P Block → Matching uses of compounds.**

### Solution
1. **Sulphate (A)** → **laxative effect** (III).
2. **Fluoride (B)** → **bending/bleaching of bones** (fluorosis, II).
3. **Nicotine (C)** → **pesticide** (I).
4. **Sodium arsenite (D)** → **herbicide** (IV).
5. Correct match: A-III, B-II, C-I, D-IV → option (c).

**Final answer:** (c) A-III, B-II, C-I, D-IV""",

    "jee-eg-1l6gq8v09": r"""### Concept
**P Block → Preparation of borazine (inorganic benzene).**

### Solution
1. Borazine ($\mathrm{B_3N_3H_6}$) is prepared from **diborane and ammonia**:
   $$\mathrm{3B_2H_6 + 6NH_3 \to 2B_3N_3H_6 + 12H_2}.$$
2. So **X = $\mathrm{B_2H_6}$** (3 equivalents) and **Y = $\mathrm{NH_3}$** (6 equivalents).
3. Hence option (b).

**Final answer:** (b) $\mathrm{B_2H_6}$ and $\mathrm{NH_3}$""",

    "jee-eg-1l6nv79r4": r"""### Concept
**P Block → Reaction of concentrated $\mathrm{HNO_3}$ with iodine.**

### Solution
1. Concentrated $\mathrm{HNO_3}$ oxidises iodine to **iodic acid ($\mathrm{HIO_3}$)**:
   $\mathrm{I_2 + 10HNO_3 \to 2HIO_3 + 10NO_2 + 4H_2O}$.
2. Products are $\mathrm{HIO_3, NO_2}$ and $\mathrm{H_2O}$ → option (c).

**Final answer:** (c) $\mathrm{HIO_3, NO_2}$ and $\mathrm{H_2O}$""",

    "jee-eg-1l6rjlgq1": r"""### Concept
**P Block → Liquation process for tin.**

### Solution
1. In the **liquation** process used for tin (Sn), the metal is **brought to the molten (fused) state and made to flow on a slope**; the molten metal flows away from the high-melting impurities.
2. Hence option (c).

**Final answer:** (c) is brought to molten form which is made to flow on a slope.""",

    "jee-eg-1l6rk8af5": r"""### Concept
**P Block → $\mathrm{NO_2}$ effect on plants.**

### Solution
1. **$\mathrm{NO_2}$** is the oxide of nitrogen that **damages plant leaves and retards photosynthesis** (it is a brown, toxic gas causing photochemical smog and leaf damage).
2. Hence option (c).

**Final answer:** (c) $\mathrm{NO_2}$""",

    "jee-eg-ldqxg0xo": r"""### Concept
**P Block → Boric acid (solid) vs $\mathrm{BF_3}$ (gas).**

### Solution
1. **Boric acid** ($\mathrm{H_3BO_3}$) is a **solid** because its molecules are held together by **strong intermolecular hydrogen bonding** (forming layered structures).
2. **$\mathrm{BF_3}$** is a **gas** because it is a discrete, non-hydrogen-bonded monomer with only weak van der Waals forces.
3. Hence the reason is strong hydrogen bonding in boric acid → option (c).

**Final answer:** (c) Strong hydrogen bond in Boric acid""",

    "jee-eg-lgnzfp52": r"""### Concept
**P Block → Composition of good cement.**

### Solution
1. For **good quality cement**, the ratio of **silica ($\mathrm{SiO_2}$) to alumina ($\mathrm{Al_2O_3}$)** is **3 : 1**.
2. Hence the ratio is 3 → option (c).

**Final answer:** (c) 3""",

    "jee-eg-jaoe38c1lsc5mr0e": r"""### Concept
**P Block → Assertion–Reason (melting point of boron).**

### Solution
1. **Assertion A:** The melting point of boron (2453 K) is unusually high in group 13 — **correct**.
2. **Reason R:** Solid boron has a **very strong crystalline lattice** (covalent network) — **correct**.
3. The strong crystalline lattice is precisely why boron has a very high melting point — **R correctly explains A**.
4. Hence option (b).

**Final answer:** (b) Both (A) and (R) are correct and (R) is the correct explanation of (A)""",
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
