#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 14: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b14.py [--dry]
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
    "neet-pyq-2012-aipmt-prelims-016": r"""### Concept
**Biomolecules → Wrong statement.** P is constituent of nucleic acids, not cell membranes/proteins.

### Solution
1. **Phosphorus** is a constituent of **nucleic acids (DNA and RNA)** — but it is **absent in cell membranes** (which are lipid/protein) and **not in all proteins**.
2. Hence "Phosphorus is a constituent of cell membranes, certain nucleic acids and all proteins" is the **wrong statement**.

**Final answer:** (c) Phosphorus is a constituent of cell membrances, certain nucleic acids and all proteins.""",

    "neet-pyq-2012-aipmt-prelims-017": r"""### Concept
**Biomolecules → Basic amino acid.** D (diamino monocarboxylic).

### Solution
1. **Basic amino acids** have an **additional amino group** (without forming amides) — they are **diamino monocarboxylic**.
2. The structural formula of the basic amino acid is shown in **D**.

**Final answer:** (b) D""",

    "neet-pyq-2012-aipmt-prelims-018": r"""### Concept
**Biomolecules → Nucleoside (ribose + base, no phosphate).** Uracil.

### Solution
1. The structure is a **ribose sugar** (lacks a phosphoric acid group) attached to a nitrogenous base — this is a **nucleoside**.
2. The blank component **X** is the base **uracil**.

**Final answer:** (d) Category: Nucleoside; Component: Uracil""",

    "neet-pyq-2012-aipmt-prelims-019": r"""### Concept
**Biotechnology Applications → Wrong matching.** Vector DNA — not site for tRNA synthesis.

### Solution
1. **Vector DNA** are DNA molecules that carry a foreign DNA segment and replicate inside the host cell — **not** a site for tRNA synthesis.
2. Hence "Vector DNA - site for tRNA synthesis" is the **wrong matching**.

**Final answer:** (c) Vector DNA - site for tRNA synthesis""",

    "neet-pyq-2012-aipmt-prelims-020": r"""### Concept
**Biotechnology Applications → Vitamin A deficiency blindness.** Golden rice.

### Solution
1. **Golden rice** is a vitamin-A-rich variety developed by rDNA technology — its consumption **prevent the blindness associated with vitamin A deficiency**.

**Final answer:** (d) Golden rice""",

    "neet-pyq-2012-aipmt-prelims-024": r"""### Concept
**Biotechnology Principles → Virus-free plants.** Meristem.

### Solution
1. **Meristem** is the most suitable part for raising **virus-free plants** for micropropagation.

**Final answer:** (d) Meristem""",

    "neet-pyq-2012-aipmt-prelims-026": r"""### Concept
**Biotechnology Principles → Radioactive-tagged nucleic acid strand.** Probe.

### Solution
1. A single-strand DNA or RNA tagged with a radioactive molecule, used in hybridization, is called a **probe**.

**Final answer:** (a) Probe""",

    "neet-pyq-2012-aipmt-prelims-030": r"""### Concept
**Cell the Unit of Life → Cell membrane.** Fluid mosaic model (Singer & Nicolson).

### Solution
1. The **fluid mosaic model** of the cell membrane was proposed by **Singer and Nicolson** (1972) — the correct statement.

**Final answer:** (d) Fluid mosaic model of cell membrane was proposed by singer and Nicolson""",

    "neet-pyq-2012-aipmt-prelims-034": r"""### Concept
**Ecosystem → Not a functional unit.** Stratification.

### Solution
1. The four important **functional aspects** of an ecosystem are **productivity, decomposition, energy flow, and nutrient cycling**.
2. **Stratification** is **not** a functional unit of an ecosystem.

**Final answer:** (d) Stratification""",

    "neet-pyq-2012-aipmt-prelims-035": r"""### Concept
**Ecosystem → Pyramid of numbers.** PC = insects, SC = small insectivorous birds.

### Solution
1. In the pyramid of numbers, a broad base of producers supports fewer consumers: **Level PC is insects and level SC is small insectivorous birds**.

**Final answer:** (d) Level PC = insects and SC = small insectivorous birds""",

    "neet-pyq-2012-aipmt-prelims-038": r"""### Concept
**Environmental Issues → Wrong statement.** Ozone in stratosphere is beneficial.

### Solution
1. **Ozone in the upper atmosphere (stratosphere) is beneficial** to living beings (it absorbs UV radiation) — the statement "harmful to animals" is **wrong**.

**Final answer:** (c) Ozone in upper part of atmosphere is harmful to animals""",

    "neet-pyq-2012-aipmt-prelims-039": r"""### Concept
**Environmental Issues → DDT and birds.** Eggs did not hatch.

### Solution
1. High DDT concentration disturbs **calcium metabolism** in birds, causing **thinning of eggshells** → **many of the birds' eggs laid did not hatch**.

**Final answer:** (d) Many of the birds eggs laid, did not hatch""",

    "neet-pyq-2012-aipmt-prelims-042": r"""### Concept
**Microbes in Human Welfare → Myocardial infarction.** Streptokinase.

### Solution
1. A patient with **myocardial infarction** is immediately given **streptokinase** (to dissolve the thrombus/clot).

**Final answer:** (b) Streptokinase""",

    "neet-pyq-2012-aipmt-prelims-043": r"""### Concept
**Microbes in Human Welfare → Yeast.** Bread and beer.

### Solution
1. **Yeast** (*Saccharomyces cerevisiae*) is used in the production of **bread** (baker's yeast) and **beer** (alcoholic fermentation).

**Final answer:** (c) Bread and beer""",

    "neet-pyq-2012-aipmt-prelims-047": r"""### Concept
**Molecular Basis of Inheritance → rRNA synthesis.** Nucleolus.

### Solution
1. **Ribosomal RNA (rRNA)** is actively synthesized in the **nucleolus** (the ribosomal factory).

**Final answer:** (a) Nucleolus""",

    "neet-pyq-2012-aipmt-prelims-048": r"""### Concept
**Molecular Basis of Inheritance → Complementary RNA.** UAGAC.

### Solution
1. DNA: ATCTG. Complementary RNA (A→U, T→A, C→G, G→C): **UAGAC**.

**Final answer:** (b) UAGAC""",

    "neet-pyq-2012-aipmt-prelims-057": r"""### Concept
**Morphology of Flowering Plants → Many free pistils.** *Michelia*.

### Solution
1. The **gynoecium** consisting of **many free pistils** (apocarpous) is found in flowers of ***Michelia***.

**Final answer:** (d) *Michelia*""",

    "neet-pyq-2012-aipmt-prelims-066": r"""### Concept
**Sexual Reproduction in Flowering Plants → Assured seed-setting.** *Commelina* (cleistogamy).

### Solution
1. **Cleistogamous** flowers produce an **assured seed-set** even in the absence of pollinating agents — ***Commelina*** has cleistogamous flowers.

**Final answer:** (a) *Commelina*""",

    "neet-pyq-2012-aipmt-prelims-071": r"""### Concept
**Animal Kingdom → *Pheretima* (earthworm) nourishment.** Decaying leaves and soil organic matter.

### Solution
1. ***Pheretima* (earthworm)** and its close relatives derive nourishment from **decaying fallen leaves and soil organic matter**.

**Final answer:** (b) decaying fallen leaves and soil organic matter""",

    "neet-pyq-2012-aipmt-prelims-072": r"""### Concept
**Body Fluids and Circulation → Universal donor.** Blood group O.

### Solution
1. **Blood group O** acts as the **universal donor** — the donor friend must have blood group **O**.

**Final answer:** (c) Blood group O""",

    "neet-pyq-2012-aipmt-prelims-080": r"""### Concept
**Evolution → Homo sapiens trend.** Increasing cranial capacity.

### Solution
1. The most significant trend in the evolution of modern man (*Homo sapiens*) from his ancestors is **increasing cranial capacity**.

**Final answer:** (b) Increasing cranial capacity""",

    "neet-pyq-2012-aipmt-prelims-081": r"""### Concept
**Evolution → Extinct human (Europe/Asia/Africa).** Neanderthal human.

### Solution
1. The extinct human who lived **1,00,000 to 40,000 years ago** in Europe, Asia and parts of Africa, with short stature, heavy eye-brows, retreating foreheads, large jaws, stocky bodies and stooped posture was the **Neanderthal human**.

**Final answer:** (a) Neanderthal human""",

    "neet-pyq-2012-aipmt-prelims-083": r"""### Concept
**Excretory Products → Reabsorption site.** Proximal convoluted tubule.

### Solution
1. Nearly all essential nutrients and **70–80% of electrolytes and water** of the glomerular filtrate are reabsorbed in the **proximal convoluted tubule**.

**Final answer:** (c) Proximal convoluted tubule""",

    "neet-pyq-2012-aipmt-prelims-085": r"""### Concept
**Human Health and Diseases → Widal test.** Typhoid fever.

### Solution
1. **Widal test** is carried out to test **typhoid fever** (caused by *Salmonella typhi*).

**Final answer:** (b) Typhoid fever""",

    "neet-pyq-2012-aipmt-prelims-086": r"""### Concept
**Human Health and Diseases → Cancer cell property.** Contact inhibition is NOT a cancer property.

### Solution
1. **Contact inhibition** is a property of **normal** cells (they stop dividing upon contact) — **not** of cancer cells.
2. Cancer cells divide uncontrollably, do not remain confined, and compete with normal cells for nutrients.

**Final answer:** (d) They show contact inhibition""",

    "neet-pyq-2012-aipmt-prelims-091": r"""### Concept
**Human Reproduction → Sperm viability (false).** Sperm viable for 2–3 days.

### Solution
1. **Sperm is viable for 2–3 days**, not only up to 24 hours — the statement "Sperm is viable for only up to 24 hours" is **false**.

**Final answer:** (c) Sperm is viable for only up to 24 hours""",

    "neet-pyq-2012-aipmt-prelims-095": r"""### Concept
**Neural Control and Coordination → No role in hearing.** Vestibular apparatus.

### Solution
1. The **vestibular apparatus** (inner ear) plays **no role in hearing** but is required for **balance/posture** maintenance.

**Final answer:** (c) Vestibular apparatus""",

    "neet-pyq-2012-aipmt-prelims-099": r"""### Concept
**Structural Organisation in Animals → Frog erythrocytes.** Nucleated and with haemoglobin.

### Solution
1. **Erythrocytes (RBCs) in frog** are large, oval, **nucleated cells with the respiratory pigment haemoglobin**.

**Final answer:** (c) Nucleated and with haemoglobin""",

    "neet-pyq-2012-aipmt-prelims-108": r"""### Concept
**Environmental Chemistry → Photochemical smog (not correct).** Causes eye/throat irritation.

### Solution
1. **Photochemical smog causes irritation in the eyes and throat** — the statement that it does not is **not correct**.

**Final answer:** (d) Photochemical smog does not cause irritation in eyes and throat.""",

    "neet-pyq-2012-aipmt-prelims-110": r"""### Concept
**P-Block Elements → SO₃ from Fe₂(SO₄)₃.** Thermal decomposition.

### Solution
1. $\mathrm{Fe_2(SO_4)_3 \xrightarrow{\Delta} Fe_2O_3 + 3SO_3}$ — **sulphur trioxide** is obtained.

**Final answer:** (b) $\mathrm{Fe_2(SO_4)_3 \xrightarrow{\Delta}}$""",

    "neet-pyq-2012-aipmt-prelims-112": r"""### Concept
**Periodic Table → Wrong statement.** Smaller positive charge → larger ionic radius.

### Solution
1. Among isoelectronic species, **smaller the positive charge on the cation, larger is the ionic radius** (lesser effective nuclear charge pulls electrons less).
2. Hence "smaller the positive charge on the cation, smaller is the ionic radius" is **wrong**.

**Final answer:** (a) Amongst isoelectronic species, smaller the positive charge on the cation, smaller is the ionic radius.""",

    "neet-pyq-2012-aipmt-prelims-113": r"""### Concept
**Processes of Isolation of Elements → Copper extraction.** Cu₂S reduces Cu₂O.

### Solution
1. The metal copper is finally obtained by the reduction of **cuprous oxide** with **copper (I) sulphide**: $\mathrm{Cu_2S + 2Cu_2O \to 6Cu + SO_2}$.

**Final answer:** (b) copper (I) sulphide""",

    "neet-pyq-2012-aipmt-prelims-114": r"""### Concept
**Processes of Isolation of Elements → Iron mineral.** Magnetite.

### Solution
1. **Magnetite** ($\mathrm{Fe_3O_4}$) is a mineral of iron (contains up to 70% of the metal).

**Final answer:** (d) Magnetite""",

    "neet-pyq-2012-aipmt-prelims-119": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Distinguish CH₃CHO and C₆H₅CH₂CHO.** Iodoform test.

### Solution
1. **$\mathrm{CH_3CHO}$** gives the **iodoform test** (has a $\mathrm{CH_3CO-}$ group); **$\mathrm{C_6H_5CH_2CHO}$** does not (no $\mathrm{CH_3CO-}$ group).

**Final answer:** (b) Iodoform test""",

    "neet-pyq-2012-aipmt-prelims-123": r"""### Concept
**Biomolecules → Sucrose monosaccharides.** α-D-glucopyranose and β-D-fructofuranose.

### Solution
1. **Sucrose** is formed by the condensation of **$\alpha$-D-glucopyranose** and **$\beta$-D-fructofuranose**.

**Final answer:** (b) $\alpha$-D-glucopyranose and $\beta$-D-fructofuranose""",

    "neet-pyq-2012-aipmt-prelims-124": r"""### Concept
**Biomolecules → Vitamin B₁ deficiency.** Beri-beri.

### Solution
1. Deficiency of **vitamin B₁** (thiamine) causes the disease **beri-beri**.

**Final answer:** (b) beri-beri""",

    "neet-pyq-2012-aipmt-prelims-128": r"""### Concept
**Polymers → False statement.** Nylon-6,6 is a fibre (not elastomer).

### Solution
1. **Nylon-6,6** is an example of **fibre**, **not** an elastomer — the statement is **false**.

**Final answer:** (b) Nylon-6, 6 is an example of elastomer.""",

    "neet-pyq-2012-aipmt-prelims-130": r"""### Concept
**Organic Chemistry → Optical isomerism.** Maleic acid does not exhibit.

### Solution
1. **Maleic acid** (HOOC–CH=CH–COOH) is a symmetric alkene with no chiral centre — it **does not exhibit optical isomerism**.

**Final answer:** (a) Maleic acid""",

    "neet-pyq-2012-aipmt-prelims-141": r"""### Concept
**Solid State → Octahedral voids in ccp.** 1 per atom.

### Solution
1. Number of **octahedral voids** = number of atoms in a close-packed structure → **1** octahedral void per atom.

**Final answer:** (a) 1""",

    "neet-pyq-2012-aipmt-prelims-143": r"""### Concept
**Structure of Atom → Max electrons (l=3, n=4).** $2(2l+1) = 14$.

### Solution
1. $l = 3, n = 4$ represents the **4f** subshell; max electrons $= 2(2l+1) = 2(7) = 14$.

**Final answer:** (a) 14""",

    "neet-pyq-2012-aipmt-prelims-144": r"""### Concept
**Structure of Atom → Quantum numbers of Rb (Z=37) valence electron.** 5,0,0,+1/2.

### Solution
1. $\mathrm{Rb(37)} = [\mathrm{Kr}]\,5s^1$. For the valence electron in **5s**: $n=5,\ l=0,\ m=0,\ s=+1/2$.

**Final answer:** (c) 5, 0, 0, +1/2""",

    "neet-pyq-2012-aipmt-prelims-146": r"""### Concept
**Surface Chemistry → Enzyme catalysis (incorrect).** Most reactive at optimum temperature.

### Solution
1. Enzymes are **most reactive at the optimum temperature** (~40°C for humans) — "least reactive at optimum temperature" is **incorrect**.

**Final answer:** (d) enzymes are least reactive at optimum temperature.""",

    "neet-pyq-2012-aipmt-prelims-151": r"""### Concept
**Alternating Current → Voltage in inductor.** $V \propto$ slope of I–t graph.

### Solution
1. $V = -L\dfrac{di}{dt}$ — the voltage is proportional to the **slope of the I–t graph**, opposite in sign — option (d).

**Final answer:** (d) [graph: V proportional to negative slope of I]""",

    "neet-pyq-2012-aipmt-prelims-160": r"""### Concept
**Electrostatics → Dipole torque and PE.** $\tau = pE\sin\theta$, $U = -pE\cos\theta$.

### Solution
1. Torque $= pE\sin\theta$; potential energy (zero at $\theta = 90°$) $= -pE\cos\theta$.

**Final answer:** (a) $pE\sin\theta$, $-pE\cos\theta$""",

    "neet-pyq-2012-aipmt-prelims-175": r"""### Concept
**Properties of Matter → Star temperature (black body).** $T = (Q/4\pi R^2\sigma)^{1/4}$.

### Solution
1. By Stefan's law: $Q = \sigma e A T^4 = \sigma\,4\pi R^2 T^4$.
2. $T = \left(\dfrac{Q}{4\pi R^2\sigma}\right)^{1/4}$.

**Final answer:** (d) $\left(\dfrac{Q}{4\pi R^2\sigma}\right)^{1/4}$""",

    "neet-pyq-2013-05-05-neet-ug-main-003": r"""### Concept
**Anatomy of Flowering Plants → Age of a tree.** Number of annual rings.

### Solution
1. The **age of a tree** can be estimated by the **number of annual rings** (alternate concentric rings of xylem).

**Final answer:** (b) Number of annual rings""",

    "neet-pyq-2013-05-05-neet-ug-main-008": r"""### Concept
**Biomolecules → Transition state of enzyme reaction.** Transient and unstable.

### Solution
1. The **transition state structure** of the substrate formed during an enzymatic reaction is **transient and unstable** (high-energy intermediate).

**Final answer:** (a) transient and unstable""",

    "neet-pyq-2013-05-05-neet-ug-main-009": r"""### Concept
**Biomolecules → Coenzyme components.** Vitamins.

### Solution
1. The essential chemical components of many **coenzymes** are **vitamins** (e.g. coenzyme NAD contains niacin).

**Final answer:** (b) vitamins""",

    "neet-pyq-2013-05-05-neet-ug-main-011": r"""### Concept
**Biomolecules → Phosphoglyceride.** Saturated/unsaturated fatty acid + glycerol + phosphate.

### Solution
1. A **phosphoglyceride** is always made up of **a saturated or unsaturated fatty acid esterified to a glycerol molecule to which a phosphate group is also attached**.

**Final answer:** (a) a saturated or unsaturated fatty acid esterified to glycerol molecule to which a phosphate group is also attached.""",

    "neet-pyq-2013-05-05-neet-ug-main-015": r"""### Concept
**Biotechnology Principles → Cell wall degrading enzyme (not correctly matched).** Algae — cellulase (not methylase).

### Solution
1. **Algae** have a **cellulose** cell wall (like plants) — the enzyme needed is **cellulase**, **not methylase**.
2. Hence "Algae - Methylase" is **not correctly matched**.

**Final answer:** (b) Algae-Methylase""",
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
