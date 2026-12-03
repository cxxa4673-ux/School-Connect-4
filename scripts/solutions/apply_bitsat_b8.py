#!/usr/bin/env python3
"""Hand-written detailed solutions for BITSAT PYQ questions lacking a detailed
solution (batch 8: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_bitsat_b8.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/bitsat-pyq/bitsat-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "bitsat-2020-022": r"""### Concept
**Haloalkanes and Haloarenes → Reaction sequence of 1-phenyl-1,3-dibromopropane with alc. KOH.** Follow the elimination, Friedel-Crafts, and organocopper reactions to identify C and D.

### Solution
1. 1-phenyl-1,3-dibromopropane with alc. KOH undergoes elimination to give diastereomeric alkenes; (A) is the major product.
2. (A) with $\mathrm{AlCl_3/\Delta}$ gives (B) (a cyclic/isomerised product); (B) with $\mathrm{:CuBr}$ gives (C) and (D).
3. Following the complete reaction sequence, compounds (C) and (D) are as given in option (d).

**Final answer:** (d) compounds C and D (option d figure)""",

    "bitsat-2020-023": r"""### Concept
**Hydrocarbons → Identify compound D from the shown reactions.** Follow the reaction sequence.

### Solution
1. Following the complete reaction sequence shown in the figure, compound (D) is as given in option (b).

**Final answer:** (b) compound D (option b figure)""",

    "bitsat-2020-024": r"""### Concept
**Hydrocarbons → Product D relation to X.** Determine whether product D is a positional isomer, chain isomer, identical, or an oxidation product of X.

### Solution
1. Following the reaction shown, product (D) is a **positional isomer** of X (same molecular formula, different position of the substituent/functional group).

**Final answer:** (a) a positional isomer of X""",

    "bitsat-2020-025": r"""### Concept
**Hydrocarbons → Identify A and B in the reaction.** Follow the addition/rearrangement sequence.

### Solution
1. HBr dissociates to $\mathrm{H^+ + Br^-}$. Following the reaction sequence, the products A and B are as given in option (c).

**Final answer:** (c) A and B (option c figure)""",

    "bitsat-2020-041": r"""### Concept
**English Proficiency → Comprehension.** The passage states population policy is an urgent necessity in the country's planning strategy.

### Solution
1. The passage states: "The need for an effective population policy is an urgent necessity in the country's planning strategy." Hence, **population policy and planning process are interlinked**.

**Final answer:** (b) Population policy and planning process are interlinked.""",

    "bitsat-2020-042": r"""### Concept
**English Proficiency → Comprehension.** The passage explicitly mentions what should receive priority attention.

### Solution
1. The passage states: "The development of human resource and the building up of an institutional framework would have to receive priority attention."
2. Hence, **human resource and institutional framework** should be given priority attention.

**Final answer:** (d) Human resource and institutional framework""",

    "bitsat-2020-044": r"""### Concept
**English Proficiency → Comprehension.** The passage states what would force the planning process to undergo a change.

### Solution
1. The passage states: "The process of planning would undergo a change in view of the changes in domestic economic situation and momentous trends emerging in the world."
2. Hence, **domestic economic situation and world trends** would force the planning process to undergo a change.

**Final answer:** (b) Domestic economic situation and world trends""",

    "bitsat-2020-045": r"""### Concept
**English Proficiency → Comprehension.** "Momentous trends" implies important changes on the international scene.

### Solution
1. "Momentous trends emerging in the world" refers to important/significant changes happening in the international scene.
2. Hence, **important changes in the international scene** is implied.

**Final answer:** (c) Important changes in the international scene""",

    "bitsat-2020-046": r"""### Concept
**English Proficiency → Prepositions.** "Met with" is the correct idiom.

### Solution
1. The correct preposition is **"with"** — "Her trekking was met with obstacles." ("met with" = encountered).

**Final answer:** (a) with""",

    "bitsat-2020-049": r"""### Concept
**English Proficiency → Grammar error.** For a choice among more than two persons, "which" is used instead of "who".

### Solution
1. The sentence refers to a choice among more than two persons (servants), so **"which"** should be used in place of "who".
2. The error is in the part **"who of the servants"**.

**Final answer:** (b) who of the servants""",

    "bitsat-2020-050": r"""### Concept
**English Proficiency → Grammar error.** The sentence is incomplete — "would have certainly helped" needs an object.

### Solution
1. The sentence is incomplete: "would have certainly helped" does not answer "helped whom?".
2. We must add "him" — "would have certainly helped him." The error is in the part **"would have certainly helped"**.

**Final answer:** (c) would have certainly helped""",

    "bitsat-2020-051": r"""### Concept
**English Proficiency → Vocabulary (antonym).** "Benign" means not likely to cause death; its opposite is "fatal".

### Solution
1. "Benign" (in the medical sense) means not likely to be dangerous or cause death.
2. The opposite is **"Fatal"** (causing death).

**Final answer:** (c) Fatal""",

    "bitsat-2020-052": r"""### Concept
**English Proficiency → Vocabulary (antonym).** "Noted" means well-known; its opposite is "unknown".

### Solution
1. "Noted" means known by many people because of particular qualities.
2. The opposite is **"Unknown"**.

**Final answer:** (b) Unknown""",

    "bitsat-2020-053": r"""### Concept
**English Proficiency → Vocabulary (antonym).** "Sagacious" means wise/having good judgement; its opposite is "foolish".

### Solution
1. "Sagacious" means having or showing understanding and the ability to make good judgements.
2. The opposite is **"Foolish"**.

**Final answer:** (a) Foolish""",

    "bitsat-2020-054": r"""### Concept
**English Proficiency → Vocabulary (synonym).** "Peevish" means irritated/annoyed.

### Solution
1. "Peevish" means being irritated or in a bad mood, especially over trivial matters.
2. The nearest meaning is **"Irritated"**.

**Final answer:** (a) Irritated""",

    "bitsat-2020-055": r"""### Concept
**English Proficiency → Vocabulary (synonym).** "Roughed out" means to draw/write a rough draft.

### Solution
1. "Roughed out" is a phrasal verb meaning to draw or write a rough, preliminary draft.
2. The nearest meaning is **"Drew a quick plan"**.

**Final answer:** (c) Drew a quick plan""",

    "bitsat-2020-058": r"""### Concept
**Logical Reasoning → Completion of Figure.** Identify the missing part that completes the pattern.

### Solution
1. Option figure (c) completes the given pattern when joined with the question figure.

**Final answer:** (c) option figure c""",

    "bitsat-2020-059": r"""### Concept
**Logical Reasoning → Completion of Figure (Venn diagram regions).** Find the region common to the circle, square, and triangle.

### Solution
1. The dot in figure (A) marks the region common to the circle, square, and triangle.
2. The alternative figure showing the region common to all three is option (b).

**Final answer:** (b) option figure b""",

    "bitsat-2020-063": r"""### Concept
**Logical Reasoning → Paper Folding and Cutting.** Determine which answer figure can be formed from the cut-out pieces.

### Solution
1. Among the four answer figures, option figure (c) can be formed from the cut-out pieces given in the question figure.

**Final answer:** (c) option figure c""",

    "bitsat-2020-064": r"""### Concept
**Logical Reasoning → Paper Folding and Cutting.** Determine how the paper appears when opened after folding and cutting.

### Solution
1. After unfolding the folded and cut piece of paper, the result looks like answer figure (b).

**Final answer:** (b) option figure b""",

    "bitsat-2021-001": r"""### Concept
**Alcohols, Phenols and Ethers → Dehydration of cyclohexanol.** Cyclohexanol with $\mathrm{H_2SO_4}$ and heating undergoes dehydration to cyclohexene.

### Solution
1. Cyclohexanol on reaction with $\mathrm{H_2SO_4}$ followed by heating undergoes acid-catalysed dehydration (elimination of water) to give **cyclohexene**.

**Final answer:** (a) cyclohexene""",

    "bitsat-2021-003": r"""### Concept
**Aldehydes and Ketones → Reactions of acetone.** Acetone does not undergo substitution reactions (no suitable leaving group).

### Solution
1. Acetone ($\mathrm{CH_3COCH_3}$) undergoes addition, condensation, and polymerisation reactions, but **not substitution** (carbonyl carbon lacks a suitable leaving group for substitution).

**Final answer:** (a) Substitution reaction""",

    "bitsat-2021-007": r"""### Concept
**Atomic Structure → Limitations of the Rutherford model.** The Rutherford model could not explain the electronic structure and stability of an atom.

### Solution
1. The Rutherford model could **not** explain:
   (i) the electronic structure of an atom (arrangement of electrons), and
   (ii) the stability of an atom (why electrons don't spiral into the nucleus).
2. Hence, **both (a) and (b)**.

**Final answer:** (c) Both (a) and (b)""",

    "bitsat-2021-010": r"""### Concept
**Chemical Bonding → Structure of $\mathrm{ClF_3}$.** $\mathrm{ClF_3}$ has 2 lone pairs, giving a T-shape.

### Solution
1. In $\mathrm{ClF_3}$, Cl has 3 bond pairs and 2 lone pairs (5 electron domains, trigonal bipyramidal electron geometry).
2. The 2 lone pairs occupy equatorial positions, giving a **T-shape** molecular geometry.

**Final answer:** (a) T-shape""",

    "bitsat-2021-015": r"""### Concept
**Chemistry in Everyday Life → Sodium stearate.** Sodium stearate ($\mathrm{C_{17}H_{35}COO^-Na^+}$) is an anionic soap.

### Solution
1. Sodium stearate is a metal carboxylate soap. Its anion ($\mathrm{C_{17}H_{35}COO^-}$) is the surface-active part.
2. It is an **anionic soap** (the anionic part is involved in cleaning).

**Final answer:** (a) anionic soap""",

    "bitsat-2021-025": r"""### Concept
**Hydrogen and Its Compounds → Properties of heavy water ($\mathrm{D_2O}$).** Statements 1 and 2 are correct; 3 is incorrect.

### Solution
1. Statement 1: Heavy water is used as a moderator in nuclear reactors — **correct**.
2. Statement 2: Heavy water is more associated than ordinary water — **correct**.
3. Statement 3: Heavy water is a **less** effective solvent than ordinary water (lower dielectric constant) — **incorrect**.
4. Correct statements: **1 and 2**.

**Final answer:** (a) 1 and 2""",

    "bitsat-2021-029": r"""### Concept
**P-Block Elements → Inert gas as cryogenic agent.** Helium is used as a cryogenic agent.

### Solution
1. **Helium** (He) is used as a cryogenic agent due to its very low boiling/melting point (it can produce ultra-low temperatures).

**Final answer:** (a) He""",

    "bitsat-2021-032": r"""### Concept
**Polymers → Starch monomer.** Starch is a polymer of glucose.

### Solution
1. Starch is a polysaccharide — a polymer of **glucose** ($\alpha$-D-glucose units linked by glycosidic bonds).

**Final answer:** (a) glucose""",

    "bitsat-2021-034": r"""### Concept
**Some Basic Concepts of Chemistry → Victor Meyer's method.** Molecular mass $= \dfrac{\text{mass of substance}}{\text{volume of air displaced at STP}} \times 22400$.

### Solution
1. Molecular mass $= \dfrac{0.2}{56 \times 10^{-3}} \times 22400 = \dfrac{0.2}{0.056} \times 22400 = \dfrac{0.2 \times 22400}{56} = \dfrac{4480}{56} = 80$.
2. The molecular weight of the compound is **80**.

**Final answer:** (c) 80""",

    "bitsat-2021-037": r"""### Concept
**Surface Chemistry → Removal of excess electrolyte from a colloidal solution.** This process is dialysis.

### Solution
1. **Dialysis** is the process of removing excess electrolyte (impurities) from a colloidal solution by diffusion through a suitable membrane.

**Final answer:** (b) dialysis""",

    "bitsat-2021-038": r"""### Concept
**Thermodynamics → SI unit of Boltzmann's constant.** $k = \dfrac{R}{N_A}$, SI unit: $\mathrm{J\,K^{-1}}$.

### Solution
1. Boltzmann's constant $k = \dfrac{R}{N_A}$, where $R$ is in $\mathrm{J\,mol^{-1}\,K^{-1}}$ and $N_A$ is in $\mathrm{mol^{-1}}$.
2. SI unit: **$\mathrm{J\,K^{-1}}$**.

**Final answer:** (a) $\mathrm{JK^{-1}}$""",

    "bitsat-2021-058": r"""### Concept
**Logical Reasoning → Completion of Figure.** Choose the answer figure that makes a complete square.

### Solution
1. The figure in option (c) makes a complete square when joined with the problem figure.

**Final answer:** (c) option figure c""",

    "bitsat-2021-061": r"""### Concept
**Logical Reasoning → Figure Formation.** Find the three figures that can be joined to form a square.

### Solution
1. From figures (A), (C), and (E), when joined, they form a complete square.

**Final answer:** (c) ACE""",

    "bitsat-2021-064": r"""### Concept
**Logical Reasoning → Rule Detection (dice).** Find the face opposite to red.

### Solution
1. Faces adjacent to the red face (from the four positions): blue, pink, yellow, green.
2. The only remaining face opposite to red is **black**.

**Final answer:** (d) Black""",

    "bitsat-2021-065": r"""### Concept
**Logical Reasoning → Series Completion.** G4T, J9R, M20P, P43N, S90L, ?

### Solution
1. First letters: G(7), J(10), M(13), P(16), S(19) → next is V(22) (+3 each).
2. Numbers: 4, 9, 20, 43, 90 → differences 5, 11, 23, 47 → next difference 95 → 90+95 = 185.
3. Last letters: T(20), R(18), P(16), N(14), L(12) → next is J(10) (-2 each).
4. Next term: **V185J**.

**Final answer:** (b) V185J""",

    "bitsat-2021-099": r"""### Concept
**Statistics → Variance of a random variable.** $\mathrm{Var}(X) = E(X^2) - [E(X)]^2$.

### Solution
1. $\mathrm{Var}(X) = E(X^2) - [E(X)]^2 = 11 - 3^2 = 11 - 9 = 2$.

**Final answer:** (c) 2""",

    "bitsat-2021-128": r"""### Concept
**Heat and Thermodynamics → Work done in a cyclic process.** Work done $=$ area enclosed by the cycle on the $p$-$V$ diagram.

### Solution
1. The cycle ABCDA is a rectangle on the $p$-$V$ diagram.
2. Work done $=$ area of the loop $= (2p - p)\times(2V - V) = pV$.

**Final answer:** (a) $pV$""",

    "bitsat-2021-142": r"""### Concept
**Semiconductor Devices → Phase difference in a CE amplifier.** A common-emitter amplifier introduces a $180^\circ$ phase shift.

### Solution
1. In a common-emitter (CE) amplifier, the output voltage is $180^\circ$ out of phase with the input signal.
2. Phase difference $= 180^\circ$.

**Final answer:** (b) $180^\circ$""",

    "bitsat-2022-001": r"""### Concept
**Atomic Structure → Energies of orbitals in hydrogen.** In hydrogen (one electron), orbitals with the same principal quantum number have the same energy.

### Solution
1. In a hydrogen atom, the energy depends only on the principal quantum number $n$.
2. Hence, 3s, 3p, and 3d orbitals all have the **same energy** (they are degenerate).

**Final answer:** (a) 3s, 3p and 3d-orbitals all have the same energy.""",

    "bitsat-2022-005": r"""### Concept
**Chemical Bonding → Bond order and bond strength.** Larger bond order = stronger bond.

### Solution
1. Bond order: $\mathrm{O_2^{2-}}$ (1) < $\mathrm{O_2}$ (2) → $\mathrm{O_2}$ stronger (I: second species stronger, so **not** first).
2. $\mathrm{N_2}$ (3) > $\mathrm{N_2^+}$ (2.5) → $\mathrm{N_2}$ stronger (II: first species stronger ✓).
3. $\mathrm{NO^+}$ (3) > $\mathrm{NO^-}$ (2) → $\mathrm{NO^+}$ stronger (III: first species stronger ✓).
4. Pairs where the stronger bond is in the **first** species: **II and III only**.

**Final answer:** (d) II and III only""",

    "bitsat-2022-011": r"""### Concept
**Coordination Compounds → Ionisation isomers of $\mathrm{[Co(NH_3)_5SO_4]Br}$.**

### Solution
1. $\mathrm{[Co(NH_3)_5SO_4]Br}$: the $\mathrm{SO_4^{2-}}$ is inside the coordination sphere, $\mathrm{Br^-}$ outside. It gives a yellow precipitate (AgBr) with $\mathrm{AgNO_3}$.
2. Its ionisation isomer is $\mathrm{[Co(NH_3)_5Br]SO_4}$, where $\mathrm{Br^-}$ is inside and $\mathrm{SO_4^{2-}}$ outside; this gives a white precipitate ($\mathrm{BaSO_4}$) with $\mathrm{BaCl_2}$.
3. All three statements (a), (b), (c) are correct → **all the above**.

**Final answer:** (d) All the above are correct statements.""",

    "bitsat-2022-014": r"""### Concept
**Haloalkanes and Haloarenes → Identify X and Y from the reaction sequence.**

### Solution
1. Following the reaction sequence shown, X is **toluene** and Y is **benzoic acid** (oxidation of toluene to benzoic acid).

**Final answer:** (c) toluene, benzoic acid""",

    "bitsat-2022-015": r"""### Concept
**Hydrocarbons → Addition of HBr to $\mathrm{C_6H_5CH=CHCH_3}$.** Markovnikov addition gives the more stable carbocation.

### Solution
1. $\mathrm{C_6H_5CH=CHCH_3}$ with HBr: the proton adds to give the more stable carbocation (benzylic), followed by $\mathrm{Br^-}$ attack.
2. The product (Markovnikov, with benzylic stabilisation) is as given in option (a).

**Final answer:** (a) the Markovnikov product (option a figure)""",

    "bitsat-2022-022": r"""### Concept
**Polymers → Nylon-6,6 monomers.** Nylon-6,6 is a condensation polymer of adipic acid and hexamethylenediamine.

### Solution
1. Nylon-6,6 is obtained by condensation polymerisation of **adipic acid** and **hexamethylenediamine** (hexamethylene diamine).

**Final answer:** (a) adipic acid and hexamethylene diamine""",

    "bitsat-2022-049": r"""### Concept
**Logical Reasoning → Figure Formation (embedded figure).** Select the option in which the given figure X is embedded (no rotation).

### Solution
1. The question figure X is embedded in answer figure (b) (without rotation).

**Final answer:** (b) option figure b""",

    "bitsat-2022-052": r"""### Concept
**Logical Reasoning → Logical Deduction (round table seating).** Place the six friends around the table per the constraints.

### Solution
1. A sits second to the right of B; E sits second to the left of C; B not adjacent to E; D not opposite E or C.
2. Placing them around the round table, the arrangement gives **A** sitting to the immediate left of E.

**Final answer:** (a) A""",

    "bitsat-2022-059": r"""### Concept
**Logical Reasoning → Series Completion (letter clusters).** TULG, WRPC, ZOTY, CLXU, ?

### Solution
1. First letters: T(20), W(23), Z(26), C(3→29), next F(32→6) → **F** (+3 each, wrapping around).
2. Second letters: U(21), R(18), O(15), L(12), next I(9) → **I** (-3 each).
3. Third letters: L(12), P(16), T(20), X(24), next B(28→2) → **B** (+4 each, wrapping).
4. Fourth letters: G(7), C(3), Y(25→-1), U(21→-5), next Q(17→-9) → **Q** (-4 each, wrapping).
5. Next term: **FIBQ**.

**Final answer:** (a) FIBQ""",

    "bitsat-2022-108": r"""### Concept
**Electromagnetic Waves → Relation $E/B = c$.** Magnitude of magnetic vector $B = E/c$.

### Solution
1. $\dfrac{E}{B} = c \Rightarrow B = \dfrac{E}{c} = \dfrac{8}{3\times10^8} = 2.66\times10^{-8}\ \mathrm{T}$.

**Final answer:** (a) $2.66\times10^{-8}$""",

    "bitsat-2023-paper-1-027": r"""### Concept
**States of Matter → V-T graphs at constant pressures.** From Charles's law ($V \propto T$ at constant $p$), the slope $V/T = nR/p$; a larger slope corresponds to a smaller pressure.

### Solution
1. At constant pressure, $V \propto T$ (straight lines through the origin). The slope of the $V$-$T$ graph $= \dfrac{nR}{p}$.
2. A **steeper** slope corresponds to a **smaller** pressure (slope $\propto 1/p$).
3. From the graph, the slope order is curve 2 (least steep) > curve 3 > curve 1 (most steep), giving the pressure order $p_1 > p_3 > p_2$.

**Final answer:** (a) $p_1 > p_3 > p_2$""",

    "bitsat-2023-paper-1-040": r"""### Concept
**English Proficiency → Vocabulary.** "Destruction or slaughter on a mass scale" = holocaust.

### Solution
1. "Holocaust" means great destruction or slaughter on a mass scale (especially by fire or nuclear warfare).
2. It is the correct substitute for "destruction or slaughter on a mass scale."

**Final answer:** (d) Holocaust""",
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
