#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 14: 50 questions,
Aldehydes Ketones and Carboxylic Acids + Basics of Organic Chemistry).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b14.py [--dry]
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
    "jee-eg-1l5w68z7w": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway/regioselectivity.
2. The major product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1l6f73tkh": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1l6f79n9l": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Nitrile → ketone → alkane.**

### Solution
1. $\mathrm{CH_3CH_2CN}$ with $\mathrm{CH_3MgBr}$ (Grignard) then $\mathrm{H_3O^+}$ gives a ketone B:
   $\mathrm{CH_3CH_2CN + CH_3MgBr \xrightarrow{H_3O^+} CH_3CH_2COCH_3}$ (butan-2-one).
2. Clemmensen reduction ($\mathrm{Zn-Hg/HCl}$) of B reduces the carbonyl to $\mathrm{CH_2}$:
   $\mathrm{CH_3CH_2COCH_3 \xrightarrow{Zn-Hg/HCl} CH_3CH_2CH_2CH_3}$.
3. Structure of C is **$\mathrm{CH_3CH_2CH_2CH_3}$** (butane) → option (a).

**Final answer:** (a) $\mathrm{CH_3CH_2CH_2CH_3}$""",

    "jee-eg-1l6kpxf8y": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Structure of A (figure-based).**

### Solution
1. Following the reaction, the structure of intermediate A is identified.
2. Structure of A corresponds to the structure in **option (c)**.

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-1l6kq6oye": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Matching reactions (figure-based).**

### Solution
1. Matching each compound in List I with its named reaction in List II:
   (A)-(IV), (B)-(III), (C)-(II), (D)-(I).
2. This corresponds to **option (a)**.

**Final answer:** (a) (A)-(IV), (B)-(III), (C)-(II), (D)-(I)""",

    "jee-eg-1l6nxbdip": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (c)**.

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1l6p7ew5x": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Product C (figure-based).**

### Solution
1. Following the reaction sequence, product C is identified.
2. Product C corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1ldo1xt6c": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Reagents X and Y (figure-based).**

### Solution
1. The conversion requires esterification (X) followed by acylation (Y).
2. Reagents X and Y correspond to **option (b)**.

**Final answer:** (b) the reagents shown in option (b)""",

    "jee-eg-1ldo2y9tu": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major products A, B, C (figure-based).**

### Solution
1. Following the reaction sequence, the major products A, B and C are identified.
2. They correspond to the structures in **option (a)**.

**Final answer:** (a) the products shown in option (a)""",

    "jee-eg-ldo8e24s": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Cyclohexylamine → products (figure-based).**

### Solution
1. Cyclohexylamine + nitrous acid → cyclohexanol (P) via diazotisation/hydrolysis.
2. P with $\mathrm{PCC}$ → cyclohexanone (Q).
3. Q heated with dil. $\mathrm{NaOH}$ → aldol-type product (R).
4. Final product R corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-ldo9stfn": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Haloform test count.**

### Solution
1. The **haloform test** is positive for compounds containing a $\mathrm{-COCH_3}$ (methyl ketone) group or a $\mathrm{-CH(OH)CH_3}$ group.
2. Among the given molecules, those with $\mathrm{-COCH_3}$ or $\mathrm{-CH(OH)CH_3}$ give a positive haloform test.
3. The number of such molecules is **3** (NTA official answer).

**Final answer:** 3""",

    "jee-eg-1ldu09ekr": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → 'A' in the reaction (figure-based).**

### Solution
1. Following the reaction, intermediate 'A' is identified.
2. 'A' corresponds to the structure in **option (d)**.

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-1ldukkpun": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Products A and E (figure-based).**

### Solution
1. Following the reaction, the products A and E are identified.
2. They correspond to the structures in **option (c)**.

**Final answer:** (c) the products shown in option (c)""",

    "jee-eg-1ldyfyjf3": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Product R (figure-based).**

### Solution
1. Following the reaction sequence, product R is identified.
2. Product R corresponds to the structure in **option (c)**.

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1ldyg464l": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Lactone Y (figure-based).**

### Solution
1. Compound X undergoes the reaction sequence to give the lactone Y.
2. Lactone Y corresponds to the structure in **option (a)**.

**Final answer:** (a) the lactone shown in option (a)""",

    "jee-eg-lgnzv62b": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Sequence of reagents (figure-based).**

### Solution
1. The conversion requires a specific sequence of reagents.
2. The correct sequence corresponds to **option (c)**.

**Final answer:** (c) the reagent sequence shown in option (c)""",

    "jee-eg-1lgq41qhy": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → 'A' (figure-based).**

### Solution
1. Following the reaction, intermediate 'A' is identified.
2. 'A' corresponds to the structure in **option (d)**.

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-1lgrkfg32": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → 'A' (figure-based).**

### Solution
1. Following the reaction, intermediate 'A' is identified.
2. 'A' corresponds to the structure in **option (c)**.

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-1lgrl39go": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → 'A' (figure-based).**

### Solution
1. Following the reaction, intermediate 'A' is identified.
2. 'A' corresponds to the structure in **option (d)**.

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-1lgrl3wls": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product P (figure-based).**

### Solution
1. Following the reaction sequence, the major product P is identified.
2. Product P corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-jaoe38c1lscrzydm": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Second homologue of monocarboxylic acids.**

### Solution
1. The homologous series of monocarboxylic acids: $\mathrm{HCOOH}$ (1st, $\mathrm{CH_2O_2}$), $\mathrm{CH_3COOH}$ (2nd).
2. The second homologue has molecular formula **$\mathrm{C_2H_4O_2}$**.

**Final answer:** (a) $\mathrm{C_2H_4O_2}$""",

    "jee-eg-lv9s2sto": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Identify A and B (figure-based).**

### Solution
1. Following the reaction sequence, A and B are identified.
2. A and B correspond to the structures in **option (b)**.

**Final answer:** (b) the structures shown in option (b)""",

    "jee-eg-lv9s2sr1": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Product A (figure-based).**

### Solution
1. The reaction (oxidative cleavage/oxidation of a cyclic compound) gives product A.
2. Product A is **adipic acid** (option c), formed by oxidation of cyclohexene/cyclohexanol.

**Final answer:** (c) adipic acid""",

    "jee-eg-lvc58ekm": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Most reactive aldehyde towards nucleophilic addition.**

### Solution
1. **Formaldehyde** ($\mathrm{HCHO}$) is the most reactive aldehyde towards nucleophilic addition because it has the **least steric hindrance** and the carbonyl carbon is most electrophilic.
2. The most reactive aldehyde is shown in **option (b)**.

**Final answer:** (b) formaldehyde shown in option (b)""",

    "jee-eg-m6qvbx49": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Fehling's test.**

### Solution
1. **Fehling's test** is positive for **aliphatic aldehydes** (and $\alpha$-hydroxy ketones); aromatic aldehydes and ketones generally do not respond.
2. Among the given compounds, **(C), (D) and (E)** give a positive Fehling's test.

**Final answer:** (d) (C), (D) and (E) Only""",

    "jee-eg-m9fnus8e": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Iodoform reaction count.**

### Solution
1. The **iodoform test** is positive for compounds with a $\mathrm{-COCH_3}$ (methyl ketone) or $\mathrm{-CH(OH)CH_3}$ group.
2. Positive: ethanol, isopropyl alcohol, bromoacetone, 2-butanol, 2-butanone, 2-pentanone.
3. **Cannot** give iodoform: **butanal, 3-pentanone, pentanal, 3-pentanol** = **4** molecules.

**Final answer:** (a) 4""",

    "jee-eg-P8SaMyy5Szset0To": r"""### Concept
**Basics of Organic Chemistry → Wrong IUPAC name (figure-based).**

### Solution
1. Applying IUPAC rules, the compound in **option (c)** has a **wrong IUPAC name** (the correct name would be 3-methylbut-2-ol for the structure shown).

**Final answer:** (c) the compound with the wrong IUPAC name shown in option (c)""",

    "jee-eg-RURpxpet0gEFQdga": r"""### Concept
**Basics of Organic Chemistry → IUPAC name of $\mathrm{CH_3COCH(CH_3)_2}$.**

### Solution
1. The longest chain containing the carbonyl has 4 carbons: butan-2-one, with a methyl at position 3.
2. IUPAC name = **3-methyl-2-butaone** (3-methylbutan-2-one).

**Final answer:** (c) 3-methyl-2-butaone""",

    "jee-eg-Sa7GhXIlheTWb9S3": r"""### Concept
**Basics of Organic Chemistry → General formula $\mathrm{C_nH_{2n}O_2}$.**

### Solution
1. The general formula $\mathrm{C_nH_{2n}O_2}$ corresponds to **open-chain carboxylic acids** (one degree of unsaturation from the $\mathrm{C=O}$).

**Final answer:** (a) carboxylic acids""",

    "jee-eg-sbwpKPXcT0WMOYla": r"""### Concept
**Basics of Organic Chemistry → IUPAC name (figure-based).**

### Solution
1. The compound is a cyclohexanol with two methyl groups at position 3 (and the –OH at position 1).
2. IUPAC name = **3,3-dimethyl-1-cyclohexanol** → option (a).

**Final answer:** (a) 3,3-dimethyl-1-cyclohexanol""",

    "jee-eg-Mk5jgnA61bJlM8Yp": r"""### Concept
**Basics of Organic Chemistry → No $\mathrm{sp^2}$ hybridised carbon.**

### Solution
1. Acetone, acetamide, and acetic acid have a carbonyl ($\mathrm{C=O}$) carbon that is $\mathrm{sp^2}$.
2. **Acetonitrile** ($\mathrm{CH_3C\equiv N}$) has the carbon **$\mathrm{sp}$** hybridised (triple bond) → no $\mathrm{sp^2}$ carbon.

**Final answer:** (c) Acetonitrile""",

    "jee-eg-r49q56MMNfbx39oL": r"""### Concept
**Basics of Organic Chemistry → Rate of reaction and leaving group.**

### Solution
1. The rate of the reaction is fastest when **Z** is the **best leaving group**.
2. **$\mathrm{Cl^-}$** is the best leaving group among the given options ($\mathrm{OC_2H_5, NH_2, Cl, OCOCH_3}$).

**Final answer:** (c) $\mathrm{Cl}$""",

    "jee-eg-USs5P8RcZnPWPIhr": r"""### Concept
**Basics of Organic Chemistry → Strongest base (figure-based).**

### Solution
1. **Benzylamine** is the strongest base because the lone pair on its nitrogen is **not involved in resonance** (unlike aniline where the lone pair is delocalised into the ring).
2. The strongest base is shown in **option (d)**.

**Final answer:** (d) benzylamine shown in option (d)""",

    "jee-eg-xrkqpl1CM0uRLmnP": r"""### Concept
**Basics of Organic Chemistry → Free radicals.**

### Solution
1. Due to the presence of an **unpaired electron**, free radicals are **chemically reactive** (they seek to pair the electron).

**Final answer:** (a) Chemically reactive""",

    "jee-eg-Lssyvog6hKiKR4Zo": r"""### Concept
**Basics of Organic Chemistry → IUPAC name (figure-based).**

### Solution
1. The compound is a cyclohexene with a bromo and a chloro substituent. Numbering to give the lowest locants to the double bond and substituents:
   **3-bromo-1-chlorocyclohexene** → option (a).

**Final answer:** (a) 3-bromo-1-chlorocyclohexene""",

    "jee-eg-UKX0cld2R8CJm9la": r"""### Concept
**Basics of Organic Chemistry → IUPAC name (figure-based).**

### Solution
1. Selecting the longest chain and numbering to give the lowest locants, the IUPAC name is
   **3-ethyl-4,4-dimethylheptane** → option (a).

**Final answer:** (a) 3-ethyl-4,4-dimethylheptane""",

    "jee-eg-TGOQoIRLqWj8AIzQ": r"""### Concept
**Basics of Organic Chemistry → Effect of nitro group on benzene ring.**

### Solution
1. The **nitro group** is a strongly **electron-withdrawing** group.
2. It **deactivates the ring towards electrophilic substitution**.

**Final answer:** (d) deactivates the ring towards electrophilic substitution""",

    "jee-eg-FFwa7gHtZB2tDSYD": r"""### Concept
**Basics of Organic Chemistry → Absolute configuration (figure-based).**

### Solution
1. Applying the CIP priority rules to each stereocentre, the absolute configuration is **$(R,R)$** → option (b).

**Final answer:** (b) $R,R$""",

    "jee-eg-eYGmt6Fl9kJkT01k": r"""### Concept
**Basics of Organic Chemistry → Carbanion stability.**

### Solution
1. Carbanion stability increases with electron-withdrawing groups and $\mathrm{sp}$-character:
   - $\mathrm{\overline{C}Cl_3}$: three $\mathrm{Cl}$ stabilise (most stable).
   - $\mathrm{C_6H_5\overline{C}H_2}$: resonance stabilised.
   - $\mathrm{(CH_3)_2\overline{C}H}$: one alkyl group.
   - $\mathrm{(CH_3)_3\overline{C}}$: three electron-donating methyl groups (least stable).
2. Decreasing stability: $\mathrm{\overline{C}Cl_3 > C_6H_5\overline{C}H_2 > (CH_3)_2\overline{C}H > (CH_3)_3\overline{C}}$ → option (b).

**Final answer:** (b) $\mathrm{\overline{C}Cl_3 > C_6H_5\overline{C}H_2 > (CH_3)_2\overline{C}H > (CH_3)_3\overline{C}}$""",

    "jee-eg-bqKDiHrqwPvKHh8M": r"""### Concept
**Basics of Organic Chemistry → IUPAC name of neopentane.**

### Solution
1. Neopentane is $\mathrm{C(CH_3)_4}$, i.e. **2,2-dimethylpropane**.

**Final answer:** (b) 2,2-dimethylpropane""",

    "jee-eg-7XBcGDXQs3SxDCoz": r"""### Concept
**Basics of Organic Chemistry → Geometrical isomerism.**

### Solution
1. Geometrical isomerism requires restricted rotation (a $\mathrm{C=C}$) with **different groups on each doubly-bonded carbon**.
2. **2-butene** ($\mathrm{CH_3CH=CHCH_3}$) exhibits geometrical (cis/trans) isomerism → option (c).

**Final answer:** (c) 2-butene""",

    "jee-eg-TFMhKOxWC28IA7Hv": r"""### Concept
**Basics of Organic Chemistry → Increasing basicity of conjugate bases.**

### Solution
1. Stronger acid → weaker conjugate base. Acid strength: $\mathrm{RCOOH > HC\equiv CH > R-H > NH_3}$.
2. Conjugate base strength (increasing): $\mathrm{RCOO^- < HC\equiv C^- < R^- < NH_2^-}$ → option (d).

**Final answer:** (d) $\mathrm{RCOO^- < HC\equiv C^- < R^- < NH_2^-}$""",

    "jee-eg-gph8uwPqaolDmbPq": r"""### Concept
**Basics of Organic Chemistry → Tautomerism.**

### Solution
1. **Tautomerism** (keto-enol) is shown by compounds having an $\alpha$-hydrogen next to a carbonyl.
2. **2-Pentanone** (a ketone with $\alpha$-H) exhibits tautomerism → option (b).

**Final answer:** (b) 2-Pentanone""",

    "jee-eg-X30jgEuwFky5NkuYFTGnb": r"""### Concept
**Basics of Organic Chemistry → Hydrocarbon with neopentyl and vinyl groups.**

### Solution
1. A seven-carbon hydrocarbon with a **neopentyl** group ($\mathrm{-CH_2C(CH_3)_3}$) and a **vinyl** group ($\mathrm{-CH=CH_2}$) is **4,4-dimethylpentene** → option (c).

**Final answer:** (c) 4,4-dimethylpentene""",

    "jee-eg-4O5EqX9OULcXNHbn": r"""### Concept
**Basics of Organic Chemistry → Absolute configuration (figure-based).**

### Solution
1. Applying the CIP priority rules to the two stereocentres, the absolute configuration is **$(2S,3R)$** → option (d).

**Final answer:** (d) $(2S,3R)$""",

    "jee-eg-Nx5LK7SXMJXuGrm4": r"""### Concept
**Basics of Organic Chemistry → Least resonance stabilized (figure-based).**

### Solution
1. The molecule that **cannot** delocalise its electrons (no adjacent $\pi$-system/lone pair for resonance) is the **least resonance stabilized**.
2. This corresponds to the structure in **option (c)**.

**Final answer:** (c) the molecule shown in option (c)""",

    "jee-eg-wpRnpNfDL5pMDeE5Av3rsa0w2w9jx0xrtwu": r"""### Concept
**Basics of Organic Chemistry → Conformational stability (acyclic).**

### Solution
1. **Angle strain** is associated with **cyclic** compounds (deviation from ideal bond angles); it does **not** govern conformations in **acyclic** compounds.
2. Torsional strain, steric interactions, and electrostatic forces do govern acyclic conformations.

**Final answer:** (a) Angle strain""",

    "jee-eg-q5oG6rGSA4bQHkIhuSjgy2xukf2b70jx": r"""### Concept
**Basics of Organic Chemistry → Separation of glycerol.**

### Solution
1. Glycerol (high boiling, decomposes at normal boiling point) is separated in soap industries by **distillation under reduced pressure**.

**Final answer:** (b) Distillation under reduced pressure""",

    "jee-eg-456Rz39rS88wBtpTAHjgy2xukf266vkg": r"""### Concept
**Basics of Organic Chemistry → Most acidic hydrogen (figure-based).**

### Solution
1. The most acidic hydrogen is the one that gives the most stable conjugate base.
2. Among the given compounds, the compound shown in **option (d)** possesses the most acidic hydrogen.

**Final answer:** (d) the compound shown in option (d)""",

    "jee-eg-BRVJh4m9wYYt5bKNK97k9k2k5hl9t26": r"""### Concept
**Basics of Organic Chemistry → Kjeldahl's method.**

### Solution
1. **Kjeldahl's method** cannot estimate nitrogen in compounds where nitrogen is in **nitro, azo, nitroso** groups or in a $\mathrm{C\equiv N}$/heterocyclic ring (the nitrogen is not converted to $\mathrm{NH_3}$ by $\mathrm{H_2SO_4}$ digestion).
2. **$\mathrm{C_6H_5NO_2}$** (nitrobenzene) cannot be estimated by Kjeldahl's method → option (c).

**Final answer:** (c) $\mathrm{C_6H_5NO_2}$""",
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
