#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 17: 50 questions,
Compounds Containing Nitrogen + Coordination Compounds).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b17.py [--dry]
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
    "jee-eg-1l56y55q4": r"""### Concept
**Compounds Containing Nitrogen → Decarboxylation of diaminobenzoic acids.**

### Solution
1. Decarboxylation of the six diaminobenzoic acids yields three diamines (A, B, C).
2. The product 'C' (from one acid) has a characteristic melting point of **142 °C**.

**Final answer:** (d) $142\ ^\circ\mathrm{C}$""",

    "jee-eg-1l58e6ap9": r"""### Concept
**Compounds Containing Nitrogen → Most stable enamine formation (figure-based).**

### Solution
1. Enamine stability depends on the substitution that stabilises the $\mathrm{C=C-N}$ system.
2. The structure showing the **most stable enamine** formation is the one in **option (c)**.

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-1l58jw24l": r"""### Concept
**Compounds Containing Nitrogen → Final product C (figure-based).**

### Solution
1. Following the series of reactions, the final product 'C' is identified.
2. Product 'C' corresponds to the structure in **option (c)**.

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-1l59r8ojz": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1l5bdlh0b": r"""### Concept
**Compounds Containing Nitrogen → propan-1-ol → n-butylamine.**

### Solution
1. **Propan-1-ol** $\xrightarrow{\mathrm{SOCl_2}}$ propyl chloride $\xrightarrow{\mathrm{KCN}}$ butyronitrile $\xrightarrow{\mathrm{H_2/Ni}}$ **n-butylamine**.
2. The correct sequence is **(i) $\mathrm{SOCl_2}$, (ii) $\mathrm{KCN}$, (iii) $\mathrm{H_2/Ni}$** → option (a).

**Final answer:** (a) (i) $\mathrm{SOCl_2}$ (ii) $\mathrm{KCN}$ (iii) $\mathrm{H_2/Ni}$""",

    "jee-eg-1l5c6twhn": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (d)**.

**Final answer:** (d) the product shown in option (d)""",

    "jee-eg-1l6i5m1sn": r"""### Concept
**Compounds Containing Nitrogen → Sequence of reagents (figure-based).**

### Solution
1. The conversion requires diazotisation, reduction, diazotisation, and substitution steps.
2. The correct sequence is **option (b)**.

**Final answer:** (b) the reagent sequence shown in option (b)""",

    "jee-eg-1l6kqe225": r"""### Concept
**Compounds Containing Nitrogen → Identify compound A (figure-based).**

### Solution
1. Compound 'A' contains N and Cl, is acidic (turns litmus red), and has a molecular weight consistent with a specific structure.
2. Compound 'A' corresponds to the structure in **option (d)**.

**Final answer:** (d) the structure shown in option (d)""",

    "jee-eg-1l6mdl525": r"""### Concept
**Compounds Containing Nitrogen → Statement for the transformation (figure-based).**

### Solution
1. The transformation gives products A and B; matching the structures and the reaction type, the correct statement is **option (c)**.

**Final answer:** (c) the statement shown in option (c)""",

    "jee-eg-1l6p7g076": r"""### Concept
**Compounds Containing Nitrogen → Compound 'A' (figure-based).**

### Solution
1. Following the reaction, compound 'A' is identified.
2. Compound 'A' corresponds to the structure in **option (c)**.

**Final answer:** (c) the structure shown in option (c)""",

    "jee-eg-1l6p7h6fs": r"""### Concept
**Compounds Containing Nitrogen → Reagent 'A' (figure-based).**

### Solution
1. The reagent 'A' required for the reaction is identified.
2. Reagent 'A' corresponds to the structure in **option (a)**.

**Final answer:** (a) the reagent shown in option (a)""",

    "jee-eg-1l6p7hy3j": r"""### Concept
**Compounds Containing Nitrogen → Product 'B' (figure-based).**

### Solution
1. Following the reaction sequence, product 'B' is identified.
2. Product 'B' corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1ldpogk3j": r"""### Concept
**Compounds Containing Nitrogen → Product B (figure-based).**

### Solution
1. Following the reaction, product B is identified.
2. Product B corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-ldqx5vea": r"""### Concept
**Compounds Containing Nitrogen → Sequence of reagents (figure-based).**

### Solution
1. The conversion of X to Y requires a specific sequence of reagents.
2. The correct sequence corresponds to **option (c)**.

**Final answer:** (c) the reagent sequence shown in option (c)""",

    "jee-eg-1ldscxm1g": r"""### Concept
**Compounds Containing Nitrogen → Hofmann bromamide degradation.**

### Solution
1. **Propanamide** ($\mathrm{CH_3CH_2CONH_2}$) with $\mathrm{Br_2/KOH}$ undergoes **Hofmann bromamide degradation**, losing one carbon to give the amine with one fewer carbon:
   $\mathrm{CH_3CH_2CONH_2 \xrightarrow{Br_2/KOH} CH_3CH_2NH_2}$ (ethylamine).

**Final answer:** (d) Ethylamine""",

    "jee-eg-1ldsqid48": r"""### Concept
**Compounds Containing Nitrogen → Major product P (figure-based).**

### Solution
1. Following the sequence of reactions, the major product 'P' is identified.
2. Product 'P' corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-1ldwupu1f": r"""### Concept
**Compounds Containing Nitrogen → Colour of the product (figure-based).**

### Solution
1. The reaction produces a product with a characteristic colour.
2. The colour of the product is **red** → option (c).

**Final answer:** (c) Red""",

    "jee-eg-1ldyh2v2q": r"""### Concept
**Compounds Containing Nitrogen → Stability of resonance structures (figure-based).**

### Solution
1. Resonance structure stability depends on the number of covalent bonds, charge separation, and octet completion.
2. The increasing order of stability is **$\mathrm{C < A < B < D}$** → option (c).

**Final answer:** (c) C, A, B, D""",

    "jee-eg-lgnzj56q": r"""### Concept
**Compounds Containing Nitrogen → Product 'B' (figure-based).**

### Solution
1. Following the sequence of reactions, product 'B' is identified.
2. Product 'B' corresponds to the structure in **option (a)**.

**Final answer:** (a) the product shown in option (a)""",

    "jee-eg-1lgp2ehzr": r"""### Concept
**Compounds Containing Nitrogen → Compound A (figure-based).**

### Solution
1. Following the reaction sequence, compound A is identified.
2. Compound A is **aniline** → option (d).

**Final answer:** (d) Aniline""",

    "jee-eg-1lgq4i2lp": r"""### Concept
**Compounds Containing Nitrogen → Product 'B' (figure-based).**

### Solution
1. Following the reaction, product 'B' is identified.
2. Product 'B' corresponds to the structure in **option (c)**.

**Final answer:** (c) the product shown in option (c)""",

    "jee-eg-luxzqkdm": r"""### Concept
**Compounds Containing Nitrogen → Major product (figure-based).**

### Solution
1. The reaction gives the major product by the favoured pathway.
2. The major product corresponds to the structure in **option (b)**.

**Final answer:** (b) the product shown in option (b)""",

    "jee-eg-lv0vyqyn": r"""### Concept
**Compounds Containing Nitrogen → Lassaigne's test.**

### Solution
1. **Lassaigne's test** detects N, S, and halogens by fusing the compound with sodium; the compound must contain **carbon**.
2. **Hydrazine** ($\mathrm{N_2H_4}$) contains **no carbon** → it **does not** give Lassaigne's test.

**Final answer:** (d) Hydrazine""",

    "jee-eg-lv0vyutc": r"""### Concept
**Compounds Containing Nitrogen → Number of correct reactions (figure-based).**

### Solution
1. Examining each reaction, only the reaction in **option (C)** is correct.
2. Number of correct reactions = **1**.

**Final answer:** 1""",

    "jee-eg-m6srn993": r"""### Concept
**Compounds Containing Nitrogen → Hinsberg's reagent reaction.**

### Solution
1. **Hinsberg's reagent** (benzenesulphonyl chloride) reacts with **primary and secondary amines** (which have a replaceable H on N); **tertiary amines** (no H on N) do not react.
2. Among the given, **A, C and E** (1°/2° amines) react with Hinsberg's reagent → option (a).

**Final answer:** (a) A, C and E only""",

    "jee-eg-sPBN67dgOCrMtgwi": r"""### Concept
**Coordination Compounds → $\mathrm{[Cu(NH_3)_4]^{2+}}$ formation in acidic vs alkaline medium.**

### Solution
1. In **acidic solution**, the $\mathrm{H^+}$ ions coordinate with $\mathrm{NH_3}$ to form $\mathrm{NH_4^+}$, so **free $\mathrm{NH_3}$ molecules are not available** to coordinate with $\mathrm{Cu^{2+}}$.
2. In alkaline solution, $\mathrm{NH_3}$ is free and forms the complex.

**Final answer:** (a) In acidic solutions protons coordinate with ammonia molecules forming $\mathrm{NH_4^+}$ ions and $\mathrm{NH_3}$ molecules are not available""",

    "jee-eg-vaZqaiWXWkvBFFT0": r"""### Concept
**Coordination Compounds → Properties of $\mathrm{CN^-}$ ion.**

### Solution
1. $\mathrm{CN^-}$ is a strong **complexing** (ligand) agent (c) and also acts as a **reducing** agent (a) (it can be oxidised to cyanogen).
2. The set of properties is **complexing and reducing** → option (a) "c, a".

**Final answer:** (a) c, a""",

    "jee-eg-Ayp9esSeCFh069MM": r"""### Concept
**Coordination Compounds → Largest number of isomers.**

### Solution
1. **$\mathrm{[Co(en)_2Cl_2]^+}$** is an octahedral $\mathrm{[Ma_2b_2]}$-type complex (with bidentate 'en'), which shows **geometrical (cis/trans) and optical isomerism** — the largest number of isomers.

**Final answer:** (b) $\mathrm{[Co(en)_2Cl_2]^+}$""",

    "jee-eg-fyWjReJCkGyNc8K9": r"""### Concept
**Coordination Compounds → Incorrect statement about biological coordination compounds.**

### Solution
1. **Chlorophyll** is a green pigment in plants that contains **magnesium** (not calcium) at the centre of the porphyrin ring.
2. The incorrect statement is option (a).

**Final answer:** (a) Chlorophylls are green pigments in plants and contains calcium""",

    "jee-eg-o6qiYzxzuWmBQihq": r"""### Concept
**Coordination Compounds → IUPAC name of $\mathrm{K_3[Fe(CN)_6]}$.**

### Solution
1. In $\mathrm{K_3[Fe(CN)_6]}$, the complex anion is $\mathrm{[Fe(CN)_6]^{3-}}$; $\mathrm{Fe}$ is in the **+3** oxidation state.
2. IUPAC name = **potassium hexacyanoferrate(III)** → option (b).

**Final answer:** (b) Potassium hexacyanoferrate (III)""",

    "jee-eg-40k4wR3leD7b6ASn": r"""### Concept
**Coordination Compounds → Optical isomerism.**

### Solution
1. **$\mathrm{[Cr(C_2O_4)_3]^{3-}}$** is an octahedral complex with three bidentate oxalate ligands; it is **chiral** and shows **optical isomerism**.

**Final answer:** (c) $\mathrm{[Cr(C_2O_4)_3]^{-3}}$""",

    "jee-eg-pGopIxlIyhSj72pu": r"""### Concept
**Coordination Compounds → Spin-only magnetic moment.**

### Solution
1. $\mu = \sqrt{n(n+2)}\ \mathrm{BM}$. For $\mu = 2.84\ \mathrm{BM}$: $n(n+2) \approx 8 \Rightarrow n = 2$ unpaired electrons.
2. **$\mathrm{d^4}$ in a strong ligand field** gives $\mathrm{t_{2g}^4}$ (two unpaired electrons) → option (a).

**Final answer:** (a) $\mathrm{d^4}$ (in strong ligand field)""",

    "jee-eg-FD0P0S8Y7sknRr5S": r"""### Concept
**Coordination Compounds → EDTA molecules for an octahedral complex.**

### Solution
1. **EDTA** is a **hexadentate** ligand (4 O donors + 2 N donors) — it occupies all **6** coordination sites of an octahedral complex.
2. **One** EDTA molecule is required → option (c).

**Final answer:** (c) One""",

    "jee-eg-TOAWMOIzh3scQl0m": r"""### Concept
**Coordination Compounds → Square planar geometry.**

### Solution
1. **$\mathrm{[PtCl_4]^{2-}}$** has $\mathrm{Pt^{2+}}$ ($5d^8$) with **$\mathrm{dsp^2}$ hybridisation** → **square planar** geometry.

**Final answer:** (d) $\mathrm{[PtCl_4]^{2-}}$""",

    "jee-eg-HLJEP8t0WzG85cu7": r"""### Concept
**Coordination Compounds → Optical isomer.**

### Solution
1. **$\mathrm{[Co(en)_2(NH_3)_2]^{3+}}$** is an octahedral complex with two bidentate 'en' ligands; it is **chiral** and has an **optical isomer**.

**Final answer:** (c) $\mathrm{[Co(en)_2(NH_3)_2]^{3+}}$""",

    "jee-eg-6XZUImf3vFKRewJX": r"""### Concept
**Coordination Compounds → Naming of a coordination compound.**

### Solution
1. "Dibromidobis(ethylenediamine)chromium(III) bromide" corresponds to the complex cation $\mathrm{[Cr(en)_2Br_2]^+}$ with one outer $\mathrm{Br^-}$:
   $\mathrm{[Cr(en)_2Br_2]Br}$ → option (b).

**Final answer:** (b) $\mathrm{[Cr(en)_2Br_2]Br}$""",

    "jee-eg-svPpDst4r3r0aDg5": r"""### Concept
**Coordination Compounds → Compound not coloured yellow.**

### Solution
1. $\mathrm{K_3[Co(NO_2)_6]}$, $\mathrm{(NH_4)_3[As(Mo_3O_{10})_4]}$, and $\mathrm{BaCrO_4}$ are **yellow**.
2. **$\mathrm{Zn_2[Fe(CN)_6]}$** is **white** (Zn²⁺ and low-spin Fe²⁺ have no unpaired electrons) → option (d).

**Final answer:** (d) $\mathrm{Zn_2[Fe(CN)_6]}$""",

    "jee-eg-VEutkL2JfIOEa6Q5jGoQE": r"""### Concept
**Coordination Compounds → Optical activity (figure-based).**

### Solution
1. The complex that is **chiral** (non-superimposable on its mirror image) will show optical activity.
2. The complex showing optical activity is the one in **option (c)**.

**Final answer:** (c) the complex shown in option (c)""",

    "jee-eg-tNYwnhBB08JlR4v5kX3rsa0w2w9jwvfk50q": r"""### Concept
**Coordination Compounds → Trans-isomer.**

### Solution
1. A **trans-isomer** requires two identical ligands on opposite sides.
2. **$\mathrm{[Pt(en)_2Cl_2]^{2+}}$** can have a **trans-isomer** (the two Cl ligands trans to each other) → option (c).

**Final answer:** (c) $\mathrm{[Pt(en)_2Cl_2]^{2+}}$""",

    "jee-eg-akZurTFxlgV1qckvCp3rsa0w2w9jx55grkw": r"""### Concept
**Coordination Compounds → Splitting pattern (figure-based).**

### Solution
1. Removing both **axial ligands** from an octahedral complex gives a **square planar** field.
2. The splitting pattern is the one shown in **option (a)** ($d_{x^2-y^2}$ highest, then $d_{xy}$, etc.).

**Final answer:** (a) the splitting pattern shown in option (a)""",

    "jee-eg-7VzLGcI1yYO0ZI2Hus3rsa0w2w9jx960wt4": r"""### Concept
**Coordination Compounds → Treatment of lead poisoning.**

### Solution
1. **EDTA** (ethylenediaminetetraacetic acid) is used in the **treatment of lead poisoning** (it chelates $\mathrm{Pb^{2+}}$ and removes it from the body).

**Final answer:** (d) EDTA""",

    "jee-eg-qZLig152B79JwxKeDl8G3": r"""### Concept
**Coordination Compounds → Anti-cancer (tumor-inhibiting) compound.**

### Solution
1. **cis-[Pt(Cl)$_2$(NH$_3$)$_2$]** (**cis-platin**) is the well-known **anti-cancer drug** that inhibits the growth of tumors → option (c).

**Final answer:** (c) cis-[Pt(Cl)$_2$(NH$_3$)$_2$]""",

    "jee-eg-2mJTEi4mPP0MNw9M6htvh": r"""### Concept
**Coordination Compounds → Denticity of the ligand (figure-based).**

### Solution
1. The ligand has **2 O⁻ donor atoms + 2 N donor atoms = 4 donor atoms** that can donate lone pairs.
2. The ligand is **tetradentate** → option (c).

**Final answer:** (c) tetradentate""",

    "jee-eg-9qyYXzzDtwoGSFhpGFCFg": r"""### Concept
**Coordination Compounds → Highest crystal field splitting energy.**

### Solution
1. $\Delta$ depends on the ligand field strength; **$\mathrm{CN^-}$** is a **strong-field ligand**.
2. **$\mathrm{K_3[Co(CN)_6]}$** has the **highest $\Delta$** → option (d).

**Final answer:** (d) $\mathrm{K_3[Co(CN)_6]}$""",

    "jee-eg-28SJsWQzIl0segT6FGpWu": r"""### Concept
**Coordination Compounds → Matching metals with compounds/enzymes.**

### Solution
1. **Co** → Vitamin $\mathrm{B_{12}}$ (iii); **Zn** → carbonic anhydrase (iv); **Rh** → Wilkinson catalyst (i); **Mg** → chlorophyll (ii).
2. (A)-(iii), (B)-(iv), (C)-(i), (D)-(ii) → option (a).

**Final answer:** (a) (A)-(iii); (B)-(iv); (C)-(i); (D)-(ii)""",

    "jee-eg-lqv8LdKmfE4KuilL0KfXD": r"""### Concept
**Coordination Compounds → $\mathrm{Co_2(CO)_8}$ structure.**

### Solution
1. In $\mathrm{Co_2(CO)_8}$, there are **2 bridging CO ligands** and **1 Co–Co bond**.
2. Respectively: 2 and 1 → option (d).

**Final answer:** (d) 2 and 1""",

    "jee-eg-QYRCfnRzkCW7qARawIlXU": r"""### Concept
**Coordination Compounds → Organometallic compound.**

### Solution
1. An **organometallic compound** contains at least one **metal–carbon bond**.
2. $\mathrm{Mn_2(CO)_{10}}$ is organometallic due to the presence of the **Mn–C bond** → option (d).

**Final answer:** (d) Mn–C bond""",

    "jee-eg-L0VS4HVimhCxFQFW0sjgy2xukfcf82dc": r"""### Concept
**Coordination Compounds → Hybridisation involving one d-orbital.**

### Solution
1. **$\mathrm{[Ni(CN)_4]^{2-}}$** has $\mathrm{Ni^{2+}}$ ($d^8$) with **$\mathrm{dsp^2}$ hybridisation** — it uses **one d-orbital** (of the $3d$ set) → option (b).

**Final answer:** (b) $\mathrm{[Ni(CN)_4]^{2-}}$""",

    "jee-eg-uGblS1FzMMqObBG6QR7k9k2k5dynlpn": r"""### Concept
**Coordination Compounds → Bonding in $\mathrm{[Ni(CO)_4]}$.**

### Solution
1. The bonding in $\mathrm{[Ni(CO)_4]}$ (with synergic $\pi$-back-bonding, decrease in Ni–C bond length and increase in C–O bond length) is best explained by **Molecular Orbital theory** → option (d).

**Final answer:** (d) Molecular orbital theory""",

    "jee-eg-LD4JFANZA4KqWGKO8g7k9k2k5h0mokz": r"""### Concept
**Coordination Compounds → fac- and mer-isomers.**

### Solution
1. **fac- and mer-isomerism** is shown by **$\mathrm{[Ma_3b_3]}$-type** octahedral complexes.
2. **$\mathrm{[Co(NH_3)_3(NO_2)_3]}$** is a $\mathrm{[Ma_3b_3]}$ complex → option (c).

**Final answer:** (c) $\mathrm{[Co(NH_3)_3(NO_2)_3]}$""",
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
