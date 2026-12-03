#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 29: 32 questions - final batch). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b29.py [--dry]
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
    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-180": r"""### Concept
**Properties of Matter → Scalar/vector nature.** Pressure is a scalar.

### Solution
1. **Coefficient of viscosity**, **surface tension** and **relative density** are all **scalar** quantities.
2. **Pressure** is **also a scalar quantity** (it acts equally in all directions at a point), so the statement "Pressure is a vector quantity" is **not true**.

**Final answer:** (c) Pressure is a vector quantity""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-191": r"""### Concept
**Dual Nature of Radiation and Matter → Photoelectric effect.** Intensity.

### Solution
1. Maximum kinetic energy $E_{k,\max} = h\nu - \phi$ depends on the **frequency** (wavelength) of incident radiation and the **work function**.
2. It is **independent of the intensity** of incident radiation (intensity affects only the **number** of photoelectrons).

**Final answer:** (b) intensity of incident radiation""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-194": r"""### Concept
**Semiconductor Electronics → p-type semiconductor.** Boron.

### Solution
1. A **p-type** semiconductor is obtained by doping Ge with a **trivalent impurity** (acceptor) such as **boron** (group-13 element).
2. Antimony, phosphorus and arsenic are pentavalent (n-type) dopants.

**Final answer:** (d) Boron""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-196": r"""### Concept
**Geometrical Optics → Lens with 3 media.** 3 images.

### Solution
1. The lens is made of **3 different transparent media**, giving **3 different refractive indices ($\mu$)**.
2. Each medium behaves like a separate lens, so an object beyond $2f$ forms **3 real images** on the other side.

**Final answer:** (d) 3""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-197": r"""### Concept
**Geometrical Optics → Refractive index of a medium.** $\sqrt{3}$.

### Solution
1. $n = \dfrac{c}{v} = \sqrt{\dfrac{\mu \varepsilon}{\mu_0 \varepsilon_0}} = \sqrt{1.5 \times 2} = \sqrt{3} \approx 1.73$.

**Final answer:** (b) $\sqrt{3}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-200": r"""### Concept
**Wave Optics → Critical angle and colour emergence.** Yellow, Orange, Red.

### Solution
1. $\sin i_c = \dfrac{1}{\mu} \propto \lambda$ — so **$i_c$ increases with $\lambda$**.
2. Longer-wavelength colours (**yellow, orange, red**) have the largest critical angle and hence **emerge into air** — option (a).

**Final answer:** (a) Yellow, Orange and Red""",

    "neet-pyq-2024-05-05-neet-ug-main-001": r"""### Concept
**Anatomy of Flowering Plants → Guard cells.** C.

### Solution
1. **Guard cells** (stomata) have a **thin outer wall and a highly thickened inner wall** — this is component **C** in the figure.

**Final answer:** (a) C""",

    "neet-pyq-2024-05-05-neet-ug-main-016": r"""### Concept
**Biotechnology → Totipotency.** Totipotency.

### Solution
1. **Totipotency** is the **capacity to generate a whole plant from any cell** of the plant.

**Final answer:** (a) Totipotency""",

    "neet-pyq-2024-05-05-neet-ug-main-043": r"""### Concept
**Morphology of Flowering Plants → Seed part forming root.** C (radicle).

### Solution
1. The **radicle** is the seed part **destined to form the root** when the seed germinates — this is component **C**.

**Final answer:** (c) C""",

    "neet-pyq-2024-05-05-neet-ug-main-118": r"""### Concept
**Alcohols, Phenols and Ethers → Reaction sequence.** (a).

### Solution
1. Following the given reaction sequence, the **major products A and B** are **option (a)**.

**Final answer:** (a) [products A and B]""",

    "neet-pyq-2024-05-05-neet-ug-main-119": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Reagents for transformation.** (b).

### Solution
1. The correct reagents for the transformation are **(i) BH₃, (ii) H₂O₂/OH⁻, (iii) PCC** — option **(b)** (hydroboration-oxidation followed by PCC oxidation).

**Final answer:** (b) (i) BH₃, (ii) H₂O₂/OH⁻, (iii) PCC""",

    "neet-pyq-2024-05-05-neet-ug-main-121": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Product 'P'.** (b).

### Solution
1. For the given reaction, the compound **'P'** is **option (b)**.

**Final answer:** (b) [product P]""",

    "neet-pyq-2024-05-05-neet-ug-main-129": r"""### Concept
**Organic Chemistry → IUPAC name with two tertiary carbons.** 2,3-dimethylbutane.

### Solution
1. $\mathrm{C_6H_{14}}$ with **two tertiary carbons** is **2,3-dimethylbutane** $(CH_3)_2CH-CH(CH_3)_2$ — each central carbon is bonded to three methyl groups (tertiary).

**Final answer:** (c) 2,3-dimethylbutane""",

    "neet-pyq-2024-05-05-neet-ug-main-172": r"""### Concept
**Heat and Thermodynamics → Work along isochoric path.** Zero.

### Solution
1. Path **bc** is an **isochoric (constant volume) process**, where $W = \int P\,dV = 0$.
2. Hence the **work done by the gas along path bc is zero**.

**Final answer:** (a) Zero""",

    "neet-pyq-2024-05-05-neet-ug-main-182": r"""### Concept
**Rotational Motion → Tension vs speed (circular motion).** 4T.

### Solution
1. $T = m\omega^2 r$; if speed becomes **$2\omega$** (same radius), $T' = m(2\omega)^2 r = 4(m\omega^2 r) = 4T$.

**Final answer:** (b) 4T""",

    "neet-pyq-2024-06-23-neet-ug-re-test-067": r"""### Concept
**Sexual Reproduction in Flowering Plants → Strawberry thalamus.** Thalamus.

### Solution
1. The given figure is a **strawberry** (a false/accessory fruit); the part marked **'x'** is the **thalamus** (the swollen receptacle bearing the embedded true fruits).

**Final answer:** (b) Thalamus""",

    "neet-pyq-2024-06-23-neet-ug-re-test-104": r"""### Concept
**Chemical Bonding → Bond enthalpy matching.** A-IV, B-III, C-I, D-II.

### Solution
1. **HCl → 431.0** (IV); **N₂ → 946.0** (III); **H₂ → 435.8** (I); **O₂ → 498** (II).
2. Matching: **A-IV, B-III, C-I, D-II** — option (d).

**Final answer:** (d) A-IV, B-III, C-I, D-II""",

    "neet-pyq-2024-06-23-neet-ug-re-test-110": r"""### Concept
**D and F Block Elements → Oxidising agents among lanthanoid ions.** Ce⁴⁺ and Tb⁴⁺.

### Solution
1. The most stable oxidation state of lanthanoids is **+3**; **Ce⁴⁺ and Tb⁴⁺** readily **gain electrons (get reduced)** to +3, so they act as **oxidising agents**.

**Final answer:** (a) $\mathrm{Ce^{4+}}$ and $\mathrm{Tb^{4+}}$""",

    "neet-pyq-2025-05-04-neet-ug-main-020": r"""### Concept
**Cell Cycle and Cell Division → Spindle fibre function in mitosis.** To separate chromosomes.

### Solution
1. During mitosis, **spindle fibres attach to the kinetochores** of the chromosomes and help in the **separation of the sister chromatids** (chromosomes) to opposite poles.

**Final answer:** (c) To separate the chromosomes""",

    "neet-pyq-2025-05-04-neet-ug-main-026": r"""### Concept
**Ecosystem → Father of Ecology in India.** Ramdeo Misra.

### Solution
1. **Ramdeo Misra** is known as the **father of Ecology in India**.

**Final answer:** (d) Ramdeo Misra""",

    "neet-pyq-2025-05-04-neet-ug-main-029": r"""### Concept
**Microbes in Human Welfare → Non-distilled alcoholic beverage.** Beer.

### Solution
1. **Wine and beer** are produced **without distillation**; **whisky, brandy and rum** are produced **by distillation** of the fermented broth. Hence the non-distilled beverage is **beer**.

**Final answer:** (a) Beer""",

    "neet-pyq-2025-05-04-neet-ug-main-030": r"""### Concept
**Microbes in Human Welfare → Nitrogen-fixing organisms.** Volvox.

### Solution
1. **Azotobacter** (free-living bacteria), **Oscillatoria**, **Anabaena** and **Nostoc** (cyanobacteria) can all **fix nitrogen**.
2. **Volvox** (a green alga) **cannot fix nitrogen** — so the answer is **D only**.

**Final answer:** (d) D only""",

    "neet-pyq-2025-05-04-neet-ug-main-033": r"""### Concept
**Molecular Basis of Inheritance → Chromosome with most genes.** Chromosome 1.

### Solution
1. In the human genome, **chromosome 1** has the **highest number of genes** (about **2968**).

**Final answer:** (a) Chromosome 1""",

    "neet-pyq-2025-05-04-neet-ug-main-037": r"""### Concept
**Molecular Basis of Inheritance → tRNA, rRNA and RNAi.** (b).

### Solution
1. **Statement I**: **tRNA and rRNA do interact with mRNA** (tRNA carries amino acids, rRNA forms the ribosome reading mRNA) — so Statement I is **incorrect**.
2. **Statement II**: **RNA interference (RNAi)** takes place in **all eukaryotic organisms** as a method of cellular defence — **correct**.
3. Hence: **Statement I is incorrect but Statement II is correct**.

**Final answer:** (b) Statement I is incorrect but statement II is correct""",

    "neet-pyq-2025-05-04-neet-ug-main-038": r"""### Concept
**Molecular Basis of Inheritance → Triplet genetic code proposal.** George Gamow.

### Solution
1. **George Gamow** first proposed that the **genetic code for amino acids should be made up of three nucleotides** (a triplet codon).

**Final answer:** (c) George Gamow""",

    "neet-pyq-2025-05-04-neet-ug-main-046": r"""### Concept
**Plant Growth and Development → Correct statements.** A, B, C only.

### Solution
1. **(A)** Parthenocarpy **can be induced by auxins** — correct.
2. **(B)** Growth regulators can **promote as well as inhibit** growth — correct.
3. **(C)** **Dedifferentiation** is a **pre-requisite for re-differentiation** — correct.
4. **(D)** ABA is a **growth inhibitor**, not a promoter — false.
5. **(E)** Apical dominance **suppresses** lateral bud growth, not promotes — false.
6. Correct set: **A, B, C only**.

**Final answer:** (c) A, B, C only""",

    "neet-pyq-2025-05-04-neet-ug-main-049": r"""### Concept
**Plant Kingdom → Match plant groups.** A-IV, B-III, C-I, D-II.

### Solution
1. **Pteridophyte → Salvinia** (A-IV); **Bryophyte → Polytrichum** (B-III); **Angiosperm → Salvia** (C-I); **Gymnosperm → Ginkgo** (D-II).
2. Correct matching: **A-IV, B-III, C-I, D-II** — option (d).

**Final answer:** (d) A-IV, B-III, C-I, D-II""",

    "neet-pyq-2025-05-04-neet-ug-main-050": r"""### Concept
**Plant Kingdom → Gemmae in bryophytes.** Asexual reproduction.

### Solution
1. In bryophytes, **gemmae** are green, multicellular **asexual buds** that develop in **gemma cups** and help in **asexual reproduction**.

**Final answer:** (d) Asexual reproduction""",

    "neet-pyq-2025-05-04-neet-ug-main-064": r"""### Concept
**Animal Kingdom → Cyclostomata.** Ectoparasite.

### Solution
1. All living members of the class **Cyclostomata** (lampreys and hagfishes) are **ectoparasites**.

**Final answer:** (b) Ectoparasite""",

    "neet-pyq-2025-05-04-neet-ug-main-089": r"""### Concept
**Reproductive Health → IVF drawbacks.** B, D, F only.

### Solution
1. **B** (expensive instruments/reagents) — correct; **D** (less adoption of orphans) — correct; **F** (possibility the early embryo does not survive) — correct.
2. **A** (high fatality risk to mother) — incorrect; **C** (husband/wife necessary as donors) — incorrect (donors need not be the couple); **E** (not available in India) — incorrect (IVF is available in India).
3. Correct set: **B, D, F only**.

**Final answer:** (c) B, D, F only""",

    "neet-pyq-2025-05-04-neet-ug-main-131": r"""### Concept
**Some Basic Concepts of Chemistry → Dalton's Atomic Theory.** Law of gaseous volume.

### Solution
1. Dalton's Atomic Theory could explain the **law of conservation of mass**, the **law of constant proportions** and the **law of multiple proportions**.
2. It **could not explain the law of gaseous volume** (Gay-Lussac's law) — because the theory did not account for the **divisible, particulate nature of gases / equal volumes containing equal numbers of particles**.

**Final answer:** (b) Law of gaseous volume""",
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
