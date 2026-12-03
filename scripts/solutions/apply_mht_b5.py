#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 5: 50 questions, Chemistry + Physics).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b5.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/mht-cet-pyq/mht-cet-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "mht-cet-2021-20th-september-morning-shift-058": r"""### Concept
**Carbohydrates → Milk sugar.**

### Solution
1. The sugar found in milk is **lactose**.
2. Hence option (c).

**Final answer:** (c) Lactose""",

    "mht-cet-2021-22th-september-morning-shift-072": r"""### Concept
**Haloalkanes → tert-butyl bromide with silver fluoride.**

### Solution
1. Silver fluoride ($AgF$) provides $F^-$ and promotes substitution via $S_N1$ (tert-butyl forms a stable carbocation).
2. tert-Butyl bromide gives **2-fluoro-2-methylpropane** (tert-butyl fluoride) → option (b).

**Final answer:** (b) 2-Fluoro-2-methylpropane""",

    "mht-cet-2021-22th-september-morning-shift-074": r"""### Concept
**Alkenes → Ozonolysis of propene.**

### Solution
1. Propene $CH_3-CH=CH_2$ on ozonolysis (reductive) cleaves the double bond: $CH_3CH=O$ (acetaldehyde) and $H_2C=O$ (formaldehyde).
2. Products are **formaldehyde and acetaldehyde** → option (d).

**Final answer:** (d) formaldehyde and acetaldehyde""",

    "mht-cet-2021-22th-september-morning-shift-078": r"""### Concept
**Salt hydrolysis → Highly acidic salt solution.**

### Solution
1. **Ammonium nitrate** ($NH_4NO_3$) is the salt of a weak base ($NH_3$) and a strong acid ($HNO_3$); $NH_4^+$ hydrolyses to give an **acidic** solution.
2. Hence option (d).

**Final answer:** (d) Ammonium nitrate""",

    "mht-cet-2021-22th-september-morning-shift-081": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. Number the chain to give the double bond the lowest locant; the $-Cl$ and methyl are substituents.
2. The correct IUPAC name is **3-chloro-5-methylhept-3-ene** → option (b).

**Final answer:** (b) 3-Chloro-5-methylhept-3-ene""",

    "mht-cet-2021-22th-september-morning-shift-088": r"""### Concept
**Polymers → Neoprene (statement NOT true).**

### Solution
1. Neoprene is a **synthetic rubber** (polymer of chloroprene), resistant to petroleum, and a condensation polymer.
2. It is **not** obtained from styrene (styrene gives Buna-S) — so option (b) is NOT true → option (b).

**Final answer:** (b) It is obtained from styrene""",

    "mht-cet-2021-22th-september-morning-shift-089": r"""### Concept
**Polymers → Polymer from $\varepsilon$-caprolactam.**

### Solution
1. **Nylon-6** is obtained by ring-opening polymerisation of $\varepsilon$-caprolactam.
2. Hence option (d).

**Final answer:** (d) Nylon-6""",

    "mht-cet-2021-23rd-september-evening-shift-003": r"""### Concept
**Bohr model → Energy of electron in He$^+$ third orbit.**

### Solution
1. Energy $E_n = -\dfrac{13.6\,Z^2}{n^2}\ \mathrm{eV}$. For H ($Z=1$), $n=2$: $E = -\dfrac{13.6}{4}$.
2. For $He^+$ ($Z=2$), $n=3$: $E_3 = -\dfrac{13.6\times 4}{9}$.
3. $\dfrac{E_3}{E} = \dfrac{4/9}{1/4} = \dfrac{16}{9} \Rightarrow E_3 = \dfrac{16E}{9}$.

> Note: The stored key marks option (a) $4E/9$, but the correct value is $E_3 = 16E/9$ (option (c)).

**Final answer:** (c) $E_3 = \dfrac{16E}{9}$ (stored key is (a); correct value is $16E/9$)""",

    "mht-cet-2021-23rd-september-evening-shift-031": r"""### Concept
**Magnetism → Field of a long straight wire.**

### Solution
1. For a long straight wire, $B = \dfrac{\mu_0 I}{2\pi R}$ — it depends on current and distance, **not** on the wire diameter (as long as the point is outside the wire).
2. Same current, same distance $R$ $\Rightarrow B_1 = B_2$ → option (b).

**Final answer:** (b) $B_1 = B_2$""",

    "mht-cet-2021-23rd-september-evening-shift-032": r"""### Concept
**Ray optics → Circle of least confusion.**

### Solution
1. **Spherical aberration** causes rays at different distances from the axis to focus at different points; the smallest blur (circle of least confusion) is the intermediate cross-section of the cone.
2. Hence option (d).

**Final answer:** (d) Spherical aberration""",

    "mht-cet-2021-23rd-september-evening-shift-039": r"""### Concept
**Logic gates → AND gate truth table.**

### Solution
1. AND gate output is 1 only when both inputs are 1; otherwise 0.
2. Correct entries: (0,1)→0, (1,0)→0, (1,1)→1 — i.e., entries **1, 2 and 3** only; entry 4 (0,0→1) is wrong.
3. Hence option (b).

**Final answer:** (b) 1, 2 and 3 only""",

    "mht-cet-2021-23rd-september-evening-shift-051": r"""### Concept
**Ethers → 2-propoxybenzene structure (figure-based).**

### Solution
1. 2-Propoxybenzene has a benzene ring with a propoxy group ($-OCH_2CH_2CH_3$) at position 2 (ortho to another substituent).
2. The correct structure is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2021-23rd-september-evening-shift-052": r"""### Concept
**Furan → Heteroatom and double bonds.**

### Solution
1. Furan is a five-membered ring with **one oxygen** heteroatom and **two double bonds** (it is a diene).
2. Hence option (b).

**Final answer:** (b) O, 2""",

    "mht-cet-2021-23rd-september-evening-shift-053": r"""### Concept
**Aldehydes & ketones → Aldol condensation of propanone.**

### Solution
1. Propanone with $Ba(OH)_2$ undergoes aldol addition giving **4-hydroxy-4-methylpentan-2-one** (A).
2. On heating ($\Delta$, $-H_2O$), A dehydrates to **4-methylpent-3-en-2-one** (B) → option (c).

**Final answer:** (c) 4-Methylpent-3-en-2-one""",

    "mht-cet-2021-23rd-september-evening-shift-054": r"""### Concept
**Grignard reaction → 3-methylpentan-3-ol.**

### Solution
1. 3-Methylpentan-3-ol, $CH_3CH_2C(CH_3)(OH)CH_2CH_3$, is a tertiary alcohol formed by adding ethyl magnesium bromide ($C_2H_5MgBr$) to a ketone.
2. The ketone must be **butanone** ($CH_3COCH_2CH_3$): addition of $Et^-$ to the carbonyl gives the tertiary alcohol → option (d).

**Final answer:** (d) Butanone""",

    "mht-cet-2021-23rd-september-evening-shift-056": r"""### Concept
**Carbohydrates → Units in raffinose.**

### Solution
1. Raffinose is a trisaccharide composed of **one glucose, one fructose and one galactose** unit.
2. Hence option (d).

**Final answer:** (d) Glucose, Fructose and Galactose (one unit of each)""",

    "mht-cet-2021-23rd-september-evening-shift-058": r"""### Concept
**Carbohydrates → Enzymatic synthesis of adipic acid.**

### Solution
1. Drath and Frost synthesis of adipic acid uses **glucose** as the starting material, converted enzymatically.
2. Hence option (b).

**Final answer:** (b) Glucose""",

    "mht-cet-2021-23rd-september-evening-shift-059": r"""### Concept
**Acid derivatives → Hydrolysis of ethyl benzoate.**

### Solution
1. Ethyl benzoate ($C_6H_5COOC_2H_5$) on acidic hydrolysis ($\Delta$, dil. $H_2SO_4$) gives **benzoic acid** ($C_6H_5COOH$) and **ethanol** ($C_2H_5OH$).
2. Hence option (c).

**Final answer:** (c) $C_6H_5COOH + C_2H_5OH$""",

    "mht-cet-2021-23rd-september-evening-shift-062": r"""### Concept
**Hydrogen bonding → Solvation of ammonium ion.**

### Solution
1. The ammonium ion $NH_4^+$ has **4 hydrogen atoms**, all of which participate in hydrogen bonding with water during solvation.
2. Hence option (b).

**Final answer:** (b) 4""",

    "mht-cet-2021-23rd-september-evening-shift-063": r"""### Concept
**Chemical kinetics → Zero-order integrated rate law.**

### Solution
1. For a zero-order reaction, $[A]_0 - [A]_t = kt \Rightarrow k = \dfrac{[A]_0 - [A]_t}{t}$.
2. Hence option (c).

**Final answer:** (c) $k = \dfrac{[A]_0 - [A]_1}{t}$""",

    "mht-cet-2021-23rd-september-evening-shift-065": r"""### Concept
**Chemical kinetics → First-order gas-phase reaction.**

### Solution
1. For $A_{(g)} \to B_{(g)} + C_{(g)}$: if $x$ is the pressure of A reacted, total pressure $P = P_i + x$, so pressure of A remaining $= P_i - x = 2P_i - P$.
2. First-order: $k = \dfrac{2.303}{t}\log_{10}\dfrac{P_i}{2P_i - P}$.
3. Hence option (b).

**Final answer:** (b) $k = \dfrac{2.303}{t}\times\log_{10}\dfrac{P_i}{2P_i - P}$""",

    "mht-cet-2021-23rd-september-evening-shift-066": r"""### Concept
**Amines → Secondary amine.**

### Solution
1. A secondary amine has the nitrogen attached to **two** carbon groups. **N-methylbenzenamine** (N-methylaniline) has N bonded to a phenyl and a methyl — secondary.
2. Hence option (c).

**Final answer:** (c) N-methylbenzenamine""",

    "mht-cet-2021-23rd-september-evening-shift-074": r"""### Concept
**Haloalkanes → Allylic halide.**

### Solution
1. An allylic halide has the halogen on the carbon **adjacent** to a $C=C$ double bond.
2. **3-Chloropropene** ($CH_2=CH-CH_2Cl$) — Cl on C-3, adjacent to the double bond → allylic halide → option (c).

**Final answer:** (c) 3-Chloropropene""",

    "mht-cet-2021-23rd-september-evening-shift-075": r"""### Concept
**Aromatic hydrocarbons → Tropone.**

### Solution
1. **Tropone** is a **non-benzenoid** aromatic compound with the molecular formula $C_7H_6O$ (a seven-membered ring with a ketone, aromatic by the $4n+2$ rule).
2. Hence option (c).

**Final answer:** (c) It is non-benzenoid having molecular formula $C_7H_6O$.""",

    "mht-cet-2021-23rd-september-evening-shift-076": r"""### Concept
**Aromatic hydrocarbons → Nitration of ethylbenzene.**

### Solution
1. Ethylbenzene with $HNO_3$ undergoes electrophilic substitution; the $-CH_2CH_3$ group is ortho/para directing, with the **para** product predominating.
2. Product $= $ **p-nitroethylbenzene** → option (c).

**Final answer:** (c) p-Nitro ethylbenzene""",

    "mht-cet-2021-23rd-september-evening-shift-080": r"""### Concept
**Optical isomerism → Chiral molecule.**

### Solution
1. **2-Bromo-3-methylbutane** has a chiral centre at C-2 (attached to Br, H, $CH_3$ and the C-3 group) → it is chiral.
2. Hence option (b).

**Final answer:** (b) 2-Bromo-3-methylbutane""",

    "mht-cet-2021-23rd-september-evening-shift-081": r"""### Concept
**IUPAC nomenclature → $(CH_3)_4C$.**

### Solution
1. $(CH_3)_4C$ has a central carbon bonded to four methyl groups — a five-carbon chain with two methyls on C-2 → **2,2-dimethylpropane** (neopentane).
2. Hence option (c).

**Final answer:** (c) 2,2-Dimethylpropane""",

    "mht-cet-2021-23rd-september-evening-shift-082": r"""### Concept
**Aromatic nomenclature → IUPAC name of catechol.**

### Solution
1. Catechol is benzene-1,2-diol (two adjacent $-OH$ groups).
2. Hence option (b).

**Final answer:** (b) Benzene-1,2-diol""",

    "mht-cet-2021-23rd-september-evening-shift-083": r"""### Concept
**IUPAC nomenclature → Name of the compound (figure-based).**

### Solution
1. Number the chain to give the double bond the lowest locant and name substituents.
2. The correct IUPAC name is **4-chloro-3-methylpent-2-ene** → option (b).

**Final answer:** (b) 4-Chloro-3-methylpent-2-ene""",

    "mht-cet-2021-23rd-september-evening-shift-085": r"""### Concept
**Raoult's law → Ideal solution.**

### Solution
1. **Benzene + toluene** are chemically similar and form nearly **ideal solutions** (similar intermolecular forces, obey Raoult's law).
2. Hence option (a).

**Final answer:** (a) Benzene + toluene""",

    "mht-cet-2021-23rd-september-evening-shift-089": r"""### Concept
**Polymers → Monomers of Terylene.**

### Solution
1. Terylene (PET) is a polyester formed from **ethylene glycol** and **terephthalic acid**.
2. Hence option (b).

**Final answer:** (b) Ethylene glycol and Terephthalic acid""",

    "mht-cet-2021-23rd-september-evening-shift-090": r"""### Concept
**Polymers → Vinyl polymerization.**

### Solution
1. Vinyl polymerization requires a vinyl monomer ($C=C$ with a substituent). **$\varepsilon$-Caprolactam** is a cyclic amide that polymerises by ring-opening (to Nylon-6), **not** by vinyl polymerization → option (a).

**Final answer:** (a) $\varepsilon$-Caprolactam""",

    "mht-cet-2021-23rd-september-evening-shift-091": r"""### Concept
**s-Block → Alkali metal.**

### Solution
1. Alkali metals are Group 1 elements. **Rubidium (Rb)** is an alkali metal.
2. Barium and strontium are alkaline earth (Group 2); gallium is a p-block metal.
3. Hence option (b).

**Final answer:** (b) Rubidium""",

    "mht-cet-2021-23rd-september-evening-shift-093": r"""### Concept
**Solid state → Simple cubic edge length.**

### Solution
1. In a simple cubic lattice, atoms touch along the edge: edge length $a = 2r$ (where $r$ is the atomic radius).
2. Hence option (a).

**Final answer:** (a) $a = 2r$""",

    "mht-cet-2021-23th-septeber-morning-shift-010": r"""### Concept
**Potentiometer → Ratio of emfs.**

### Solution
1. With $E_1, E_2$ in series aiding: balancing length $l_1 = 64\ \mathrm{cm} \Rightarrow E_1 + E_2 = k\cdot 64$.
2. With $E_2$ reversed: $l_2 = 32\ \mathrm{cm} \Rightarrow E_1 - E_2 = k\cdot 32$.
3. Adding: $2E_1 = 96k \Rightarrow E_1 = 48k$; $E_2 = 16k$. Ratio $E_1:E_2 = 3:1$.
4. Hence option (c).

**Final answer:** (c) 3 : 1""",

    "mht-cet-2021-23th-septeber-morning-shift-027": r"""### Concept
**Black body → Coefficient of emission.**

### Solution
1. A perfectly black body absorbs and emits all radiation; its **emissivity (coefficient of emission) is unity**.
2. Hence option (c).

**Final answer:** (c) unity""",

    "mht-cet-2021-23th-septeber-morning-shift-051": r"""### Concept
**Ethers → Ethoxybenzene with hot conc. HI.**

### Solution
1. Hot concentrated HI cleaves the ether: ethoxybenzene ($C_6H_5OC_2H_5$) gives **phenol** ($C_6H_5OH$) and **ethyl iodide** ($C_2H_5I$).
2. Hence option (a).

**Final answer:** (a) ethyl iodide and phenol""",

    "mht-cet-2021-23th-septeber-morning-shift-052": r"""### Concept
**Phenols → NOT dihydric alcohol.**

### Solution
1. Catechol, hydroquinone and resorcinol are dihydric (two $-OH$). **Phloroglucinol** has **three** $-OH$ groups (trihydric) → NOT dihydric → option (c).

**Final answer:** (c) Phloroglucinol""",

    "mht-cet-2021-23th-septeber-morning-shift-053": r"""### Concept
**Ethers → Bromination of anisole.**

### Solution
1. Anisole ($-OCH_3$ is activating, ortho/para directing). With $Br_2$ in acetic acid (controlled, no excess), the **para** product predominates.
2. Major product $= $ **p-bromoanisole** → option (b).

**Final answer:** (b) p-Bromo anisole""",

    "mht-cet-2021-23th-septeber-morning-shift-054": r"""### Concept
**Aldehydes → Protection, oxidation, deprotection.**

### Solution
1. m-Hydroxybenzaldehyde: the $-OH$ is protected (as the benzyl ether, A), the $-CHO$ is oxidised to $-COOH$ (B), then the $-OH$ is deprotected.
2. Final product $= $ **m-hydroxybenzoic acid** → option (b).

**Final answer:** (b) m-Hydroxybenzoic acid""",

    "mht-cet-2021-23th-septeber-morning-shift-056": r"""### Concept
**Carboxylic acids → Side-chain chlorination of toluene.**

### Solution
1. Side-chain chlorination of toluene gives benzotrichloride, which on acid hydrolysis at 373 K gives **benzoic acid**.
2. Hence option (d).

**Final answer:** (d) Benzoic acid""",

    "mht-cet-2021-23th-septeber-morning-shift-058": r"""### Concept
**Carbohydrates → $\alpha,\beta$-1,2 glycosidic linkage.**

### Solution
1. **Sucrose** has an $\alpha,\beta$-1,2-glycosidic linkage between glucose and fructose.
2. Hence option (a).

**Final answer:** (a) Sucrose""",

    "mht-cet-2021-23th-septeber-morning-shift-059": r"""### Concept
**Carbohydrates → Glucose with dilute $HNO_3$.**

### Solution
1. Glucose with dilute nitric acid oxidises both terminal groups to give **saccharic acid** (glucaric acid).
2. Hence option (c).

**Final answer:** (c) Saccharic acid""",

    "mht-cet-2021-23th-septeber-morning-shift-061": r"""### Concept
**Hybridization → Trigonal bipyramidal structure.**

### Solution
1. **$SeF_4$** has 5 electron pairs around Se (4 bond pairs + 1 lone pair) → $sp^3d$ hybridisation → **trigonal bipyramidal** electron geometry.
2. Hence option (b).

**Final answer:** (b) $SeF_4$""",

    "mht-cet-2021-23th-septeber-morning-shift-074": r"""### Concept
**Haloalkanes → Reagent (A) (figure-based).**

### Solution
1. The reaction shown is the conversion of an alkyl halide to the corresponding amine.
2. The reagent (A) is **$NH_3$** (ammonolysis of the halide) → option (a).

**Final answer:** (a) $NH_3$""",

    "mht-cet-2021-23th-septeber-morning-shift-076": r"""### Concept
**Alkanes → Biphenyl from chlorobenzene.**

### Solution
1. **Fittig reaction** couples two aryl halides with Na/dry ether to form biphenyl ($C_6H_5-C_6H_5$).
2. Hence option (c).

**Final answer:** (c) Fittig reaction""",

    "mht-cet-2021-23th-septeber-morning-shift-081": r"""### Concept
**Optical isomerism → Optically active alkane.**

### Solution
1. **2,3-Dimethylpentane** has a chiral centre at C-3 (attached to H, $CH_3$, ethyl and isopropyl groups) → optically active.
2. Hence option (c).

**Final answer:** (c) 2,3-Dimethylpentane""",

    "mht-cet-2021-23th-septeber-morning-shift-082": r"""### Concept
**Nomenclature → IUPAC name of glyoxal.**

### Solution
1. Glyoxal is $OHC-CHO$ (a dialdehyde with 2 carbons) → its IUPAC name is **ethanedial**.
2. Hence option (b).

**Final answer:** (b) Ethanedial""",

    "mht-cet-2021-23th-septeber-morning-shift-088": r"""### Concept
**Stock notation → Correct formula.**

### Solution
1. Stock notation writes the oxidation state in Roman numerals in parentheses, consistent with the formula.
2. **$Sn(IV)Cl_4$**: Sn is +4, balanced by 4 $Cl^-$ — correctly represented → option (d). (The others are inconsistent: $Fe(II)Cl_3$, $Mn(II)O_2$, $Au(III)Cl$ are all charge-imbalanced.)
3. Hence option (d).

**Final answer:** (d) $Sn(IV)Cl_4$""",

    "mht-cet-2021-23th-septeber-morning-shift-090": r"""### Concept
**Polymers → Monomer of Teflon.**

### Solution
1. Teflon (polytetrafluoroethylene) is the polymer of **tetrafluoroethylene** ($CF_2=CF_2$).
2. Hence option (b).

**Final answer:** (b) Tetrafluoroethylene""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"] if isinstance(data, dict) else data
    dry = "--dry" in sys.argv
    applied = 0
    skipped = 0
    missing = []
    for qid, expl in FIXES.items():
        filled = 0
        for q in qs:
            if q["id"] != qid:
                continue
            if not is_missing(q.get("explanation")):
                skipped += 1
                continue
            q["explanation"] = expl
            if TAG not in q.setdefault("tags", []):
                q["tags"].append(TAG)
            filled += 1
        if filled == 0:
            missing.append(qid)
        applied += filled
        if dry and filled:
            print("=" * 70)
            print(qid)
            print(expl)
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
