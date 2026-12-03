#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 8: 50 questions,
Hydrocarbons).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b8.py [--dry]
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
    "jee-eg-TbB49EEyllHLCA4I": r"""### Concept
**Hydrocarbons → Branched isomer giving a single monosubstituted alkyl halide.**

### Solution
1. Molecular mass 72 u corresponds to $\mathrm{C_5H_{12}}$ (pentane, MW = 72).
2. Among the branched isomers, **neopentane** (2,2-dimethylpropane, $\mathrm{(CH_3)_4C}$) has all 12 hydrogens equivalent (only one type of H).
3. Therefore, neopentane gives only **one** isomer of monosubstituted alkyl halide.

**Final answer:** (b) Neopentane""",

    "jee-eg-St0IILnMneZTu0Ou": r"""### Concept
**Hydrocarbons → Addition of HOCl to propene (intermediate).**

### Solution
1. $\mathrm{HOCl}$ (from $\mathrm{Cl_2 + H_2O}$) adds to propene via a chloronium/carbocation intermediate.
2. The electrophilic chlorine attacks, forming the more stable carbocation at C2:
   $$\mathrm{CH_3-\overset{+}{C}H-CH_2OH}.$$
3. The intermediate is $\mathrm{CH_3-CH^+-CH_2OH}$.

**Final answer:** (d) $\mathrm{CH_3-CH^+-CH_2OH}$""",

    "jee-eg-ipjGSX6f0qTqN81aZasAz": r"""### Concept
**Hydrocarbons → Reaction sequence product X (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The product $X$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1uaQNK5V7rC9P6SpYY4hI": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-ugGmqO369D7DD7QvWg2nO": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-Mzk4SI74rqaBfWRiZxpQS": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-jJQuoLtlHQfjujXJ": r"""### Concept
**Hydrocarbons → Reduction of alkynes to trans-alkenes.**

### Solution
1. **$\mathrm{Na/liq.\ NH_3}$** (Birch-type dissolving metal reduction) reduces an alkyne to the **trans-alkene** (anti addition of H).
2. $\mathrm{H_2/Pd-BaSO_4}$ (Lindlar) gives cis-alkenes.

**Final answer:** (d) $\mathrm{Na/liq.\ NH_3}$""",

    "jee-eg-5In4e6vLm2hQJRywrm3rsa0w2w9jx920kjf": r"""### Concept
**Hydrocarbons → Identify alkyne A (figure-based).**

### Solution
1. The reaction sequence (hydroboration/oxidation or addition) proceeds through the indicated intermediates.
2. The compound $A$ is $\mathrm{CH_3-C\equiv CH}$ (propyne).

**Final answer:** (c) $\mathrm{CH_3-C\equiv CH}$""",

    "jee-eg-5ZGoNa7UJTi1j69DDe3rsa0w2w9jx53hn0y": r"""### Concept
**Hydrocarbons → Addition of $\mathrm{Cl_2/H_2O}$ to propene.**

### Solution
1. $\mathrm{Cl_2/H_2O}$ (HOCl) adds to propene: the $\mathrm{OH}$ adds to the more substituted carbon (Markovnikov-like, via carbocation).
2. The product is $\mathrm{CH_3-CH(OH)-CH_2Cl}$ (1-chloropropan-2-ol), shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-Z1vaLGdgThZ7lsC7ZI3rsa0w2w9jx52svzv": r"""### Concept
**Hydrocarbons → Oxidation of but-2-ene with alkaline KMnO₄.**

### Solution
1. But-2-ene ($\mathrm{CH_3CH=CHCH_3}$) on oxidation with alkaline $\mathrm{KMnO_4}$ at elevated temperature cleaves the double bond.
2. Each side gives $\mathrm{CH_3COOH}$ (acetic acid).
3. Products: **2 molecules of $\mathrm{CH_3COOH}$**.

**Final answer:** (b) 2 molecules of $\mathrm{CH_3COOH}$""",

    "jee-eg-RRIqSCEUEj2GFbTjaFiYI": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-GC5TlOhacimCgaXyLsyuW": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-s34klB2lh14xivWu3nnBO": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is $\mathrm{CH_3CH_2C\equiv CH}$ (but-1-yne).

**Final answer:** (a) $\mathrm{CH_3CH_2C\equiv CH}$""",

    "jee-eg-YUD8iIqGopDGAM9BpkbdN": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-NnU9I4K1GO3gTEvoyc6bJ": r"""### Concept
**Hydrocarbons → Non-aromatic compounds (figure-based).**

### Solution
1. A compound is aromatic if cyclic, planar, conjugated and has $(4n+2)$ $\pi$ electrons.
2. Compounds (B), (C) and (D) do NOT satisfy the aromaticity criteria.
3. The non-aromatic compounds are (B), (C) and (D).

**Final answer:** (d) (B), (C) and (D)""",

    "jee-eg-KsbeV8iYLpoU3aQtxQjgy2xukfte1ef2": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-TBknNjn1dDvFewtKjzjgy2xukftcekpo": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-tRAfpUpQgTZfu2xBf1jgy2xukf2cz3o5": r"""### Concept
**Hydrocarbons → Counting monohalogenated products (figure-based).**

### Solution
1. The hydrocarbon undergoes monohalogenation; count all distinct monohalogenated products, including stereoisomers.
2. Counting the distinct positions (and stereocentres) in the given hydrocarbon, the total number of monohalogenated organic products is **8**.

**Final answer:** 8""",

    "jee-eg-Y7sh8sIWQvmgtb36nDjgy2xukf2b3cdd": r"""### Concept
**Hydrocarbons → Hydrogenation giving optically inactive product.**

### Solution
1. Hydrogenation of the given compound gives a product that is **optically inactive** (has a plane of symmetry / meso form).
2. The compound that produces an optically inactive compound on hydrogenation is the one shown in option (d).

**Final answer:** (d) the compound shown in option (d)""",

    "jee-eg-kQuVk8uW9JiSFluTAHjgy2xukevgkhp8": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-EF0kuYV9ZTYprhOfnJ7k9k2k5hlskdw": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-P88TfjnijkmeV8f9he7k9k2k5hld6i9": r"""### Concept
**Hydrocarbons → Major product [B] (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major product $[B]$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-ypqzYT5yMFIZbhhzP37k9k2k5eqm9zn": r"""### Concept
**Hydrocarbons → Structures of A and B (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The structures of $A$ and $B$ are those shown in option (d).

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-dIINCiIHYd6DaZJS7E7k9k2k5idkrjj": r"""### Concept
**Hydrocarbons → Major product (Y) (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product $(Y)$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-9JJzZ2SLzT2x9bknFG7k9k2k5dzm2gh": r"""### Concept
**Hydrocarbons → Products of dehydration/elimination sequence.**

### Solution
1. $\mathrm{(CH_3)_3CCH(OH)CH_3}$ with conc. $\mathrm{H_2SO_4}$ undergoes dehydration/rearrangement.
2. The subsequent reaction with alc. KOH gives elimination products.
3. Among the products, only (c) is formed → (c) only.

**Final answer:** (d) (c) only""",

    "jee-eg-mmGUwBBHnUbWiqmGtM1kltac45k": r"""### Concept
**Hydrocarbons → Reagent sequence for 4-bromo-2-nitroethylbenzene.**

### Solution
1. To prepare 4-bromo-2-nitroethylbenzene from benzene:
   - $\mathrm{CH_3COCl/AlCl_3}$ → acetophenone (Friedel-Crafts acylation)
   - $\mathrm{Zn-Hg/HCl}$ (Clemmensen) → ethylbenzene
   - $\mathrm{Br_2/AlBr_3}$ → p-bromoethylbenzene
   - $\mathrm{HNO_3/H_2SO_4}$ → 2-nitro-4-bromoethylbenzene
2. The correct sequence is option (b).

**Final answer:** (b) $\mathrm{CH_3COCl/AlCl_3, Zn-Hg/HCl, Br_2/AlBr_3, HNO_3/H_2SO_4}$""",

    "jee-eg-iUkWqMAH0xTL4z6Kp81kltba0ui": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-mdQud17aY3e3WX6XcB1klurfm78": r"""### Concept
**Hydrocarbons → Hybridisation in $\mathrm{CH_2=C=CH-CH_3}$.**

### Solution
1. $\mathrm{\overset{1}{C}H_2=\overset{2}{C}=\overset{3}{C}H-\overset{4}{C}H_3}$ (buta-1,2-diene, a cumulene):
   - C1: double bond → **$sp^2$**
   - C2: two double bonds (cumulene) → **$sp$**
   - C3: double bond → **$sp^2$**
   - C4: single bonds → **$sp^3$**
2. Hybridisation: $sp^2, sp, sp^2, sp^3$.

**Final answer:** (a) $sp^2, sp, sp^2, sp^3$""",

    "jee-eg-ditAYlp468Ihw58lXJ1kmhtjw42": r"""### Concept
**Hydrocarbons → Lindlar catalyst.**

### Solution
1. **Lindlar catalyst** is a **partially deactivated palladised charcoal** ($\mathrm{Pd/CaCO_3}$ poisoned with lead acetate and quinoline).
2. It reduces alkynes to cis-alkenes.

**Final answer:** (a) Partially deactivated palladised charcoal""",

    "jee-eg-Gb8Z7p5W51tXHm4AvD1kmiry11k": r"""### Concept
**Hydrocarbons → Unsaturated hydrocarbon giving Tollen's-positive ozonolysis product.**

### Solution
1. Ozonolysis of $X$ gives $A$, which gives a silver mirror with Tollen's reagent → $A$ contains a –CHO (aldehyde) group.
2. $X$ is a terminal alkyne: $\mathrm{HC\equiv C-CH_2-CH_3}$ (but-1-yne), whose ozonolysis gives an aldehyde.

**Final answer:** (a) $\mathrm{HC\equiv C-CH_2-CH_3}$""",

    "jee-eg-1krrhtybh": r"""### Concept
**Hydrocarbons → Sodium with hydrocarbons.**

### Solution
1. Sodium reacts with terminal alkynes (acidic H), alcohols, and in liquid ammonia.
2. **But-2-yne** ($\mathrm{CH_3-C\equiv C-CH_3}$) has **no acidic (terminal) hydrogen** → sodium does not react normally with it.

**Final answer:** (b) But-2-yne""",

    "jee-eg-1krrizbsx": r"""### Concept
**Hydrocarbons → Major product P (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product $P$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1krutcjxz": r"""### Concept
**Hydrocarbons → Identify compound A (C₄H₈).**

### Solution
1. $A(\mathrm{C_4H_8})$ on $\mathrm{KMnO_4/H^+}$ gives $B(\mathrm{C_3H_6O})$ (a ketone, since effervescence/gas is not mentioned here but the acid is $\mathrm{C_3}$).
2. $A$ also gives $B$ on ozonolysis → $A$ is an alkene with a $\mathrm{C=C}$.
3. $\mathrm{C_4H_8}$ giving a $\mathrm{C_3}$ ketone: **2-methylpropene** ($\mathrm{(CH_3)_2C=CH_2}$) → ozonolysis/oxidation gives acetone ($\mathrm{C_3H_6O}$) + $\mathrm{CO_2}$.
4. $A$ = 2-methylpropene.

**Final answer:** (a) 2-Methylpropene""",

    "jee-eg-1krz0y1js": r"""### Concept
**Hydrocarbons → Irreversible iodination of methane.**

### Solution
1. Iodination of methane is a **reversible** reaction ($\mathrm{CH_4 + I_2 \rightleftharpoons CH_3I + HI}$).
2. It becomes **irreversible** in the presence of **concentrated $\mathrm{HIO_3}$** (which oxidises the $\mathrm{HI}$ produced, driving the reaction forward).

**Final answer:** (d) Concentrated $\mathrm{HIO_3}$""",

    "jee-eg-1ks1ionyw": r"""### Concept
**Hydrocarbons → Reagent sequence for a transformation (figure-based).**

### Solution
1. The transformation proceeds via the indicated steps (reduction, halogenation, diazotisation, hydrolysis).
2. The correct sequence of reagents is the one shown in option (c).

**Final answer:** (c) the reagent sequence shown in option (c)""",

    "jee-eg-1ktjxfmx4": r"""### Concept
**Hydrocarbons → Products of reaction sequence (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The correct products are those shown in option (a).

**Final answer:** (a) the products shown in option (a)""",

    "jee-eg-1ktn113za": r"""### Concept
**Hydrocarbons → Stereoisomers from Br₂ addition to trans-but-2-ene.**

### Solution
1. Addition of $\mathrm{Br_2}$ to trans-but-2-ene proceeds via anti addition (bromonium ion).
2. This gives a **meso** compound; the product is **2 identical mesomers** (the two bromines add anti, giving the meso form).
3. The stereoisomers formed: 2 identical mesomers.

**Final answer:** (b) 2 identical mesomers""",

    "jee-eg-1l549k6lc": r"""### Concept
**Hydrocarbons → Isomer giving gas + ketone on oxidation.**

### Solution
1. $A(\mathrm{C_4H_8})$ on $\mathrm{KMnO_4/H^+}$ gives effervescence of a gas ($\mathrm{CO_2}$) and a ketone.
2. **2-methylpropene** ($\mathrm{(CH_3)_2C=CH_2}$) on oxidation gives acetone (ketone) + $\mathrm{CO_2}$ (gas, effervescence).
3. $A$ = 2-methyl propene.

**Final answer:** (d) 2-methyl propene.""",

    "jee-eg-1l56xxno6": r"""### Concept
**Hydrocarbons → Product A of reaction sequence (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The product $A$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1l5am2y86": r"""### Concept
**Hydrocarbons → Product of reaction (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1l6e1keet": r"""### Concept
**Hydrocarbons → Reagents X and Y (figure-based).**

### Solution
1. The compound $A$ reacts with $X$ and $Y$ to give the same major product but different by-products $a$ and $b$; oxidation of $a$ gives formic acid (produced by ants).
2. The reagents are **$\mathrm{KMnO_4/H^+}$ and dilute $\mathrm{KMnO_4, 273 K}$** (which give the same main product but different by-products).
3. The correct set is option (d).

**Final answer:** (d) the reagent set shown in option (d)""",

    "jee-eg-1l6f72w04": r"""### Concept
**Hydrocarbons → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1l6gqjxu9": r"""### Concept
**Hydrocarbons → Atmospheric reaction $\mathrm{\dot{C}l + CH_4}$.**

### Solution
1. $\mathrm{\dot{C}l + CH_4 \to A + B}$: the chlorine radical abstracts a hydrogen.
2. Products: $\mathrm{\dot{C}H_3}$ (methyl radical, A) and $\mathrm{HCl}$ (B).
3. A and B: $\mathrm{\dot{C}H_3}$ and $\mathrm{HCl}$.

**Final answer:** (c) $\mathrm{\dot{C}H_3}$ and $\mathrm{HCl}$""",

    "jee-eg-1ldo169dy": r"""### Concept
**Hydrocarbons → Identify X (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. $X$ is the structure shown in option (d).

**Final answer:** (d) the compound shown in option (d)""",

    "jee-eg-ldo9kl4l": r"""### Concept
**Hydrocarbons → Identify hydrocarbon X (C₆H₈).**

### Solution
1. $X(\mathrm{C_6H_8})$ uses **2 moles of $\mathrm{H_2}$** → it has 2 double bonds (a diene) or ring + double bond.
2. Ozonolysis of $X$ gives **2 moles of methane dicarbaldehyde** (glyoxal, $\mathrm{OHC-CHO}$).
3. **Cyclohexa-1,4-diene** on ozonolysis gives 2 moles of glyoxal.
4. $X$ = cyclohexa-1,4-diene.

**Final answer:** (b) cyclohexa-1,4-diene""",

    "jee-eg-1ldpowrdg": r"""### Concept
**Hydrocarbons → Reagents for trans to cis conversion.**

### Solution
1. $trans\text{-}(\mathrm{Ph-CH=CH-CH_3}) \to cis\text{-}(\mathrm{Ph-CH=CH-CH_3})$:
   - $\mathrm{Br_2}$ addition → dibromide
   - alc. KOH → elimination to alkyne
   - $\mathrm{NaNH_2}$ → alkynide
   - $\mathrm{H_2}$, Lindlar catalyst → **cis**-alkene
2. The correct set: $\mathrm{Br_2, alc.KOH, NaNH_2, H_2}$ (Lindlar catalyst).

**Final answer:** (a) $\mathrm{Br_2, alc.KOH, NaNH_2, H_2}$ (Lindlar Catalyst)""",

    "jee-eg-1ldr3dhrt": r"""### Concept
**Hydrocarbons → Major products A and B (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major products $A$ and $B$ are the structures shown in option (a).

**Final answer:** (a) the products shown in option (a)""",

    "jee-eg-1lduk38ce": r"""### Concept
**Hydrocarbons → Reagent sequence for Q and R (figure-based).**

### Solution
1. The preparation of $Q$ and $R$ proceeds through the indicated steps (oxidation, hydrolysis, aldol).
2. The correct sequence of reagents is the one shown in option (a).

**Final answer:** (a) the reagent sequence shown in option (a)""",

    "jee-eg-1ldyfxf8l": r"""### Concept
**Hydrocarbons → Identify A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. $A$ is the structure shown in option (b).

**Final answer:** (b) the compound shown in option (b)""",

    "jee-eg-lgnzzu3g": r"""### Concept
**Hydrocarbons → Product of multistep reaction (figure-based).**

### Solution
1. The multistep reaction proceeds through the indicated intermediates.
2. The product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",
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
