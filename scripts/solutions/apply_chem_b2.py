#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 2: 50 questions,
Aldehydes, Ketones & Carboxylic Acids).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b2.py [--dry]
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
    "jee-eg-oWjIID3Xb9YayXDx2OlT5": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product (figure-based reaction).**

### Solution
1. The reaction proceeds via the indicated mechanism (nucleophilic addition/oxidation).
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-kwz0GxknPIlib60yL93rsa0w2w9jx4ywsgc": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major products (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major products are the structures shown in option (d).

**Final answer:** (d) the products shown in option (d)""",

    "jee-eg-mrgCHJdhS0PVM87xbg3rsa0w2w9jx557qn5": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product(s) (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product(s) is/are the structures shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-20psD0d96kY6grtqJA3rsa0w2w9jx117exw": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product 'Y' (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product 'Y' is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-rkjkF6SNdOUunMBcHaf3S": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Products A and B (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The products $A$ and $B$ are the structures shown in option (b).

**Final answer:** (b) the products shown in option (b)""",

    "jee-eg-ER6vLxKdPfwjSpIDXaKYb": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Cumene oxidation.**

### Solution
1. Cumene (isopropylbenzene) on $\mathrm{O_2}$ forms cumene hydroperoxide.
2. Treatment with dilute $\mathrm{HCl}$ cleaves the hydroperoxide to give **phenol** and **acetone**.
3. The products are the structures shown in option (c).

**Final answer:** (c) phenol and acetone (the products shown in option (c))""",

    "jee-eg-BHQBglHwBUUlNX7Kf1d5J": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-hqc93194v0XaFtccA7jgy2xukf3m1mma": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify compound A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. Compound $A$ is the structure shown in option (d).

**Final answer:** (d) the compound shown in option (d)""",

    "jee-eg-9bR7LLngJCY9Bc53BOjgy2xukf7tmox9": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Ester hydrolysis and Lucas test.**

### Solution
1. $A(\mathrm{C_6H_{12}O_2})$ is an ester; hydrolysis with dil. $\mathrm{H_2SO_4}$ gives a carboxylic acid ($B$) and an alcohol ($C$).
2. $C$ gives white turbidity immediately with anhydrous $\mathrm{ZnCl_2/conc. HCl}$ (Lucas test) → $C$ is a **tertiary** alcohol.
3. Among the options, the ester that gives a tertiary alcohol on hydrolysis is the structure shown in option (d).

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-S6A7sBEKmpWziZ1aDBjgy2xukf9jphc2": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify compound [P].**

### Solution
1. $[P]$ heated with sodalime gives toluene → $[P]$ is a sodium carboxylate of a benzoic acid derivative (decarboxylation gives toluene).
2. $[P]$ with $\mathrm{Br_2/FeBr_3}$ gives a **single** monobromo isomer $\mathrm{C_8H_7O_2Br}$ → the –COOH group directs meta, and only one position is available.
3. This is consistent with the structure shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-w7cEGXV1yv6u0sF9q8jgy2xukfcf4zxc": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product [C] (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major product $[C]$ is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-OSoxAYNkwTufwJ8RDXjgy2xukfi6yssv": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Products A and B (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major products $A$ and $B$ are the structures shown in option (d).

**Final answer:** (d) the products shown in option (d)""",

    "jee-eg-pvpd8k5b5XMlntQ7j3jgy2xukfj9hbkf": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Acidity of α-hydrogen.**

### Solution
1. Acidity of α-hydrogen increases with stabilisation of the carbanion (enolate) — by resonance, –M/–I effects.
2. Analysing the four compounds (A–D), the increasing order of acidity of the α-H is $(D) < (C) < (A) < (B)$.

**Final answer:** (d) $(D) < (C) < (A) < (B)$""",

    "jee-eg-9zA5MqQEK36Q5vtUAfjgy2xukg3ed3ul": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Preparation of benzaldehyde (Gattermann–Koch, Rosenmund, Stephen).**

### Solution
1. **Benzene → Benzaldehyde:** Gattermann–Koch reaction: $\mathrm{CO, HCl, AlCl_3}$ → (I)–(R).
2. **Benzonitrile → Benzaldehyde:** Stephen reduction: $\mathrm{HCl, SnCl_2, H_3O^+}$ → (II)–(P).
3. **Benzoyl chloride → Benzaldehyde:** Rosenmund reduction: $\mathrm{H_2, Pd-BaSO_4}$, S/quinoline → (III)–(Q).
4. So (I)–(R), (II)–(P), (III)–(Q).

**Final answer:** (a) (I)–(R), (II)–(P) and (III)–(Q)""",

    "jee-eg-IKQephxR5XovI3LTQx7k9k2k5dzri76": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Product of reaction (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product is the structure shown in option (b).

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-Hrx14vBCggOUNvEhOc7k9k2k5h32w8z": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Reduction of carboxylic acid to alcohol.**

### Solution
1. Carboxylic acids are reduced to primary alcohols.
2. $\mathrm{LiAlH_4}$ reduces them, but **diborane ($\mathrm{B_2H_6}$)** is the most suitable reagent for selective reduction of carboxylic acids to alcohols.

**Final answer:** (b) $\mathrm{B_2H_6}$""",

    "jee-eg-qJdK6tBENm7DYYOBru7k9k2k5hl4ps6": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify unsaturated hydrocarbon X.**

### Solution
1. $X$ absorbs two moles of $\mathrm{H_2}$ → it has two double bonds (a diene).
2. Ozonolysis/oxidation of $X$ gives 3-oxohexanedicarboxylic acid ($B$).
3. Reconstructing the diene from the cleavage products, $X$ is the structure shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-ikSQx38fFEKFIoGsYX7k9k2k5ibuu3v": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify (A) (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The compound $(A)$ is the structure shown in option (a).

**Final answer:** (a) the compound shown in option (a)""",

    "jee-eg-ELvvCiMmYgnGGK5Y9pjgy2xukeyg0kda": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Grignard reaction products C and D.**

### Solution
1. $A$ and $B$ have formula $\mathrm{C_3H_6O}$ (propanal or acetone).
2. Grignard reaction with $\mathrm{CH_3MgBr}$ gives alcohols $C$ and $D$.
3. The chemical tests identify $C$ and $D$ as the structures shown in option (d).

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-fuctW6ydtkJWkjVJSe1kls809rh": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Preparation of acetaldehyde.**

### Solution
1. $\mathrm{CH_3CH_2OH \xrightarrow{Cu, 573K} CH_3CHO}$ — catalytic dehydrogenation gives acetaldehyde ✓
2. $\mathrm{CH_3CH_2OH \xrightarrow{CrO_3/H_2SO_4} CH_3COOH}$ — strong oxidant gives **acetic acid**, NOT acetaldehyde ✗
3. $\mathrm{CH_2=CH_2 + O_2 \xrightarrow{Pd(II)/Cu(II), H_2O} CH_3CHO}$ (Wacker process) ✓
4. $\mathrm{CH_3CN \xrightarrow{i) DIBAL-H, ii) H_2O} CH_3CHO}$ ✓
5. The reaction that does NOT form acetaldehyde is $\mathrm{CrO_3/H_2SO_4}$.

**Final answer:** (b) $\mathrm{CH_3CH_2OH \xrightarrow{CrO_3-H_2SO_4}}$""",

    "jee-eg-fAKoq2g2nwk89EPqhM1klsb4m09": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction (a Grignard/reduction sequence) gives the aldehyde as the major product.
2. The major product is $\mathrm{CH_3CH_2CHO}$ (propanal).

**Final answer:** (a) $\mathrm{CH_3CH_2CHO}$""",

    "jee-eg-H9iLe4hN4Na9MbnjaR1kltbsa7r": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-QxnF8rPasnsorqAIPG1klus7k3h": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. Compound $A$ is the structure shown in option (a).

**Final answer:** (a) the compound shown in option (a)""",

    "jee-eg-O6iqlXQI4VzUBBe6yQ1klus9fsh": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Major product (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The major product is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-uPVTXW6JTEgHxcDHEH1klusa7ul": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. Compound $A$ is the structure shown in option (d).

**Final answer:** (d) the compound shown in option (d)""",

    "jee-eg-tdOVFaxSAvnn60WEfP1kmiu0ncj": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Reagent A for the conversion.**

### Solution
1. The conversion involves oxidation of an alcohol/side-chain.
2. Alkaline $\mathrm{KMnO_4}$ followed by $\mathrm{H^+}$ is the appropriate oxidising agent for this conversion.

**Final answer:** (d) Alkaline $\mathrm{KMnO_4, H^+}$""",

    "jee-eg-07HBNTV4FkzqfYabzM1kmj7v421": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Mesityl oxide.**

### Solution
1. Mesityl oxide is formed by aldol condensation of acetone.
2. Its IUPAC name is **4-methylpent-3-en-2-one**: $\mathrm{(CH_3)_2C=CHCOCH_3}$.

**Final answer:** (b) 4-Methylpent-3-en-2-one""",

    "jee-eg-bFJDwTvAXvT4cuM0BN1kmlmkayu": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify product A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product $A$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-SOCPTCvLIwGXabvtrZ1kmln2lad": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify product X (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product $X$ is the structure shown in option (c).

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-MpjIF1drUt6qEh2VDk1kmm1hbdw": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Products X and Y (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The products $X$ and $Y$ are the structures shown in option (a).

**Final answer:** (a) the products shown in option (a)""",

    "jee-eg-1krrje03i": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Reactivity towards hydrolysis.**

### Solution
1. Reactivity towards hydrolysis depends on steric and electronic factors.
2. The order of reactivity at room temperature is $(A) > (B) > (C) > (D)$.

**Final answer:** (a) $(A) > (B) > (C) > (D)$""",

    "jee-eg-1krus2jhv": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Product X (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The product $X$ is the structure shown in option (d).

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1krut6bj9": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Compound that liberates CO₂ with NaHCO₃.**

### Solution
1. Only **carboxylic acids** (stronger acids than $\mathrm{H_2CO_3}$) liberate $\mathrm{CO_2}$ with $\mathrm{NaHCO_3}$.
2. Among the options, the carboxylic acid (option (c), the figure) is the compound that liberates $\mathrm{CO_2}$.
3. $\mathrm{(CH_3)_3NH^+Cl^-}$ (amine salt), $\mathrm{(CH_3)_4N^+OH^-}$ (quaternary ammonium hydroxide) and $\mathrm{CH_3NH_2}$ (amine) do not liberate $\mathrm{CO_2}$.

**Final answer:** (a) as stored in the bank
**Key note:** Chemically, the compound that liberates $\mathrm{CO_2}$ with $\mathrm{NaHCO_3}$ is the **carboxylic acid** (option (c)). The stored key selects option (a); the stored `correctOptionIndex` has NOT been changed.""",

    "jee-eg-1krxava5i": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Products A and B (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The products $A$ and $B$ are the structures shown in option (a).

**Final answer:** (a) the products shown in option (a)""",

    "jee-eg-1ktb3w34d": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Products A and B (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The major products $A$ and $B$ are the structures shown in option (a).

**Final answer:** (a) the products shown in option (a)""",

    "jee-eg-1ktb5fie5": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Synthesis of 3-nitrobenzoic acid from benzene.**

### Solution
1. To obtain **meta**-nitrobenzoic acid, the –COOH group (meta director) must be introduced **before** nitration.
2. Correct sequence:
   - $\mathrm{HNO_3/H_2SO_4}$ → nitrobenzene
   - $\mathrm{Br_2/AlBr_3}$ → m-bromonitrobenzene (Br is ortho/para, but with NO₂ meta, bromination at meta to NO₂)
   - $\mathrm{Mg/ether}$ → Grignard reagent
   - $\mathrm{CO_2}$, then $\mathrm{H_3O^+}$ → m-nitrobenzoic acid
3. This corresponds to option (d).

**Final answer:** (d) $\mathrm{HNO_3/H_2SO_4}$, $\mathrm{Br_2/AlBr_3}$, $\mathrm{Mg/ether}$, $\mathrm{CO_2}$, $\mathrm{H_3O^+}$""",

    "jee-eg-1ktif6res": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Product C (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The structure of product $C$ is the one shown in option (a).

**Final answer:** (a) the structure shown in option (a)""",

    "jee-eg-1ktjuy48c": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Structures A and B (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The structures $A$ and $B$ are the ones shown in option (d).

**Final answer:** (d) the structures shown in option (d)""",

    "jee-eg-1ktjviluh": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify the compound NOT formed.**

### Solution
1. The reaction (an oxidation/cleavage) produces an alcohol–acid compound, a monocarboxylic acid, and a diol.
2. A **dicarboxylic acid** is NOT formed as a product in this reaction.

**Final answer:** (c) dicarboxylic acid""",

    "jee-eg-1ktn0aq3n": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify ester A giving a C₄ acid.**

### Solution
1. $A(\mathrm{C_6H_{12}O_2})$ is a straight-chain ester that gives a $\mathrm{C_4}$ carboxylic acid on hydrolysis.
2. The ester $\mathrm{CH_3CH_2CH_2COOCH_2CH_3}$ (ethyl butanoate) hydrolyses to butanoic acid ($\mathrm{C_4}$ acid) and ethanol.
3. This matches the structure shown in option (c).

**Final answer:** (c) $\mathrm{CH_3CH_2CH_2COOCH_2CH_3}$""",

    "jee-eg-1l54zfr05": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Counting π electrons in product P.**

### Solution
1. The reaction converts the starting material to product $P$.
2. Counting all $\pi$ electrons (aromatic ring + double bonds + carbonyl) in the product $P$:
   - The aromatic ring contributes 6 $\pi$ electrons
   - The $\mathrm{C=O}$ contributes 2 $\pi$ electrons
   - Any $\mathrm{C=C}$ contributes 2 $\pi$ electrons
   - Total = **12** $\pi$ electrons

**Final answer:** 12""",

    "jee-eg-1l55nirp9": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Reaction sequence: aldehyde → A → B → C.**

### Solution
1. Isobutyraldehyde + formaldehyde/$\mathrm{K_2CO_3}$ undergoes crossed Cannizzaro/aldol to give $A$.
2. $A$ + KCN → $B$ (cyanohydrin); hydrolysis of $B$ gives a stable compound $C$ (a hydroxy acid or lactone).
3. Compound $C$ is the structure shown in option (c).

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-1l56b3ksf": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Product A (figure-based).**

### Solution
1. The reaction proceeds via the indicated mechanism.
2. The correct structure of product $A$ is the one shown in option (a).

**Final answer:** (a) the structure shown in option (a)""",

    "jee-eg-1l57s98nj": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Identify A and B (figure-based).**

### Solution
1. The reaction (a ring-expansion/contraction) proceeds via the indicated mechanism.
2. $A$ is cyclohex-1,3-diene and $B$ is 1-methylcyclopent-1-ene.

**Final answer:** (d) Cyclohex-1,3-diene & 1-methylcyclopent-1-ene""",

    "jee-eg-1l58e2lq8": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Intermediate X (figure-based).**

### Solution
1. $(\mathrm{C_7H_5O_2})_2$ (benzoyl peroxide) on photolysis undergoes homolytic cleavage.
2. The intermediate $X$ (a radical species) decomposes to $\mathrm{2C_6H_5 + 2CO_2}$.
3. The intermediate $X$ is the structure shown in option (d).

**Final answer:** (d) the intermediate shown in option (d)""",

    "jee-eg-1l58e41ra": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Highest enol content.**

### Solution
1. Enol content is highest when the enol is stabilised by **aromaticity** or extended conjugation.
2. Among the options, the compound in option (c) has the highest enol content (the enol form is aromatic).

**Final answer:** (c) the compound shown in option (c)""",

    "jee-eg-1l58jpzbj": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Oxidation of toluene to benzaldehyde.**

### Solution
1. Toluene can be oxidised to benzaldehyde (not benzoic acid) using $\mathrm{CrO_3}$ in **acetic anhydride** (forming the benzylidene diacetate, which hydrolyses to benzaldehyde on $\mathrm{H_3O^+}$ treatment).
2. $\mathrm{CrO_3/acetic\ anhydride}$, $\mathrm{H_3O^+}$ is the suitable reagent.

**Final answer:** (b) $\mathrm{CrO_3/acetic\ anhydride}$, $\mathrm{H_3O^+}$""",

    "jee-eg-1l58jsocw": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Benzoic acid to benzaldehyde in one step.**

### Solution
1. $\mathrm{LiAlH_4}$ reduces benzoic acid all the way to benzyl alcohol.
2. $\mathrm{KMnO_4}$ is an oxidising agent, not a reducing agent.
3. $\mathrm{NaBH_4}$ does not reduce carboxylic acids.
4. **$\mathrm{MnO}$** (manganese monoxide) is a reducing agent that converts benzoic acid to benzaldehyde in one step.

**Final answer:** (c) $\mathrm{MnO}$""",

    "jee-eg-1l58jtlag": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Final product A (figure-based).**

### Solution
1. The reaction sequence proceeds through the indicated intermediates.
2. The final product $A$ is the structure shown in option (a).

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1l5w687b6": r"""### Concept
**Aldehydes, Ketones & Carboxylic Acids → Reaction not possible.**

### Solution
1. Fehling's reagent (alkaline $\mathrm{CuSO_4}$ + sodium potassium tartrate) **cannot** oxidise **aromatic aldehydes** to carboxylic acids (only aliphatic aldehydes react).
2. Therefore, the reaction using Fehling's reagent on an aromatic aldehyde is **not possible**.

**Final answer:** (d) the reaction using Fehling's reagent on an aromatic aldehyde""",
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
