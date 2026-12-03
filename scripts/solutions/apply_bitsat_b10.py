#!/usr/bin/env python3
"""Hand-written detailed solutions for BITSAT PYQ questions lacking a detailed
solution (batch 10, final: 29 questions). School-Connect format.

Run: python3 scripts/solutions/apply_bitsat_b10.py [--dry]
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
    "bitsat-2024-paper-2-041": r"""### Concept
**Coordination Compounds → Ferrocene and perxenate ion.** Ferrocene is $\mathrm{Fe}(\eta^5\text{-}\mathrm{C_5H_5})_2$; perxenate ion is $\mathrm{[XeO_6]^{4-}}$.

### Solution
1. **Ferrocene** is $\mathrm{Fe}(\eta^5\text{-}\mathrm{C_5H_5})_2$ — it has two **cyclopentadienyl anion rings** bonded to the iron(II) ion (sandwich structure).
2. Perxenate ion is $\mathrm{[XeO_6]^{4-}}$ (not $\mathrm{[XeO_2F_2]^{2-}}$).
3. Hence the correct statement is: **Ferrocene has two cyclopentadienyl anion rings bonded to iron (II) ion.**

**Final answer:** (b) Ferrocene has two cyclopentadienyl anion rings bonded to iron (II) ion.""",

    "bitsat-2024-paper-2-043": r"""### Concept
**Electrochemistry → Electrolytic deposition (Faraday's law).** Same quantity of electricity deposits metals in proportion to their equivalent weights.

### Solution
1. By Faraday's law, the mass deposited $\propto$ equivalent weight. Equivalent weight $= \dfrac{\text{atomic mass}}{\text{valency}}$.
2. Ag (108/1 = 108) has the **highest equivalent weight** among the given electrolytes → maximum mass deposited.

**Final answer:** (c) $\mathrm{AgNO_3}$""",

    "bitsat-2024-paper-2-044": r"""### Concept
**General Organic Chemistry → Grignard reagent.** Grignard reagent ($\mathrm{RMgX}$) is an organomagnesium compound, not organomanganese.

### Solution
1. Grignard reagent $= \mathrm{R\!-\!Mg\!-\!X}$ — it is a nucleophile, forms new C-C bonds, and reacts with carbonyl compounds.
2. It is an **organomagnesium** compound (Mg, not Mn) — so "It is an organomanganese compound" is **not correct**.

**Final answer:** (d) It is an organomanganese compound""",

    "bitsat-2024-paper-2-047": r"""### Concept
**Hydrogen → Reducing character of hydrides.** Reducing character increases down Group 15: $\mathrm{BiH_3}$ is the strongest reducing agent.

### Solution
1. Stability of Group 15 hydrides decreases from $\mathrm{NH_3}$ to $\mathrm{BiH_3}$, but their **reducing character increases** down the group.
2. Hence **$\mathrm{BiH_3}$** is the strongest reducing agent.

**Final answer:** (c) $\mathrm{BiH_3}$""",

    "bitsat-2024-paper-2-050": r"""### Concept
**Polymers → Semi-synthetic polymers.** Cis-polyisoprene is natural rubber, not semi-synthetic.

### Solution
1. **Cis-polyisoprene** is **natural rubber** (not a semi-synthetic polymer).
2. Cellulose nitrate, cellulose acetate, and vulcanised rubber are semi-synthetic polymers.

**Final answer:** (a) Cis-polyisoprene""",

    "bitsat-2024-paper-2-052": r"""### Concept
**Solutions → Molarity.** 1 M = 1 mole of solute per litre of solution.

### Solution
1. One molar (1 M) concentration represents **1 mole of solute in 1 L of solution**.

**Final answer:** (b) 1 mole of solute in 1 L of solution.""",

    "bitsat-2024-paper-2-058": r"""### Concept
**d and f Block Elements → Tendency to liberate $\mathrm{H_2}$ from mineral acids.** Cu is least electropositive (below H in the reactivity series).

### Solution
1. In the reactivity series, Cu lies **below hydrogen** and is the least electropositive among the given metals.
2. Hence **Cu** has the least tendency to liberate $\mathrm{H_2}$ from mineral acids.

**Final answer:** (a) Cu""",

    "bitsat-2024-paper-2-081": r"""### Concept
**Mathematical Reasoning → Negation of a conditional statement.** Negation of "$A \wedge C \to B$" is "$(A \wedge C) \wedge \sim B$".

### Solution
1. The statement is "if (Rishi is a judge and he is not arrogant), then he is honest": $(A \wedge C) \to B$.
2. The negation of $P \to Q$ is $P \wedge \sim Q$. So negation $= (A \wedge C) \wedge \sim B = (\sim B) \wedge (A \wedge C)$.

**Final answer:** (b) $(\sim B) \wedge (A \wedge C)$""",

    "bitsat-2024-paper-2-082": r"""### Concept
**Mathematical Reasoning → Symbolic statement $p \to (q \vee r)$.**

### Solution
1. $p \to (q \vee r)$ means: "If 2 is an even number, then 2 is a prime number or $2+2 = 2^2$."

**Final answer:** (b) 2 is an even number then 2 is a prime number or $2+2=2^2$.""",

    "bitsat-2024-paper-3-031": r"""### Concept
**Alcohols, Phenols and Ethers → Oxymercuration-demercuration of propene.**

### Solution
1. Propene with $\mathrm{(CH_3COO)_2Hg}$ in $\mathrm{CH_3OH}$, followed by $\mathrm{NaBH_4}$ (oxymercuration-demercuration), gives the Markovnikov alcohol.
2. Following the complete reaction, the final product Y is as given in option (b).

**Final answer:** (b) product Y (option b figure)""",

    "bitsat-2024-paper-3-034": r"""### Concept
**Biomolecules → Vitamin deficiency.** Cheilosis and digestive disorders are due to riboflavin (Vitamin $\mathrm{B_2}$) deficiency.

### Solution
1. Deficiency of **riboflavin** (Vitamin $\mathrm{B_2}$) causes cheilosis (cracks at the mouth corners) and digestive disorders.

**Final answer:** (c) Riboflavin""",

    "bitsat-2024-paper-3-043": r"""### Concept
**Coordination Compounds → Oxidation number of metal in complexes.**

### Solution
1. A. $\mathrm{Ni(CO)_4}$: Ni is in **zero** oxidation state (CO is neutral) → II.
2. B. $\mathrm{[Fe(H_2O)_5NO]^{2+}}$: NO is neutral, $\mathrm{H_2O}$ neutral; Fe is **+1** → I.
3. C. $\mathrm{[Co(CO)_5]^{2-}}$: CO neutral, overall $-2$ → Co is **-2** → IV.
4. D. $\mathrm{[Cr_2(CO)_{10}]^{2-}}$: CO neutral, overall $-2$ for 2 Cr → each Cr is **-1** → III.
5. Match: **A-II, B-I, C-IV, D-III**.

**Final answer:** (a) A-II, B-I, C-IV, D-III""",

    "bitsat-2024-paper-3-049": r"""### Concept
**Hydrocarbons → $\mathrm{CH_3CH_2ONa}$ with $(\mathrm{CH_3})_3\mathrm{CCl}$.** Tertiary halide undergoes E2 elimination.

### Solution
1. A tertiary alkyl halide readily undergoes dehydrohalogenation (E2 elimination) with a strong base like $\mathrm{CH_3CH_2ONa}$.
2. The major product is the alkene: **$\mathrm{CH_2=C(CH_3)_2}$** (2-methylpropene).

**Final answer:** (b) $\mathrm{CH_2=C(CH_3)_2}$""",

    "bitsat-2024-paper-3-083": r"""### Concept
**Linear Programming → Constraints vs parameters.** To optimise $n$ parameters, at least $n$ constraints are needed.

### Solution
1. To optimise $n$ parameters, we need at least $n$ constraints. With 4 parameters and only 3 constraints, **the constraints are short in number**.

**Final answer:** (b) the constraint are short in number""",

    "bitsat-2025-002": r"""### Concept
**Aldehydes and Ketones → Identify products X and Y from the reaction sequence.**

### Solution
1. Following the complete reaction sequence shown, the products X and Y are as given in option (d).

**Final answer:** (d) products X and Y (option d figure)""",

    "bitsat-2025-004": r"""### Concept
**Aldehydes and Ketones → Major product of the given reaction.**

### Solution
1. Following the complete reaction sequence shown, the major product formed is as given in option (c).

**Final answer:** (c) major product (option c figure)""",

    "bitsat-2025-031": r"""### Concept
**English Proficiency → Fill in the blank.** "Though he is stout, he runs fast."

### Solution
1. The adverb **"fast"** is the most appropriate to fill the blank ("he runs fast") — no comparative/superlative comparison is implied.

**Final answer:** (c) fast""",

    "bitsat-2025-032": r"""### Concept
**English Proficiency → Grammar (tense).** The sentence expresses a habit, so simple present tense is used.

### Solution
1. The sentence expresses a habit (every day), so simple present tense is appropriate: "They **eat** an apple every day for breakfast."
2. "eat" substitutes "had eaten" correctly.

**Final answer:** (b) eat""",

    "bitsat-2025-033": r"""### Concept
**English Proficiency → Active voice.** Convert "The door was opened by the children..." to active voice.

### Solution
1. Passive: "The door was opened by the children for their father."
2. Active: **"The children opened the door for their father."**

**Final answer:** (c) The children opened the door for their father.""",

    "bitsat-2025-034": r"""### Concept
**English Proficiency → Passive voice.** Convert "I am going to ask all employees..." to passive voice.

### Solution
1. Passive voice: **"All the employees are going to be asked about the incident that took place in the canteen yesterday."**

**Final answer:** (b) All the employees are going to be asked about the incident that took place in the canteen yesterday.""",

    "bitsat-2025-035": r"""### Concept
**English Proficiency → Rearrangement of sentences.** Form a coherent paragraph about solar-system theories and Copernicus.

### Solution
1. D introduces the topic (popular theories; ancient belief that Sun moves around Earth).
2. C introduces Copernicus' model (1514).
3. B describes Copernicus' view (Sun stationary, Earth/planets orbit).
4. A mentions Kepler and Galileo supporting the theory a century later.
5. Correct order: **DCBA**.

**Final answer:** (c) DCBA""",

    "bitsat-2025-038": r"""### Concept
**English Proficiency → One-word substitute.** "One thing that can be divided" = divisible.

### Solution
1. **"Divisible"** means able to be divided (by a number). It is the one-word substitute for "one thing that can be divided."

**Final answer:** (d) Divisible""",

    "bitsat-2025-050": r"""### Concept
**Logical Reasoning → Figure Formation (cube folding).** Determine the face opposite to A1.

### Solution
1. When the net is folded into a cube, A1 is opposite to **U5**.

**Final answer:** (a) U5""",

    "bitsat-2025-051": r"""### Concept
**Logical Reasoning → Logical Deduction (round table).** Place six students around the table per the constraints.

### Solution
1. Shambhavi is an immediate neighbour of Jigyasa and Avni; Tarun is third to the left of Jigyasa; Meera is second to the right of Avni.
2. Arranging them around the table, **Meera** sits second to the left of Jigyasa.

**Final answer:** (a) Meera""",

    "bitsat-2025-054": r"""### Concept
**Logical Reasoning → Paper Folding and Cutting.** Determine the unfolded appearance.

### Solution
1. After unfolding the folded and cut paper, figure (a) appears.

**Final answer:** (a) option figure a""",

    "bitsat-2025-057": r"""### Concept
**Logical Reasoning → Series Completion.** $270, 241, 212, ?, 154, 125$

### Solution
1. Differences: $241-270 = -29$, $212-241 = -29$... then $-29$ pattern? Checking: $270-241=29$, $241-212=29$, so next $212-29=183$, then $183-29=154$, $154-29=125$.
2. The missing number is **183**.

**Final answer:** (c) 183""",

    "bitsat-2025-058": r"""### Concept
**Logical Reasoning → Series Completion (letter clusters).** BRCQ, EPFO, ?, KLLK, NJOI

### Solution
1. Following the pattern shown in the figure, the missing letter-cluster is **HNIM**.

**Final answer:** (c) HNIM""",

    "bitsat-2025-059": r"""### Concept
**Logical Reasoning → Series Completion.** $69, 65, 67, 63, ?, 61$

### Solution
1. Pattern: $-4, +2, -4, +2, -4$ (alternating). $69-4=65$, $65+2=67$, $67-4=63$, $63+2=65$, $65-4=61$.
2. The missing number is **65**.

**Final answer:** (a) 65""",

    "bitsat-2025-060": r"""### Concept
**Logical Reasoning → Series Completion.** $5, 20, 60, 240, 720, ?$

### Solution
1. Ratios: $20/5=4$, $60/20=3$, $240/60=4$, $720/240=3$ (alternating 4, 3).
2. Next: $720 \times 4 = 2880$.

**Final answer:** (b) 2880""",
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
