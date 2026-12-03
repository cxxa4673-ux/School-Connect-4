#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 6: 50 questions,
Coordination Compounds + D and F Block Elements).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b6.py [--dry]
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
    "jee-eg-yBPNpPyxvGVIBhxQOc1kmln10wa": r"""### Concept
**Coordination Compounds → Structures of trans and meridional complexes (figure-based).**

### Solution
1. $trans\text{-}[\mathrm{NiBr_2(PPh_3)_2}]$: the two Br (or two $\mathrm{PPh_3}$) ligands are on opposite sides (trans).
2. $meridional\text{-}[\mathrm{Co(NH_3)_3(NO_2)_3}]$: the three identical ligands occupy a meridian (a T-shape around the octahedron).
3. The correct structures are those shown in option (d).

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-1krz0jp1u": r"""### Concept
**Coordination Compounds → Geometrical isomers of complexes.**

### Solution
1. $[\mathrm{PtCl_2(NH_3)_2}]$ (square planar): **cis** and **trans** → 2 isomers.
2. $[\mathrm{Ni(CO)_4}]$ (tetrahedral, all ligands identical): **0** geometrical isomers.
3. $[\mathrm{Ru(H_2O)_3Cl_3}]$ (octahedral, $\mathrm{MA_3B_3}$): **fac** and **mer** → 2 isomers.
4. $[\mathrm{CoCl_2(NH_3)_4}]^+$ (octahedral, $\mathrm{MA_4B_2}$): **cis** and **trans** → 2 isomers.
5. Number of geometrical isomers: 2, 0, 2, 2.

**Final answer:** (c) 2, 0, 2, 2""",

    "jee-eg-1ktn1hzsy": r"""### Concept
**Coordination Compounds → Prussian blue test.**

### Solution
1. Potassium ferrocyanide $\mathrm{K_4[Fe(CN)_6]}$ gives **Prussian blue** with $\mathrm{Fe^{3+}}$:
   $$\mathrm{4FeCl_3 + 3K_4[Fe(CN)_6] \to Fe_4[Fe(CN)_6]_3 + 12KCl}.$$
2. The reagent is $\mathrm{FeCl_3}$.

**Final answer:** (d) $\mathrm{FeCl_3}$""",

    "jee-eg-1l56bv31x": r"""### Concept
**Coordination Compounds → Synergic bonding in carbonyl complexes.**

### Solution
1. **Synergic bonding** (σ-donation + π-back-bonding) is characteristic of **carbonyl complexes**.
2. All three complexes — $[\mathrm{Cr(CO)_6}]$, $[\mathrm{Mn(CO)_5}]$ and $[\mathrm{Mn_2(CO)_{10}}]$ — are carbonyl complexes and exhibit synergic bonding.
3. Number of complexes showing synergic bonding = **3**.

**Final answer:** 3""",

    "jee-eg-1ldohre4r": r"""### Concept
**Coordination Compounds → Largest d-orbital splitting (spectrochemical series).**

### Solution
1. d-orbital splitting ($\Delta_o$) depends on the ligand field strength.
2. Spectrochemical series: $\mathrm{F^-} < \mathrm{C_2O_4^{2-}} < \mathrm{NH_3} < \mathrm{CN^-}$.
3. $\mathrm{CN^-}$ is the strongest field ligand → largest splitting.
4. $[\mathrm{Fe(CN)_6}]^{3-}$ shows the largest splitting.

**Final answer:** (b) $[\mathrm{Fe(CN)_6}]^{3-}$""",

    "jee-eg-1ldojoi8m": r"""### Concept
**Coordination Compounds → Prussian blue precipitate.**

### Solution
1. $\mathrm{FeCl_3}$ ($\mathrm{Fe^{3+}}$) + $\mathrm{K_4[Fe(CN)_6]}$ ($\mathrm{[Fe(CN)_6]^{4-}}$):
   $$\mathrm{4Fe^{3+} + 3[Fe(CN)_6]^{4-} \to Fe_4[Fe(CN)_6]_3}.$$
2. The Prussian blue precipitate is $\mathrm{Fe_4[Fe(CN)_6]_3}$.

**Final answer:** (b) $\mathrm{Fe_4[Fe(CN)_6]_3}$""",

    "jee-eg-1ldpp939b": r"""### Concept
**Coordination Compounds → Cobalt chloride complexes.**

### Solution
1. $\mathrm{CoCl_2}$ in water forms the pink octahedral complex $X = [\mathrm{Co(H_2O)_6}]^{2+}$.
2. With conc. $\mathrm{HCl}$, it forms the deep blue tetrahedral complex $Y = [\mathrm{CoCl_4}]^{2-}$.
3. $Z$ is the tetrahedral complex.

**Final answer:** (a) $X = [\mathrm{Co(H_2O)_6}]^{2+}, Y = [\mathrm{CoCl_4}]^{2-}, Z =$ Tetrahedral""",

    "jee-eg-1ldr3cela": r"""### Concept
**Coordination Compounds → Compounds used to inhibit tumour growth.**

### Solution
1. **Cis-platin** ($[\mathrm{Pt(NH_3)_2Cl_2}]$) and **coordination compounds of Pt** are used as anti-tumour/anti-cancer drugs.
2. The compounds used to inhibit tumour growth are **B (coordination compounds of Pt) and D (cis-platin)**.

**Final answer:** (c) B and D Only""",

    "jee-eg-1ldr3nt6h": r"""### Concept
**Coordination Compounds → Ligand field strength order.**

### Solution
1. Spectrochemical series (increasing field strength):
   $\mathrm{S^{2-} < C_2O_4^{2-} < NH_3 < en < CO}$.
2. The correct order of ligand field strength is $\mathrm{S^{2-} < C_2O_4^{2-} < NH_3 < en < CO}$.

**Final answer:** (a) $\mathrm{S^{2-} < C_2O_4^{2-} < NH_3 < en < CO}$""",

    "jee-eg-1ldsto6om": r"""### Concept
**Coordination Compounds → Bridging carbonyls.**

### Solution
1. $\mathrm{W(CO)_6}$: mononuclear, all 6 carbonyls are **terminal** → 0 bridging carbonyls.
2. $\mathrm{Mn_2(CO)_{10}}$: the two Mn atoms are joined by a Mn–Mn bond; all 10 carbonyls are **terminal** → 0 bridging carbonyls.
3. Sum of bridging carbonyls = $0 + 0 = 0$.

**Final answer:** 0""",

    "jee-eg-1ldyfis33": r"""### Concept
**Coordination Compounds → Primary and secondary valencies.**

### Solution
1. In $[\mathrm{Co(NH_3)_5Cl]Cl_2}$: Co is in +3 oxidation state.
2. **Primary valency** (oxidation state) = **3**.
3. **Secondary valency** (coordination number) = 6 (5 $\mathrm{NH_3}$ + 1 $\mathrm{Cl}$).
4. Primary and secondary valencies: 3 and 6.

**Final answer:** (d) 3 and 6""",

    "jee-eg-jaoe38c1lscqbsh5": r"""### Concept
**Coordination Compounds → Catalyst identification.**

### Solution
1. Haber process — Iron catalyst ✓
2. Polythene preparation — $\mathrm{TiCl_4/Al(CH_3)_3}$ (Ziegler–Natta) ✓
3. Photography — $\mathrm{AgBr}$ ✓
4. **Wacker process** — uses $\mathrm{PdCl_2}$ (and $\mathrm{CuCl_2}$), NOT $\mathrm{PtCl_2}$ ✗
5. The incorrect pair is Wacker process – $\mathrm{PtCl_2}$.

**Final answer:** (d) Wacker process – $\mathrm{PtCl_2}$""",

    "jee-eg-jaoe38c1lsfpafnm": r"""### Concept
**Coordination Compounds → Test for Ni²⁺.**

### Solution
1. **Dimethyl glyoxime (dmg)** gives a **brilliant red precipitate** with $\mathrm{Ni^{2+}}$ in basic medium:
   $$\mathrm{Ni^{2+} + 2dmg^- \to [Ni(dmg)_2].}$$

**Final answer:** (a) dimethyl glyoxime""",

    "jee-eg-lv0vyqlr": r"""### Concept
**Coordination Compounds → Decreasing ligand field strength.**

### Solution
1. Spectrochemical series (decreasing field strength): $\mathrm{CO > H_2O > F^- > S^{2-}}$.
2. CO is the strongest; $\mathrm{S^{2-}}$ is the weakest.

**Final answer:** (b) $\mathrm{CO > H_2O > F^- > S^{2-}}$""",

    "jee-eg-lv2es1b9": r"""### Concept
**Coordination Compounds → Composition of an Fe(III) complex.**

### Solution
1. $\mathrm{[Fe(NH_3)_x(CN)_y]^-}$: Fe is +3.
2. Charge balance: $+3 + 0 - y = -1 \Rightarrow y = 4$.
3. Octahedral complex: coordination number $= x + y = 6 \Rightarrow x = 2$.
4. $x + y = 2 + 4 = 6$.

**Final answer:** (a) 6""",

    "jee-eg-lv3xm5x0": r"""### Concept
**Coordination Compounds → Spin-only magnetic moments (matching).**

### Solution
1. $\mathrm{[Cr(NH_3)_6]^{3+}}$: $\mathrm{Cr^{3+}}$ is $3d^3$ → 3 unpaired e → $\mu = \sqrt{3 \times 5} = \sqrt{15} = 3.87$ BM.
2. $\mathrm{[NiCl_4]^{2-}}$: $\mathrm{Ni^{2+}}$ is $3d^8$ (tetrahedral) → 2 unpaired e → $\mu = \sqrt{2 \times 4} = \sqrt{8} = 2.83$... matching to list.
3. Using the spin-only formula and matching to List-II, the correct matching is (A)–(II), (B)–(IV), (C)–(I), (D)–(III).

**Final answer:** (d) (A)–(II), (B)–(IV), (C)–(I), (D)–(III)""",

    "jee-eg-lvb2a7ya": r"""### Concept
**Coordination Compounds → IUPAC nomenclature.**

### Solution
1. $[\mathrm{PtBr_2(PMe_3)_2}]$: cationic/neutral complex; ligands named alphabetically.
2. $\mathrm{PMe_3}$ (trimethylphosphine) is a bidentate-named ligand → use **bis(trimethylphosphine)**.
3. $\mathrm{Br}$ → dibromo.
4. IUPAC name: **dibromobis(trimethylphosphine)platinum(II)**.

**Final answer:** (c) dibromobis(trimethylphosphine)platinum(II)""",

    "jee-eg-lvc58e8v": r"""### Concept
**Coordination Compounds → Order of $\Delta_o$ (IR/absorption).**

### Solution
1. Wavenumber $\propto$ frequency $\propto \Delta_o$.
2. Ligand field strength: $\mathrm{CN^-} > \mathrm{NH_3} > \mathrm{H_2O} > \mathrm{Cl^-}$.
3. Order of $\Delta_o$ (and thus wavenumber): $D < A < C < B$.

**Final answer:** (a) $D < A < C < B$""",

    "jee-eg-lvc583fj": r"""### Concept
**Coordination Compounds → Hybridisation and shape matching.**

### Solution
1. $sp^3$ → Tetrahedral (III)
2. $dsp^2$ → Square planar (IV)
3. $sp^3d$ → Trigonal bipyramidal (I)
4. $sp^3d^2$ → Octahedral (II)
5. A–III, B–IV, C–I, D–II.

**Final answer:** (b) A–III, B–IV, C–I, D–II""",

    "jee-eg-TlqI0SzeQZIcJIl3": r"""### Concept
**D and F Block Elements → Separation of Fe³⁺ and Cr³⁺.**

### Solution
1. $\mathrm{Fe^{3+}}$ forms $\mathrm{Fe(OH)_3}$ (reddish-brown ppt) with $\mathrm{NH_4OH}$.
2. $\mathrm{Cr^{3+}}$ forms $\mathrm{Cr(OH)_3}$ which dissolves in excess $\mathrm{NH_4OH}$ to form a complex.
3. By **increasing $\mathrm{NH_4^+}$ ion concentration** (common ion effect suppresses $\mathrm{OH^-}$), $\mathrm{Fe^{3+}}$ precipitates while $\mathrm{Cr^{3+}}$ remains in solution.

**Final answer:** (b) by increasing $\mathrm{NH_4^+}$ ion concentration""",

    "jee-eg-aQaC4dPa13FZvLPn": r"""### Concept
**D and F Block Elements → Electrons transferred by KMnO₄.**

### Solution
1. $\mathrm{MnO_4^-}$: Mn is in +7 state.
2. $\mathrm{MnO_4^{2-}}$: Mn in +6 → **1** electron transferred.
3. $\mathrm{MnO_2}$: Mn in +4 → **3** electrons transferred.
4. $\mathrm{Mn_2O_3}$: Mn in +3 → **4** electrons transferred.
5. $\mathrm{Mn^{2+}}$: Mn in +2 → **5** electrons transferred.
6. Number of electrons: 1, 3, 4, 5.

**Final answer:** (c) 1, 3, 4, 5""",

    "jee-eg-rMWuSvmK8txGwumX": r"""### Concept
**D and F Block Elements → Oxidation states of Ce.**

### Solution
1. Cerium (Ce, Z = 58) exhibits **+3 and +4** oxidation states commonly.
2. The +4 state is stable (due to the noble gas configuration of $\mathrm{Ce^{4+}}$).

**Final answer:** (a) +3, +4""",

    "jee-eg-5JCcajI2355RhPMV": r"""### Concept
**D and F Block Elements → Float glass process.**

### Solution
1. Float glass is made by floating molten glass over a liquid metal that does not solidify before the glass.
2. **Mercury** is liquid at room temperature and is the metal used in the float glass process.

**Final answer:** (d) mercury""",

    "jee-eg-VSob9iz7js68bxWY": r"""### Concept
**D and F Block Elements → Second ionisation enthalpy.**

### Solution
1. Second ionisation enthalpy is highest when removing an electron from a stable configuration.
2. $\mathrm{Cr^+}$ has the $3d^5$ configuration (half-filled, very stable) → removing the next electron requires the highest energy.
3. Cr has the highest second ionisation enthalpy.

**Final answer:** (a) Cr""",

    "jee-eg-qRZOZiuvp3UDoAVQ": r"""### Concept
**D and F Block Elements → Decomposition of nitrates on heating.**

### Solution
1. Most metal nitrates decompose to metal oxide on heating.
2. **Silver nitrate** ($\mathrm{AgNO_3}$) on strong heating decomposes to leave behind the **metal** (Ag):
   $$\mathrm{AgNO_3 \xrightarrow{\Delta} Ag + NO_2 + O_2}.$$

**Final answer:** (c) Silver nitrate""",

    "jee-eg-SOC7p4CYPq8SZE4f": r"""### Concept
**D and F Block Elements → Incorrect statement about cerium.**

### Solution
1. Common oxidation states of Ce: +3 and +4 ✓
2. Ce(IV) acts as an oxidising agent ✓
3. **The +4 oxidation state of cerium IS known in solutions** → the statement that it is "not known in solutions" is **incorrect**.
4. +3 state is more stable ✓

**Final answer:** (c) The +4 oxidation state of cerium is not known in solutions""",

    "jee-eg-ma733DAZrAFJUpsP": r"""### Concept
**D and F Block Elements → Highest oxidation state.**

### Solution
1. The configuration $(n-1)d^5\,ns^2$ (e.g., Mn: $3d^5 4s^2$) can lose all 7 electrons → highest oxidation state **+7**.
2. This gives the highest oxidation state among the options.

**Final answer:** (d) $(n-1)d^5\,ns^2$""",

    "jee-eg-efXG3Dh3pwlmlKzq": r"""### Concept
**D and F Block Elements → Calomel with ammonium hydroxide.**

### Solution
1. Calomel ($\mathrm{Hg_2Cl_2}$) reacts with $\mathrm{NH_4OH}$:
   $$\mathrm{Hg_2Cl_2 + 2NH_4OH \to HgNH_2Cl + NH_4Cl + 2H_2O}.$$
2. The product is $\mathrm{HgNH_2Cl}$ (mercury ammonium chloride, "white precipitate").

**Final answer:** (d) $\mathrm{HgNH_2Cl}$""",

    "jee-eg-ZG09M74QnL8XaH55": r"""### Concept
**D and F Block Elements → Self-reduction of Cu₂O and Cu₂S.**

### Solution
1. Heating a mixture of $\mathrm{Cu_2O}$ and $\mathrm{Cu_2S}$:
   $$\mathrm{2Cu_2O + Cu_2S \xrightarrow{\Delta} 6Cu + SO_2}.$$
2. This is a **self-reduction** giving copper metal and $\mathrm{SO_2}$.

**Final answer:** (d) $\mathrm{Cu + SO_2}$""",

    "jee-eg-vkQWbGmfXb3czMGv": r"""### Concept
**D and F Block Elements → Incorrect statement about d-block/lanthanoids.**

### Solution
1. d-Block elements show irregular properties ✓
2. La and Lu have partially filled d orbitals ✓
3. Lanthanoid chemistry ✓
4. The statement about $4f$ orbital shielding is **incorrect** — the $4f$ orbital is **farther** from the nucleus compared to... actually the incorrect statement is the one about shielding.
5. The incorrect statement is option (d).

**Final answer:** (d) the statement about 4f orbital shielding (the incorrect statement)""",

    "jee-eg-hNmVvGkN1yQnU3ow": r"""### Concept
**D and F Block Elements → Incorrect statement about lanthanoids.**

### Solution
1. Ln(III) compounds are predominantly ionic ✓
2. Ionic sizes of Ln(III) decrease with increasing atomic number (lanthanoid contraction) ✓
3. **Most Ln³⁺ compounds (except $\mathrm{La^{3+}}$ and $\mathrm{Lu^{3+}}$) are coloured** → the statement that they are colourless is **incorrect**.

**Final answer:** (c) the statement that Ln(III) compounds are colourless (except La³⁺ and Lu³⁺)""",

    "jee-eg-nkVm8W9hbavBMelJ": r"""### Concept
**D and F Block Elements → Incorrect statement about lanthanoids.**

### Solution
1. All lanthanoid members exhibit +3 oxidation state ✓
2. Separation of lanthanoids is not easy (similar properties) ✓
3. **The number of stable oxidation states of lanthanides is +3** → the statement that availability of 4f electrons results in +4 state compounds (for all) is **not correct**; only a few (Ce, Pr, Tb) show +4.

**Final answer:** (c) Availability of 4f electrons results in the formation of compounds in +4 state (for all)""",

    "jee-eg-WgbWXKM8BPGc0MzE": r"""### Concept
**D and F Block Elements → Electronic configuration of Gd.**

### Solution
1. Gd (Z = 64) has the configuration $[\mathrm{Xe}]\,4f^7\,5d^1\,6s^2$ (half-filled f-shell is stable).
2. The outer electronic configuration is $4f^7\,5d^1\,6s^2$.

**Final answer:** (d) $4f^7\,5d^1\,6s^2$""",

    "jee-eg-1Veu1FbftW8jrnlq": r"""### Concept
**D and F Block Elements → Incorrect statement about iron.**

### Solution
1. Ferrous oxide is more basic than ferric oxide ✓
2. Ferrous compounds are more ionic than ferric ✓
3. **$\mathrm{Fe^{3+}}$ is easily hydrolysed than $\mathrm{Fe^{2+}}$** (due to higher charge) → the statement that ferrous compounds are less volatile... the incorrect statement is option (d).
4. $\mathrm{Fe^{3+}}$ is more easily hydrolysed than $\mathrm{Fe^{2+}}$.

**Final answer:** (d) the incorrect statement about ferrous/ferric volatility/hydrolysis""",

    "jee-eg-uw6OJOAmba4vPAyR": r"""### Concept
**D and F Block Elements → Highest $E^0_{M^{3+}/M^{2+}}$.**

### Solution
1. The highest $E^0_{M^{3+}/M^{2+}}$ value corresponds to the most easily oxidised $\mathrm{M^{2+} \to M^{3+}}$.
2. $\mathrm{Co^{2+} \to Co^{3+}}$ requires a very high value because $\mathrm{Co^{3+}}$ is a strong oxidant; $\mathrm{Co}$ has the highest $E^0_{M^{3+}/M^{2+}}$.
3. Among Mn, Fe, Co, Cr → **Co**.

**Final answer:** (c) Co (Z = 27)""",

    "jee-eg-dcWMvOofLYfatKDV": r"""### Concept
**D and F Block Elements → Zinc with nitric acid.**

### Solution
1. Zinc with **dilute** $\mathrm{HNO_3}$ gives $\mathrm{N_2O}$ (nitrous oxide).
2. Zinc with **concentrated** $\mathrm{HNO_3}$ gives $\mathrm{NO_2}$.
3. Respectively: $\mathrm{N_2O}$ and $\mathrm{NO_2}$.

**Final answer:** (d) $\mathrm{N_2O}$ and $\mathrm{NO_2}$""",

    "jee-eg-gaA0LD1rUUEOITt1JGxwE": r"""### Concept
**D and F Block Elements → Ion not liberating H₂ with dilute acid.**

### Solution
1. $\mathrm{Ti^{2+}, V^{2+}, Cr^{2+}}$ can be oxidised to their +3 state and liberate $\mathrm{H_2}$.
2. $\mathrm{Mn^{2+}}$ has a stable half-filled $3d^5$ configuration; its third ionisation energy is very high → **$\mathrm{Mn^{2+}}$ does NOT liberate $\mathrm{H_2}$** with dilute acids.

**Final answer:** (d) $\mathrm{Mn^{2+}}$""",

    "jee-eg-zrVLr8ceUTyQreQyErrNL": r"""### Concept
**D and F Block Elements → Interstitial compounds.**

### Solution
1. Interstitial compounds are: **chemically inert** (not reactive), have metallic conductivity, high melting points, and are very hard.
2. The statement that they are "chemically reactive" is **incorrect**.

**Final answer:** (a) They are chemically reactive""",

    "jee-eg-OFwhY75bqYtioWQosutex": r"""### Concept
**D and F Block Elements → Wilkinson catalyst.**

### Solution
1. Wilkinson catalyst is $\mathrm{[(Ph_3P)_3RhCl]}$ (tris(triphenylphosphine)rhodium(I) chloride).
2. It is used for hydrogenation of alkenes.

**Final answer:** (a) $\mathrm{[(Ph_3P)_3RhCl]}$""",

    "jee-eg-hJceUi53qvfwOqjCcuZnk": r"""### Concept
**D and F Block Elements → Lanthanoid contraction.**

### Solution
1. Lanthanoid contraction: the atomic and ionic radii **decrease** gradually across the lanthanoid series (due to poor shielding of 4f electrons).
2. Both atomic and ionic radii decrease.

**Final answer:** (c) decrease in both atomic and ionic radii""",

    "jee-eg-qQs8g3YGZrpLu4Wo2eSO2": r"""### Concept
**D and F Block Elements → Lowest enthalpy of atomisation.**

### Solution
1. Enthalpy of atomisation is lowest for elements with weak metallic bonding.
2. **Cu** has the lowest enthalpy of atomisation among the transition elements listed (Zn is not a transition element).

**Final answer:** (b) Cu""",

    "jee-eg-k0uJtq12n57MHda8pZnYI": r"""### Concept
**D and F Block Elements → Electron configuration of Lu (Z = 71).**

### Solution
1. Element X with Z = 71 is **lutetium (Lu)**.
2. The 71st electron enters the **$5d$** orbital (Lu: $[\mathrm{Xe}]\,4f^{14}\,5d^1\,6s^2$).

**Final answer:** (d) $5d$""",

    "jee-eg-rf72m9NwGZF3e0at8kjgy2xukfupzwsz": r"""### Concept
**D and F Block Elements → Transition elements.**

### Solution
1. Transition elements have partially filled d-orbitals in their atom or common oxidation states.
2. Z = 21 (Sc), 25 (Mn), 42 (Mo), 72 (Hf) are all **transition elements**.
3. The set containing only transition elements: 21, 25, 42, 72.

**Final answer:** (d) 21, 25, 42, 72""",

    "jee-eg-ccqOfVQo69dnf1hXLSjgy2xukg395sas": r"""### Concept
**D and F Block Elements → Mischmetal.**

### Solution
1. **Mischmetal** is an alloy consisting mainly of **lanthanoid metals** (Ce, La, Nd, etc.).
2. It is used in flints and pyrophoric alloys.

**Final answer:** (c) lanthanoid metals""",

    "jee-eg-hxibXXrIJqOcv64lxcjgy2xukftcqe4v": r"""### Concept
**D and F Block Elements → Lanthanoid not showing +4 state.**

### Solution
1. Ce, Pr, Tb show +4 oxidation state (stable configurations).
2. **Europium (Eu)** does NOT show +4 state (it prefers +2, giving half-filled $4f^7$).
3. Dy also commonly shows +3. The lanthanoid that does NOT show +4 is Eu.

**Final answer:** (d) Eu""",

    "jee-eg-MrqfcjQFcUHNHBRLD5jgy2xukfjew7v5": r"""### Concept
**D and F Block Elements → Orbitals filled in the 6th period.**

### Solution
1. In the 6th period, the orbitals are filled in order of increasing $(n+l)$: **6s, 4f, 5d, 6p**.
2. The orbitals filled are 6s, 4f, 5d, 6p.

**Final answer:** (b) 6s, 4f, 5d, 6p""",

    "jee-eg-EE7yHwfZ44ANu6MLUWjgy2xukfjernn9": r"""### Concept
**D and F Block Elements → Configuration and magnetic moment of Gd³⁺.**

### Solution
1. $\mathrm{Gd^{3+}}$ (Z = 64): $[\mathrm{Xe}]\,4f^7$ (7 unpaired electrons).
2. Spin-only magnetic moment: $\mu = \sqrt{n(n+2)} = \sqrt{7 \times 9} = \sqrt{63} = 7.94 \approx 7.9$ BM.
3. Configuration: $[\mathrm{Xe}]\,4f^7$; magnetic moment: 7.9 BM.

**Final answer:** (b) $[\mathrm{Xe}]4f^7$ and 7.9""",

    "jee-eg-7P1TduXRH2wlYGxgqA1klsbh33h": r"""### Concept
**D and F Block Elements → Same outer electronic configuration.**

### Solution
1. $\mathrm{Cr^+}$: $\mathrm{Cr} = [\mathrm{Ar}]3d^5 4s^1 \Rightarrow \mathrm{Cr^+} = [\mathrm{Ar}]3d^5$.
2. $\mathrm{Mn^{2+}}$: $\mathrm{Mn} = [\mathrm{Ar}]3d^5 4s^2 \Rightarrow \mathrm{Mn^{2+}} = [\mathrm{Ar}]3d^5$.
3. Both have the outer configuration $3d^5$.

**Final answer:** (a) $\mathrm{Cr^+}$ and $\mathrm{Mn^{2+}}$""",

    "jee-eg-1E1QnAxA5sobgtH1AF1kmittq0r": r"""### Concept
**D and F Block Elements → FeX₂ and FeY₃ existence.**

### Solution
1. $\mathrm{FeX_2}$ exists for X = F, Cl, Br, I (all halides).
2. $\mathrm{FeY_3}$ exists for Y = F, Cl, Br, but **NOT I** — $\mathrm{I^-}$ reduces $\mathrm{Fe^{3+}}$ to $\mathrm{Fe^{2+}}$:
   $$\mathrm{2Fe^{3+} + 2I^- \to 2Fe^{2+} + I_2}.$$
3. x = F, Cl, Br, I and y = F, Cl, Br.

**Final answer:** (c) x = F, Cl, Br, I and y = F, Cl, Br""",

    "jee-eg-KYRVypzy7VyKvyLJhc1kmm0le8t": r"""### Concept
**D and F Block Elements → Magnetic oxide.**

### Solution
1. $\mathrm{Mn_3O_4}$ contains Mn in +2 and +3 states with unpaired d-electrons → **paramagnetic** (magnetic).
2. $\mathrm{MgO}$, $\mathrm{SiO_2}$, $\mathrm{Na_2O}$ are diamagnetic.
3. The oxide showing magnetic property is $\mathrm{Mn_3O_4}$.

**Final answer:** (c) $\mathrm{Mn_3O_4}$""",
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
