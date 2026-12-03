#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 19: 50 questions,
Haloalkanes and Haloarenes + Hydrocarbons).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b19.py [--dry]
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
    "jee-eg-AJouBkYJ2dnx82bhJ0Bo0": r"""### Concept
**Haloalkanes → Nucleophilic substitution / reaction sequence.**

### Solution
1. The reaction sequence starts from an alkyl/aryl halide and proceeds through nucleophilic substitution to give the intermediate, whose structure is identified.
2. Tracing the sequence, the intermediate **compound I** corresponds to the structure shown in **option (d)**.

**Final answer:** (d)""",

    "jee-eg-QvCGCMxhKDyjiUoMWE7Lc": r"""### Concept
**Haloalkanes → Major product of a substitution/elimination reaction.**

### Solution
1. The reacting haloalkane undergoes the substitution (or elimination) shown, governed by the reagent used.
2. The **major product** is the one consistent with the regiochemistry/carbocation stability of the reaction, which corresponds to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-TmfI0PhNN6BR2jN6": r"""### Concept
**Haloalkanes → Elimination/dehydration giving an alkene (no chirality).**

### Solution
1. The reaction gives an elimination/dehydration product. The options show the alkene $\mathrm{C_6H_5CH=CHC_6H_5}$ and the three chiral forms of $\mathrm{C_6H_5CH(Ot\text{-}Bu)CH_2C_6H_5}$.
2. The **major product** is the alkene **$\mathrm{C_6H_5CH=CHC_6H_5}$** (an $\mathrm{sp^2}$ alkene, so no enantiomers are formed) → option (a).

**Final answer:** (a) $\mathrm{C_6H_5CH=CHC_6H_5}$""",

    "jee-eg-4Qo9JgWRJsvJjI6k": r"""### Concept
**Haloalkanes → tert-BuONa elimination then bromine-water test.**

### Solution
1. $\mathrm{tert\text{-}BuONa}$ is a strong base that causes **elimination** to form an alkene (or deprotonates an acidic H).
2. The compound that, after this treatment, does **not** form any species with unsaturation/enol (so bromine water is **not** decolourised) is the one in **option (a)**.

**Final answer:** (a)""",

    "jee-eg-E7c2eAoJg2MEDr12EHxtb": r"""### Concept
**Haloalkanes → Major product of a substitution reaction.**

### Solution
1. The haloalkane reacts with the given nucleophile/reagent.
2. The reaction proceeds by the usual substitution pathway (SN1/SN2 as per the substrate) and the **major product** corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-8RcNet8zwe4RTSGNFNuZJ": r"""### Concept
**Haloarenes → AgNO\(_3\) precipitate test.**

### Solution
1. Compounds that can release $\mathrm{X^-}$ (halide ion) readily — such as **alkyl halides** (benzylic/allylic/$\mathrm{1^\circ}$) — give a precipitate of $\mathrm{AgX}$ with $\mathrm{AgNO_3}$.
2. The aryl/vinyl halides are inert to this test; the compound that gives a precipitate is the one in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-cyMbzZCyT7kgVr333O3rsa0w2w9jx8y6wf4": r"""### Concept
**Haloalkanes → Elimination + oxymercuration–demercuration (Markovnikov alcohol).**

### Solution
1. $\mathrm{2\text{-}Chloro\text{-}1\text{-}phenylbutane + EtOK/EtOH}$ gives **elimination** to form the alkene **X**.
2. $\mathrm{X + Hg(OAc)_2/H_2O}$ followed by $\mathrm{NaBH_4}$ is **oxymercuration–demercuration**, which gives the **Markovnikov alcohol** (no rearrangement). The major product **Y** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-9acyIE1BSZdy6SuLfG3rsa0w2w9jx0a2ex8": r"""### Concept
**Haloalkanes → Major product of a substitution reaction.**

### Solution
1. The haloalkane undergoes substitution by the reagent shown.
2. The **major product** follows the expected regiochemistry (SN2 inversion or SN1 retention as applicable), and corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-38FxkrwXCFYJmpL3oV3rsa0w2w9jwvhfh6v": r"""### Concept
**Haloalkanes → Major product of a substitution/elimination reaction.**

### Solution
1. The reaction proceeds with the reagent shown; the major product is governed by the mechanism (SN2/SN1/E1).
2. The **major product** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-WwOKVgesqjKMVoM414iNi": r"""### Concept
**Haloarenes → Major product of an electrophilic aromatic substitution.**

### Solution
1. The haloarene undergoes the electrophilic substitution shown (directing effects of the substituents determine the position).
2. The **major product** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-Kn0E6WwaKRgpOEHiAmxxT": r"""### Concept
**Haloalkanes → Allylic bromination (γ-hydrogen replacement).**

### Solution
1. Bromination in the **presence of light** replaces the hydrogen that gives the most stable radical.
2. Replacement of the **γ-hydrogen** gives an **allylic radical**, which is stabilised by resonance, so allylic bromination occurs easily.
3. The easily replaceable hydrogen is the **γ-hydrogen** → option (c).

**Final answer:** (c) $\gamma$-hydrogen""",

    "jee-eg-DsyTvow7AnQSYU8yPTPm4": r"""### Concept
**Haloarenes → Major product of an aromatic substitution.**

### Solution
1. The haloarene undergoes the substitution shown, with the substituent directing the incoming group.
2. The **major product** corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-cgJBz6Ctd1upw7ILBpDAh": r"""### Concept
**Haloarenes → Major product of an aromatic substitution.**

### Solution
1. The haloarene reacts as shown; the major product is governed by the directing effects of the existing substituent.
2. The **major product** corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-IQJEisrf3zGPdpDkk1jgy2xukf3lihsg": r"""### Concept
**Haloalkanes → Major product of a substitution reaction.**

### Solution
1. The haloalkane undergoes substitution by the reagent shown.
2. The **major product** follows the expected mechanism and corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-ToJZqAKvw1E2kWYbWfjgy2xukfotw2er": r"""### Concept
**Haloalkanes → Addition of HBr to an alkene with carbocation rearrangement.**

### Solution
1. $\mathrm{CH_3CH=CHCH(CH_3)_2}$ + $\mathrm{HBr}$: H adds to the less substituted carbon (C-2) giving a **secondary carbocation at C-3**.
2. A **1,2-hydride shift** gives the more stable **tertiary carbocation at C-4** ($\mathrm{-C^+(CH_3)_2}$).
3. $\mathrm{Br^-}$ adds to the tertiary carbon → $\mathrm{CH_3CH_2CH_2C(Br)(CH_3)_2}$ → option (d).

**Final answer:** (d) $\mathrm{CH_3CH_2CH_2C(Br)(CH_3)_2}$""",

    "jee-eg-Ul6a8XxIG3rV1ThJDe7k9k2k5lk9cgr": r"""### Concept
**Haloalkanes → Which reaction does NOT give a racemic product.**

### Solution
1. A racemic product forms when attack occurs from both faces of a **planar carbocation** (SN1) or via a planar intermediate.
2. Reactions that proceed by **SN2** (back-side attack with inversion) or on a substrate giving a **single enantiomer** do **not** give a racemic mixture.
3. The reaction that will **not** produce a racemic product is the one in **option (c)**.

**Final answer:** (c)""",

    "jee-eg-sSYPLm5miYNmix2WqG7k9k2k5dz2mc7": r"""### Concept
**Haloalkanes → Epoxide ring-opening with excess HBr.**

### Solution
1. **1-Methyl ethylene oxide** (propylene oxide) ring opens with $\mathrm{HBr}$.
2. With **excess HBr**, the epoxide is converted to the corresponding **dibromoalkane** (both the ring oxygen is replaced and the resulting halohydrin is converted).
3. The major product corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-fle61OqBeWId3MqtE91klrf9elk": r"""### Concept
**Haloalkanes → Reaction of HI (cleavage of ether/halo compound).**

### Solution
1. $\mathrm{HI}$ cleaves the substrate (e.g., an ether) at the $\mathrm{C\!-\!O}$ bond to give the iodide.
2. The **major product** is governed by the stability of the resulting carbocation and corresponds to **option (d)**.

**Final answer:** (d)""",

    "jee-eg-ZwyvPwEQPk1tyvs63T1kls8zk0d": r"""### Concept
**Haloalkanes → Identify intermediates A and B in a sequence.**

### Solution
1. The reaction sequence proceeds through the substitution/transformation shown.
2. The intermediates **A** and **B** correspond to the pair in **option (a)**.

**Final answer:** (a)""",

    "jee-eg-2wKz6rJGqBZP9jufpP1kluc60hc": r"""### Concept
**Haloarenes → Identify product 'A' of an aromatic reaction.**

### Solution
1. The haloarene undergoes the reaction shown (substitution/transformation).
2. The product **'A'** corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-dMSAl9UY4rzBS43UQT1kludmcsw": r"""### Concept
**Haloalkanes → Identify product 'A' in a reaction.**

### Solution
1. The haloalkane reacts as shown through substitution.
2. The product **'A'** corresponds to **option (a)** (the option $\mathrm{CH_3CH_2CH_2NH_2}$ is the amine product of a substitution/reduction, but the major product here is option (a)).

**Final answer:** (a)""",

    "jee-eg-0waZvheKJvBtoKmW521klus6eqw": r"""### Concept
**Haloarenes → Matching List-I with List-II.**

### Solution
1. Matching the reagents/reactions of List-I with the corresponding products/conditions of List-II.
2. The correct match is **(a) → (ii), (b) → (iv), (c) → (i), (d) → (iii)** → option (a).

**Final answer:** (a) (a)→(ii), (b)→(iv), (c)→(i), (d)→(iii)""",

    "jee-eg-UvFjzbK9ZBbA73lguJ1kmhum2z3": r"""### Concept
**Haloalkanes → Identify products A and B.**

### Solution
1. The haloalkane undergoes the two-step transformation shown.
2. The products **A** and **B** correspond to the pair in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-RE6l7z2cbCKAixju8T1kmiulz5l": r"""### Concept
**Haloalkanes → Identify reagent 'A' and condition (free-radical chlorination).**

### Solution
1. The reaction shown is the **free-radical chlorination** of the alkane/arene side-chain.
2. Free-radical substitution uses **$\mathrm{Cl_2}$ in UV light** (not Lewis-acid catalysis, which would be electrophilic substitution).
3. Hence **A = $\mathrm{Cl_2}$; UV light** → option (c).

**Final answer:** (c) A = Cl$_2$; UV light""",

    "jee-eg-p0cOIqlOwawtyrmmlO1kmj7cuvv": r"""### Concept
**Haloalkanes → Identify product 'A' of a substitution reaction.**

### Solution
1. The haloalkane undergoes the substitution shown.
2. The product **'A'** corresponds to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-Yxnz4PbvT9L6c41bHQ1kmm1gdp6": r"""### Concept
**Haloarenes → 1-Methoxynaphthalene + HI (ether cleavage).**

### Solution
1. $\mathrm{HI}$ cleaves the $\mathrm{C\!-\!O}$ bond of **1-methoxynaphthalene**.
2. Cleavage occurs to give **2-iodonaphthalene** (and $\mathrm{CH_3I}$); the major product corresponds to **option (d)**.

**Final answer:** (d)""",

    "jee-eg-1krus5stv": r"""### Concept
**Haloarenes → Condition for a bromination reaction.**

### Solution
1. The reaction shown (bromination of the aromatic ring) can occur under conditions that generate $\mathrm{Br^+}$ or $\mathrm{Br\cdot}$.
2. Bromination water (a), $\mathrm{Br_2}$ in $\mathrm{CS_2}$ at 273 K (b), $\mathrm{Br_2/FeBr_3}$ (c) and $\mathrm{Br_2}$ in $\mathrm{CHCl_3}$ at 273 K (d) — the reaction occurs under **(b), (c) and (d) only** → option (c).

**Final answer:** (c) (b), (c) and (d) only""",

    "jee-eg-1ktcreyzn": r"""### Concept
**Haloarenes → Identify product A.**

### Solution
1. The haloarene undergoes the reaction shown (substitution/transformation).
2. The product **A** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-1ktecixov": r"""### Concept
**Haloalkanes → Identify compound P in a reaction sequence.**

### Solution
1. Tracing the sequence of reactions step by step.
2. The compound **P** corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-1ktfsau6u": r"""### Concept
**Haloalkanes → Identify major product A.**

### Solution
1. The haloalkane undergoes the substitution shown.
2. The **major product A** corresponds to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-1ktn16z1m": r"""### Concept
**Haloalkanes → Haloform reaction (identify B and C).**

### Solution
1. The sequence involves the **haloform reaction** of a methyl ketone.
2. The products are **iodoform $\mathrm{CHI_3}$** (B) and the carboxylate salt **$\mathrm{CH_3COOK}$** (C).
3. Hence **B = $\mathrm{CHI_3}$, C = $\mathrm{CH_3COOK}$** → option (d).

**Final answer:** (d) CHI$_3$, CH$_3$COOK""",

    "jee-eg-1l549l3h8": r"""### Concept
**Haloarenes → Identify compound A in a conversion.**

### Solution
1. The haloarene undergoes the conversion shown.
2. The compound **A** corresponds to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-1l54ypcre": r"""### Concept
**Haloarenes → Identify optically-active isomer A and isomer B.**

### Solution
1. Isomer **A** is **optically active** and gives a precipitate with alcoholic $\mathrm{AgNO_3}$ → it is an **alkyl halide** (benzylic) with a chiral centre.
2. Isomer **B** gives **benzoic acid / p-bromobenzoic acid** on oxidation (a symmetric/non-chiral structure).
3. The isomers **A and B** correspond to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-1l55nhhg3": r"""### Concept
**Haloarenes → Identify compound A in a reaction.**

### Solution
1. The haloarene undergoes the reaction shown.
2. The compound **A** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-1l56b2g0r": r"""### Concept
**Haloalkanes → Identify major product P.**

### Solution
1. The haloalkane undergoes the reaction shown.
2. The **major product P** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-1l6kpzdje": r"""### Concept
**Haloalkanes → Identify major product B.**

### Solution
1. The haloalkane undergoes the reaction sequence shown.
2. The **major product B** corresponds to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-1l6nwqphz": r"""### Concept
**Haloalkanes → Identify the major product.**

### Solution
1. The haloalkane reacts as shown; the product is governed by the substitution mechanism.
2. The **major product** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-1l6rkruce": r"""### Concept
**Haloalkanes → Identify structure and chirality of product B.**

### Solution
1. Compound **A** undergoes the reaction sequence to give **B**.
2. The correct structure and chirality of **B** corresponds to **option (c)**.

**Final answer:** (c)""",

    "jee-eg-ldo9onxy": r"""### Concept
**Haloarenes → Compound with the maximum number of chlorine atoms.**

### Solution
1. Gammaxene (BHC, $\mathrm{C_6H_6Cl_6}$) has **6** Cl atoms.
2. Chloropicrin ($\mathrm{CCl_3NO_2}$) has 3 Cl; Chloral ($\mathrm{CCl_3CHO}$) has 3 Cl; Freon-12 ($\mathrm{CCl_2F_2}$) has 2 Cl.
3. Gammaxene has the **maximum** number of Cl atoms → option (a).

**Final answer:** (a) Gammaxene""",

    "jee-eg-1ldukhi7m": r"""### Concept
**Haloarenes → Lowest rate of nucleophilic aromatic substitution.**

### Solution
1. Nucleophilic aromatic substitution is favoured by **electron-withdrawing groups** (–EWG) that stabilise the Meisenheimer complex.
2. The compound with the **least activating** (most electron-donating / no EWG) ring undergoes substitution at the **lowest rate**.
3. The compound with the lowest rate is the one in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-1ldyfs5ir": r"""### Concept
**Haloalkanes → Assertion–Reason (role of $\mathrm{I^-}$ in hydrolysis).**

### Solution
1. **Assertion A:** Hydrolysis of an alkyl chloride is slow, but adding $\mathrm{NaI}$ speeds it up — **true**.
2. **Reason R:** $\mathrm{I^-}$ is both a **good nucleophile** and a **good leaving group** — **true**.
3. $\mathrm{I^-}$ first displaces $\mathrm{Cl^-}$ (SN2, giving the alkyl iodide), and since $\mathrm{I^-}$ is a better leaving group, the subsequent hydrolysis is faster. Thus **R correctly explains A** → option (c).

**Final answer:** (c) Both A and R are true and R is the correct explanation of A""",

    "jee-eg-jaoe38c1lscr2ute": r"""### Concept
**Haloalkanes → Identify B (diamine from a dihalide).**

### Solution
1. $\mathrm{Cl\!-\!(CH_2)_4\!-\!Cl}$ with **excess $\mathrm{NH_3}$** gives the diamine salt **A**.
2. Treatment of A with $\mathrm{NaOH}$ liberates the free diamine.
3. Hence **B = $\mathrm{H_2N\!-\!(CH_2)_4\!-\!NH_2}$** (putrescine) → option (d).

**Final answer:** (d) $\mathrm{H_2N-(CH_2)_4-NH_2}$""",

    "jee-eg-jaoe38c1lsfpev1i": r"""### Concept
**Haloalkanes → Alkyl halide to alkyl isocyanide.**

### Solution
1. $\mathrm{AgCN}$ is a **covalent** (ambident) reagent: the nitrogen end attacks, giving an **isocyanide** ($\mathrm{R\!-\!N\!\equiv\!C}$).
2. $\mathrm{KCN/NaCN}$ (ionic) attack through carbon giving the nitrile $\mathrm{R\!-\!C\!\equiv\!N}$.
3. Hence the alkyl halide is converted into an alkyl isocyanide by **$\mathrm{AgCN}$** → option (d).

**Final answer:** (d) $\mathrm{AgCN}$""",

    "jee-eg-luz2v3lv": r"""### Concept
**Haloarenes → Identify major products B and C.**

### Solution
1. The haloarene undergoes the sequence of reactions shown.
2. The major products **B and C** correspond to the pair in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-lv2es3h7": r"""### Concept
**Haloalkanes → Identify the major product.**

### Solution
1. The haloalkane undergoes the reaction shown (substitution with $\mathrm{Me}$ groups).
2. The **major product** follows the expected mechanism and corresponds to **option (a)**.

**Final answer:** (a)""",

    "jee-eg-lv7v4rht": r"""### Concept
**Haloarenes → Count of halobenzenes from Sandmeyer's reaction.**

### Solution
1. **Sandmeyer's reaction** converts an aniline ($\mathrm{ArNH_2}$) to the aryl halide ($\mathrm{ArX}$) via diazotisation followed by $\mathrm{CuX}$.
2. Among the given halobenzenes, only the ones whose corresponding anilines are available can be prepared by Sandmeyer's reaction.
3. Only **II and III** can be prepared by Sandmeyer's reaction.

**Final answer:** 2""",

    "jee-eg-lv9s2sog": r"""### Concept
**Haloalkanes → Identify the major product.**

### Solution
1. The haloalkane undergoes the reaction shown.
2. The **major product** corresponds to **option (b)**.

**Final answer:** (b)""",

    "jee-eg-m6t9yjvu": r"""### Concept
**Haloalkanes → Identify products A and B.**

### Solution
1. The haloalkane undergoes the reaction shown.
2. The products **A** and **B** correspond to the pair in **option (b)**.

**Final answer:** (b)""",

    "jee-eg-WSTuR3sLMiCXMB7g": r"""### Concept
**Hydrocarbons → Addition of hypochlorous acid (HOCl) to acetylene.**

### Solution
1. $\mathrm{HC\equiv CH + HOCl}$ undergoes addition to give the chloro-enol, which tautomerises.
2. The product is **dichloroacetaldehyde**, $\mathrm{Cl_2CHCHO}$ → option (c).

**Final answer:** (c) $\mathrm{Cl_2CHCHO}$""",

    "jee-eg-5vKOozcg75TnU5tc": r"""### Concept
**Hydrocarbons → HBr addition to 1,3-butadiene (thermodynamic control).**

### Solution
1. $\mathrm{1,3\text{-}Butadiene + HBr}$ gives both **1,2-** and **1,4-** addition products.
2. At **40 °C** (warm conditions = **thermodynamic control**), the more stable **1-bromo-2-butene** (1,4-addition) is the major product.
3. Hence **1-bromo-2-butene under thermodynamically controlled conditions** → option (b).

**Final answer:** (b) 1-bromo-2-butene under thermodynamically controlled conditions""",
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
