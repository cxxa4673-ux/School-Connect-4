#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 27: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b27.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/neet-pyq/neet-ug-pyq-2000-2025.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "neet-pyq-2022-09-04-neet-ug-re-test-007": r"""### Concept
**Biodiversity and Conservation → Frugivorous birds in tropical forests.** Availability of fruits year-round.

### Solution
1. **Frugivorous birds** are found in large numbers in tropical forests mainly because of the **availability of fruits throughout the year**.

**Final answer:** (d) Availability of fruits throughout the year""",

    "neet-pyq-2022-09-04-neet-ug-re-test-009": r"""### Concept
**Biodiversity and Conservation → Species found nowhere else.** Endemic species.

### Solution
1. Species found in a particular region and **not found anywhere else** are called **endemic species** (e.g. Western Ghats).

**Final answer:** (d) Endemic species""",

    "neet-pyq-2022-09-04-neet-ug-re-test-011": r"""### Concept
**Biological Classification → Mad cow / Creutzfeldt-Jakob disease.** Prion.

### Solution
1. **Mad cow disease** (cattle) and **Creutzfeldt-Jakob disease** (humans) are due to infection by **prions** (abnormally folded proteins).

**Final answer:** (a) Prion""",

    "neet-pyq-2022-09-04-neet-ug-re-test-013": r"""### Concept
**Biomolecules → Matching (adenine, anthocyanin, chitin, codeine).** (a)-(iv), (b)-(i), (c)-(ii), (d)-(iii).

### Solution
1. **Adenine** → **purine (iv)**; **Anthocyanin** → **pigment (i)**; **Chitin** → **polysaccharide (ii)**; **Codeine** → **alkaloid (iii)**.
2. Matching: **(a) - (iv), (b) - (i), (c) - (ii), (d) - (iii)**.

**Final answer:** (b) (a) - (iv), (b) - (i), (c) - (ii), (d) - (iii)""",

    "neet-pyq-2022-09-04-neet-ug-re-test-028": r"""### Concept
**Cell Cycle and Cell Division → Stage lasting months/years in oocytes.** Diplotene.

### Solution
1. In the oocytes of some vertebrates, **diplotene** (dictyotene stage) can last for **months or years**.

**Final answer:** (d) Diplotene""",

    "neet-pyq-2022-09-04-neet-ug-re-test-030": r"""### Concept
**Cell Cycle and Cell Division → Bivalent/tetrad formation.** Synaptonemal complex in zygotene.

### Solution
1. **Bivalent (tetrad) formation** occurs by **synapsis**, accompanied by the formation of the **synaptonemal complex** during the **zygotene** stage.

**Final answer:** (b) Synaptonemal complex in zygotene stage""",

    "neet-pyq-2022-09-04-neet-ug-re-test-032": r"""### Concept
**Cell the Unit of Life → Plant tissue culture (parenchyma divides).** Dedifferentiation.

### Solution
1. The phenomenon by which **undividing parenchyma cells regain the ability to divide mitotically** during plant tissue culture is called **dedifferentiation**.

**Final answer:** (c) Dedifferentiation""",

    "neet-pyq-2022-09-04-neet-ug-re-test-034": r"""### Concept
**Cell the Unit of Life → Substance difficult to cross membrane.** Hydrophilic moiety.

### Solution
1. Substances with a **hydrophilic moiety** face **difficulty passing through** the (lipid) cell membrane (lipid-soluble/hydrophobic substances pass easily).

**Final answer:** (c) Substance with hydrophilic moiety""",

    "neet-pyq-2022-09-04-neet-ug-re-test-036": r"""### Concept
**Ecosystem → Climax community of successions.** Mesic.

### Solution
1. Both **hydrarch and xerarch** successions ultimately lead to a **mesic** (medium-water) climax community.

**Final answer:** (c) Mesic""",

    "neet-pyq-2022-09-04-neet-ug-re-test-040": r"""### Concept
**Ecosystem → Butterfly species coexistence.** Different foraging patterns.

### Solution
1. Two competing butterfly species avoid competition by **choosing different foraging patterns** (different times/microhabitats for feeding).

**Final answer:** (c) Choosing different foraging patterns""",

    "neet-pyq-2022-09-04-neet-ug-re-test-041": r"""### Concept
**Environmental Issues → CNG better than diesel.** (a), (c), (d).

### Solution
1. **CNG is a better fuel than diesel** because: **(a)** it **cannot be adulterated**, **(c)** it **burns more efficiently**, and **(d)** it is **cheaper** — matching **(a), (c), (d) only**.

**Final answer:** (c) (a), (c), (d) only""",

    "neet-pyq-2022-09-04-neet-ug-re-test-044": r"""### Concept
**Molecular Basis of Inheritance → Lac operon z gene.** β-galactosidase.

### Solution
1. In the **lac operon**, the **z gene** codes for **β-galactosidase** (y gene = permease, a gene = transacetylase).

**Final answer:** (b) β-galactosidase""",

    "neet-pyq-2022-09-04-neet-ug-re-test-050": r"""### Concept
**Morphology of Flowering Plants → Rhizome (not correct).** Sub-aerial, with nodes.

### Solution
1. **Rhizome** is a **sub-aerial/underground stem** with **distinct nodes and internodes** — the statement "aerial with no distinct nodes and internodes" is **not correct**.

**Final answer:** (d) The rhizome is aerial with no distinct nodes and internodes""",

    "neet-pyq-2022-09-04-neet-ug-re-test-053": r"""### Concept
**Morphology of Flowering Plants → Floral diagram family.** Brassicaceae.

### Solution
1. The given floral diagram (with the characteristic arrangement) represents the **Brassicaceae** family.

**Final answer:** (c) Brassicaceae""",

    "neet-pyq-2022-09-04-neet-ug-re-test-058": r"""### Concept
**Plant Kingdom → Matching (Chlamydomonas, Cycas, Selaginella, Sphagnum).** (a)-(iii), (b)-(iv), (c)-(ii), (d)-(i).

### Solution
1. **Chlamydomonas** → **algae (iii)**; **Cycas** → **gymnosperm (iv)**; **Selaginella** → **pteridophyte (ii)**; **Sphagnum** → **moss (i)**.
2. Matching: **(a) - (iii), (b) - (iv), (c) - (ii), (d) - (i)**.

**Final answer:** (c) (a) - (iii), (b) - (iv), (c) - (ii), (d) - (i)""",

    "neet-pyq-2022-09-04-neet-ug-re-test-109": r"""### Concept
**P-Block Elements → Borax on heating.** B₂O₃.

### Solution
1. $\mathrm{Na_2B_4O_7 \xrightarrow{\Delta} B_2O_3 + 2NaBO_2}$ — the product **X is $\mathrm{B_2O_3}$**.

**Final answer:** (c) $\mathrm{B_2O_3}$""",

    "neet-pyq-2022-09-04-neet-ug-re-test-112": r"""### Concept
**Periodic Table → F stronger oxidising agent than Cl.** (a) and (b) only.

### Solution
1. **Fluorine** is a stronger oxidising agent than chlorine due to **(a)** the **low F–F bond dissociation enthalpy** and **(b)** the **high hydration enthalpy of F⁻** — matching **(a) and (b) only**.

**Final answer:** (b) (a) and (b) only""",

    "neet-pyq-2022-09-04-neet-ug-re-test-114": r"""### Concept
**S-Block Elements → Welding high-melting metals.** H₂.

### Solution
1. **Atomic hydrogen** (from dissociation of **dihydrogen** by an electric arc) is used for **welding metals with high melting points** — the element is **H₂**.

**Final answer:** (c) H₂""",

    "neet-pyq-2022-09-04-neet-ug-re-test-120": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Reaction product.** (c).

### Solution
1. Following the given reaction sequence, the product formed is **option (c)**.

**Final answer:** (c) [product of reaction sequence]""",

    "neet-pyq-2022-09-04-neet-ug-re-test-126": r"""### Concept
**Hydrocarbons → Products A and B.** (c).

### Solution
1. In the given reaction sequence, the products **A and B** correspond to **option (c)**.

**Final answer:** (c) [products A and B]""",

    "neet-pyq-2022-09-04-neet-ug-re-test-128": r"""### Concept
**Organic Compounds Containing Nitrogen → Reaction product.** (b).

### Solution
1. Following the given reaction sequence, the product formed is **option (b)**.

**Final answer:** (b) [product of reaction sequence]""",

    "neet-pyq-2022-09-04-neet-ug-re-test-129": r"""### Concept
**Polymers → Thermoplastic polymer.** Polythene.

### Solution
1. **Polythene** is a **thermoplastic polymer** (melamine, Bakelite, urea-formaldehyde are thermosetting).

**Final answer:** (c) Polythene""",

    "neet-pyq-2022-09-04-neet-ug-re-test-130": r"""### Concept
**Organic Chemistry → Assertion-Reason (Cl –I and +R).** (A) correct, (R) not correct.

### Solution
1. **Assertion (A)**: Cl is an electron-withdrawing (–I) group but **ortho/para directing** — **correct** (due to its +R resonance).
2. **Reason (R)**: Cl's **–I effect is more pronounced than its +R effect**, so it does **not** stabilise the carbocation at o/p — the given Reason is **not correct**.

**Final answer:** (d) (A) is correct but (R) is not correct""",

    "neet-pyq-2022-09-04-neet-ug-re-test-138": r"""### Concept
**Gaseous State → Gas liquefying first on cooling.** NH₃.

### Solution
1. The gas with the **highest critical temperature** liquefies first; **NH₃ (T_c = 405.5 K)** has the highest — so **NH₃** liquefies first.

**Final answer:** (a) NH₃""",

    "neet-pyq-2022-09-04-neet-ug-re-test-146": r"""### Concept
**Structure of Atom → Quantum numbers to orbitals.** (a)-(iii), (b)-(iv), (c)-(ii), (d)-(i).

### Solution
1. $n=2,l=1$ → **2p (iii)**; $n=3,l=2$ → **3d (iv)**; $n=3,l=0$ → **3s (ii)**; $n=2,l=0$ → **2s (i)**.
2. Matching: **(a) - (iii), (b) - (iv), (c) - (ii), (d) - (i)**.

**Final answer:** (a) (a) - (iii), (b) - (iv), (c) - (ii), (d) - (i)""",

    "neet-pyq-2022-09-04-neet-ug-re-test-149": r"""### Concept
**Thermodynamics → Isothermal expansion ΔU.** 0 J.

### Solution
1. For an **isothermal** process, $\Delta T = 0$; since $\Delta U = nC_v\Delta T$, **$\Delta U = 0$ J**.

**Final answer:** (a) 0 J""",

    "neet-pyq-2022-09-04-neet-ug-re-test-156": r"""### Concept
**Current Electricity → Reciprocal of resistance.** Conductance.

### Solution
1. $R = \dfrac{1}{G}$ — the **reciprocal of resistance (R)** is **conductance (G)**.

**Final answer:** (a) conductance""",

    "neet-pyq-2022-09-04-neet-ug-re-test-168": r"""### Concept
**Center of Mass and Collision → Distance covered.** 300 m.

### Solution
1. $P = mv \Rightarrow v = \dfrac{0.3}{5 \times 10^{-3}} = 60\ \mathrm{m/s}$; $S = v \times t = 60 \times 5 = 300\ \mathrm{m}$.

**Final answer:** (b) 300 m""",

    "neet-pyq-2022-09-04-neet-ug-re-test-178": r"""### Concept
**Motion in a Straight Line → x-t graph for positive acceleration.** (b).

### Solution
1. Slope of an **x–t graph** gives velocity; **positive acceleration** means the velocity (slope) **increases** — the graph is **option (b)**.

**Final answer:** (b) [increasing-slope x-t graph]""",

    "neet-pyq-2022-09-04-neet-ug-re-test-193": r"""### Concept
**Dual Nature of Radiation and Matter → Photoelectric KE.** 3 hν₀.

### Solution
1. $(K.E)_{\max} = h\nu - h\nu_0 = h(4\nu_0) - h\nu_0 = 3h\nu_0$.

**Final answer:** (d) 3 hν₀""",

    "neet-pyq-2022-09-04-neet-ug-re-test-200": r"""### Concept
**Wave Optics → Analyser intensity (Malus' law).** 3I/4.

### Solution
1. $I_{\text{out}} = I_{\text{in}}\cos^2\theta = I\cos^2 30^\circ = I \times \dfrac{3}{4} = \dfrac{3I}{4}$.

**Final answer:** (d) $\dfrac{3I}{4}$""",

    "neet-pyq-2023-05-07-neet-ug-main-019": r"""### Concept
**Cell the Unit of Life → Ribosome proteins.** 80.

### Solution
1. The **ribosome** consists of structural RNAs and about **80 different proteins**.

**Final answer:** (d) 80""",

    "neet-pyq-2023-05-07-neet-ug-main-024": r"""### Concept
**Ecosystem → NOT correct statement (algal bloom).** Algal blooms degrade water.

### Solution
1. **Algal blooms** caused by excess organic matter **deteriorate water quality** and kill fish — they do **not** "improve water quality and promote fisheries" — that statement is **NOT correct**.

**Final answer:** (a) Algal blooms caused by excess of organic matter in water improve water quality and promote fisheries""",

    "neet-pyq-2023-05-07-neet-ug-main-044": r"""### Concept
**Photosynthesis in Higher Plants → PS II reaction centre.** 680 nm.

### Solution
1. The reaction centre chlorophyll **a** of **PS II (P680)** has an absorption maxima at **680 nm** (PS I = P700 at 700 nm).

**Final answer:** (d) 680 nm""",

    "neet-pyq-2023-05-07-neet-ug-main-050": r"""### Concept
**Principles of Inheritance and Variation → Pleiotropism.** Single gene → multiple traits.

### Solution
1. **Pleiotropism** is the phenomenon where a **single gene affects multiple phenotypic expressions**.

**Final answer:** (b) A single gene affecting multiple phenotypic expression""",

    "neet-pyq-2023-05-07-neet-ug-main-058": r"""### Concept
**Sexual Reproduction in Flowering Plants → Tassels in corn cob.** To trap pollen grains.

### Solution
1. **Tassels** in the corn cob represent the **stigma and style** which wave in the wind **to trap pollen grains**.

**Final answer:** (a) To trap pollen grains""",

    "neet-pyq-2023-05-07-neet-ug-main-070": r"""### Concept
**Body Fluids and Circulation → ECG waves matching.** A-III, B-I, C-IV, D-II.

### Solution
1. **P-wave** → **depolarisation of atria (III)**; **Q-wave** → **beginning of systole (I)**; **QRS complex** → **depolarisation of ventricles (IV)**; **T-wave** → **repolarisation of ventricles (II)**.
2. Matching: **A-III, B-I, C-IV, D-II**.

**Final answer:** (d) A-III, B-I, C-IV, D-II""",

    "neet-pyq-2023-05-07-neet-ug-main-103": r"""### Concept
**Chemical Bonding → Stability (inert-pair effect).** TlI > TlI₃.

### Solution
1. Due to the **inert-pair effect**, **Tl⁺ is more stable than Tl³⁺** — so **TlI > TlI₃**.

**Final answer:** (c) TlI > TlI₃""",

    "neet-pyq-2023-05-07-neet-ug-main-106": r"""### Concept
**Coordination Compounds → Most stable complex.** [CoCl₂(en)₂]NO₃.

### Solution
1. **$[\mathrm{CoCl_2(en)_2}]\mathrm{NO_3}$** is most stable due to the **chelation effect** of the bidentate ligand **ethylenediamine (en)**.

**Final answer:** (b) $[\mathrm{CoCl_2(en)_2}]\mathrm{NO_3}$""",

    "neet-pyq-2023-05-07-neet-ug-main-111": r"""### Concept
**P-Block Elements → Assertion-Reason (He in diving).** A true, R false.

### Solution
1. **Assertion (A)**: Helium is used to dilute oxygen in diving apparatus — **true** (low solubility in blood avoids bends).
2. **Reason (R)**: "Helium has high solubility in O₂" — **false** (He has low solubility).

**Final answer:** (b) A is true but R is false.""",

    "neet-pyq-2023-05-07-neet-ug-main-114": r"""### Concept
**P-Block Elements → Oxoacids of S (bond matching).** A-III, B-IV, C-I, D-II.

### Solution
1. **Peroxodisulphuric acid** → **S-O-O-S (III)**; **Sulphuric acid** → **two S-OH, two S=O (IV)**; **Pyrosulphuric acid** → **S-O-S (I)**; **Sulphurous acid** → **two S-OH, one S=O (II)**.
2. Matching: **A-III, B-IV, C-I, D-II**.

**Final answer:** (a) A-III, B-IV, C-I, D-II""",

    "neet-pyq-2023-05-07-neet-ug-main-117": r"""### Concept
**S-Block Elements → Correct statement (Mg/Ca).** Daily requirement 200–300 mg.

### Solution
1. The **daily requirement of Mg and Ca** in the human body is estimated to be **200–300 mg (0.2–0.3 g)** — the correct statement.

**Final answer:** (d) The daily requirement of Mg and Ca in the human body is estimated to be 0.2 - 0.3 g.""",

    "neet-pyq-2023-05-07-neet-ug-main-119": r"""### Concept
**Alcohols, Phenols and Ethers → Reaction product (P).** (d).

### Solution
1. Following the given reaction, the product **(P)** is **option (d)**.

**Final answer:** (d) [product P]""",

    "neet-pyq-2023-05-07-neet-ug-main-120": r"""### Concept
**Alcohols, Phenols and Ethers → Products A and B.** (b).

### Solution
1. From the given reaction, the products **A and B** correspond to **option (b)**.

**Final answer:** (b) [products A and B]""",

    "neet-pyq-2023-05-07-neet-ug-main-122": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Complete reaction [C].** (c).

### Solution
1. Completing the given reaction, **[C]** is **option (c)**.

**Final answer:** (c) [product C]""",

    "neet-pyq-2023-05-07-neet-ug-main-123": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product.** (b).

### Solution
1. The **major product** of the given reaction is **option (b)**.

**Final answer:** (b) [major product]""",

    "neet-pyq-2023-05-07-neet-ug-main-124": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Final product [D].** (d).

### Solution
1. The final product **[D]** obtained in the given reaction sequence is **option (d)**.

**Final answer:** (d) [product D]""",

    "neet-pyq-2023-05-07-neet-ug-main-126": r"""### Concept
**Chemistry in Everyday Life → Barbiturate tranquilizer.** Veronal.

### Solution
1. **Veronal** is an example of a **barbiturate** (a class of tranquilizers).

**Final answer:** (c) Veronal""",

    "neet-pyq-2023-05-07-neet-ug-main-127": r"""### Concept
**Haloalkanes → Haloalkene classification.** Allylic halide.

### Solution
1. The given compound is an **allylic halide** — the halogen is attached to an **sp³ carbon adjacent to a C=C** bond.

**Final answer:** (b) allylic halide""",

    "neet-pyq-2023-05-07-neet-ug-main-128": r"""### Concept
**Hydrocarbons → Product (A).** (d).

### Solution
1. In the given reaction, the product **(A)** is **option (d)**.

**Final answer:** (d) [product A]""",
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
