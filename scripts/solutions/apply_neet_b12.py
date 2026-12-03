#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 12: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b12.py [--dry]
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
    "neet-pyq-2011-aipmt-mains-052": r"""### Concept
**Human Reproduction → LH surge.** Occurs on the 14th day.

### Solution
1. In a normal human menstrual cycle, the rapid secretion of **LH (LH-surge)** normally occurs on the **14th day**.

**Final answer:** (b) 14th day""",

    "neet-pyq-2011-aipmt-mains-057": r"""### Concept
**Structural Organisation in Animals → Frog vs Human.** Frog has nucleated RBCs.

### Solution
1. Humans possess **enucleated RBCs** in the mature state; frogs have **nucleated red blood cells** — this is a difference.

**Final answer:** (c) nucleated red blood cells""",

    "neet-pyq-2011-aipmt-mains-060": r"""### Concept
**Coordination Compounds → Paramagnetic behaviour.** [Cr(NH₃)₆]³⁺ (3 unpaired e⁻).

### Solution
1. [Cr(NH₃)₆]³⁺: Cr³⁺ = [Ar] 3d³ → **3 unpaired electrons** in t₂g — highest paramagnetic behaviour.
2. Co³⁺ (d⁶ low spin, 0/2), Zn²⁺ (d¹⁰, 0), Ti³⁺ (d¹, 1).

**Final answer:** (a) [Cr(NH₃)₆]³⁺""",

    "neet-pyq-2011-aipmt-mains-061": r"""### Concept
**Coordination Compounds → Strongest C–O bond.** Mn(CO)₆⁺ (positive oxidation state).

### Solution
1. Due to the **positive oxidation state of Mn**, back-donation into the π* ABMO of CO is **minimum** → the **C–O bond is strongest** in $\mathrm{Mn(CO)_6^+}$.

**Final answer:** (c) Mn(CO)₆⁺""",

    "neet-pyq-2011-aipmt-mains-063": r"""### Concept
**P-Block Elements → Incorrect statement.** Al + excess NaOH → sodium meta-aluminate.

### Solution
1. $\mathrm{Al}$ reacts with $\mathrm{NaOH}$ to give **sodium meta-aluminate**: $2\mathrm{Al} + 2\mathrm{NaOH} + 2\mathrm{H_2O} \to 2\mathrm{NaAlO_2} + 3\mathrm{H_2}$.
2. Hence "Aluminium reacts with excess NaOH to give $\mathrm{Al(OH)_3}$" is **incorrect**.

**Final answer:** (c) Aluminium reacts with excess NaOH to give Al(OH)₃.""",

    "neet-pyq-2011-aipmt-mains-064": r"""### Concept
**Periodic Table → Electron gain enthalpy of Na⁺.** −IE₁.

### Solution
1. $\mathrm{Na \to Na^+ + e^-}$; $\Delta H = 5.1\ \mathrm{eV}$ (IE₁).
2. $\mathrm{Na^+ + e^- \to Na}$; $\Delta H = -5.1\ \mathrm{eV}$ — electron gain enthalpy of $\mathrm{Na^+} = -5.1\ \mathrm{eV}$.

**Final answer:** (a) −5.1 eV""",

    "neet-pyq-2011-aipmt-mains-065": r"""### Concept
**Processes of Isolation of Elements → Slag formation.** CaO + SiO₂ → CaSiO₃.

### Solution
1. **Slag** is formed by the reaction: **$\mathrm{CaO_{(s)} + SiO_{2(s)} \to CaSiO_{3(s)}}$**.

**Final answer:** (c) CaO(s) + SiO₂(s) → CaSiO₃(s)""",

    "neet-pyq-2011-aipmt-mains-070": r"""### Concept
**Biomolecules → Not fat-soluble vitamin.** Vitamin B complex.

### Solution
1. **Vitamin B complex** is a **water-soluble** vitamin — **not fat-soluble** (A, D, E, K are fat-soluble).

**Final answer:** (a) Vitamin B complex""",

    "neet-pyq-2011-aipmt-mains-072": r"""### Concept
**Haloalkanes → Nucleophilic substitution (easiest).** Electron-withdrawing group (−NO₂) facilitates.

### Solution
1. An electron-withdrawing group like **−NO₂** facilitates nucleophilic substitution in chlorobenzene (option (a)) — stabilizes the intermediate, making substitution **most easy**.

**Final answer:** (a) [chlorobenzene with −NO₂ group]""",

    "neet-pyq-2011-aipmt-mains-074": r"""### Concept
**Organic Compounds Containing Nitrogen → Most basic.** Benzylamine (lone pair not delocalised).

### Solution
1. In **benzylamine**, the electron pair on nitrogen is **not delocalised** with the benzene ring (sp³ N) — it is available for protonation, so it is the **most basic**.

**Final answer:** (b) [benzylamine]""",

    "neet-pyq-2011-aipmt-mains-077": r"""### Concept
**Chemical Kinetics → Zero-order rate constant unit.** mol L⁻¹ s⁻¹.

### Solution
1. For a zero-order reaction, rate $= k[A]^0$; unit of $k = \mathbf{mol\,L^{-1}\,s^{-1}}$.

**Final answer:** (a) mol L⁻¹ s⁻¹""",

    "neet-pyq-2011-aipmt-mains-085": r"""### Concept
**Some Basic Concepts of Chemistry → Maximum molecules.** 8 g H₂ (4 moles).

### Solution
1. Moles: 44 g CO₂ = 1; 48 g O₃ = 1; 8 g H₂ = 4; 64 g SO₂ = 1.
2. **8 g H₂** has **4 moles** → maximum number of molecules.

**Final answer:** (c) 8 g H₂""",

    "neet-pyq-2011-aipmt-mains-089": r"""### Concept
**Alternating Current → RMS value.** $V_0/\sqrt2$ (for half-cycle square wave).

### Solution
1. $V_{\mathrm{rms}} = \sqrt{\dfrac{\frac{T}{2}V_0^2 + 0}{T}} = \dfrac{V_0}{\sqrt2}$.

**Final answer:** (c) $V_0/\sqrt2$""",

    "neet-pyq-2011-aipmt-mains-114": r"""### Concept
**Semiconductor Electronics → Forward-biased diodes.** (C) and (A).

### Solution
1. A p-n junction is **forward biased** when the p-side is at a higher potential than the n-side — this is for circuits **(A) and (C)**.

**Final answer:** (c) (C) and (A)""",

    "neet-pyq-2011-aipmt-mains-119": r"""### Concept
**Molecular Basis of Inheritance → Human Genome Project.** Bioinformatics.

### Solution
1. Managing and analysing the vast HGP sequence data led to the development of **bioinformatics**.

**Final answer:** (c) Bioinformatics""",

    "neet-pyq-2011-aipmt-prelims-002": r"""### Concept
**Anatomy of Flowering Plants → Periderm.** Phellem + phellogen + phelloderm.

### Solution
1. **Phellem** (cork), **phellogen** (cork cambium) and **phelloderm** (secondary cortex) are collectively called the **periderm**.

**Final answer:** (a) Periderm""",

    "neet-pyq-2011-aipmt-prelims-008": r"""### Concept
**Biological Classification → Not eukaryotic.** *Escherichia coli*.

### Solution
1. ***Escherichia coli*** (a bacterium) is a **prokaryotic** cell, **not eukaryotic**.

**Final answer:** (b) *Escherichia coli*""",

    "neet-pyq-2011-aipmt-prelims-009": r"""### Concept
**Biomolecules → Structural formula and function.** A = Lecithin — cell membrane component.

### Solution
1. **Lecithin** is a fat-like substance (a phospholipid), which is a **part of the plasma membrane** (cell membrane).

**Final answer:** (d) A : Lecithin - A component of cell membrane""",

    "neet-pyq-2011-aipmt-prelims-010": r"""### Concept
**Biomolecules → Enzyme activity curve.** x = temperature, y = enzyme activity.

### Solution
1. The given curve shows the relation between **temperature** (x-axis) and **enzyme activity** (y-axis).

**Final answer:** (b) x-axis: temperature; y-axis: enzyme activity""",

    "neet-pyq-2011-aipmt-prelims-011": r"""### Concept
**Biotechnology Applications → Transgenic animals.** Mice.

### Solution
1. The maximum number of existing **transgenic animals** is of **mice**.

**Final answer:** (a) Mice""",

    "neet-pyq-2011-aipmt-prelims-013": r"""### Concept
**Biotechnology Principles → EcoRI.** "co" = coli.

### Solution
1. **EcoRI** is an endonuclease isolated from strains of ***E. coli*** — the "co" part stands for **coli**.

**Final answer:** (d) coli""",

    "neet-pyq-2011-aipmt-prelims-015": r"""### Concept
**Biotechnology Principles → DNA palindromic sequence.** GAATTC / CTTAAG.

### Solution
1. The DNA strand `GAATTC` on one strand pairs with `CTTAAG` on the opposite strand read in opposite directions — a **palindromic sequence of base pairs** (recognition site).

**Final answer:** (d) Palindromic sequence of base pairs""",

    "neet-pyq-2011-aipmt-prelims-016": r"""### Concept
**Cell Cycle and Cell Division → Mitosis (correct).** Chromosomes align at equatorial plate in metaphase.

### Solution
1. In mitosis, **chromosomes move to the spindle equator and get aligned along the equatorial plate in metaphase**.

**Final answer:** (d) Chromosomes move to the spindle equator and get aligned along equatorial plate in metaphase.""",

    "neet-pyq-2011-aipmt-prelims-017": r"""### Concept
**Cell the Unit of Life → Glycoproteins/glycolipids.** Golgi apparatus.

### Solution
1. The **Golgi apparatus** is the important site for the formation of **glycoproteins and glycolipids**.

**Final answer:** (c) Golgi apparatus""",

    "neet-pyq-2011-aipmt-prelims-019": r"""### Concept
**Ecosystem → PAR proportion.** Less than 50%.

### Solution
1. Of the total incident solar radiation, **less than 50%** (about 50%) forms the **Photosynthetically Active Radiation (PAR)**.

**Final answer:** (c) Less than 50%""",

    "neet-pyq-2011-aipmt-prelims-021": r"""### Concept
**Ecosystem → Mass of living matter.** Standing crop.

### Solution
1. The mass of living matter at a trophic level in an area at any time is called the **standing crop**.

**Final answer:** (d) Standing crop""",

    "neet-pyq-2011-aipmt-prelims-026": r"""### Concept
**Environmental Issues → Acronyms.** IUCN = International Union for Conservation of Nature and Natural Resources.

### Solution
1. **IUCN** = **International Union for Conservation of Nature and Natural Resources** — correctly expanded.

**Final answer:** (d) IUCN = International Union for Conservation of Nature and Natural Resources""",

    "neet-pyq-2011-aipmt-prelims-029": r"""### Concept
**Microbes in Human Welfare → Anaerobic bacteria on sewage.** Marsh gas (methane).

### Solution
1. **Marsh gas** (methane) is mainly produced by the activity of **anaerobic bacteria** on sewage.

**Final answer:** (c) Marsh gas""",

    "neet-pyq-2011-aipmt-prelims-030": r"""### Concept
**Microbes in Human Welfare → Methanogens.** Cattle yard.

### Solution
1. **Methanogens** (archaebacteria) are most abundant in a **cattle yard** (and paddy fields).

**Final answer:** (c) Cattle yard""",

    "neet-pyq-2011-aipmt-prelims-031": r"""### Concept
**Microbes in Human Welfare → Ethanol production.** *Saccharomyces*.

### Solution
1. **Ethanol** is commercially produced through a particular species of **yeast — *Saccharomyces* (*S. cerevisiae*)**.

**Final answer:** (d) Saccharomyces""",

    "neet-pyq-2011-aipmt-prelims-034": r"""### Concept
**Microbes in Human Welfare → Biofertilizer for soyabean.** *Rhizobium*.

### Solution
1. ***Rhizobium*** (e.g. *Rhizobium japonicum*) is used as a **biofertilizer** for raising the **soyabean** crop.

**Final answer:** (d) Rhizobium""",

    "neet-pyq-2011-aipmt-prelims-041": r"""### Concept
**Morphology of Flowering Plants → Correct statement.** Flower of tulip is a modified shoot.

### Solution
1. A **flower is a modified shoot** — the flower of **tulip** is a modified shoot.

**Final answer:** (d) Flower of tulip is a modified shoot.""",

    "neet-pyq-2011-aipmt-prelims-043": r"""### Concept
**Morphology of Flowering Plants → Zygomorphic flowers.** Gulmohur.

### Solution
1. A flower divisible into two similar halves in only **one** vertical plane is **zygomorphic** — **gulmohur** has zygomorphic flowers.

**Final answer:** (b) gulmohur""",

    "neet-pyq-2011-aipmt-prelims-046": r"""### Concept
**Organisms and Populations → True parasite.** Head louse.

### Solution
1. A **true parasite** lives on the host. The **head louse** living on the human scalp and laying eggs on human hair is an **obligate ectoparasite** — a parasite in the true sense.

**Final answer:** (b) Head louse living on the human scalp as well as laying eggs on human hair""",

    "neet-pyq-2011-aipmt-prelims-052": r"""### Concept
**Plant Kingdom → Archegoniophore.** *Marchantia*.

### Solution
1. **Archegoniophore** (female sex organ of bryophytes) is present in ***Marchantia***.

**Final answer:** (a) *Marchantia*""",

    "neet-pyq-2011-aipmt-prelims-055": r"""### Concept
**Principles of Inheritance and Variation → Induced mutations.** Gamma radiation.

### Solution
1. **Mutations** can be induced with **gamma radiation**.

**Final answer:** (a) Gamma radiation""",

    "neet-pyq-2011-aipmt-prelims-059": r"""### Concept
**Sexual Reproduction in Flowering Plants → Wind pollination.** Grasses.

### Solution
1. **Wind pollination** is common in **grasses** (they produce large amounts of lightweight pollen).

**Final answer:** (c) grasses""",

    "neet-pyq-2011-aipmt-prelims-060": r"""### Concept
**Sexual Reproduction in Flowering Plants → Nucellar polyembryony.** *Citrus*.

### Solution
1. **Nucellar polyembryony** is reported in species of ***Citrus***.

**Final answer:** (a) *Citrus*""",

    "neet-pyq-2011-aipmt-prelims-064": r"""### Concept
**Strategies for Enhancement in Food Production → Germplasm.** Collection of diverse alleles.

### Solution
1. A collection of plants and seeds having diverse alleles of all the genes of a crop is called **germplasm**.

**Final answer:** (c) Germplasm""",

    "neet-pyq-2011-aipmt-prelims-072": r"""### Concept
**Body Fluids and Circulation → Blood pressure.** 190/110 may harm vital organs.

### Solution
1. **190/110 mm Hg** is severe **hypertension**, which **may harm vital organs like the brain and kidney**.

**Final answer:** (d) 190/110 mm Hg may harm vital organs like brain and kidney.""",

    "neet-pyq-2011-aipmt-prelims-073": r"""### Concept
**Body Fluids and Circulation → Bundle of His.** Heart.

### Solution
1. The **Bundle of His** are typical cardiac muscle fibres connecting the atria with the ventricle — a part of the **heart**.

**Final answer:** (b) Heart""",

    "neet-pyq-2011-aipmt-prelims-075": r"""### Concept
**Body Fluids and Circulation → Arteries.** Carry blood away from heart.

### Solution
1. **Arteries** are best defined as the vessels which **carry blood away from the heart to different organs**.

**Final answer:** (b) carry blood away from the heart to different organs""",

    "neet-pyq-2011-aipmt-prelims-076": r"""### Concept
**Breathing and Exchange of Gases → Lung alveoli.** Alveolar cavity = site of gas exchange.

### Solution
1. In the given figure of the human lung, **A → alveolar cavity** is the **main site of exchange of respiratory gases**.

**Final answer:** (c) A : alveolar cavity - main site of exchange of respiratory gases""",

    "neet-pyq-2011-aipmt-prelims-077": r"""### Concept
**Breathing and Exchange of Gases → Unused O₂.** Acts as a reserve during muscular exercise.

### Solution
1. A large proportion of oxygen remains unused in human blood even after uptake by tissues; this **O₂ acts as a reserve during muscular exercise**.

**Final answer:** (a) acts as a reserve during muscular exercise""",

    "neet-pyq-2011-aipmt-prelims-078": r"""### Concept
**Chemical Coordination and Integration → Hormones table.** Ovary, Glucagon, Growth hormone.

### Solution
1. **A = Ovary** (secretes estrogen); **B = Glucagon** (alpha cells of islets, raises blood sugar); **C = Growth hormone** (anterior pituitary, over-secretion → gigantism).

**Final answer:** (a) A = Ovary, B = Glucagon, C = Growth hormone""",

    "neet-pyq-2011-aipmt-prelims-081": r"""### Concept
**Digestion and Absorption → Milk digestion initial step.** Rennin.

### Solution
1. **Rennin** carries out the **initial step in the digestion of milk** in humans (curdles milk casein).

**Final answer:** (c) Rennin""",

    "neet-pyq-2011-aipmt-prelims-082": r"""### Concept
**Evolution → Homo sapiens trend.** Increasing cranial capacity.

### Solution
1. The most significant trend in the evolution of modern man (*Homo sapiens*) from his ancestors is **increasing cranial capacity**.

**Final answer:** (d) Increasing cranial capacity""",

    "neet-pyq-2011-aipmt-prelims-084": r"""### Concept
**Excretory Products → Kidney regulation.** ADH suppressed when drinking lots of water.

### Solution
1. When someone drinks a lot of water, the kidney release of **ADH is suppressed**.

**Final answer:** (a) When someone drinks lot of water, ADH release is suppressed.""",

    "neet-pyq-2011-aipmt-prelims-086": r"""### Concept
**Human Health and Diseases → AIDS detection.** ELISA.

### Solution
1. **ELISA** is the diagnostic technique recommended for the detection of **AIDS (HIV)**.

**Final answer:** (a) ELISA""",

    "neet-pyq-2011-aipmt-prelims-087": r"""### Concept
**Human Health and Diseases → Physiological barrier.** Tears.

### Solution
1. **Tears** act as a **physiological barrier** to the entry of microorganisms in the human body (along with saliva and skin secretions).

**Final answer:** (b) Tears""",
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
