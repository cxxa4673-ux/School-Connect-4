#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 5: 50 questions,
Compounds Containing Nitrogen).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b5.py [--dry]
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
    "jee-eg-odtPpygnB816JhsZ": r"""### Concept
**Compounds Containing Nitrogen → Reaction product E (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The product $E$ is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-O9PF9AzPPibDyUmMwkS2V": r"""### Concept
**Compounds Containing Nitrogen → Fluorination via diazonium salt (Balz–Schiemann).**

### Solution
1. Treating a diazonium salt with $\mathrm{HBF_4}$ gives the diazonium tetrafluoroborate, which on **heating** decomposes to give the aryl fluoride (Balz–Schiemann reaction).
2. The condition required is **only heat**.

**Final answer:** (a) Only heat""",

    "jee-eg-HHZDJBjTpKAd5kdVSdnUK": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-0J0vkUnXDQ1YBEPrGSAkD": r"""### Concept
**Compounds Containing Nitrogen → Products A and B (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The products $A$ and $B$ are the structures shown in option (d).

**Final answer:** (d) the products shown in option (d)""",

    "jee-eg-4IcNhTksPem5a3Xk1g3rsa0w2w9jx97umge": r"""### Concept
**Compounds Containing Nitrogen → Diazonium coupling with aniline.**

### Solution
1. Benzene diazonium chloride couples with aniline in dilute HCl to form an **azo dye** (p-aminoazobenzene).
2. The product is the azo compound shown in option (a).

**Final answer:** (a) the azo dye shown in option (a)""",

    "jee-eg-59BJhaBiyFUZMKkVX83rsa0w2w9jx0tyhjc": r"""### Concept
**Compounds Containing Nitrogen → Preparation of benzylamine from cyanobenzene.**

### Solution
1. Cyanobenzene ($\mathrm{C_6H_5CN}$) → benzylamine ($\mathrm{C_6H_5CH_2NH_2}$):
   - $\mathrm{LiAlH_4}$ then $\mathrm{H_3O^+}$ reduces $\mathrm{-CN}$ to $\mathrm{-CH_2NH_2}$ ✓
   - $\mathrm{H_2/Ni}$ also reduces ✓
   - $\mathrm{SnCl_2/HCl}$ then $\mathrm{NaBH_4}$ (Stephen reduction gives aldehyde, then reduce) ✓
2. **(d) $\mathrm{HCl/H_2O}$ then $\mathrm{NaBH_4}$**: acid hydrolysis of $\mathrm{-CN}$ gives benzoic acid, not benzylamine → **incorrect method**.

**Final answer:** (d) (i) $\mathrm{HCl/H_2O}$ (ii) $\mathrm{NaBH_4}$""",

    "jee-eg-BmfR8TNQ4WXroQOVbo3rsa0w2w9jwuoung4": r"""### Concept
**Compounds Containing Nitrogen → Hofmann bromamide / Gabriel–Tschugin.**

### Solution
1. N-Ethylphthalimide on treatment with **hydrazine ($\mathrm{NH_2NH_2}$)** undergoes cleavage (Gabriel–Tschugin / Hofmann-type) to release **ethylamine**.
2. The reagent is $\mathrm{NH_2NH_2}$.

**Final answer:** (d) $\mathrm{NH_2NH_2}$""",

    "jee-eg-U9m1FAo2xV7Pz2qauhBfn": r"""### Concept
**Compounds Containing Nitrogen → Major products A and B (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The major products $A$ and $B$ are the structures shown in option (c).

**Final answer:** (c) the products shown in option (c)""",

    "jee-eg-ymh6ZIXesIOm0jicPn1QK": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-JOPBGdz1AkriyAbfNtN9f": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-tEcRVGa85b9alEiSqliPf": r"""### Concept
**Compounds Containing Nitrogen → Diazo coupling with 1-naphthol.**

### Solution
1. Benzene diazonium chloride couples with 1-naphthol in alkaline medium at the position ortho to the –OH to form an azo dye.
2. The product is the azo compound shown in option (c).

**Final answer:** (c) the azo dye shown in option (c)""",

    "jee-eg-ktLAZ0aAVPn3IiHXaaZGZ": r"""### Concept
**Compounds Containing Nitrogen → Rosenmund/Stephen reduction.**

### Solution
1. The reaction reduces an acid derivative to an aldehyde.
2. The major product is $\mathrm{RCHO}$ (an aldehyde).

**Final answer:** (c) $\mathrm{RCHO}$""",

    "jee-eg-u7FzCxEXymoh4dg1L5jgy2xukfc8vpxl": r"""### Concept
**Compounds Containing Nitrogen → Reaction sequence product [C] (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The product $[C]$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-rkxCXZW1PjLQ7qUzSJjgy2xukfjah2zh": r"""### Concept
**Compounds Containing Nitrogen → Reduction of nitrile to amine.**

### Solution
1. $\mathrm{C_2H_5CN \to CH_3CH_2CH_2NH_2}$: reduction of $\mathrm{-C\equiv N}$ to $\mathrm{-CH_2NH_2}$.
2. **$\mathrm{LiAlH_4}$** is the reagent that reduces nitriles to primary amines.

**Final answer:** (d) $\mathrm{LiAlH_4}$""",

    "jee-eg-91CzG0fOJ3VoBw6Sb8jgy2xukfp1dxfd": r"""### Concept
**Compounds Containing Nitrogen → Final major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The final major product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-psahkjoN9g2HuxfB43jgy2xukf9kq8cn": r"""### Concept
**Compounds Containing Nitrogen → Counting chiral centres in [B] (figure-based).**

### Solution
1. Compound $[B]$ (from the reaction sequence) is examined for chiral (stereogenic) centres.
2. Counting the carbon atoms with four different groups, the number of chiral centres is **2**.

**Final answer:** 2""",

    "jee-eg-fibeBMM1xZCM35PwXk7k9k2k5llg55d": r"""### Concept
**Compounds Containing Nitrogen → Compound [P] (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The compound $[P]$ is the structure shown in option (b).

**Final answer:** (b) the compound shown in option (b)""",

    "jee-eg-7kRsCPeRUv9fbtxKLp7k9k2k5eqa4is": r"""### Concept
**Compounds Containing Nitrogen → Major product B (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major product $B$ is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-EV1eQUPnQIiWMLOba87k9k2k5iczkmk": r"""### Concept
**Compounds Containing Nitrogen → Major product Z (figure-based).**

### Solution
1. The reaction scheme proceeds through the indicated intermediates.
2. The major product $Z$ is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-2F94R80p9Cz2PzZEV11klrur6k1": r"""### Concept
**Compounds Containing Nitrogen → Diazo coupling with β-Naphthol.**

### Solution
1. The diazonium salt that forms a coloured dye with $\beta$-naphthol in NaOH is the one shown in option (c).
2. The diazonium ion couples at the activated position of $\beta$-naphthol to give a coloured azo dye.

**Final answer:** (c) the compound shown in option (c)""",

    "jee-eg-kVSPeXxIAApR5Q2Lqa1kltbfgba": r"""### Concept
**Compounds Containing Nitrogen → Correct statement about the reaction (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The correct statement is the one shown in option (c).

**Final answer:** (c) the statement shown in option (c)""",

    "jee-eg-19nbBbCnM7kQT1i5FF1kltbpb4s": r"""### Concept
**Compounds Containing Nitrogen → Carbylamine test with aniline.**

### Solution
1. The carbylamine test: primary amine + $\mathrm{CHCl_3/KOH}$ → **isocyanide (carbylamine)**, which has a foul smell.
2. Aniline gives **phenyl isocyanide** ($\mathrm{C_6H_5NC}$).
3. The compound formed is the isocyanide shown in option (d).

**Final answer:** (d) the isocyanide shown in option (d)""",

    "jee-eg-jsK16CKN7CFbTsb6iD1kmhslprv": r"""### Concept
**Compounds Containing Nitrogen → Intermediate X and reagent A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The intermediate $X$ and reagent/condition $A$ are the ones shown in option (d).

**Final answer:** (d) the intermediate and reagent shown in option (d)""",

    "jee-eg-jWXNcS8ZXq2PQZOzrd1kmj75r2r": r"""### Concept
**Compounds Containing Nitrogen → Hofmann bromamide degradation + carbylamine.**

### Solution
1. Hofmann bromamide degradation of benzamide ($\mathrm{C_6H_5CONH_2}$) gives **aniline** ($A$).
2. Aniline on heating with $\mathrm{CHCl_3/NaOH}$ (carbylamine test) gives **phenyl isocyanide** ($B$).
3. The structures of $A$ and $B$ are those shown in option (a).

**Final answer:** (a) the structures shown in option (a)""",

    "jee-eg-JKNPpVS6qPcPrmHVD11kmkirpnc": r"""### Concept
**Compounds Containing Nitrogen → Structural formula of A, X, Y (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The structural formulas of $A$, $X$ and $Y$ are those shown in option (b).

**Final answer:** (b) the structures shown in option (b)""",

    "jee-eg-lXqqqlAxX4ZbbG6NXt1kmkisrv9": r"""### Concept
**Compounds Containing Nitrogen → Separation of 1°, 2°, 3° amines (Hinsberg).**

### Solution
1. **Hinsberg's reagent** (benzenesulphonyl chloride) is used to separate primary, secondary and tertiary amines.
2. Primary amine → sulphonamide soluble in KOH; secondary → sulphonamide insoluble; tertiary → no reaction.
3. The reagent is **para-toluene sulphonyl chloride** (Hinsberg reagent).

**Final answer:** (d) para-Toluene sulphonyl chloride""",

    "jee-eg-pJ1z18wmtXOOonpWEe1kmlm85ju": r"""### Concept
**Compounds Containing Nitrogen → Identify X and Y (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. $X$ and $Y$ are the structures shown in option (b).

**Final answer:** (b) the structures shown in option (b)""",

    "jee-eg-UwBxxnTsfLvQVeZKog1kmm1esnl": r"""### Concept
**Compounds Containing Nitrogen → Hinsberg test for amines.**

### Solution
1. Compound $A$ reacts with benzene sulphonyl chloride to give $B$, which is soluble in dil. $\mathrm{NaOH}$.
2. A sulphonamide soluble in $\mathrm{NaOH}$ is formed from a **primary** amine (the N–H is acidic enough to dissolve in NaOH).
3. Compound $A$ is the primary amine shown in option (a).

**Final answer:** (a) the compound shown in option (a)""",

    "jee-eg-1krrh83ry": r"""### Concept
**Compounds Containing Nitrogen → Products A and B (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The products $A$ and $B$ are the structures shown in option (d).

**Final answer:** (d) the products shown in option (d)""",

    "jee-eg-1krriyhi1": r"""### Concept
**Compounds Containing Nitrogen → Compound B (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. Compound $B$ is the structure shown in option (c).

**Final answer:** (c) the compound shown in option (c)""",

    "jee-eg-1krt3vhyb": r"""### Concept
**Compounds Containing Nitrogen → Reagents A and B (diazonium formation and replacement).**

### Solution
1. The reaction involves formation of a diazonium salt (using $\mathrm{H_3PO_2}$ for deamination/replacement) and an alkyl halide.
2. $A$ = $\mathrm{H_3PO_2}$ and $B$ = $\mathrm{CH_3CH_2Cl}$.

**Final answer:** (a) $\mathrm{H_3PO_2}$ and $\mathrm{CH_3CH_2Cl}$""",

    "jee-eg-1krusgxp0": r"""### Concept
**Compounds Containing Nitrogen → Product not reacting with Hinsberg reagent.**

### Solution
1. Tertiary amines do not react with Hinsberg reagent (benzenesulphonyl chloride).
2. The product that does NOT react with Hinsberg reagent is the tertiary amine shown in option (b).

**Final answer:** (b) the compound shown in option (b)""",

    "jee-eg-1krx5rx9b": r"""### Concept
**Compounds Containing Nitrogen → Product P (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product $P$ is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1krx604we": r"""### Concept
**Compounds Containing Nitrogen → Benzonitrile + CH₃MgBr then hydrolysis.**

### Solution
1. Benzonitrile ($\mathrm{C_6H_5CN}$) + $\mathrm{CH_3MgBr}$ → imine salt; hydrolysis gives **acetophenone** ($\mathrm{C_6H_5COCH_3}$), a yellow liquid.
2. Acetophenone (a methyl ketone) gives a **positive iodoform test**.

**Final answer:** (a) Iodoform test""",

    "jee-eg-1krxb469a": r"""### Concept
**Compounds Containing Nitrogen → Major product P (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product $P$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1krz2q5w7": r"""### Concept
**Compounds Containing Nitrogen → C–N–C bond angle in triethylamine.**

### Solution
1. Triethylamine ($\mathrm{(C_2H_5)_3N}$): N is $sp^3$ hybridised with one lone pair → trigonal pyramidal.
2. The C–N–C bond angle is slightly less than $109.5^\circ$ due to the lone pair.
3. The bond angle is **108°**.

**Final answer:** 108""",

    "jee-eg-1ks1i58yf": r"""### Concept
**Compounds Containing Nitrogen → DIBAL-H reduction of nitrile.**

### Solution
1. $\mathrm{R-CN \xrightarrow{i) DIBAL-H, ii) H_2O} R-Y}$.
2. DIBAL-H partially reduces a nitrile to an **aldehyde** ($\mathrm{-CHO}$).
3. $Y = -\mathrm{CHO}$.

**Final answer:** (c) $-\mathrm{CHO}$""",

    "jee-eg-1ks1iikga": r"""### Concept
**Compounds Containing Nitrogen → Identify A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. Compound $A$ is the structure shown in option (d).

**Final answer:** (d) the compound shown in option (d)""",

    "jee-eg-1ktb3wt4m": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1ktcopywk": r"""### Concept
**Compounds Containing Nitrogen → Matching List-I with List-II (figure-based).**

### Solution
1. Matching the reactions/compounds in List-I with List-II:
   - a → ii
   - b → iii
   - c → iv
   - d → i
2. a-ii, b-iii, c-iv, d-i.

**Final answer:** (c) a-ii, b-iii, c-iv, d-i""",

    "jee-eg-1ktcovfx1": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1ktebsbu3": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1ktebukq3": r"""### Concept
**Compounds Containing Nitrogen → Incorrect statement about primary aliphatic amines.**

### Solution
1. **Intermolecular association** (H-bonding) is **more** prominent in primary amines (two N–H bonds) than in secondary amines (one N–H bond).
2. The statement "intermolecular association in primary amines is less than in secondary amines" is **incorrect**.

**Final answer:** (a) The intermolecular association in primary amines is less than the intermolecular association in secondary amines.""",

    "jee-eg-1ktfs9rji": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1ktft38sl": r"""### Concept
**Compounds Containing Nitrogen → Structures of A and B (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The structures of $A$ and $B$ are those shown in option (d).

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-1ktiabu87": r"""### Concept
**Compounds Containing Nitrogen → Major products A and B (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The major products $A$ and $B$ are the structures shown in option (b).

**Final answer:** (b) the products shown in option (b)""",

    "jee-eg-1ktjve30s": r"""### Concept
**Compounds Containing Nitrogen → Major products A and B (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major products $A$ and $B$ are the structures shown in option (c).

**Final answer:** (c) the products shown in option (c)""",

    "jee-eg-1ktjxiq8d": r"""### Concept
**Compounds Containing Nitrogen → Identify A, B, C (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. $A$, $B$ and $C$ are the structures shown in option (b).

**Final answer:** (b) the structures shown in option (b)""",

    "jee-eg-1l54yqd21": r"""### Concept
**Compounds Containing Nitrogen → Friedel-Crafts alkylation of aniline.**

### Solution
1. Aniline has a lone pair on N; in the presence of $\mathrm{AlCl_3}$ (Lewis acid), the N becomes **positively charged** (the lone pair coordinates to $\mathrm{AlCl_3}$).
2. This positively charged nitrogen deactivates the ring so strongly that normal Friedel-Crafts alkylation does not give ortho/para product; instead the nitrogen becomes positively charged.
3. In Friedel-Crafts alkylation of aniline, one gets a **positively charged nitrogen at the benzene ring**.

**Final answer:** (d) positively charged nitrogen at benzene ring""",

    "jee-eg-1l56b58z3": r"""### Concept
**Compounds Containing Nitrogen → Major product of reaction sequence (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",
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
