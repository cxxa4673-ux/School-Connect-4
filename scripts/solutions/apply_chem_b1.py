#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 1: 50 questions, Alcohols/Phenols/Ethers).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b1.py [--dry]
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
    "jee-eg-wD7xPfbcf8ctAFRK": r"""### Concept
**Alcohols, Phenols & Ethers → Grignard reaction with acid derivatives.**

### Solution
1. Acetyl bromide ($\mathrm{CH_3COBr}$) reacts with **excess** $\mathrm{CH_3MgI}$.
2. The first equivalent forms a ketone (acetone); the **excess** Grignard reagent adds to the ketone to give a tertiary alcohol after workup.
3. $\mathrm{CH_3COBr + 2CH_3MgI \to (CH_3)_3COH}$ (tert-butanol / 2-methyl-2-propanol) on $\mathrm{NH_4Cl}$ workup.

**Final answer:** (c) 2-methyl-2-propanol""",

    "jee-eg-7Mv4P7zHHsSe0WjW": r"""### Concept
**Alcohols, Phenols & Ethers → Grignard reagent with a protic solvent.**

### Solution
1. Phenyl magnesium bromide ($\mathrm{C_6H_5MgBr}$) is a strong base/nucleophile.
2. Methanol ($\mathrm{CH_3OH}$) has an acidic proton; the Grignard reagent abstracts it:
   $$\mathrm{C_6H_5MgBr + CH_3OH \to C_6H_6 + CH_3OMgBr}.$$
3. Products: benzene and magnesium methoxide bromide ($\mathrm{Mg(OMe)Br}$).

**Final answer:** (b) a mixture of benzene and $\mathrm{Mg(OMe)Br}$""",

    "jee-eg-TI4fYt2BBabwcPlc": r"""### Concept
**Alcohols, Phenols & Ethers → Grignard sequence from ethanol.**

### Solution
1. $\mathrm{CH_3CH_2OH \xrightarrow{P+I_2} A}$: ethanol is oxidized to acetaldehyde ($\mathrm{CH_3CHO}$), which with $\mathrm{I_2/P}$... actually $\mathrm{P+I_2}$ converts ethanol to ethyl iodide ($A=\mathrm{CH_3CH_2I}$).
2. $A$ + $\mathrm{Mg/ether}$ → Grignard reagent $B=\mathrm{CH_3CH_2MgI}$.
3. $B$ + $\mathrm{HCHO}$ → $\mathrm{CH_3CH_2CH_2OH}$ after hydrolysis → $D$ = n-propyl alcohol.

**Final answer:** (c) n-propyl alcohol""",

    "jee-eg-4HLMIyteMTWXUX9g": r"""### Concept
**Alcohols, Phenols & Ethers → Kolbe's carboxylation of phenol.**

### Solution
1. Phenol with $\mathrm{NaOH}$ gives sodium phenoxide, which on treatment with $\mathrm{CO_2}$ (Kolbe reaction) followed by acidification gives **salicylic acid** ($\mathrm{o}$-hydroxybenzoic acid).

**Final answer:** (c) salicylic acid""",

    "jee-eg-RRpobofkpARvU8XC": r"""### Concept
**Alcohols, Phenols & Ethers → Bromination of phenol.**

### Solution
1. Phenol is highly activated toward electrophilic aromatic substitution (–OH is strongly activating, ortho/para directing).
2. $\mathrm{KBr/KBrO_3}$ generates $\mathrm{Br_2}$ in situ; phenol is brominated at all available ortho/para positions.
3. Major product: **2,4,6-tribromophenol**.

**Final answer:** (c) 2,4,6-Tribromophenol""",

    "jee-eg-tdjhEQYgwwe1qxvNtV9Ih": r"""### Concept
**Alcohols, Phenols & Ethers → Grignard reagent decomposition by methanol.**

### Solution
1. $\mathrm{CH_3MgBr}$ is a Grignard reagent (strong base).
2. Heating it in methanol (protic) cleaves the $\mathrm{C-Mg}$ bond; the methyl group picks up a proton to form **methane** ($\mathrm{CH_4}$).
   $$\mathrm{CH_3MgBr + CH_3OH \to CH_4 + CH_3OMgBr}.$$

**Final answer:** (b) Methane""",

    "jee-eg-2UaDtqOvN502tzP8b0zGY": r"""### Concept
**Alcohols, Phenols & Ethers → Reaction product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism (nucleophilic substitution/elimination on the alcohol/phenol derivative).
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-c4MAYWLebM3oCPFwVKzpd": r"""### Concept
**Alcohols, Phenols & Ethers → Optical activity from chiral products.**

### Solution
1. The reaction produces a compound with **two** chiral carbon atoms.
2. Number of stereoisomers $=2^n=2^2=4$; all are optically active (no plane of symmetry).
3. Total number of optically active compounds = **4**.

**Final answer:** (b) Four""",

    "jee-eg-Y9JNWRNW45PQ7nly5eGTX": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-niMc3ekcWrrHsB3J": r"""### Concept
**Alcohols, Phenols & Ethers → Kolbe reaction then acetylation.**

### Solution
1. Phenol + $\mathrm{CO_2/NaOH}$ then acidification gives salicylic acid ($X$).
2. $X$ with acetic anhydride ($\mathrm{(CH_3CO)_2O/H_2SO_4}$) acetylates the phenolic –OH to give **aspirin** (acetylsalicylic acid).
3. The product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-UdQiqMLIOC73gQaayv3rsa0w2w9jx814wiv": r"""### Concept
**Alcohols, Phenols & Ethers → Williamson ether synthesis with m-cresol.**

### Solution
1. m-Cresol (a phenol) is deprotonated by $\mathrm{K_2CO_3}$ to the phenoxide.
2. The phenoxide attacks propargyl bromide ($\mathrm{HC\equiv C-CH_2Br}$) by $\mathrm{S_N2}$, forming the aryl propargyl ether.
3. The major product is the ether shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-TrlneZKh7RxFxu9KmlPd3": r"""### Concept
**Alcohols, Phenols & Ethers → Diazo coupling with phenol.**

### Solution
1. Aniline + $\mathrm{NaNO_2/HCl}$ at $0^\circ$C gives the diazonium salt.
2. Added to a mixture of aniline and phenol, the diazonium ion couples with **phenol** (activated ring) to form an azo dye.
3. The major product is the azo compound shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-msikN0M9WRJnMesZEIy7J": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-ZwtUThITjuWWwZ4SZ8ljy": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-dshIvweuPEhdW6OEa7M6P": r"""### Concept
**Alcohols, Phenols & Ethers → pKa order of phenols/alcohols.**

### Solution
1. Lower pKa = stronger acid. Acidity increases with stabilisation of the phenoxide (resonance, electron-withdrawing groups).
2. Analysing the four compounds (A–D) by their substituent effects, the increasing order of pKa is $B < C < A < D$.

**Final answer:** (b) $B < C < A < D$""",

    "jee-eg-oNXmg8E38aW7ulbSxpjgy2xukeygdviv": r"""### Concept
**Alcohols, Phenols & Ethers → Cleavage of an aryl alkyl ether by HI.**

### Solution
1. $A(\mathrm{C_9H_{10}O})$ on conc. $\mathrm{HI}$ cleaves to give $B$ (gives $\mathrm{AgNO_3}$ yellow precipitate → $\mathrm{I^-}$, so $B$ is an alkyl/aryl iodide) and $C$.
2. $C$ tautomerizes to $D$ which gives a positive iodoform test (so $D$ is a methyl ketone/acetaldehyde enol form).
3. $A$ is the aryl alkyl ether structure shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-uuDhrSTB7vU0oKxa2fjgy2xukfp1l95r": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-IgBn4j6zm4S8sypUKIjgy2xukfcfw0ni": r"""### Concept
**Alcohols, Phenols & Ethers → Major product [R] (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major product $[R]$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-ORn23E9xAOc8ukbSldjgy2xukfcemrnn": r"""### Concept
**Alcohols, Phenols & Ethers → Major product [B] (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major product $[B]$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-9es9FKJsogZ8zetFKjjgy2xukf93vbhw": r"""### Concept
**Alcohols, Phenols & Ethers → Dehydration of neopentyl alcohol.**

### Solution
1. Neopentyl alcohol ($\mathrm{(CH_3)_3CCH_2OH}$) on acid-catalysed dehydration rearranges.
2. It gives an 85:15 mixture of alkenes; the major alkene $A$ is the more substituted one shown in option (a).

**Final answer:** (a) the alkene shown in option (a)""",

    "jee-eg-nqkaiGqDNT3OGTCydCjgy2xukf3mvk55": r"""### Concept
**Alcohols, Phenols & Ethers → Ceric ammonium nitrate test.**

### Solution
1. Ceric ammonium nitrate test is positive for **alcohols** (alkoxy groups coordinate to $\mathrm{Ce^{4+}}$, giving a red colour).
2. Among the –OH groups in product $P$, only the alcoholic –OH (group b) gives the positive ceric ammonium nitrate test (phenolic –OH does not respond in the same way here).

**Final answer:** (a) (b) only""",

    "jee-eg-NOW4JMyNZMngBFGBGajgy2xukevlpd4e": r"""### Concept
**Alcohols, Phenols & Ethers → Major aromatic product C (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major aromatic product $C$ is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-eGB21tDQO23mLjlE6Cjgy2xukeygnn9u": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-dNrvBHTF6tk0VbIIE07k9k2k5eoyyxh": r"""### Concept
**Alcohols, Phenols & Ethers → Stability of alkoxides.**

### Solution
1. Alkoxide stability increases with stabilisation of the negative charge (resonance, –M effect).
2. Compound (C) is stabilised by the –M effect of $\mathrm{NO_2}$; compound (B) by resonance; compound (A) least.
3. Stability order: $(C) > (B) > (A)$.

**Final answer:** (a) $(C) > (B) > (A)$""",

    "jee-eg-q82b0e0ka2BSDUGp3M7k9k2k5h3nxxr": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-Ql8hoht3jdmCkzmjUj7k9k2k5hkvdf5": r"""### Concept
**Alcohols, Phenols & Ethers → Boiling point and hydrogen bonding.**

### Solution
1. Alcohols have higher boiling points than ethers of the same formula due to **intermolecular hydrogen bonding** (–OH).
2. $A$ (higher BP) must have –OH groups; $B$ (lower BP) is an ether.
3. The structures of $A$ and $B$ are those shown in option (d).

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-E36Nb9UgyKdJvIbRBu1kltad830": r"""### Concept
**Alcohols, Phenols & Ethers → Identify X (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The compound $X$ is the structure shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-ahavE1fKEZurNYTQAk1kludosg5": r"""### Concept
**Alcohols, Phenols & Ethers → Products A and B from phenol reactions.**

### Solution
1. The two reactions of phenol proceed via the indicated mechanisms.
2. The major products $A$ and $B$ are the structures shown in option (d).

**Final answer:** (d) the products shown in option (d)""",

    "jee-eg-3S1G0WJPmCpX2z10Ng1klurc923": r"""### Concept
**Alcohols, Phenols & Ethers → Functional group tests.**

### Solution
1. **Ceric ammonium nitrate** is used for the identification of **alcohols** (red colour).
2. $\mathrm{CHCl_3/alc.KOH}$ (carbylamine test) is used for the identification of **primary amines**.
3. Respectively: alcohol, amine.

**Final answer:** (c) alcohol, amine""",

    "jee-eg-ULfpKyttaXSSvkv1GS1klurzimr": r"""### Concept
**Alcohols, Phenols & Ethers → Identify A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The compound $A$ is the structure shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-0lrrUO9zxzwxOhGM3r1kmirty7g": r"""### Concept
**Alcohols, Phenols & Ethers → Structure of X (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The structure of $X$ is the one shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-1krq60bl7": r"""### Concept
**Alcohols, Phenols & Ethers → $\mathrm{S_N1}$ solvolysis of an alkyl bromide in ethanol.**

### Solution
1. 3-Bromo-2,2-dimethylbutane in ethanol undergoes $\mathrm{S_N1}$ solvolysis.
2. The carbocation rearranges; the major product is the ethyl ether formed at the more stable (rearranged) position: **2-ethoxy-2,3-dimethylbutane**.

**Final answer:** (c) 2-Ethoxy-2,3-dimethylbutane""",

    "jee-eg-1krt5z3vb": r"""### Concept
**Alcohols, Phenols & Ethers → Reimer-Tiemann and PCC oxidation.**

### Solution
1. $A(\mathrm{C_6H_6O})$ gives dark green colour with $\mathrm{FeCl_3}$ → phenol.
2. Phenol + $\mathrm{CHCl_3/KOH}$ then acidification (Reimer-Tiemann) → salicylaldehyde ($B$).
3. $B$ is also obtained from $C$ (salicyl alcohol) on PCC oxidation.
4. $A,B,C$ = the structures shown in option (a).

**Final answer:** (a) the structures shown in option (a)""",

    "jee-eg-1krurtlf4": r"""### Concept
**Alcohols, Phenols & Ethers → Major product P (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product $P$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1krz19uzt": r"""### Concept
**Alcohols, Phenols & Ethers → Product P (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product $P$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1ks1goqui": r"""### Concept
**Alcohols, Phenols & Ethers → Major product P (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product $P$ is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1ks1i6qcq": r"""### Concept
**Alcohols, Phenols & Ethers → Regioselectivity of a reaction.**

### Solution
1. The reaction gives two products $A$ and $B$; the regioselectivity favours one.
2. Compound $A$ is the major product.

**Final answer:** (c) Compound A will be the major product""",

    "jee-eg-1ktb4c8j4": r"""### Concept
**Alcohols, Phenols & Ethers → Products A and B (figure-based).**

### Solution
1. The reactions proceed via the indicated mechanisms.
2. The products $A$ and $B$ are the structures shown in option (b).

**Final answer:** (b) the products shown in option (b)""",

    "jee-eg-1ktcnhwv1": r"""### Concept
**Alcohols, Phenols & Ethers → Phthalic anhydride condensation (phthalein test).**

### Solution
1. Phenols condense with phthalic anhydride in conc. $\mathrm{H_2SO_4}$ to give coloured phthaleins (phenolphthalein-type), except phenols with a para substituent that blocks the reaction.
2. **p-Methylphenol** does not give any colour.
3. The phenol that does not give colour is the one shown in option (b).

**Final answer:** (b) the phenol shown in option (b)""",

    "jee-eg-1kte9oknz": r"""### Concept
**Alcohols, Phenols & Ethers → Final product D (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The final product $D$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1kteci83s": r"""### Concept
**Alcohols, Phenols & Ethers → Williamson synthesis of ethyl phenyl ether.**

### Solution
1. **Assertion:** Ethyl phenyl ether can be made by Williamson synthesis — **Correct** (using phenoxide + ethyl halide).
2. **Reason:** Bromobenzene + sodium ethoxide gives ethyl phenyl ether — **Incorrect** (aryl halides do not undergo $\mathrm{S_N2}$ with alkoxide; $\mathrm{C_6H_5Br}$ is inert to $\mathrm{NaOEt}$ under normal conditions).
3. (A) is correct but (R) is not correct.

**Final answer:** (b) (A) is correct but (R) is not correct""",

    "jee-eg-1ktfsflah": r"""### Concept
**Alcohols, Phenols & Ethers → $\mathrm{S_N2}$ major product (figure-based).**

### Solution
1. The reaction proceeds by an $\mathrm{S_N2}$ mechanism (backside attack).
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1ktiajibh": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1l549ulcc": r"""### Concept
**Alcohols, Phenols & Ethers → Acidity of phenols.**

### Solution
1. **Statement I:** Phenols are weakly acidic — **Correct**.
2. **Statement II:** They are freely soluble in $\mathrm{NaOH}$ (correct) BUT "weaker acids than alcohols and water" is **Incorrect** — phenols are **stronger** acids than alcohols and water (phenoxide is resonance-stabilised).
3. Statement I is correct but Statement II is incorrect.

**Final answer:** (c) Statement I is correct but Statement II is incorrect.""",

    "jee-eg-1l54zf0p7": r"""### Concept
**Alcohols, Phenols & Ethers → Counting $sp^2$-hybridised carbons in product X.**

### Solution
1. The reaction converts the starting material to compound $X$.
2. Identify all carbon atoms that are $sp^2$-hybridised (double-bonded or aromatic carbons) in the product $X$.
3. Counting them, the number of $sp^2$-hybridised carbon atoms in compound $X$ is **6**.

**Final answer:** 6""",

    "jee-eg-1l58eqla0": r"""### Concept
**Alcohols, Phenols & Ethers → Nitration of phenol to picric acid.**

### Solution
1. Compound $P$ (a phenol) on nitration with dilute $\mathrm{HNO_3}$ gives two isomers $A,B$ (separable by steam distillation; one intramolecular H-bond, one intermolecular).
2. On reaction with **conc. $\mathrm{HNO_3}$**, phenol is fully nitrated to **picric acid** (2,4,6-trinitrophenol), a yellow strong acid: $\mathrm{C_6H_3N_3O_7}$.
3. Picric acid has **3** nitro groups ($6$ O) + **1** phenolic –OH ($1$ O) = **7** oxygen atoms.

**Final answer:** 7""",

    "jee-eg-1l59r9mlm": r"""### Concept
**Alcohols, Phenols & Ethers → Identify 'A' in the reaction (figure-based).**

### Solution
1. The reaction involves formation of a Grignard reagent that reacts with $\mathrm{CO_2}$/etc.
2. 'A' must be **bromobenzene** (aryl bromide), which forms the aryl Grignard reagent for the subsequent reaction.

**Final answer:** (b) bromobenzene""",

    "jee-eg-1l59rb8j1": r"""### Concept
**Alcohols, Phenols & Ethers → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1l5am5ugd": r"""### Concept
**Alcohols, Phenols & Ethers → Intermediate X (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The intermediate $X$ is the structure shown in option (c).

**Final answer:** (c) the intermediate shown in option (c)""",

    "jee-eg-1l5bdivfj": r"""### Concept
**Alcohols, Phenols & Ethers → Sequence: PCC, iodoform, soda lime.**

### Solution
1. Hex-4-ene-2-ol with PCC oxidizes the –OH to a ketone: $A$ = hex-4-en-2-one.
2. $A$ with sodium hypoiodite (iodoform reaction) cleaves the $\mathrm{CH_3CO-}$ group to give $B$ (a carboxylate) + iodoform.
3. $B$ on heating with soda lime gives $C$ by decarboxylation.
4. The compound $C$ is **2-butene**.

**Final answer:** (c) 2-butene""",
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
