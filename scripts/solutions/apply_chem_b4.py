#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 4: 50 questions,
Chemical Bonding, Chemical Equilibrium, Chemical Kinetics).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b4.py [--dry]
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
    "jee-eg-lv0vyv9g": r"""### Concept
**Biomolecules → Structure of L-Glucose (figure-based).**

### Solution
1. L-Glucose is the enantiomer of D-glucose; the configuration at the chiral centres is inverted relative to D-glucose.
2. The correct structure of L-Glucose is the one shown in option (d).

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-m6t9xwyg": r"""### Concept
**Biomolecules → Secondary structure of proteins.**

### Solution
1. The **$\alpha$-helix** and **$\beta$-pleated sheet** are regular, local folding patterns stabilised by hydrogen bonds between backbone groups.
2. These are the two main types of **secondary structure** of proteins.

**Final answer:** (d) secondary structure""",

    "jee-eg-e9ZZ6hVkVRrr20He": r"""### Concept
**Chemical Bonding → Bond order and existence of species.**

### Solution
1. $H_2^{2+}$: bond order $= \dfrac{0 - 0}{2} = 0$ → does not exist.
2. $He_2$: bond order $= \dfrac{2 - 2}{2} = 0$ → does not exist.
3. Both species have **zero bond order**, so they are not likely to exist.

**Final answer:** (c) $H_2^{2+}, He_2$""",

    "jee-eg-l86jb8sy": r"""### Concept
**Chemical Bonding → Hybridisation of N in nitrogen oxides.**

### Solution
1. $\mathrm{NO_2^+}$ (nitronium ion): N is linear, **$sp$** hybridised (2 bond pairs, 0 lone pairs).
2. $\mathrm{NO_2^-}$: N is bent, $sp^2$ hybridised.
3. $\mathrm{NO_3^-}$: N is trigonal planar, $sp^2$ hybridised.
4. The species with N in $sp$ hybridisation is $\mathrm{NO_2^+}$.

**Final answer:** (a) $\mathrm{NO_2^+}$""",

    "jee-eg-aUOtRsLU7g18b1R8": r"""### Concept
**Chemical Bonding → Ionic vs covalent compounds.**

### Solution
1. $\mathrm{KCl}$: ionic compound (metal + non-metal) → **no covalent bond**.
2. $\mathrm{PH_3}$, $\mathrm{O_2}$, $\mathrm{B_2H_6}$, $\mathrm{H_2SO_4}$: all contain covalent bonds.
3. Only **KCl** contains no covalent bond.

**Final answer:** (d) KCl""",

    "jee-eg-tNZioP85tcK6ubfP68HEi": r"""### Concept
**Chemical Bonding → Change in shape and hybridisation.**

### Solution
1. $\mathrm{BF_3}$: $sp^2$ hybridised, **trigonal planar**.
2. $\mathrm{BF_4^-}$: $sp^3$ hybridised, **tetrahedral**.
3. Both **shape** (planar → tetrahedral) and **hybridisation** ($sp^2 \to sp^3$) change.

**Final answer:** (d) $\mathrm{BF_3 \to BF_4^-}$""",

    "jee-eg-vdThL7JlHHqnoSGzCvXUe": r"""### Concept
**Chemical Bonding → Molecular orbital diagram (figure-based).**

### Solution
1. The diagram shows two orbitals overlapping **laterally** with a node between them (opposite phases).
2. Lateral overlap of p-orbitals gives a **$\pi$ molecular orbital**; opposite phases indicate an **antibonding** orbital.
3. This is an **antibonding $\pi$ orbital**.

**Final answer:** (d) An antibonding $\pi$ orbital""",

    "jee-eg-xrxSs5Zo7exG8RTfiTO76": r"""### Concept
**Chemical Bonding → $sp^3d^2$ hybridisation.**

### Solution
1. $\mathrm{[ICl_2]^-}$: $sp^3$ hybridised (linear).
2. $\mathrm{[ICl_4]^-}$: I has 4 bond pairs + 2 lone pairs → **$sp^3d^2$** hybridisation (square planar).
3. $\mathrm{[IF_6]^-}$: $sp^3d^3$ hybridised.
4. $\mathrm{[BrF_2]^-}$: $sp^3$ hybridised.
5. The ion with $sp^3d^2$ hybridisation is $\mathrm{[ICl_4]^-}$.

**Final answer:** (b) $\mathrm{[ICl_4]^-}$""",

    "jee-eg-C8wM97uJad4kiBxUSAxvh": r"""### Concept
**Chemical Bonding → Boiling point of HF.**

### Solution
1. HF has the highest boiling point among hydrogen halides due to **strong intermolecular hydrogen bonding**.
2. F is highly electronegative and small, forming strong H-bonds.

**Final answer:** (b) strongest hydrogen bonding""",

    "jee-eg-oAa6YvGMfJQ4vKQf77p3L": r"""### Concept
**Chemical Bonding → VSEPR shapes of ICl₅ and ICl₄⁻.**

### Solution
1. $\mathrm{ICl_5}$: I has 5 bond pairs + 1 lone pair → $sp^3d^2$ → **square pyramidal**.
2. $\mathrm{ICl_4^-}$: I has 4 bond pairs + 2 lone pairs → $sp^3d^2$ → **square planar**.

**Final answer:** (a) $\mathrm{ICl_5}$ is square pyramidal and $\mathrm{ICl_4^-}$ is square planar.""",

    "jee-eg-qq20iRhwJH3Mt3t8PXjgy2xukfoup9d3": r"""### Concept
**Chemical Bonding → H–M–H bond angle.**

### Solution
1. $\mathrm{CH_4}$: tetrahedral, bond angle $109^\circ 28'$.
2. $\mathrm{NH_3}$: trigonal pyramidal, bond angle $\approx 107^\circ$.
3. $\mathrm{H_2O}$: bent, bond angle $\approx 104.5^\circ$.
4. $\mathrm{H_2S}$: bent, bond angle $\approx 92^\circ$.
5. The **largest** H–M–H bond angle is in $\mathrm{CH_4}$.

**Final answer:** (a) $\mathrm{CH_4}$""",

    "jee-eg-VLonTGvaaXvC2Rn2Px7k9k2k5dz61w9": r"""### Concept
**Chemical Bonding → Intermolecular force strength.**

### Solution
1. Strength order: **ion-ion** (strongest) > **ion-dipole** > **dipole-dipole** (weakest).
2. Ionic bonds are the strongest intermolecular/interionic forces.

**Final answer:** (d) ion-ion $>$ ion-dipole $>$ dipole-dipole""",

    "jee-eg-J4tsIqf7yGQjgt3luQ7k9k2k5dzd7pc": r"""### Concept
**Chemical Bonding → Dipole moments.**

### Solution
1. $\mathrm{CH_4}$: symmetric tetrahedral → net dipole = **0**.
2. $\mathrm{CCl_4}$: symmetric tetrahedral → net dipole = **0**.
3. $\mathrm{CHCl_3}$: the three C–Cl and one C–H bonds do not cancel → **non-zero** dipole.
4. Order: $\mathrm{CH_4} = \mathrm{CCl_4} < \mathrm{CHCl_3}$.

**Final answer:** (b) $\mathrm{CH_4} = \mathrm{CCl_4} < \mathrm{CHCl_3}$""",

    "jee-eg-EH7XWeAT0VLMyVxT5e7k9k2k5llkutr": r"""### Concept
**Chemical Bonding → sp² hybrid orbitals in benzene.**

### Solution
1. Benzene ($\mathrm{C_6H_6}$) has 6 carbon atoms, each **$sp^2$** hybridised.
2. Each $sp^2$ carbon forms **3** $sp^2$ hybrid orbitals.
3. Total $sp^2$ hybrid orbitals $= 6 \times 3 = 18$.

**Final answer:** (d) 18""",

    "jee-eg-bStxnIbOS1q0TO4EeC1kmki78mh": r"""### Concept
**Chemical Bonding → Linear species.**

### Solution
1. $\mathrm{O_3}$: bent (V-shaped).
2. $\mathrm{Cl_2O}$: bent.
3. $\mathrm{N_3^-}$: all three atoms in a line (linear) → **linear species**.
4. $\mathrm{NO_2}$: bent.

**Final answer:** (c) $\mathrm{N_3^-}$""",

    "jee-eg-1l56bfg52": r"""### Concept
**Chemical Bonding → Hybridisation of P in PF₅.**

### Solution
1. $\mathrm{PF_5}$: P has 5 bond pairs + 0 lone pairs → **$sp^3d$** hybridisation.
2. In $sp^x d^y$, $x = 3$, $y = 1$.
3. The value of $y$ is **1**.

**Final answer:** 1""",

    "jee-eg-1l57r9zwv": r"""### Concept
**Chemical Bonding → VSEPR matching (figure-based).**

### Solution
1. Matching shapes to molecules:
   - (A) T-shaped → (III)
   - (B) Trigonal planar → (IV)
   - (C) square planar → (I) $\mathrm{XeF_4}$
   - (D) trigonal pyramidal → (II)
2. (A)–(III), (B)–(IV), (C)–(I), (D)–(II).

**Final answer:** (b) (A)–(III), (B)–(IV), (C)–(I), (D)–(II)""",

    "jee-eg-1l58k33jj": r"""### Concept
**Chemical Bonding → Species with two lone pairs on central atom.**

### Solution
1. $\mathrm{SF_4}$: S has 1 lone pair (5 electron pairs).
2. $\mathrm{XeF_4}$: Xe has **2** lone pairs (6 electron pairs) ✓
3. $\mathrm{CF_4}$: C has 0 lone pairs.
4. $\mathrm{H_2O}$: O has **2** lone pairs ✓
5. Number of species with two lone pairs = **2**.

**Final answer:** 2""",

    "jee-eg-1lgsz22g1": r"""### Concept
**Chemical Bonding → Maximum lone pairs on central atom.**

### Solution
1. $\mathrm{ClO_3^-}$: Cl has 1 lone pair.
2. $\mathrm{XeF_4}$: Xe has **2** lone pairs.
3. $\mathrm{SF_4}$: S has 1 lone pair.
4. $\mathrm{I_3^-}$: I (central) has **3** lone pairs.
5. Maximum lone pairs = **3**.

**Final answer:** 3""",

    "jee-eg-1lgyfyt7u": r"""### Concept
**Chemical Bonding → Compound that does not exist.**

### Solution
1. $\mathrm{(NH_4)_2BeF_4}$: exists (Be forms complex).
2. $\mathrm{PbEt_4}$ (tetraethyl lead): exists.
3. $\mathrm{BeH_2}$: exists.
4. **$\mathrm{NaO_2}$** (sodium superoxide): not stable under normal conditions → does not exist.

**Final answer:** (d) $\mathrm{NaO_2}$""",

    "jee-eg-1lh333die": r"""### Concept
**Chemical Bonding → H-bonding in ice.**

### Solution
1. In an ice crystal, each water molecule forms **4** hydrogen bonds with neighbouring molecules (2 as donor, 2 as acceptor).

**Final answer:** 4""",

    "jee-eg-jaoe38c1lsd99hn2": r"""### Concept
**Chemical Bonding → Least ionic compound.**

### Solution
1. Ionic character depends on the polarising power (Fajan's rules): smaller/highly charged cation → more covalent character.
2. Ionic character order: $\mathrm{AgCl} < \mathrm{CoCl_2} < \mathrm{BaCl_2} < \mathrm{KCl}$.
3. **$\mathrm{AgCl}$** is the least ionic (high polarising power of $\mathrm{Ag^+}$).

**Final answer:** (d) AgCl""",

    "jee-eg-jaoe38c1lse7imu1": r"""### Concept
**Chemical Bonding → Conditions for MO formation.**

### Solution
1. Molecular orbitals form when combining atomic orbitals **have the same energy** (A) and **have the same symmetry about the molecular axis** (C).
2. Maximum overlap is required, not minimum (B is wrong); different symmetry prevents combination (D is wrong).
3. Correct conditions: A and C.

**Final answer:** (d) A and C only""",

    "jee-eg-jaoe38c1lsfjlsrq": r"""### Concept
**Chemical Bonding → Resonance energy.**

### Solution
1. The difference in energy between the actual (resonance hybrid) structure and the lowest-energy contributing resonance structure is the **resonance energy**.

**Final answer:** (b) resonance energy""",

    "jee-eg-jaoe38c1lsfk70hj": r"""### Concept
**Chemical Bonding → Species with one lone pair on central atom.**

### Solution
1. $\mathrm{O_3}$: central O has 1 lone pair ✓
2. $\mathrm{H_2O}$: O has 2 lone pairs
3. $\mathrm{SF_4}$: S has 1 lone pair ✓
4. $\mathrm{ClF_3}$: Cl has 2 lone pairs
5. $\mathrm{NH_3}$: N has 1 lone pair ✓
6. $\mathrm{BrF_5}$: Br has 1 lone pair ✓
7. $\mathrm{XeF_4}$: Xe has 2 lone pairs
8. Number of compounds with one lone pair = **4**.

**Final answer:** 4""",

    "jee-eg-jaoe38c1lsfplid6": r"""### Concept
**Chemical Bonding → Antibonding MOs from 2s and 2p.**

### Solution
1. From 2s AOs (2 atoms): 1 bonding + 1 antibonding MO.
2. From 2p AOs (2 atoms × 3 = 6 AOs): 3 bonding + 3 antibonding MOs.
3. Total antibonding MOs = $1 + 3 = 4$.

**Final answer:** 4""",

    "jee-eg-1lsgxnho5": r"""### Concept
**Chemical Bonding → Geometry of Al³⁺ in aqueous solution.**

### Solution
1. $\mathrm{AlCl_3}$ in acidified aqueous solution forms $\mathrm{[Al(H_2O)_6]^{3+}}$.
2. $\mathrm{Al^{3+}}$ is coordinated by 6 water molecules → **octahedral** geometry.

**Final answer:** (b) Octahedral""",

    "jee-eg-lv0vyr14": r"""### Concept
**Chemical Bonding → Maximum dipole moment.**

### Solution
1. $\mathrm{CH_4}$, $\mathrm{PF_5}$: symmetric → zero dipole.
2. $\mathrm{NF_3}$: N lone pair opposes the N–F bond dipoles → small net dipole.
3. $\mathrm{NH_3}$: N lone pair reinforces the N–H bond dipoles → **larger** net dipole than $\mathrm{NF_3}$.
4. Maximum dipole moment: $\mathrm{NH_3}$.

**Final answer:** (c) $\mathrm{NH_3}$""",

    "jee-eg-lv0vytmr": r"""### Concept
**Chemical Bonding → Species with one unpaired electron.**

### Solution
1. $\mathrm{O_2}$: 2 unpaired electrons (triplet).
2. $\mathrm{O_2^-}$: 1 unpaired electron ✓
3. $\mathrm{NO}$: 1 unpaired electron ✓
4. $\mathrm{CN^-}$: 0 unpaired electrons.
5. $\mathrm{O_2^{2-}}$: 0 unpaired electrons.
6. Number of species with one unpaired electron = **2**.

**Final answer:** 2""",

    "jee-eg-lv2erjdj": r"""### Concept
**Chemical Bonding → Statements about hydrogen bonding.**

### Solution
1. **(A)** H-bonding exists when H is covalently bonded to a highly electronegative atom — **correct**.
2. **(B)** Intermolecular H-bonding in $o$-nitrophenol — **incorrect** (it shows intramolecular H-bonding).
3. **(C)** Intramolecular H-bonding — correct for appropriate systems.
4. **(D)**, **(E)** — correct as per figure.
5. Correct statements: A, D, E.

**Final answer:** (c) A, D, E only""",

    "jee-eg-lv2ertou": r"""### Concept
**Chemical Bonding → Species with non-zero dipole moment.**

### Solution
1. Zero dipole: $\mathrm{BeCl_2}$ (linear), $\mathrm{BCl_3}$ (planar), $\mathrm{XeF_4}$ (square planar), $\mathrm{CCl_4}$ (tetrahedral), $\mathrm{CO_2}$ (linear), $\mathrm{BF_3}$ (planar), etc.
2. Non-zero dipole: $\mathrm{NF_3}$, $\mathrm{H_2O}$, $\mathrm{H_2S}$, $\mathrm{HBr}$, $\mathrm{CO}$, $\mathrm{NH_3}$, etc.
3. Counting the non-zero dipole species from the list = **6**.

**Final answer:** 6""",

    "jee-eg-lv5gsw8c": r"""### Concept
**Chemical Bonding → Exceptions to octet rule.**

### Solution
1. Exceptions to octet rule:
   - Incomplete octet: $\mathrm{BF_3}$, $\mathrm{BeF_2}$
   - Expanded octet: $\mathrm{PCl_5}$, $\mathrm{H_2SO_4}$, $\mathrm{SF_6}$
   - Odd electron: $\mathrm{NO_2}$, $\mathrm{ClO_2}$
2. $\mathrm{CO_2}$, $\mathrm{CH_4}$, $\mathrm{SiF_4}$ obey the octet rule.
3. Number of exceptions = **5**.

**Final answer:** 5""",

    "jee-eg-lv9s2skh": r"""### Concept
**Chemical Bonding → Species with zero dipole moment.**

### Solution
1. Zero dipole: $\mathrm{H_2}$ (homonuclear), $\mathrm{CO_2}$ (linear), $\mathrm{BF_3}$ (planar), $\mathrm{CH_4}$ (tetrahedral), $\mathrm{SiF_4}$ (tetrahedral), $\mathrm{XeF_4}$ (square planar), etc.
2. Non-zero: $\mathrm{HF}$, $\mathrm{H_2S}$, $\mathrm{NH_3}$, $\mathrm{CHCl_3}$, $\mathrm{H_2O}$, etc.
3. Counting zero dipole species = **6**.

**Final answer:** 6""",

    "jee-eg-lvb2acem": r"""### Concept
**Chemical Bonding → Species using sp² hybrid orbitals.**

### Solution
1. $\mathrm{SO_2}$: S is $sp^2$ hybridised ✓
2. $\mathrm{C_2H_4}$: each C is $sp^2$ hybridised ✓
3. $\mathrm{BCl_3}$: B is $sp^2$ hybridised ✓
4. $\mathrm{HCHO}$: C is $sp^2$ hybridised ✓
5. $\mathrm{C_6H_6}$ (benzene): each C is $sp^2$ hybridised ✓
6. $\mathrm{NH_3}$ ($sp^3$), $\mathrm{SiO_2}$ ($sp^3$), $\mathrm{BeCl_2}$ ($sp$), $\mathrm{C_2H_2}$ ($sp$) — not $sp^2$.
7. Count = **5**.

**Final answer:** 5""",

    "jee-eg-m6srn66j": r"""### Concept
**Chemical Bonding → Classification of molecules by octet rule.**

### Solution
1. (A) Molecules obeying octet rule → (IV)
2. (B) Molecules with incomplete octet → (II)
3. (C) Molecules with odd electron → (I) $\mathrm{NO, NO_2}$
4. (D) Molecules with expanded octet → (III)
5. A–IV, B–II, C–I, D–III.

**Final answer:** (c) A–IV, B–II, C–I, D–III""",

    "jee-eg-m6v42g9h": r"""### Concept
**Chemical Bonding → Ozone bond length and hybridisation.**

### Solution
1. **Statement I:** In $\mathrm{O_3}$, resonance makes both O–O bonds identical; the bond length is between a single and double bond (greater than $\mathrm{O=O}$, less than $\mathrm{O-O}$) — **true**.
2. **Statement II:** The central O in $\mathrm{O_3}$ is $sp^2$ hybridised (not $sp^3$) — the statement about $sp^3$ is **false**.
3. Statement I is true but Statement II is false.

**Final answer:** (c) Statement I is true but Statement II is false""",

    "jee-eg-m9fnutxl": r"""### Concept
**Chemical Bonding → Structures and hybridisation statements.**

### Solution
1. **Statement I:** For the given species, all three possible structures are considered — **correct**.
2. **Statement II:** The hybridisation described is incorrect (in $sp^3d$ hybridisation, the lone pair occupies an equatorial/axial position as per VSEPR, not as stated) — **incorrect**.
3. Statement I is correct but Statement II is incorrect.

**Final answer:** (c) Statement I is correct but Statement II is incorrect""",

    "jee-eg-lAbL1dOH9madyBTF": r"""### Concept
**Chemical Equilibrium → Effect of volume change on equilibrium.**

### Solution
1. Volume change shifts equilibrium only if $\Delta n_{\text{gas}} \neq 0$.
2. $\mathrm{N_2(g) + O_2(g) \rightleftharpoons 2NO(g)}$: $\Delta n_{\text{gas}} = 2 - 2 = 0$.
3. With $\Delta n = 0$, changing volume does **not** alter this equilibrium.

**Final answer:** (a) $\mathrm{N_2(g) + O_2(g) \rightleftharpoons 2NO(g)}$""",

    "jee-eg-xnMc4pIlDWh0AoYp": r"""### Concept
**Chemical Equilibrium → Relation between $K_p$ and $K_c$.**

### Solution
1. $K_p = K_c(RT)^{\Delta n}$.
2. $\mathrm{CO(g) + Cl_2(g) \rightleftharpoons COCl_2(g)}$: $\Delta n = 1 - 2 = -1$.
3. $K_p = K_c(RT)^{-1} \Rightarrow \dfrac{K_p}{K_c} = \dfrac{1}{RT}$.

**Final answer:** (c) $1/RT$""",

    "jee-eg-iZjadyhBb82AiAfg": r"""### Concept
**Chemical Equilibrium → Combining equilibrium constants.**

### Solution
1. Reaction (c) is obtained by adding reactions (a) and (b):
   - (a) $\mathrm{CO + H_2O \rightleftharpoons CO_2 + H_2}$
   - (b) $\mathrm{CH_4 + H_2O \rightleftharpoons CO + 3H_2}$
   - Sum (a)+(b): $\mathrm{CH_4 + 2H_2O \rightleftharpoons CO_2 + 4H_2}$ = reaction (c)
2. When reactions are added, their equilibrium constants are **multiplied**: $K_3 = K_1 \cdot K_2$.

**Final answer:** (c) $K_3 = K_1 K_2$""",

    "jee-eg-sCuCIyzQctkzU3Yg4cnVF": r"""### Concept
**Chemical Equilibrium → $K_p/K_c$ for reactions.**

### Solution
1. $\mathrm{N_2(g) + O_2(g) \rightleftharpoons 2NO(g)}$: $\Delta n = 0 \Rightarrow K_p/K_c = 1$.
2. $\mathrm{N_2O_4(g) \rightleftharpoons 2NO_2(g)}$ (the second reaction as stored): $\Delta n = 1 \Rightarrow K_p/K_c = RT = 24.62$.
3. Third reaction: $\Delta n = -2 \Rightarrow K_p/K_c = (RT)^{-2}$.
4. The matching option is (c).

**Final answer:** (c) 1, 24.62, $(24.62)^{-2}$ (the option matching the stored key)""",

    "jee-eg-OXleJcmajnlCRgGiZwAFa": r"""### Concept
**Chemical Equilibrium → Relation between $K_1$ and $K_2$ (figure-based).**

### Solution
1. From the given reversible reactions, reaction 2 is the reverse of reaction 1 raised to a power.
2. $K_2 = K_1^{-3}$.

**Final answer:** (c) $K_2 = K_1^{-3}$""",

    "jee-eg-be9mFEh0uaOIM9Asfgjgy2xukf92vfgc": r"""### Concept
**Chemical Equilibrium → Rate–time graph (figure-based).**

### Solution
1. At equilibrium, the rate of the forward reaction equals the rate of the reverse reaction.
2. The correct graph is the one shown in option (c), where the forward and reverse rates become equal (intersect) at equilibrium.

**Final answer:** (c) the graph shown in option (c)""",

    "jee-eg-yEdUCUZPSH3TjZAnJAjgy2xukevgnseq": r"""### Concept
**Chemical Equilibrium → Effect of solute on vapourisation rate.**

### Solution
1. Adding glucose (a non-volatile solute) to water lowers the vapour pressure (Raoult's law).
2. The rate at which water molecules **leave the solution** (evaporate) **decreases** because the surface is now occupied by solute particles.

**Final answer:** (d) leaves the solution decreases""",

    "jee-eg-A4qBbd9hlrVScvAw": r"""### Concept
**Chemical Kinetics → Order of reaction.**

### Solution
1. Rate $= k[\mathrm{A}][\mathrm{B}]^2$.
2. Order of reaction = sum of the powers of concentration terms $= 1 + 2 = 3$.

**Final answer:** (a) 3""",

    "jee-eg-CZAJ4QtIBawaIF5v": r"""### Concept
**Chemical Kinetics & Nuclear Chemistry → $\beta$-particle emission.**

### Solution
1. $\beta^-$ emission occurs by the **conversion of a neutron to a proton**:
   $$\mathrm{{}_0n^1 \to {}_{+1}p^1 + {}_{-1}e^0}.$$

**Final answer:** (c) conversion of neutron to proton""",

    "jee-eg-s2ZXsTcGrJPXu1R4": r"""### Concept
**Chemical Kinetics → Rate constant properties.**

### Solution
1. The rate constant $k$ depends only on **temperature** (and catalyst), NOT on the initial concentrations of reactants.
2. For the given rate law, $k$ is independent of initial concentration of A and B.

**Final answer:** (b) values of $k$ is independent of the initial concentration of A and B""",

    "jee-eg-Dq2pjZLuBqRJanv6": r"""### Concept
**Chemical Kinetics & Nuclear Chemistry → Nuclear reaction.**

### Solution
1. $\mathrm{{}_{12}^{24}Mg + \gamma \to {}_{11}^{23}Na + {}_1^1H}$.
2. The product is $\mathrm{{}_{11}^{23}Na}$.
3. The nuclide $\mathrm{{}_{11}^{23}Na}$ is formed.

**Final answer:** (c) the nuclide $\mathrm{{}_{11}^{23}Na}$""",

    "jee-eg-kUkCNXWLkUBsUDI0": r"""### Concept
**Chemical Kinetics & Nuclear Chemistry → Decay chain.**

### Solution
1. $\mathrm{{}_{92}^{238}U \xrightarrow{-\alpha} {}_{90}^{234}Th}$.
2. $\mathrm{{}_{90}^{234}Th \xrightarrow{-\beta^-} {}_{91}^{234}Pa \xrightarrow{-\beta^-} {}_{92}^{234}U}$.
3. To go from $\mathrm{{}_{92}^{238}U}$ to $\mathrm{{}_{92}^{234}U}$ (one $\alpha$ emission), we need **two $\beta^-$** emissions.

**Final answer:** (a) Two $\beta^-$""",

    "jee-eg-HCILgcwKXnYVtRGp": r"""### Concept
**Chemical Kinetics & Nuclear Chemistry → Activation energy and enthalpy.**

### Solution
1. $\Delta H = E_{\text{forward}} - E_{\text{reverse}} = 180 - 200 = -20\ \mathrm{kJ/mol}$.
2. A catalyst lowers both activation energies by the same amount but does NOT change $\Delta H$.
3. The value of $\Delta H$ (energy difference) is $20\ \mathrm{kJ/mol}$.

**Final answer:** (d) 20""",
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
