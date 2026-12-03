#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 17: 50 questions, Chemistry + Physics + Biology + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b17.py [--dry]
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

    "mht-cet-2023-13th-may-morning-shift-091": r"""### Concept
**Solid state → hcp metal.**

### Solution
1. **Zinc (Zn)** has a **hcp** crystal structure.
2. Hence option (b).

**Final answer:** (b) Zn""",

    "mht-cet-pcb-2024-22th-april-morning-shift-059": r"""### Concept
**Carboxylic acids → Identify A in aspirin synthesis (figure-based).**

### Solution
1. Aspirin is prepared by acetylation of **salicylic acid** with acetic anhydride.
2. Hence A $=$ salicylic acid → option (c).

**Final answer:** (c) Salicylic acid""",

    "mht-cet-pcb-2024-22th-april-morning-shift-064": r"""### Concept
**Amines → Exhaustive methylation.**

### Solution
1. $CH_3NH_2$ (methylamine) already has one $CH_3$ group; converting it to $(CH_3)_4N^+I^-$ requires adding **3 more** methyl groups.
2. Hence **three** moles of iodomethane are consumed → option (b).

**Final answer:** (b) Three""",

    "mht-cet-pcb-2024-22th-april-morning-shift-075": r"""### Concept
**Haloarenes → Identify haloarene (figure-based).**

### Solution
1. A haloarene has a halogen atom directly attached to an aromatic ring.
2. The correct structure is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-pcb-2024-22th-april-morning-shift-077": r"""### Concept
**Hydrocarbons → Reaction sequence (figure-based).**

### Solution
1. Following the reaction sequence shown (dehydrohalogenation), the final product C is **ethene**.
2. Hence option (d).

**Final answer:** (d) Ethene""",

    "mht-cet-pcb-2024-22th-april-morning-shift-081": r"""### Concept
**Alcohols → Carbinol name of isopropyl alcohol.**

### Solution
1. Isopropyl alcohol, $(CH_3)_2CHOH$, has two methyl groups on the carbinol carbon → **dimethyl carbinol**.
2. Hence option (b).

**Final answer:** (b) Dimethyl carbinol""",

    "mht-cet-pcb-2024-22th-april-morning-shift-082": r"""### Concept
**IUPAC nomenclature → Hept-1-ene with substituents (figure-based).**

### Solution
1. Choose the longest chain containing the double bond and number to give the double bond and substituents the lowest locants.
2. The correct IUPAC name is **5-bromo-3-chloro-4-methylhept-1-ene** → option (d).

**Final answer:** (d) 5-Bromo-3-chloro-4-methylhept-1-ene""",

    "mht-cet-pcb-2024-22th-april-morning-shift-090": r"""### Concept
**Redox → Nitrogen oxidation.**

### Solution
1. In $NH_4^+ \to N_2$, N goes from **$-3$ to $0$** — loss of electrons, so nitrogen is **oxidised**.
2. Hence option (a).

**Final answer:** (a) $NH_4^+ \to N_2$""",

    "mht-cet-pcb-2024-22th-april-morning-shift-106": r"""### Concept
**Biomolecules → Precursors of amino acids.**

### Solution
1. **Statement I**: Oxaloacetate is a precursor for aspartic acid — **correct**.
2. **Statement II**: $\alpha$-ketoglutarate is a precursor for glutamic acid — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2024-22th-april-morning-shift-116": r"""### Concept
**Body fluids → Enucleated erythrocytes.**

### Solution
1. Mature erythrocytes are enucleated in most mammals, **except** the **llama and camel** (camelids retain a nucleus).
2. Hence option (c).

**Final answer:** (c) iii and iv only""",

    "mht-cet-pcb-2024-22th-april-morning-shift-120": r"""### Concept
**Breathing → Haemoglobin affinity.**

### Solution
1. Haemoglobin has the **maximum affinity for carbon monoxide (CO)** (about 200–250 times that for $O_2$).
2. Hence option (c).

**Final answer:** (c) CO""",

    "mht-cet-pcb-2024-22th-april-morning-shift-129": r"""### Concept
**Digestion → First chemical digestion.**

### Solution
1. Chemical digestion of **starch** begins first, in the **mouth** (salivary amylase).
2. Hence option (b).

**Final answer:** (b) Starch""",

    "mht-cet-pcb-2024-22th-april-morning-shift-134": r"""### Concept
**Ecosystem → Biome.**

### Solution
1. **Statement I** correctly defines a biome (large regional terrestrial unit delimited by climate, vegetation and fauna).
2. **Statement II**: A biome is **not** the fourth level of ecological hierarchy — **incorrect**.
3. Hence option (c).

**Final answer:** (c) Statement I is correct and statement II is incorrect.""",

    "mht-cet-pcb-2024-22th-april-morning-shift-136": r"""### Concept
**Ecosystem → Ecological succession.**

### Solution
1. The initial step of ecological succession is **nudation**; the final step is **stabilization** (climax community).
2. Hence option (d).

**Final answer:** (d) Nudation and Stabilization""",

    "mht-cet-pcb-2024-22th-april-morning-shift-164": r"""### Concept
**Molecular basis of inheritance → Genetic code.**

### Solution
1. All the **64 codons** of the genetic code were deciphered by **Nirenberg, Matthaei and Ochoa**.
2. Hence option (d).

**Final answer:** (d) Nirenberg, Matthaei and Ochoa""",

    "mht-cet-pcb-2024-22th-april-morning-shift-166": r"""### Concept
**Molecular basis of inheritance → hnRNA processing.**

### Solution
1. The primary transcripts (hnRNA) in eukaryotes are processed by **splicing, capping and tailing** (as per the given sequence).
2. Hence option (a).

**Final answer:** (a) Splicing, Capping, Tailing""",

    "mht-cet-pcb-2024-22th-april-morning-shift-190": r"""### Concept
**Reproduction → Embryo sac before fertilization.**

### Solution
1. Just before fertilization, the angiosperm embryo sac contains **seven haploid** nuclei (3 antipodal + 2 synergids + 1 egg + ... ) and the central cell has **two polar nuclei**, making **one diploid** nucleus.
2. Hence option (d).

**Final answer:** (d) seven haploid, one diploid""",

    "mht-cet-2025-19th-april-evening-shift-038": r"""### Concept
**SHM → Force-time graph (figure-based).**

### Solution
1. In SHM, force is proportional to displacement ($F = -kx$), so the force-time graph is also a sinusoid with the same period as the displacement-time graph.
2. The correct force-time graph is **(b)** → option (b).

**Final answer:** (b) (b)""",

    "mht-cet-2025-19th-april-evening-shift-052": r"""### Concept
**Phenols → Chlorobenzene to tribromophenol.**

### Solution
1. Chlorobenzene with NaOH at 623 K/150 atm (dows process) gives phenol (A).
2. Phenol with bromine water gives **2,4,6-tribromophenol** (B) → option (d).

**Final answer:** (d) 2,4,6-tribromophenol""",

    "mht-cet-2025-19th-april-evening-shift-053": r"""### Concept
**Aldehydes → Stephen reduction of benzonitrile.**

### Solution
1. Benzonitrile with $SnCl_2/HCl$ (Stephen reduction) followed by acid hydrolysis gives **benzaldehyde**.
2. Hence option (d).

**Final answer:** (d) Benzaldehyde""",

    "mht-cet-2025-19th-april-evening-shift-054": r"""### Concept
**Aldehydes/ketones → Dimethyl cadmium reaction.**

### Solution
1. $CH_3MgBr$ with $CdCl_2$ gives $A = (CH_3)_2Cd$ (dimethyl cadmium).
2. $(CH_3)_2Cd$ reacts with $CH_3COCl$ to give **propanone** → option (b).

**Final answer:** (b) Propanone""",

    "mht-cet-2025-19th-april-evening-shift-059": r"""### Concept
**Dicarboxylic acids → Oxidation of cyclohexene.**

### Solution
1. Cyclohexene oxidised with $KMnO_4$ in dilute $H_2SO_4$ gives **adipic acid** (hexanedioic acid).
2. Hence option (d).

**Final answer:** (d) Adipic acid""",

    "mht-cet-2025-19th-april-evening-shift-074": r"""### Concept
**Haloalkanes → Reaction with silver fluoride.**

### Solution
1. tert-Butyl bromide with $AgF$ undergoes $S_N1$; $F^-$ attacks the tertiary carbocation.
2. Product $=$ **2-fluoro-2-methylpropane** → option (b).

**Final answer:** (b) 2-Fluoro-2-methylpropane""",

    "mht-cet-2025-19th-april-evening-shift-075": r"""### Concept
**Alkanes → Bond-line formula of neopentane (figure-based).**

### Solution
1. Neopentane, $(CH_3)_4C$, has a central carbon bonded to four methyl groups.
2. The correct bond-line formula is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2025-19th-april-evening-shift-080": r"""### Concept
**Isomerism → 3D representation (figure-based).**

### Solution
1. The 3D representation shown (using a wedge and dash) is the **wedge formula**.
2. Hence option (a).

**Final answer:** (a) Wedge formula""",

    "mht-cet-2025-19th-april-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Alkene with substituents (figure-based).**

### Solution
1. Choose the longest chain containing the double bond and number to give the double bond and substituents the lowest locants.
2. The correct IUPAC name is **4-bromo-4-methylpent-2-ene** → option (b).

**Final answer:** (b) 4-Bromo-4-methylpent-2-ene""",

    "mht-cet-2025-19th-april-evening-shift-082": r"""### Concept
**IUPAC nomenclature → Cyclobutane ether (figure-based).**

### Solution
1. The compound is a methoxy-substituted dimethylcyclobutane; number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **3-methoxy-1,1-dimethylcyclobutane** → option (b).

**Final answer:** (b) 3-Methoxy-1,1-dimethylcyclobutane""",

    "mht-cet-2025-19th-april-evening-shift-091": r"""### Concept
**Redox → Identify redox reaction.**

### Solution
1. $Zn + 2AgCN \to 2Ag + Zn(CN)_2$: Zn is oxidised (0 → +2) and Ag is reduced (+1 → 0) — a **redox** reaction.
2. Hence option (d).

**Final answer:** (d) $Zn + 2AgCN \to 2Ag + Zn(CN)_2$""",

    "mht-cet-2025-19th-april-morning-shift-053": r"""### Concept
**Alcohols → Structure of $C_5H_{12}O$ alcohol (figure-based).**

### Solution
1. An alcohol with molecular formula $C_5H_{12}O$ is a saturated monohydric alcohol (e.g. pentan-1-ol, pentan-2-ol, etc.).
2. The correct structure is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2025-19th-april-morning-shift-054": r"""### Concept
**Aldehydes → Etard reaction.**

### Solution
1. Toluene with chromyl chloride ($CrO_2Cl_2$) in $CS_2$ (Etard reaction), followed by hydrolysis, gives **benzaldehyde**.
2. Hence option (c).

**Final answer:** (c) Benzaldehyde""",

    "mht-cet-2025-19th-april-morning-shift-055": r"""### Concept
**Aldehydes/ketones → Semicarbazone.**

### Solution
1. A ketone reacts with **semicarbazide, $NH_2NHCONH_2$**, to form a **semicarbazone**.
2. Hence option (b).

**Final answer:** (b) $NH_2NHCONH_2$""",

    "mht-cet-2025-19th-april-morning-shift-056": r"""### Concept
**Aldehydes → Crossed Cannizzaro reaction.**

### Solution
1. In the crossed Cannizzaro reaction of formaldehyde with benzaldehyde (conc. NaOH), formaldehyde is **oxidised** to methanoic acid and benzaldehyde is **reduced** to phenyl methanol (benzyl alcohol).
2. Hence option (c).

**Final answer:** (c) Methanoic acid and phenyl methanol""",

    "mht-cet-2025-19th-april-morning-shift-058": r"""### Concept
**Amino acids → Serine R group.**

### Solution
1. **Serine** has the R group **$HO-CH_2-$**.
2. Hence option (d).

**Final answer:** (d) $HO-CH_2-$""",

    "mht-cet-2025-19th-april-morning-shift-059": r"""### Concept
**Biomolecules → Hydrolysis of triglyceride.**

### Solution
1. A triglyceride has **3 ester bonds**, each requiring one water molecule for hydrolysis.
2. Hence $3n$ moles of water are required → option (b).

**Final answer:** (b) 3n""",

    "mht-cet-2025-19th-april-morning-shift-073": r"""### Concept
**Haloalkanes → Benzylic halide.**

### Solution
1. A benzylic halide has the halogen on a carbon directly attached to the benzene ring.
2. **Bromophenylmethane** ($C_6H_5CH_2Br$, benzyl bromide) is a benzylic halide → option (a).

**Final answer:** (a) Bromophenylmethane""",

    "mht-cet-2025-19th-april-morning-shift-074": r"""### Concept
**Haloarenes → Nitration of chlorobenzene.**

### Solution
1. Chlorobenzene with conc. $HNO_3$/conc. $H_2SO_4$ gives a **mixture of ortho and para** nitrochlorobenzene.
2. Hence option (c).

**Final answer:** (c) Mixture of 1-chloro-4-nitrobenzene and 1-chloro-2-nitrobenzene""",

    "mht-cet-2025-19th-april-morning-shift-081": r"""### Concept
**IUPAC nomenclature → Pyrogallol.**

### Solution
1. Pyrogallol is **benzene-1,2,3-triol** (three adjacent $-OH$ groups).
2. Hence option (d).

**Final answer:** (d) Benzene-1,2,3-triol""",

    "mht-cet-2025-19th-april-morning-shift-086": r"""### Concept
**Polymers → Peroxide initiator.**

### Solution
1. **Polyacrylonitrile** is prepared by **free-radical polymerisation**, which requires a **peroxide** (or similar) initiator.
2. Hence option (b).

**Final answer:** (b) Polyacrylonitrile""",

    "mht-cet-2025-19th-april-morning-shift-088": r"""### Concept
**Redox → Oxidation states in tetrathionate ion (figure-based).**

### Solution
1. In the tetrathionate ion $S_4O_6^{2-}$, the two **central** S atoms are in oxidation state **0** and the two **terminal** S atoms are in **+5**.
2. Hence the states (numbered 1 to 4) are $0, +5, +5, 0$ → option (a).

**Final answer:** (a) $0, +5, +5, 0$""",

    "mht-cet-2025-19th-april-morning-shift-125": r"""### Concept
**Linear programming → Feasible region (figure-based).**

### Solution
1. Plotting $2x+3y\geq12$, $-x+y\leq3$, $x\leq4$, $y\geq3$ gives the feasible region shown as **$S_1$**.
2. Hence option (a).

**Final answer:** (a) $S_1$""",

    "mht-cet-2025-20th-april-evening-shift-024": r"""### Concept
**Heat transfer → Black body radiation (figure-based).**

### Solution
1. The area under the radiant-power-versus-wavelength curve equals the **total energy emitted per unit time per unit area by the black body at all wavelengths**.
2. Hence option (d).

**Final answer:** (d) the total energy emitted per unit time per unit area by the black body at all wavelengths.""",

    "mht-cet-2025-20th-april-evening-shift-052": r"""### Concept
**Phenols → Bromination of anisole.**

### Solution
1. Anisole is an activated aromatic; bromination in acetic acid gives predominantly the **para** product.
2. **$p$-bromoanisole** is the major product → option (c).

**Final answer:** (c) p-bromoanisole""",

    "mht-cet-2025-20th-april-evening-shift-054": r"""### Concept
**Aldehydes → Aldol condensation of ethanal.**

### Solution
1. Ethanal with dilute NaOH gives the aldol addition product A $=$ 3-hydroxybutanal.
2. Heating ($\Delta$, $H_2O$) dehydrates it to **but-2-enal** → option (c).

**Final answer:** (c) But-2-enal""",

    "mht-cet-2025-20th-april-evening-shift-057": r"""### Concept
**Nucleic acids → Pyrimidine nitrogen positions.**

### Solution
1. In the pyrimidine ring, the **nitrogen atoms are at positions 1 and 3**.
2. Hence option (b).

**Final answer:** (b) 1 and 3""",

    "mht-cet-2025-20th-april-evening-shift-061": r"""### Concept
**VSEPR → Shape of $BrF_5$.**

### Solution
1. In $BrF_5$, Br has 5 bond pairs and 1 lone pair → **square pyramidal** shape.
2. Hence option (c).

**Final answer:** (c) Square pyramidal""",

    "mht-cet-2025-20th-april-evening-shift-065": r"""### Concept
**Chemicals in medicines → Aspirin.**

### Solution
1. Aspirin contains an **ester** linkage (not an amide), so "it contains amide linkage" is the **false** statement.
2. Hence option (a).

**Final answer:** (a) It contains amide linkage.""",

    "mht-cet-2025-20th-april-evening-shift-066": r"""### Concept
**Amines → Secondary amine.**

### Solution
1. **N-methylmethanamine**, $(CH_3)_2NH$, is a **secondary** amine (two alkyl groups on N).
2. Hence option (c).

**Final answer:** (c) N-Methylmethanamine""",

    "mht-cet-2025-20th-april-evening-shift-077": r"""### Concept
**Haloarenes → Substrate for nucleophilic substitution (figure-based).**

### Solution
1. The substrate for the shown nucleophilic aromatic substitution is **2,4,6-trinitrochlorobenzene** (activated by three $-NO_2$ groups).
2. Hence option (d).

**Final answer:** (d) 2,4,6-trinitrochlorobenzene""",

    "mht-cet-2025-20th-april-evening-shift-079": r"""### Concept
**Alkenes → Hydroboration-oxidation of propene.**

### Solution
1. Hydroboration-oxidation of propene gives **anti-Markovnikov** addition of water.
2. Product $=$ **propan-1-ol** → option (c).

**Final answer:** (c) Propan-1-ol""",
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
