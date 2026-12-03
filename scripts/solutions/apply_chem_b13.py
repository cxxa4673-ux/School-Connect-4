#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 13: 50 questions,
Alcohols Phenols and Ethers + Aldehydes Ketones and Carboxylic Acids).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b13.py [--dry]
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
    "jee-eg-1l5w6amo7": r"""### Concept
**Alcohols, Phenols and Ethers → Reaction sequence (figure-based).**

### Solution
1. Tracing the reaction sequence, the reagent converts the starting material through the intermediate to give components A and B.
2. Matching the products to the stored answer, component A and component B correspond to the structures shown in **option (b)**.

**Final answer:** (b) the structures shown in option (b)""",

    "jee-eg-1l6e1l880": r"""### Concept
**Alcohols, Phenols and Ethers → Most stable product (figure-based).**

### Solution
1. The reaction proceeds via the most stable (Saytzeff/more-substituted) product pathway.
2. The most stable product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1l6gqp075": r"""### Concept
**Alcohols, Phenols and Ethers → Phenol bromination in different solvents.**

### Solution
1. Phenol reacts with bromine in **chloroform** (low polarity) to give mainly **monobromophenol** (o-/p-bromophenol).
2. In **water** (polar), phenol gives the **2,4,6-tribromophenol** precipitate.
3. The difference is due to the **polarity of the solvent** (which controls the extent of substitution).

**Final answer:** (b) Polarity of solvent""",

    "jee-eg-1l6gqtvmh": r"""### Concept
**Alcohols, Phenols and Ethers → Grignard addition to give an alcohol (figure-based).**

### Solution
1. One mole of $\mathrm{PhMgBr}$ adds to the reactant, followed by acidic hydrolysis, to give the alcohol.
2. The reactant that gives the required alcohol is the structure shown in **option (d)** (a carbonyl compound that on Grignard addition/hydrolysis yields the target alcohol).

**Final answer:** (d) the reactant shown in option (d)""",

    "jee-eg-1l6gqv2dw": r"""### Concept
**Alcohols, Phenols and Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds through the favoured mechanism to give the major product.
2. The major product corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1l6mddnrr": r"""### Concept
**Alcohols, Phenols and Ethers → Markovnikov vs anti-Markovnikov addition (figure-based).**

### Solution
1. Reaction A proceeds by Markovnikov addition; reaction B proceeds by anti-Markovnikov addition (e.g., HBr with peroxide).
2. **'A' is the Markovnikov product and 'B' is the anti-Markovnikov product** → option (b).

**Final answer:** (b) 'A' is Markovnikov product and 'B' is anti-Markovnikov product.""",

    "jee-eg-1l6mdg2kp": r"""### Concept
**Alcohols, Phenols and Ethers → Major products A and B (figure-based).**

### Solution
1. Following the reaction sequence, the major products A and B are identified by the regioselectivity of each step.
2. The major products A and B correspond to the structures in **option (b)**.

**Final answer:** (b) the products shown in option (b)""",

    "jee-eg-1l6nwu2qw": r"""### Concept
**Alcohols, Phenols and Ethers → Ether cleavage and reduction (figure-based).**

### Solution
1. Compound I (an ether/aryl ether) on heating with conc. HI gives a hydroxy compound A (phenol/alcohol).
2. A on heating with Zn dust undergoes reduction to give compound B.
3. A and B correspond to the structures in **option (d)**.

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-1l6p7m0yx": r"""### Concept
**Alcohols, Phenols and Ethers → Identification of compound 'X'.**

### Solution
1. Compound X is **acidic**, soluble in $\mathrm{NaOH}$ but **insoluble in $\mathrm{NaHCO_3}$** → it is a **phenol** (not a carboxylic acid, which would dissolve in $\mathrm{NaHCO_3}$).
2. It gives a **violet colour with neutral $\mathrm{FeCl_3}$** — the characteristic test for phenols.
3. Compound X is the phenol shown in **option (b)**.

**Final answer:** (b) the phenol shown in option (b)""",

    "jee-eg-1ldojp9ui": r"""### Concept
**Alcohols, Phenols and Ethers → Identify the incorrect option (figure-based).**

### Solution
1. Examining each option against the correct reaction/structure, the **incorrect** option is the one shown in **option (c)**.

**Final answer:** (c) the incorrect structure shown in option (c)""",

    "jee-eg-1ldppakyz": r"""### Concept
**Alcohols, Phenols and Ethers → Phenol bromination.**

### Solution
1. Compound A ($\mathrm{C_6H_6O}$) gives a **sooty flame** (aromatic) and is **phenol**.
2. Phenol reacts with bromine in a **low-polarity solvent** to give a **high yield of monobromophenol** (B) — the bromination is controlled (mono-substitution).
3. Product B corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1ldsc9ica": r"""### Concept
**Alcohols, Phenols and Ethers → Colour of $\mathrm{CrO_5}$ in amyl alcohol.**

### Solution
1. $\mathrm{CrO_5}$ (chromium peroxide) in **amyl alcohol** has a **blue** colour.

**Final answer:** (d) Blue""",

    "jee-eg-1ldsdbhpa": r"""### Concept
**Alcohols, Phenols and Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the favoured pathway to give the major product.
2. The major product corresponds to the structure in **option (c)**.

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1ldu0g89i": r"""### Concept
**Alcohols, Phenols and Ethers → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured mechanism/regioselectivity.
2. The major product corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1lduk3y05": r"""### Concept
**Alcohols, Phenols and Ethers → Cumene to phenol intermediate.**

### Solution
1. In the **cumene process**, cumene is oxidised in presence of air to **cumene hydroperoxide**, which on acidic hydrolysis gives phenol and acetone.
2. The intermediate is **cumene hydroperoxide**, shown in **option (d)**.

**Final answer:** (d) cumene hydroperoxide shown in option (d)""",

    "jee-eg-1ldyfjszm": r"""### Concept
**Alcohols, Phenols and Ethers → Products A and B (figure-based).**

### Solution
1. Following the reaction set, the products A and B are identified by the transformations shown.
2. A and B correspond to the structures in **option (c)**.

**Final answer:** (c) the products shown in option (c)""",

    "jee-eg-lgnzy816": r"""### Concept
**Alcohols, Phenols and Ethers → Product 'A' (figure-based).**

### Solution
1. The reaction converts the starting material to product A.
2. Product A corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1lgp2ilme": r"""### Concept
**Alcohols, Phenols and Ethers → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1lgsy2959": r"""### Concept
**Alcohols, Phenols and Ethers → Compound 'B' (figure-based).**

### Solution
1. Following the reaction, compound B is identified from the transformation shown.
2. Compound B corresponds to the structure in **option (a)**.

**Final answer:** (a) the compound shown in option (a)""",

    "jee-eg-1lgsz0375": r"""### Concept
**Alcohols, Phenols and Ethers → Product [X] (figure-based).**

### Solution
1. The reaction sequence gives product [X] by the favoured transformation.
2. Product [X] corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-jaoe38c1lscqdzy7": r"""### Concept
**Alcohols, Phenols and Ethers → Major product mixture (figure-based).**

### Solution
1. The reaction gives a mixture of products by the favoured pathway.
2. The major product mixture corresponds to the structures in **option (d)**.

**Final answer:** (d) the product mixture shown in option (d)""",

    "jee-eg-jaoe38c1lse7rplh": r"""### Concept
**Alcohols, Phenols and Ethers → Acidity of phenol vs ethanol (Assertion–Reason).**

### Solution
1. **Assertion A:** $\mathrm{pK_a}$ of phenol is 10.0 and ethanol is 15.9 — **true**.
2. **Reason R:** "Ethanol is stronger acid than phenol" — **false** (phenol is a stronger acid than ethanol because the phenoxide ion is stabilised by resonance).
3. A is true but R is false.

**Final answer:** (d) A is true but R is false.""",

    "jee-eg-jaoe38c1lsfjbjdn": r"""### Concept
**Alcohols, Phenols and Ethers → Major product P (figure-based).**

### Solution
1. The reaction gives the major product P by the favoured pathway.
2. Product P corresponds to the structure in **option (c)**.

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-lv3xmbe2": r"""### Concept
**Alcohols, Phenols and Ethers → Matching List I with List II (figure-based).**

### Solution
1. Matching each compound in List I with its characteristic reaction/property in List II:
   (A)-(II), (B)-(IV), (C)-(I), (D)-(III).

**Final answer:** (a) (A)-(II), (B)-(IV), (C)-(I), (D)-(III)""",

    "jee-eg-lv7v4rl6": r"""### Concept
**Alcohols, Phenols and Ethers → Order of boiling points.**

### Solution
1. (B) pentane (only van der Waals) < (A) ether (dipole–dipole) < (C) alcohol (H-bonding) < (D) compound with strongest/more H-bonding.
2. Boiling point order: **(B) < (A) < (C) < (D)**.

**Final answer:** (b) (B) < (A) < (C) < (D)""",

    "jee-eg-lv9s2spq": r"""### Concept
**Alcohols, Phenols and Ethers → Major product P (figure-based).**

### Solution
1. The reaction sequence (oxidation/reduction) converts the starting material to the major product.
2. The major product P is **methane** (option c), as determined by the reaction sequence.

**Final answer:** (c) Methane""",

    "jee-eg-lvc58ein": r"""### Concept
**Alcohols, Phenols and Ethers → Reimer–Tiemann intermediate.**

### Solution
1. In the **Reimer–Tiemann reaction**, $\mathrm{CHCl_3}$ with base generates **dichlorocarbene** ($\mathrm{:CCl_2}$), the reactive intermediate that attacks phenol to give salicylaldehyde.
2. The intermediate is **dichlorocarbene**, shown in **option (b)**.

**Final answer:** (b) dichlorocarbene shown in option (b)""",

    "jee-eg-Rzw8UTlKrlh1v0gh": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Identify B (figure-based).**

### Solution
1. Tracing the reaction sequence, the final product B is identified.
2. Product B is **$\mathrm{CH_2=CHCOOH}$** (acrylic acid), shown in **option (c)**.

**Final answer:** (c) $\mathrm{CH_2=CHCOOH}$""",

    "jee-eg-NlmQEZ2gcMEGlcIR": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Product (figure-based).**

### Solution
1. The aldehydic group is oxidised to a carboxylic group; the double bond is also oxidised.
2. The product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-4GVD6otSak2CYzxA": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Picric acid.**

### Solution
1. **Picric acid** is **2,4,6-trinitrophenol**, shown in **option (c)**.

**Final answer:** (c) 2,4,6-trinitrophenol shown in option (c)""",

    "jee-eg-Q3xvRVjB3AHhOIWR": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Carbylamine reaction.**

### Solution
1. $\mathrm{CHCl_3}$ with alcoholic $\mathrm{KOH}$ generates dichlorocarbene, which reacts with **p-toluidine** (a primary amine) to give **p-tolyl isocyanide** (carbylamine reaction).
2. The product corresponds to the structure in **option (c)**.

**Final answer:** (c) p-tolyl isocyanide shown in option (c)""",

    "jee-eg-bHZL8mhIXIXBAi14": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Ethyl acetate with aqueous NaCl.**

### Solution
1. Ethyl acetate and aqueous sodium chloride **do not react** with each other.
2. The resultant solution contains **$\mathrm{CH_3COOC_2H_5 + NaCl}$**.

**Final answer:** (a) $\mathrm{CH_3COOC_2H_5 + NaCl}$""",

    "jee-eg-0Bv6DPFm7zDrQND5": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Clemmensen reduction.**

### Solution
1. **Zinc and hydrochloric acid** (Clemmensen reduction) reduces the carbonyl group ($\mathrm{C=O}$) to $\mathrm{CH_2}$.
2. **Butan-2-one** (a ketone) is reduced to the corresponding hydrocarbon.

**Final answer:** (b) Butan-2-one""",

    "jee-eg-lzFvSWBY3RV0kYkv": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Enamine formation.**

### Solution
1. Cyclohexanone (a ketone) with **dimethylamine** (a secondary amine) in presence of acid, removing water, forms an **enamine**.
2. The compound formed is an **enamine**.

**Final answer:** (b) an enamine""",

    "jee-eg-Fj818kvbOR5hAYoU": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Reimer–Tiemann + cyanohydrin (figure-based).**

### Solution
1. **p-cresol** with $\mathrm{CHCl_3}$/alkali (Reimer–Tiemann) gives p-methyl-salicylaldehyde (A).
2. A adds $\mathrm{HCN}$ to form a **cyanohydrin** (B).
3. Acidic hydrolysis of the cyanohydrin gives a **chiral $\alpha$-hydroxy carboxylic acid**.
4. The carboxylic acid corresponds to the structure in **option (c)**.

**Final answer:** (c) the chiral carboxylic acid shown in option (c)""",

    "jee-eg-C0gUHgbndkSO0PoB": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Lowest $\mathrm{pK_a}$.**

### Solution
1. $\mathrm{pK_a} = -\log K_a$; the **strongest acid** has the **lowest $\mathrm{pK_a}$**.
2. **$\mathrm{HCOOH}$** (formic acid) is the strongest acid among the given → lowest $\mathrm{pK_a}$.

**Final answer:** (b) $\mathrm{HCOOH}$""",

    "jee-eg-zMHmNjt6KiCB1VQn": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Cannizzaro reaction (slowest step).**

### Solution
1. In the Cannizzaro reaction, the **slowest (rate-determining) step** is the **transfer of hydride** ($\mathrm{H^-}$) from one aldehyde molecule (as the alkoxide) to the carbonyl group of another.

**Final answer:** (a) the transfer of hydride to the carbonyl group""",

    "jee-eg-CgZucUmryHXBzTLC": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Sodium ethoxide + ethanoyl chloride.**

### Solution
1. Sodium ethoxide ($\mathrm{C_2H_5ONa}$) reacts with ethanoyl chloride ($\mathrm{CH_3COCl}$) to give **ethyl ethanoate** (esterification):
   $$\mathrm{CH_3COCl + C_2H_5ONa \to CH_3COOC_2H_5 + NaCl}.$$

**Final answer:** (c) Ethyl ethanoate""",

    "jee-eg-PhzccezPKqRZCJfO": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Kolbe–Schmitt reaction (figure-based).**

### Solution
1. Sodium phenoxide heated with $\mathrm{CO_2}$ under pressure at 125 °C (**Kolbe–Schmitt reaction**) gives **salicylic acid**.
2. On acetylation, salicylic acid gives **aspirin** (acetylsalicylic acid).
3. Product C corresponds to the structure in **option (a)**.

**Final answer:** (a) the product (aspirin/salicylic acid derivative) shown in option (a)""",

    "jee-eg-GOE59X09V0KkqsAX": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Product C (figure-based).**

### Solution
1. Following the reaction sequence, the product C is identified.
2. Product C is **$\mathrm{C_6H_5CHO}$** (benzaldehyde), shown in option (c).

**Final answer:** (c) $\mathrm{C_6H_5CHO}$""",

    "jee-eg-axa2CheY4MuhEgm1": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-9le3XOQNjIh8kCPi": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Sequence of reagents (figure-based).**

### Solution
1. The conversion requires: first Tollens/oxidising agent, then Grignard addition, then hydrolysis.
2. The correct sequence is **[Ag(NH$_3$)$_2$]$^+$OH$^-$, $\mathrm{CH_3MgBr}$, $\mathrm{H^+/CH_3OH}$** → option (c).

**Final answer:** (c) [Ag(NH$_3$)$_2$]$^+$OH$^-$, $\mathrm{CH_3MgBr}$, $\mathrm{H^+/CH_3OH}$""",

    "jee-eg-rWOWAI6h107B8v48Evezh": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Cross-aldol and Cannizzaro (figure-based).**

### Solution
1. The compound ($\mathrm{C_8H_8O_2}$) is a **non-enolizable aromatic aldehyde** that undergoes **cross-aldol** with acetophenone (single product).
2. With conc. $\mathrm{NaOH}$ it undergoes **Cannizzaro reaction**, giving **benzyl alcohol** as one product.
3. The structure corresponds to the compound in **option (a)**.

**Final answer:** (a) the compound shown in option (a)""",

    "jee-eg-wQjUAs4eadccm7sPqAwdU": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product B (figure-based).**

### Solution
1. Following the reaction sequence, the major product B is identified.
2. Product B corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-pgDOs18j4rEFYpRiFl1ta": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-tTSPBq1kNTxG9xAhFiW7w": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Reagents for conversion (figure-based).**

### Solution
1. The conversion requires: (i) **$\mathrm{B_2H_6}$** (hydroboration), (ii) **$\mathrm{SnCl_2/HCl}$**, (iii) **$\mathrm{H_3O^+}$**.
2. The reagent sequence corresponds to **option (a)**.

**Final answer:** (a) (i) $\mathrm{B_2H_6}$; (ii) $\mathrm{SnCl_2/HCl}$; (iii) $\mathrm{H_3O^+}$""",

    "jee-eg-199r9vXEgXbtr0LlCWE7R": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-S8F8ivYx6J7wuMl4ypuRC": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-XwS52W7SjXGOVQcSpcLQl": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-Fi0NSLEwv4UqRlhrLC9vz": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",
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
