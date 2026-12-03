#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 20: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b20.py [--dry]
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
    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-064": r"""### Concept
**Animal Kingdom → Birds vs mammals.** Viviparity not shared.

### Solution
1. **Viviparity** (giving birth to live young) is a feature of **mammals**, not birds (birds are oviparous) — the characteristic **not shared** by birds and mammals.

**Final answer:** (a) Viviparity""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-066": r"""### Concept
**Body Fluids and Circulation → Pulmonary artery pressure.** More than pulmonary vein.

### Solution
1. **Arteries** have higher blood pressure than veins — the pressure in the **pulmonary artery** is **more than that in the pulmonary vein**.

**Final answer:** (a) more than that in the pulmonary vein""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-070": r"""### Concept
**Breathing and Exchange of Gases → Reduced blood pH.** Decreases Hb–O₂ affinity.

### Solution
1. Reduction in blood pH (acidosis) **decreases the affinity of haemoglobin with oxygen** (Bohr effect) — oxygen is released to tissues.

**Final answer:** (a) decrease the affinity of haemoglobin with oxygen""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-074": r"""### Concept
**Digestion and Absorption → Gastric acid secretion.** Parietal cells.

### Solution
1. **Gastric acid** (HCl) in the stomach is secreted by the **parietal cells** (also called oxyntic cells).

**Final answer:** (d) parietal cells.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-075": r"""### Concept
**Evolution → Homologous to bird wing.** Flipper of whale.

### Solution
1. The **wing of a bird** and the **flipper of a whale** are both **modified forelimbs** — they are **homologous** structures.

**Final answer:** (c) Flipper of Whale""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-078": r"""### Concept
**Human Health and Diseases → Polio drops.** Attenuated pathogens.

### Solution
1. **Antivenom** contains preformed antibodies, while **polio drops** (oral polio vaccine) contain **attenuated (weakened) pathogens**.

**Final answer:** (a) Attenuated pathogens""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-085": r"""### Concept
**Locomotion and Movement → Sustained muscle contraction.** Tetanus.

### Solution
1. Lack of relaxation between successive stimuli in sustained muscle contraction is known as **tetanus** (sustained contraction with no relaxation phase).

**Final answer:** (a) tetanus""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-089": r"""### Concept
**Structural Organisation in Animals → *Periplaneta americana*.** Spiral/determinate cleavage.

### Solution
1. *Periplaneta americana* shows **spiral and determinate** cleavage — **indeterminate and radial cleavage** is **not present** — that feature is absent.

**Final answer:** (a) Indeterminate and radial cleavage during embryonic development""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-094": r"""### Concept
**D and F Block Elements → SO₂ + acidified K₂Cr₂O₇.** Green Cr₂(SO₄)₃ formed.

### Solution
1. $\mathrm{K_2Cr_2O_7 + H_2SO_4 + 3SO_2 \to K_2SO_4 + Cr_2(SO_4)_3}$ — **green $\mathrm{Cr_2(SO_4)_3}$ is formed** (Cr²⁺ reduced, SO₂ oxidised).

**Final answer:** (b) Green $\mathrm{Cr_2(SO_4)_3}$ is formed.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-095": r"""### Concept
**D and F Block Elements → Eu, Gd, Tb configurations.** [Xe] 4f⁷ 6s², 4f⁷ 5d¹ 6s², 4f⁹ 6s².

### Solution
1. **Eu (63)** $= [\mathrm{Xe}]4f^7 6s^2$ (half-filled 4f); **Gd (64)** $= [\mathrm{Xe}]4f^7 5d^1 6s^2$; **Tb (65)** $= [\mathrm{Xe}]4f^9 6s^2$.

**Final answer:** (b) $[\mathrm{Xe}]4f^7 6s^2$, $[\mathrm{Xe}]4f^7 5d^1 6s^2$ and $[\mathrm{Xe}]4f^9 6s^2$""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-100": r"""### Concept
**P-Block Elements → Cu + conc. HNO₃.** Cu(NO₃)₂ and NO₂.

### Solution
1. $\mathrm{Cu + 4HNO_3(conc.) \to Cu(NO_3)_2 + 2NO_2 + 2H_2O}$ — **$\mathrm{Cu(NO_3)_2}$ and $\mathrm{NO_2}$** are produced.

**Final answer:** (c) $\mathrm{Cu(NO_3)_2}$ and $\mathrm{NO_2}$""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-103": r"""### Concept
**S-Block Elements → False statement.** Ca²⁺ important in heart beating.

### Solution
1. **Ca²⁺ ions** are required to trigger muscle contraction and **maintain the regular beating of the heart** — the statement saying they are not important is **false**.

**Final answer:** (a) Ca²⁺ ions are not important in maintaining the regular beating of the heart.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-104": r"""### Concept
**S-Block Elements → N₂ + CaC₂ product.** CaCN₂.

### Solution
1. $\mathrm{CaC_2 + N_2 \to CaCN_2 + C}$ — the product is **$\mathrm{CaCN_2}$** (calcium cyanamide).

**Final answer:** (a) $\mathrm{CaCN_2}$""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-105": r"""### Concept
**Alcohols, Phenols and Ethers → Ether formation.** Williamson ether synthesis.

### Solution
1. The reaction (sodium alkoxide + alkyl halide → ether) is the **Williamson ether synthesis reaction**.

**Final answer:** (c) Williamson ether synthesis reaction""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-109": r"""### Concept
**Biomolecules → Sugars in RNA and DNA.** Ribose and 2'-deoxyribose.

### Solution
1. The sugar in **RNA** is **ribose**, and the sugar in **DNA** is **2'-deoxyribose**.

**Final answer:** (d) the sugar component in RNA is ribose and the sugar component in DNA is 2'-deoxyribose.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-110": r"""### Concept
**Biomolecules → Amino acids in proteins.** Peptide bond.

### Solution
1. In a protein molecule, various amino acids are linked together by a **peptide bond** (–CO–NH–).

**Final answer:** (a) peptide bond""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-111": r"""### Concept
**Chemistry in Everyday Life → Analgesic.** Novalgin.

### Solution
1. **Novalgin** is an **analgesic** (pain reliever); streptomycin, chloromycetin and penicillin are antibiotics.

**Final answer:** (c) Novalgin""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-112": r"""### Concept
**Haloalkanes → Optically active biphenyl.** (d).

### Solution
1. **Ortho-substituted biphenyls** are **optically active** — the rings are not in one plane and their mirror images are non-superimposable — option (d).

**Final answer:** (d) [optically active biphenyl]""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-121": r"""### Concept
**Chemical Equilibrium → Liquid–vapour (Clausius-Clapeyron).** d ln P/dT = ΔH_v / (RT²).

### Solution
1. This is the **Clausius-Clapeyron equation**: $\dfrac{d\ln P}{dT} = \dfrac{\Delta H_v}{RT^2}$.

**Final answer:** (b) $\dfrac{d\ln P}{dT} = \dfrac{\Delta H_v}{RT^2}$""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-122": r"""### Concept
**Chemical Kinetics → Catalyst effect.** Activation energy.

### Solution
1. A catalyst provides an **alternate path** with **lower activation energy** — it **alters the activation energy** (enthalpy, entropy, internal energy are unchanged).

**Final answer:** (b) Activation energy""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-131": r"""### Concept
**Structure of Atom → Two electrons in same orbital.** Spin quantum number.

### Solution
1. For two electrons in the same orbital, $n, l, m_l$ are the same — they are distinguished by the **spin quantum number** ($m_s$).

**Final answer:** (b) spin quantum number""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-132": r"""### Concept
**Surface Chemistry → Fog.** Liquid in gas.

### Solution
1. **Fog** is a colloidal system with dispersed phase **liquid** and dispersion medium **gas** — i.e. **liquid in gas**.

**Final answer:** (c) liquid in gas""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-135": r"""### Concept
**Alternating Current → Ideal capacitor.** No energy consumed.

### Solution
1. In an ideal capacitor, current leads voltage by 90° and **over a full cycle the capacitor does not consume any energy** from the voltage source.

**Final answer:** (d) Over a full cycle the capacitor C does not consume any energy from the voltage source.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-141": r"""### Concept
**Electromagnetic Waves → Producing propagating EM wave.** Accelerating charge.

### Solution
1. **An accelerating charge** is required to produce a **propagating electromagnetic wave** (constant-velocity/stationary charges do not).

**Final answer:** (b) An accelerating charge""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-143": r"""### Concept
**Magnetism and Matter → Negative susceptibility.** Diamagnetic only.

### Solution
1. **Magnetic susceptibility is negative for diamagnetic materials only** (they are weakly repelled by a magnetic field).

**Final answer:** (c) diamagnetic material only""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-165": r"""### Concept
**Work Energy and Power → Minimum velocity for loop.** √(5gR).

### Solution
1. To just complete the loop, at the top $v^2 = gR$; by energy conservation $v^2_{\min} = 5gR$ — minimum velocity $= \sqrt{5gR}$.

**Final answer:** (b) $\sqrt{5gR}$""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-172": r"""### Concept
**Semiconductor Electronics → Circuit output Y = (A+B)·C.** A=1, B=0, C=1.

### Solution
1. Output $Y = (A + B)\cdot C$. $Y = 1$ requires $C = 1$ and $(A + B) = 1$ — i.e. **A = 1, B = 0, C = 1**.

**Final answer:** (b) A = 1, B = 0, C = 1""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-005": r"""### Concept
**Biodiversity and Conservation → Red List.** Threatened species.

### Solution
1. The **Red List** contains data/information on **threatened species** (a catalogue of taxa facing risk of extinction).

**Final answer:** (a) threatened species""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-007": r"""### Concept
**Biological Classification → Wrong about fungi.** Purely cellulosic cell wall.

### Solution
1. Fungal cell wall is composed of **chitin** (a polysaccharide of N-acetyl-D-glucosamine), **not purely cellulosic** — the statement is **wrong**.

**Final answer:** (b) All fungi possess a purely cellulosic cell wall.""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-023": r"""### Concept
**Cell the Unit of Life → Mismatch.** Large central vacuoles – Animal cells.

### Solution
1. **Large central vacuoles** are characteristic of **plant cells**, not animal cells (which have small scattered vacuoles) — the mismatch.

**Final answer:** (a) Large central vacuoles – Animal cells""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-029": r"""### Concept
**Mineral Nutrition → Root tip growth.** Ca.

### Solution
1. **Calcium (Ca)** is essential for the proper growth and functioning of **root tips and meristems**.

**Final answer:** (c) Ca""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-032": r"""### Concept
**Molecular Basis of Inheritance → Genetic material traits.** Stability required.

### Solution
1. A genetic material must be **structurally and chemically stable** — it should **not** be unstable structurally and chemically — this is the exception.

**Final answer:** (b) it should be unstable structurally and chemically""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-033": r"""### Concept
**Molecular Basis of Inheritance → rRNA as ribozyme.** 23 S rRNA.

### Solution
1. **23 S rRNA** acts as both **structural RNA** and **ribozyme** in bacteria.

**Final answer:** (b) 23 S rRNA""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-037": r"""### Concept
**Morphology of Flowering Plants → Radial symmetry.** *Brassica*.

### Solution
1. **Radial symmetry** is found in the flowers of ***Brassica*** (while *Trifolium*, *Pisum*, *Cassia* are zygomorphic).

**Final answer:** (a) *Brassica*""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-038": r"""### Concept
**Morphology of Flowering Plants → Free-central placentation.** *Dianthus*.

### Solution
1. **Free-central placentation** is found in ***Dianthus*** (in an ovary with a central axis not connected to the wall).

**Final answer:** (a) *Dianthus*""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-045": r"""### Concept
**Plant Kingdom → Wrong statement.** Algin from brown algae, carrageenan from red algae.

### Solution
1. **Alginic acid** is obtained from **brown algae**, whereas **carrageenan** is obtained from **red algae** — the statement (swapped) is **wrong**.

**Final answer:** (b) Algin is obtained from red algae, and carrageenan from brown algae.""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-046": r"""### Concept
**Plant Kingdom → Conifer adaptation.** Thick cuticle.

### Solution
1. **Conifers** are adapted to tolerate extreme conditions because of the **thick cuticle** (with needle-like leaves and sunken stomata).

**Final answer:** (c) thick cuticle""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-051": r"""### Concept
**Sexual Reproduction in Flowering Plants → Angiosperm embryo sac.** Reduction division in MMC.

### Solution
1. In majority of angiosperms, **reduction division occurs in the megaspore mother cells** (to produce megaspores) — this is the correct feature.

**Final answer:** (c) reduction division occurs in the megaspore mother cells""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-052": r"""### Concept
**Sexual Reproduction in Flowering Plants → Ovule equivalent.** Megasporangium.

### Solution
1. The **ovule of an angiosperm** is technically equivalent to an **integumented megasporangium** (megasporangium).

**Final answer:** (a) megasporangium""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-053": r"""### Concept
**Sexual Reproduction in Flowering Plants → Water hyacinth/lily pollination.** Insects or wind.

### Solution
1. In aquatic plants with emergent flowers (e.g. water lily, water hyacinth), pollination takes place by **insects or wind**.

**Final answer:** (b) insects or wind""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-054": r"""### Concept
**Strategies for Enhancement in Food Production → Marine fish, omega-3.** Mackerel.

### Solution
1. **Mackerel** is a **marine fish** rich in **omega-3 fatty acids**; Mangur, Mystus, Mrigala are freshwater fishes.

**Final answer:** (c) Mackerel""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-055": r"""### Concept
**Strategies for Enhancement in Food Production → True breeding plant.** Near homozygous.

### Solution
1. A **true breeding plant** is **near homozygous and produces offspring of its own kind** (breeds true).

**Final answer:** (c) near homozygous and produces offspring of its own kind""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-057": r"""### Concept
**The Living World → Correct statements.** A and D.

### Solution
1. A — **Ernst Mayr** gave the definition of biological species ✓; B — photoperiod **does** affect reproduction in plants ✗; C — binomial nomenclature by **Carolus Linnaeus**, not Whittaker ✗; D — in unicellular organisms, reproduction is synonymous with growth ✓.
2. Correct: **A and D**.

**Final answer:** (c) A and D""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-059": r"""### Concept
**Transport in Plants → Phloem sap test.** Alkaline.

### Solution
1. **Phloem sap** is **alkaline** and contains sugar — the alkaline test result indicates phloem sap.

**Final answer:** (b) Alkaline""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-060": r"""### Concept
**Animal Kingdom → Housefly classification.** Family–Muscidae, Order–Diptera, Class–Insecta, Phylum–Arthropoda.

### Solution
1. Housefly: **Family – Muscidae (iii)**; **Order – Diptera (i)**; **Class – Insecta (iv)**; **Phylum – Arthropoda (ii)**.
2. Matching: **(A)-(iii), (B)-(i), (C)-(iv), (D)-(ii)**.

**Final answer:** (a) (A)-(iii), (B)-(i), (C)-(iv), (D)-(ii)""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-065": r"""### Concept
**Breathing and Exchange of Gases → Alveolar pO₂.** More than in blood.

### Solution
1. Partial pressure of oxygen in **alveolar air** is **104 mmHg**, whereas it is **40 mmHg** in deoxygenated blood — **more than that in the blood**.

**Final answer:** (b) more than that in the blood""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-071": r"""### Concept
**Evolution → Origin of life sequence.** II, III, I, IV.

### Solution
1. Correct sequence: **Synthesis of organic monomers (II) → synthesis of organic polymers (III) → formation of protobionts (I) → formation of DNA-based genetic systems (IV)**.

**Final answer:** (a) II, III, I, IV""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-072": r"""### Concept
**Evolution → Human evolution order.** Ramapithecus → Australopithecus → Homo habilis → Homo erectus.

### Solution
1. Chronological order (early to recent): **Ramapithecus → Australopithecus → Homo habilis → Homo erectus**.

**Final answer:** (c) Ramapithecus → Australopithecus → Homo habilis → Homo erectus""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-077": r"""### Concept
**Human Reproduction → Sperm transport pathway.** Rete testis → Efferent ductules → Epididymis → Vas deferens.

### Solution
1. Correct pathway: **Rete testis → Efferent ductules → Epididymis → Vas deferens**.

**Final answer:** (a) Rete testis → Efferent ductules → Epididymis → Vas deferens""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-079": r"""### Concept
**Human Reproduction → Matching.** Mons pubis–(iii), Antrum–(iv), Trophectoderm–(i), Nebenkern–(ii).

### Solution
1. **Mons pubis** — female external genitalia (iii); **Antrum** — Graafian follicle (iv); **Trophectoderm** — embryo formation (i); **Nebenkern** — sperm (ii).
2. Matching: **(A)-(iii), (B)-(iv), (C)-(i), (D)-(ii)**.

**Final answer:** (b) (A)-(iii), (B)-(iv), (C)-(i), (D)-(ii)""",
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
