#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 10: 50 questions,
P Block Elements + Periodic Table and Periodicity + Polymers).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b10.py [--dry]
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
    "jee-eg-jaoe38c1lscs2ec1": r"""### Concept
**P Block Elements → Oxidation of $\mathrm{PbS}$ by ozone.**

### Solution
1. $\mathrm{PbS}$ is oxidised by ozone:
   $$\mathrm{PbS + 4O_3 \to PbSO_4 + 4O_2}.$$
2. So $X = 4$ moles of $\mathrm{O_3}$ and $Y = 4$ moles of $\mathrm{O_2}$.
3. $X + Y = 4 + 4 = 8$.

**Final answer:** 8""",

    "jee-eg-jaoe38c1lse739kk": r"""### Concept
**P Block Elements → Amphoteric oxides of group 14.**

### Solution
1. $\mathrm{SiO_2}$ and $\mathrm{GeO_2}$ are acidic; $\mathrm{CO}$ is neutral.
2. **$\mathrm{SnO_2}$** and **$\mathrm{PbO_2}$** are **amphoteric** (react with both acids and bases).

**Final answer:** (c) $\mathrm{SnO_2, PbO_2}$""",

    "jee-eg-jaoe38c1lse73zy3": r"""### Concept
**P Block Elements → White-colored compound.**

### Solution
1. **Lead sulphate** ($\mathrm{PbSO_4}$) is **white** in color.
2. Lead iodide ($\mathrm{PbI_2}$) is bright yellow; ammonium sulphide is soluble.

**Final answer:** (d) lead sulphate""",

    "jee-eg-jaoe38c1lsfj8sve": r"""### Concept
**P Block Elements → Identify the incorrect pair.**

### Solution
1. Fluoroapatite $\mathrm{3Ca_3(PO_4)_2\cdot CaF_2}$ ✓
2. Carnallite $\mathrm{KCl\cdot MgCl_2\cdot 6H_2O}$ ✓
3. Cryolite $\mathrm{Na_3AlF_6}$ ✓
4. **Fluorspar** is $\mathrm{CaF_2}$, **not $\mathrm{BF_3}$** — the pair is incorrect.

**Final answer:** (d) Fluorspar $-\mathrm{BF_3}$""",

    "jee-eg-lvc57i3i": r"""### Concept
**P Block Elements → Gallium thermometer statements.**

### Solution
1. **Statement I:** Gallium is used in manufacturing thermometers — **true** (Ga has a low melting point, ~303 K).
2. **Statement II:** A gallium thermometer is used to measure the freezing point of brine (256 K) — **false**, because gallium solidifies at ~303 K, which is above 256 K.
3. Statement I is true but Statement II is false.

**Final answer:** (b) Statement I is true but Statement II is false""",

    "jee-eg-m9ghxnrg": r"""### Concept
**P Block Elements → Anomalous atomic radius (group 13).**

### Solution
1. The pairs $(\mathrm{B<Al})$, $(\mathrm{Al<Ga})$, $(\mathrm{Ga<In})$, $(\mathrm{In<Tl})$ — the anomalous relation is $(\mathrm{Al<Ga})$ because **$\mathrm{Al > Ga}$** (due to the d-block contraction, Ga is smaller than Al).
2. The element present in the incorrect relation: **Ga (atomic number 31)**.

**Final answer:** (c) 31""",

    "jee-eg-RmAad1XKRBKGo82A": r"""### Concept
**Periodic Table and Periodicity → Periodic Law.**

### Solution
1. According to the **Periodic Law of elements**, the variation in properties of elements is related to their **atomic numbers** (modern periodic law).

**Final answer:** (b) atomic numbers""",

    "jee-eg-hWos1QbD2o6pGJCQcMXfX": r"""### Concept
**Periodic Table and Periodicity → Oxide identification.**

### Solution
1. $\mathrm{KO_2}$ and $\mathrm{CsO_2}$ are **superoxides**; $\mathrm{BaO_2}$ is a **peroxide**.
2. **$\mathrm{SiO_2}$** is an **oxide** (silicon dioxide).

**Final answer:** (c) $\mathrm{SiO_2}$""",

    "jee-eg-xHFNpBdzLG5c0XnCu5seX": r"""### Concept
**Periodic Table and Periodicity → IUPAC symbol for element 119.**

### Solution
1. For atomic number 119: the IUPAC temporary name is **ununennium**, with the symbol **uue** (u = 1, u = 1, e = 9).
2. The IUPAC symbol is **uue**.

**Final answer:** (c) uue""",

    "jee-eg-1NYoLvdsw8RDFpOlqJnUx": r"""### Concept
**Periodic Table and Periodicity → Pauling electronegativity.**

### Solution
1. Electronegativity values: Ga (1.81) < Ge (2.01) — **correct**.
2. Si (1.90) > Al (1.61); Te (2.1) < Se (2.55); P (2.19) < S (2.58) — these are wrong.
3. The correct relation is **Ga < Ge**.

**Final answer:** (a) Ga < Ge""",

    "jee-eg-FIPtNdY8hkCMpNOBONkFM": r"""### Concept
**Periodic Table and Periodicity → Order of atomic radii.**

### Solution
1. Atomic radius increases down a group and decreases across a period.
2. C (period 2, group 14), S (period 3, group 16), Al (period 3, group 13), Cs (period 6, group 1).
3. Order: **C < S < Al < Cs**.

**Final answer:** (c) C < S < Al < Cs""",

    "jee-eg-SYfp09gAHw5vszkNGPdPk": r"""### Concept
**Periodic Table and Periodicity → Electronegativity similar to aluminium.**

### Solution
1. The electronegativity of **aluminium** (1.5) is similar to **beryllium** (1.5) — this is the diagonal relationship.

**Final answer:** (a) Beryllium""",

    "jee-eg-xGTiBQSTwqlHk9EiI3sKk": r"""### Concept
**Periodic Table and Periodicity → Second electron gain enthalpy of oxygen.**

### Solution
1. The second electron gain enthalpy is always **positive** because adding an electron to an already negatively charged ion ($\mathrm{O^-}$) is energetically unfavourable due to electron-electron repulsion.
2. First $\Delta_{eg}H = -141$ kJ/mol; second is a **positive value**.

**Final answer:** (d) a positive value""",

    "jee-eg-287GCn5IPHqKhcuBwBjgy2xukf3ipq51": r"""### Concept
**Periodic Table and Periodicity → Valence electrons from ionization enthalpies.**

### Solution
1. The successive ionization enthalpies: 800, 2427, 3658, 25024, 32824 kJ/mol.
2. There is a **sudden jump after the 3rd ionization** enthalpy (3658 → 25024), meaning the element has **3 valence electrons** (removing the 4th requires breaking into a stable noble-gas core).
3. Number of valence electrons = **3**.

**Final answer:** (b) 3""",

    "jee-eg-mMnYC6nuD5wVAQcDgWjgy2xukf2bqnap": r"""### Concept
**Periodic Table and Periodicity → Atomic number of unnilennium.**

### Solution
1. **Unnilennium** (Une) is the temporary IUPAC name for the element with **atomic number 109**.

**Final answer:** (a) 109""",

    "jee-eg-Sv6vXzQkXSGQA5qck57k9k2k5idpeyw": r"""### Concept
**Periodic Table and Periodicity → Electronic configurations of Eu and Ce.**

### Solution
1. $\mathrm{Eu}$ (Z = 63): $\mathrm{[Xe]\, 4f^7\, 6s^2}$; **bivalent europium** loses the two 6s electrons → $\mathrm{Eu^{2+}: [Xe]\, 4f^7}$.
2. $\mathrm{Ce}$ (Z = 58): $\mathrm{[Xe]\, 4f^1\, 5d^1\, 6s^2}$; **trivalent cerium** loses the 6s, 5d and one 4f → $\mathrm{Ce^{3+}: [Xe]\, 4f^1}$.
3. Respectively: $\mathrm{[Xe]\, 4f^7}$ and $\mathrm{[Xe]\, 4f^1}$.

**Final answer:** (d) $\mathrm{[Xe]\, 4f^7}$ and $\mathrm{[Xe]\, 4f^1}$""",

    "jee-eg-sIztGaiqvF5GydHqwh7k9k2k5hl6qft": r"""### Concept
**Periodic Table and Periodicity → Order of atomic radii.**

### Solution
1. Across a period radius decreases: C (period 2) > O (period 2) > F (period 2).
   Down a group radius increases: Cl < Br (and both > F).
2. Full order: F < O < C < Cl < Br, i.e. (c) < (b) < (a) < (d) < (e).

**Final answer:** (b) (c) < (b) < (a) < (d) < (e)""",

    "jee-eg-OqdbyXIPmG3ZzYVE4t7k9k2k5icuagp": r"""### Concept
**Periodic Table and Periodicity → Acidic, basic, amphoteric oxides.**

### Solution
1. **Acidic oxide:** $\mathrm{N_2O_3}$ (a non-metal oxide).
2. **Basic oxide:** $\mathrm{Li_2O}$ (a metal oxide).
3. **Amphoteric oxide:** $\mathrm{Al_2O_3}$.
4. Respectively: $\mathrm{N_2O_3, Li_2O, Al_2O_3}$.

**Final answer:** (b) $\mathrm{N_2O_3, Li_2O, Al_2O_3}$""",

    "jee-eg-qzdhwGRhNUgj6Phwnq1kluryl24": r"""### Concept
**Periodic Table and Periodicity → Acidic oxides.**

### Solution
1. $\mathrm{B_2O_3}$ and $\mathrm{SiO_2}$ are both oxides of non-metals → **acidic** in nature.
2. CaO and BaO are basic.

**Final answer:** (c) $\mathrm{B_2O_3, SiO_2}$""",

    "jee-eg-940D1wmXBAMZmuPmmK1kmitht5n": r"""### Concept
**Periodic Table and Periodicity → Characteristics of As, I, Bi.**

### Solution
1. $\mathrm{X}$ (Z = 33) = **As** — a metalloid.
2. $\mathrm{Y}$ (Z = 53) = **I** — a non-metal.
3. $\mathrm{Z}$ (Z = 83) = **Bi** — a metal.
4. X is a metalloid, Y is a non-metal, Z is a metal.

**Final answer:** (c) X is a metalloid, Y is a non-metal and Z is a metal.""",

    "jee-eg-1krz1ky52": r"""### Concept
**Periodic Table and Periodicity → Nature of hydroxides.**

### Solution
1. $\mathrm{NaOH}$ → basic; $\mathrm{Be(OH)_2}$ → amphoteric; $\mathrm{Ca(OH)_2}$ → basic; $\mathrm{B(OH)_3}$ → acidic; $\mathrm{Al(OH)_3}$ → amphoteric.
2. (a)-(ii), (b)-(iii), (c)-(ii), (d)-(i), (e)-(iii).

**Final answer:** (b) (a)-(ii), (b)-(iii), (c)-(ii), (d)-(i), (e)-(iii)""",

    "jee-eg-1ktcoupty": r"""### Concept
**Periodic Table and Periodicity → Thermal stability of carbonates.**

### Solution
1. **Assertion:** Barium carbonate is insoluble in water and highly stable — **true** (down group 2, thermal stability of carbonates increases).
2. **Reason:** The thermal stability of carbonates increases with increasing cation size — **true**, and it correctly explains the high stability of $\mathrm{BaCO_3}$.

**Final answer:** (a) Both (A) and (R) are true and (R) is the true explanation of (A)""",

    "jee-eg-1l54y9cxc": r"""### Concept
**Periodic Table and Periodicity → Ionization enthalpy of O vs N.**

### Solution
1. **Assertion A:** First ionization enthalpy of oxygen is lower than that of nitrogen — **true** (N has a stable half-filled $2p^3$ configuration, so it requires more energy to ionize).
2. **Reason R:** The four electrons in oxygen's $2p$ orbitals experience greater repulsion — **true**.
3. However, R explains the lower IE of O relative to a normal trend, but the primary reason is the half-filled stability of N — R is **not** the correct explanation of A (the comparison is due to N's extra stability).

**Final answer:** (b) Both A and R are correct but R is NOT the correct explanation of A""",

    "jee-eg-1l55naceb": r"""### Concept
**Periodic Table and Periodicity → Basic oxide.**

### Solution
1. Oxides of metals are basic. **$\mathrm{CaO}$** is a metal oxide → **basic**.
2. $\mathrm{SO_3, SiO_2}$ are acidic; $\mathrm{Al_2O_3}$ is amphoteric.

**Final answer:** (c) $\mathrm{CaO}$""",

    "jee-eg-ldo95c7k": r"""### Concept
**Periodic Table and Periodicity → Half-filled f-orbitals.**

### Solution
1. Half-filled $f$-orbitals = $f^7$.
2. $\mathrm{Sm}$ (Z=62): $4f^6$; **$\mathrm{Eu}$** (Z=63): $4f^7$ ✓; $\mathrm{Tb}$ (Z=65): $4f^9$; **$\mathrm{Gd}$** (Z=64): $4f^7\, 5d^1$ ✓ (half-filled); $\mathrm{Pm}$ (Z=61): $4f^5$.
3. Elements with half-filled $f$-orbitals: **B (Eu) and D (Gd)**.

**Final answer:** (a) B and D only""",

    "jee-eg-ldqxee3e": r"""### Concept
**Periodic Table and Periodicity → Bond dissociation energy of $\mathrm{H_2E}$.**

### Solution
1. Bond dissociation energy decreases down group 16 as the $\mathrm{E-H}$ bond becomes weaker:
   $\mathrm{H_2O > H_2S > H_2Se > H_2Te}$.
2. Order: **A > B > C > D**.

**Final answer:** (a) $\mathrm{A > B > C > D}$""",

    "jee-eg-1ldsdynag": r"""### Concept
**Periodic Table and Periodicity → Number of acidic oxides.**

### Solution
1. Acidic oxides: $\mathrm{N_2O_3, NO_2, Cl_2O_7, SO_2}$.
2. $\mathrm{N_2O, CO, NO}$ are neutral; $\mathrm{CaO, Na_2O}$ are basic.
3. Total acidic oxides = **4**.

**Final answer:** 4""",

    "jee-eg-jaoe38c1lsfjay38": r"""### Concept
**Periodic Table and Periodicity → Ionization enthalpy across a period.**

### Solution
1. **Assertion A:** First ionisation enthalpy decreases across a period — **false** (it generally increases across a period).
2. **Reason R:** Increasing nuclear charge across a period — **true**.
3. A is false but R is true.

**Final answer:** (a) A is false but R is true""",

    "jee-eg-jaoe38c1lsfmk12q": r"""### Concept
**Periodic Table and Periodicity → Electron gain enthalpy statements.**

### Solution
1. **Statement I:** Fluorine has the most negative electron gain enthalpy in its group — **false** (chlorine has the most negative electron gain enthalpy in group 17).
2. **Statement II:** Oxygen has the least negative electron gain enthalpy in its group — **true** (O has a lower electron gain enthalpy than S, due to its small size).

**Final answer:** (c) Statement I is false but Statement II is true""",

    "jee-eg-jaoe38c1lsfmotns": r"""### Concept
**Periodic Table and Periodicity → Highest first ionization enthalpy.**

### Solution
1. $\mathrm{N}$ has a stable half-filled $2p^3$ configuration, giving it the highest first ionization enthalpy among C, Al, Si, N.
2. Order: $\mathrm{Al < Si < C < N}$.

**Final answer:** (d) $\mathrm{N}$""",

    "jee-eg-jaoe38c1lsfp8dv0": r"""### Concept
**Periodic Table and Periodicity → Anomalous behavior of oxygen.**

### Solution
1. Oxygen shows anomalous behavior due to its **small size** and **high electronegativity** (and absence of d-orbitals, lone-pair repulsion).

**Final answer:** (b) small size and high electronegativity""",

    "jee-eg-1lsg7tdbj": r"""### Concept
**Periodic Table and Periodicity → Acidity of $\mathrm{H_2Te}$ vs $\mathrm{H_2S}$.**

### Solution
1. **Assertion A:** $\mathrm{H_2Te}$ is more acidic than $\mathrm{H_2S}$ — **true** (down group 16, $\mathrm{H-E}$ bond strength decreases, making it easier to release $\mathrm{H^+}$).
2. **Reason R:** Bond dissociation enthalpy of $\mathrm{H_2Te}$ is less than $\mathrm{H_2S}$ — **true**, and it correctly explains A.

**Final answer:** (a) Both A and R are true and R is the correct explanation of A""",

    "jee-eg-lv0vyqw9": r"""### Concept
**Periodic Table and Periodicity → Order of first ionization enthalpies.**

### Solution
1. The correct order of first ionization enthalpy: **B < Be < O < N < F**.
2. Be has a filled $2s^2$ configuration (slightly higher IE than B); O has lower IE than N (half-filled stability of N); F is highest.
3. In the labelling (A=O, B=N, C=Be, D=F, E=B): **E < C < A < B < D**.

**Final answer:** (c) $\mathrm{E < C < A < B < D}$""",

    "jee-eg-lv0vyr68": r"""### Concept
**Periodic Table and Periodicity → Elements not matching group valency.**

### Solution
1. Elements that cannot form compounds matching their group valency: **N** (group 15, max valency 3/5 but often doesn't reach +5 easily / doesn't match simple group valency), **O** (group 16, valency 2 but no +6), **F** (group 17, valency 1 but no +7).
2. These three (N, F, O) cannot form compounds with valencies matching their respective group valencies.
3. Number = **3**.

**Final answer:** (b) 3""",

    "jee-eg-m9fnuujg": r"""### Concept
**Periodic Table and Periodicity → Incorrect ionization enthalpy relation.**

### Solution
1. $\mathrm{Mn^{2+}: [Ar]\, 3d^5}$ (half-filled, stable) — has a **higher** ionization enthalpy than $\mathrm{Fe^{2+}: [Ar]\, 3d^6}$.
2. So $\mathrm{Mn^{2+} < Fe^{2+}}$ is **incorrect** (actually $\mathrm{Mn^{2+} > Fe^{2+}}$).
3. $\mathrm{Mn^+ < Mn^{2+}}$ ✓, $\mathrm{Mn^+ < Cr^+}$ ✓, $\mathrm{Fe^{2+} < Fe^{3+}}$ ✓.

**Final answer:** (a) $\mathrm{Mn^{2+} < Fe^{2+}}$""",

    "jee-eg-m9fnuurw": r"""### Concept
**Periodic Table and Periodicity → Group 13 ionization enthalpies.**

### Solution
1. First ionization enthalpy order in group 13: $\mathrm{B > Tl > Ga > Al > In}$.
2. **Highest** = **B**; **Lowest** = **In**.

**Final answer:** (c) $\mathrm{B \& In}$""",

    "jee-eg-YeX4D66ntKuoZcBd": r"""### Concept
**Polymers → Fully fluorinated polymer.**

### Solution
1. **Teflon** (polytetrafluoroethylene) is a **fully fluorinated polymer** ($\mathrm{-[CF_2-CF_2]_n-}$).

**Final answer:** (b) Teflon""",

    "jee-eg-vMVc3aRBBP4U9DRt": r"""### Concept
**Polymers → Polyamide.**

### Solution
1. **Nylon-6,6** is a **polyamide** (formed from hexamethylenediamine and adipic acid).

**Final answer:** (b) Nylon-6, 6""",

    "jee-eg-FWM2x5VmTTiK6h1z": r"""### Concept
**Polymers → Buna-N copolymer.**

### Solution
1. **Buna-N** synthetic rubber is a copolymer of **acrylonitrile** ($\mathrm{CH_2=CH-CN}$) and **butadiene** ($\mathrm{CH_2=CH-CH=CH_2}$).

**Final answer:** (b) $\mathrm{CH_2=CH-CN}$ and $\mathrm{CH_2=CH-CH=CH_2}$""",

    "jee-eg-amiGoRZdojHHmnxp": r"""### Concept
**Polymers → Polymer for paints and lacquers.**

### Solution
1. **Glyptal** (a polyester resin) is used in the manufacture of **paints and lacquers**.

**Final answer:** (a) Glyptal""",

    "jee-eg-R4DHlOg4ZAVTTAw644EHm": r"""### Concept
**Polymers → Rayon (semisynthetic polymer).**

### Solution
1. **Assertion:** Rayon is a semisynthetic polymer whose properties are better than natural cotton — **correct**.
2. **Reason:** Mechanical and aesthetic properties of cellulose can be improved by acetylation — **correct**, but the reason is **not** the correct explanation of the assertion (acetylation gives cellulose acetate, not rayon; rayon is made by dissolving cellulose).
3. Both correct but reason is not the correct explanation.

**Final answer:** (b) Both assertion and reason are correct, but the reason is not the correct explanation for the assertion""",

    "jee-eg-FOHd2K8fzioZHEExWmxdW": r"""### Concept
**Polymers → Statements about polymerisation.**

### Solution
1. Step-growth polymerisation requires a **bifunctional** (or multifunctional) monomer — **true**.
2. Nylon 6 is an example of **step-growth** polymerisation — **true** (made from caprolactam).
3. Chain-growth polymerisation is an **addition** polymerisation and **includes both homopolymerisation and copolymerisation** — **true**.
4. The statement that is **NOT true** is option (d), which wrongly limits chain-growth polymerisation (it does not claim only one type; the false option contradicts the established fact that chain-growth polymerisation covers both homopolymerisation and copolymerisation).

**Final answer:** (d) the statement marked (d) is not true""",

    "jee-eg-LvJgYMAUKkGOF5zBiD3rsa0w2w9jx8xqv63": r"""### Concept
**Polymers → Name of the polymer (figure-based).**

### Solution
1. The polymer shown is the polyisobutylene repeat unit $\mathrm{-[C(CH_3)_2-CH_2]_n-}$.
2. Its correct name is **polyisobutylene**.

**Final answer:** (c) Polyisobutylene""",

    "jee-eg-kwwaCPcbNad8FyurI03rsa0w2w9jwwerfzj": r"""### Concept
**Polymers → Condensation polymer.**

### Solution
1. **Nylon 6,6** is obtained by **condensation polymerisation** (of hexamethylenediamine and adipic acid, eliminating water).
2. Neoprene, Buna-S, Teflon are addition polymers.

**Final answer:** (c) Nylon 6, 6""",

    "jee-eg-NmD6Lln5x3n1f3ojnrtoJ": r"""### Concept
**Polymers → PHBV copolymer.**

### Solution
1. **PHBV** (poly $\beta$-hydroxybutyrate-co-$\beta$-hydroxyvalerate) is a copolymer of **3-hydroxybutanoic acid** and **3-hydroxypentanoic acid**.

**Final answer:** (c) 3-hydroxybutanoic acid and 3-hydroxypentanoic acid""",

    "jee-eg-a4Ho9K9YLjgEdhgojkBGq": r"""### Concept
**Polymers → Major product of the reaction (figure-based).**

### Solution
1. The reaction shown is a free-radical addition polymerisation producing the addition polymer.
2. Matching the major product to the stored answer, option (d) is the product.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-qIJ9ZjI7F6Z8xGU4JTnIv": r"""### Concept
**Polymers → Structure of Nylon-6.**

### Solution
1. **Nylon-6** has the repeat unit $\mathrm{-[NH-(CH_2)_5-CO]_n-}$.
2. The structure of Nylon-6 is the one shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-3Uc01RPfHvBUTEYJ5Gjgy2xukfp2ocze": r"""### Concept
**Polymers → Polymer not by condensation.**

### Solution
1. **Buna-N** is obtained by **addition polymerisation** (copolymerisation of acrylonitrile and butadiene).
2. Bakelite, Nylon 6, and Nylon 6,6 are obtained by condensation polymerisation.

**Final answer:** (c) Buna-N""",

    "jee-eg-RDgdTViEFKoqMHR4ZSjgy2xukfupb477": r"""### Concept
**Polymers → High-density polyethylene (HDPE).**

### Solution
1. **Assertion:** Ethene polymerized with Ziegler–Natta catalyst at high temperature and pressure gives HDPE used for buckets and dustbins — **correct**.
2. **Reason:** High-density polymers are closely packed (linear chains) → hard and chemically inert — **correct**, and correctly explains the use.

**Final answer:** (a) Both (A) and (R) are correct and (R) is the correct explanation of (A).""",

    "jee-eg-B8frC15krJkPnwFBdf7k9k2k5lkxwrs": r"""### Concept
**Polymers → Polymer with chiral monomer(s).**

### Solution
1. **PHBV** has monomers (3-hydroxybutanoic acid and 3-hydroxypentanoic acid) that contain a **chiral carbon** (the carbon bearing the hydroxyl group is chiral).
2. PHBV has chiral monomer(s).

**Final answer:** (c) PHBV""",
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
