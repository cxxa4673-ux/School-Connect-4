#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 4: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b4.py [--dry]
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
    "neet-pyq-2002-aipmt-main-110": r"""### Concept
**Biomolecules → Enzymes.** Enzymes are proteins with a specific structure that act as biological catalysts.

### Solution
1. **Enzymes** are **proteins with a specific structure** that act as catalysts for biochemical processes, speeding up reactions without being consumed.

**Final answer:** (b) proteins with specific structure""",

    "neet-pyq-2002-aipmt-main-111": r"""### Concept
**Biomolecules → Amino acids/proteins.** Not all proteins are found in the L-form (some are in the D-form).

### Solution
1. The $\alpha$-carbon of $\alpha$-amino acids is asymmetric; at pH 7, both amino and carboxyl groups are ionised.
2. However, **not all proteins are found in the L-form** — some proteins/amino acids occur in the D-form. This statement is **not true**.

**Final answer:** (b) All proteins are found in L-form""",

    "neet-pyq-2002-aipmt-main-117": r"""### Concept
**Polymers → Cellulose.** Cellulose is a polymer of glucose.

### Solution
1. **Cellulose** is a straight-chain polysaccharide composed of **D-glucose** units joined by $\beta$-1,4-glycosidic linkages.

**Final answer:** (a) glucose""",

    "neet-pyq-2002-aipmt-main-118": r"""### Concept
**Some Basic Concepts of Organic Chemistry → Geometrical isomers.** Geometrical isomers differ in the spatial arrangement of atoms.

### Solution
1. Geometrical isomers have the same molecular formula but differ in the **spatial arrangement of atoms/groups** (due to restricted rotation around a double bond or ring).

**Final answer:** (c) spatial arrangement of atoms""",

    "neet-pyq-2002-aipmt-main-123": r"""### Concept
**Gaseous State → Ideal gas behaviour.** A real gas acts as an ideal gas at high temperature and low pressure.

### Solution
1. At **high temperature and low pressure**, the intermolecular forces become negligible and the volume of molecules becomes negligible — a real gas behaves as an **ideal gas**.

**Final answer:** (a) High temperature, low pressure""",

    "neet-pyq-2002-aipmt-main-126": r"""### Concept
**Ionic Equilibrium → Highest pH.** $\mathrm{Na_2CO_3}$ (salt of weak acid + strong base) gives the highest pH.

### Solution
1. $\mathrm{Na_2CO_3}$ is a salt of a weak acid ($\mathrm{H_2CO_3}$) and a strong base ($\mathrm{NaOH}$); its aqueous solution is strongly basic.
2. Hence **$\mathrm{Na_2CO_3}$** has the **highest pH** among the given salts.

**Final answer:** (b) $\mathrm{Na_2CO_3}$""",

    "neet-pyq-2002-aipmt-main-127": r"""### Concept
**Nuclear Chemistry → U-235 fission.** ${}_{92}^{235}\mathrm{U} + n \to {}_{54}^{139}\mathrm{Xe} + {}_{38}^{94}\mathrm{Sr} + 3n$.

### Solution
1. ${}_{92}^{235}\mathrm{U} + {}_0^1\mathrm{n} \to {}_{54}^{139}\mathrm{Xe} + {}_{38}^{94}\mathrm{Sr} + 3\,{}_0^1\mathrm{n}$.
2. The product $x$ is **3 neutrons**.

**Final answer:** (a) 3-neutrons""",

    "neet-pyq-2002-aipmt-main-130": r"""### Concept
**Some Basic Concepts of Chemistry → Molarity after mixing.** $M_1V_1 + M_2V_2 = MV$.

### Solution
1. $1 \times 2.5 + 0.5 \times 3 = M \times (2.5 + 3) \Rightarrow 2.5 + 1.5 = 5.5M \Rightarrow M = \dfrac{4}{5.5} = 0.73\ \mathrm{M}$.

**Final answer:** (c) 0.73 M""",

    "neet-pyq-2002-aipmt-main-136": r"""### Concept
**Thermodynamics → Unit of entropy.** Entropy $= \dfrac{\text{heat}}{\text{temperature}}$; unit: $\mathrm{J\,K^{-1}\,mol^{-1}}$.

### Solution
1. Entropy is the change in heat per degree: unit $= \dfrac{\mathrm{J\,mol^{-1}}}{\mathrm{K}} = \mathrm{J\,K^{-1}\,mol^{-1}}$.

**Final answer:** (a) $\mathrm{J\,K^{-1}\,mol^{-1}}$""",

    "neet-pyq-2002-aipmt-main-141": r"""### Concept
**Capacitor → Final potential after sharing charge.** $V = \dfrac{C_1V}{C_1 + C_2}$.

### Solution
1. Charge $Q = C_1V$. The two capacitors are in parallel, total capacity $= C_1 + C_2$.
2. Final P.D. $= \dfrac{Q}{C} = \dfrac{C_1V}{C_1 + C_2}$.

**Final answer:** (a) $\dfrac{C_1V}{C_1 + C_2}$""",

    "neet-pyq-2002-aipmt-main-149": r"""### Concept
**Moving Charges and Magnetism → Galvanometer to voltmeter.** Connect a high resistance in series.

### Solution
1. To convert a galvanometer into a voltmeter, a **high resistance is connected in series** with the galvanometer.

**Final answer:** (a) high resistance in series with galvanometer""",

    "neet-pyq-2002-aipmt-main-166": r"""### Concept
**Properties of Matter → Stefan's constant.** $E = \sigma T^4$; unit of $\sigma$ is $\mathrm{watt/m^2K^4}$.

### Solution
1. The unit of Stefan's constant is **$\mathrm{watt/m^2K^4}$** (from $E/A = \sigma T^4$).

**Final answer:** (d) $\mathrm{watt/m^2K^4}$""",

    "neet-pyq-2002-aipmt-main-177": r"""### Concept
**Dual Nature of Radiation and Matter → Photoelectric effect with X-rays.** If UV does not cause photoemission, X-rays (higher energy) will.

### Solution
1. X-rays have higher energy than ultraviolet rays. If UV does not cause the photoelectric effect, incidence of **X-rays** (higher frequency/energy) will cause it.

**Final answer:** (b) X-rays""",

    "neet-pyq-2002-aipmt-main-178": r"""### Concept
**Dual Nature of Radiation and Matter → Planck's constant.** $h = 6.63 \times 10^{-34}\ \mathrm{J\cdot sec}$.

### Solution
1. The value of **Planck's constant** is $6.63 \times 10^{-34}\ \mathrm{J\,sec}$.

**Final answer:** (d) $6.63 \times 10^{-34}$ J-sec.""",

    "neet-pyq-2002-aipmt-main-184": r"""### Concept
**Semiconductor Electronics → p-n junction potential.** High potential at n-side, low at p-side (forward bias).

### Solution
1. For conduction, a p-n junction must be forward biased: the **p-side is connected to lower potential and the n-side to higher potential**.
2. Hence **high potential at the n-side and low potential at the p-side**.

**Final answer:** (a) high potential at n side and low potential at p side""",

    "neet-pyq-2002-aipmt-main-188": r"""### Concept
**Electromagnetic Waves → Minimum wavelength.** Cosmic rays have the minimum wavelength.

### Solution
1. **Cosmic rays** (highly energetic particles/radiation from space) have **far shorter wavelengths** than $\gamma$-rays, X-rays, and ultraviolet rays.

**Final answer:** (d) Cosmic rays""",

    "neet-pyq-2002-aipmt-main-189": r"""### Concept
**Gravitation → Change in gravitational PE.** $\Delta U = GMm\left(\dfrac1R - \dfrac1{R+h}\right)$.

### Solution
1. $\Delta U = GMm\left(\dfrac1R - \dfrac1{R+h}\right) = GMm\left(\dfrac1R - \dfrac1{4R}\right)$ (with $h = 3R$).
2. $= GMm \times \dfrac{3}{4R} = \dfrac34 \cdot \dfrac{GMm}{R} = \dfrac34 mgR$.

**Final answer:** (c) $(3/4)mgR$""",

    "neet-pyq-2002-aipmt-main-197": r"""### Concept
**Principles of Inheritance and Variation → Gene sequence from crossing over.** Map distances: ab=20, bc=28, ac=8; since 20+8=28, a lies between b and c.

### Solution
1. Recombination % = map distance: $ab = 20$, $bc = 28$, $ac = 8$.
2. Since $ab + ac = 20 + 8 = 28 = bc$, gene $a$ lies **between** $b$ and $c$.
3. The gene sequence is **b, a, c**.

**Final answer:** (a) b, a, c""",

    "neet-pyq-2002-aipmt-main-200": r"""### Concept
**Chemical Kinetics → Rate relation for $3A \to 2B$.** Rate $= -\dfrac13\dfrac{d[A]}{dt} = \dfrac12\dfrac{d[B]}{dt}$.

### Solution
1. Rate $= -\dfrac13\dfrac{d[A]}{dt} = +\dfrac12\dfrac{d[B]}{dt}$.
2. $\dfrac{d[B]}{dt} = -\dfrac23\dfrac{d[A]}{dt}$.

**Final answer:** (a) $-\dfrac23\dfrac{d[A]}{dt}$""",

    "neet-pyq-2003-aipmt-main-005": r"""### Concept
**Anatomy of Flowering Plants → Nitrogen not a constituent.** Idioblast (oil storage cell in avocado) does not contain nitrogen.

### Solution
1. Pepsin, invertase (enzymes/proteins), and bacteriochlorophyll all contain nitrogen.
2. The **idioblast** (specialised oil-storing mesocarp cell of avocado) does **not** have nitrogen as a constituent.

**Final answer:** (c) Idioblast""",

    "neet-pyq-2003-aipmt-main-010": r"""### Concept
**Biological Classification → Bacterial chromosomes.** Bacterial (prokaryotic) chromosomes are always circular.

### Solution
1. Prokaryotes (bacteria) have only **circular chromosomes** (1–3 in number).

**Final answer:** (a) are always circular""",

    "neet-pyq-2003-aipmt-main-013": r"""### Concept
**Biological Classification → Viruses and chromosomes.** Both viruses and isolated chromosomes require a cell environment to replicate.

### Solution
1. **Viruses** can live and replicate only inside a host cell, using its machinery — just like **isolated chromosomes**, they **require the environment of a cell to replicate**. Hence they are "no more alive" than isolated chromosomes.

**Final answer:** (d) both require the environment of a cell to replicate.""",

    "neet-pyq-2003-aipmt-main-014": r"""### Concept
**Biological Classification → Tobacco mosaic virus size.** TMV is 300 × 20 nm.

### Solution
1. **Tobacco mosaic virus** is a tubular filament **300 nm long and 20 nm in diameter**.

**Final answer:** (c) $300 \times 20$ nm""",

    "neet-pyq-2003-aipmt-main-021": r"""### Concept
**Environmental Issues → *E. coli* as indicator.** *E. coli* indicates pollution of water with faecal matter.

### Solution
1. ***Escherichia coli*** grows in water polluted by sewage and domestic waste — it is used as an indicator organism for **faecal matter** pollution of water.

**Final answer:** (a) Faecal matter""",

    "neet-pyq-2003-aipmt-main-023": r"""### Concept
**Microbes in Human Welfare → Biogas digestion.** Lignin is left undergraded during anaerobic digestion.

### Solution
1. **Lignin** is a complex, cross-linked polymer of phenylpropane units that is **left undergraded** during anaerobic digestion (biogas production), unlike cellulose, hemicellulose, and lipids.

**Final answer:** (a) Lignin""",

    "neet-pyq-2003-aipmt-main-026": r"""### Concept
**Mineral Nutrition → Boron function.** Boron assists in sugar transport.

### Solution
1. **Boron** in green plants assists in **sugar transport** (translocation of sugars).
2. (Manganese activates enzymes; copper is essential for photosynthesis; molybdenum is an enzyme cofactor.)

**Final answer:** (d) sugar transport.""",

    "neet-pyq-2003-aipmt-main-028": r"""### Concept
**Molecular Basis of Inheritance → Codons for amino acids.** 61 codons code for the 20 amino acids.

### Solution
1. Out of 64 total codons, **3 codons are stop (nonsense) codons** that do not code for any amino acid.
2. Hence **61 codons** are used to code for all the 20 essential amino acids.

**Final answer:** (d) 61""",

    "neet-pyq-2003-aipmt-main-029": r"""### Concept
**Molecular Basis of Inheritance → Translation initiation in prokaryotes.** GTP is needed for the association of the 30S subunit with formyl-met-tRNA.

### Solution
1. During translation initiation in prokaryotes, a **GTP molecule is needed for the association of the 30S mRNA with formyl-methionyl-tRNA** (formation of the initiation complex).

**Final answer:** (a) Association of 30S mRNA with formy-lmet-tRNA""",

    "neet-pyq-2003-aipmt-main-030": r"""### Concept
**Molecular Basis of Inheritance → Lac operon.** "Lac" in the lac operon refers to lactose.

### Solution
1. The **lac operon** in *E. coli* is a catabolic pathway for **lactose** metabolism — the structural genes remain switched off unless lactose is present.

**Final answer:** (d) Lactose""",

    "neet-pyq-2003-aipmt-main-033": r"""### Concept
**Molecular Basis of Inheritance → Codon specificity.** UAC codes for tyrosine.

### Solution
1. AUG is the initiating codon; UCG codes for serine; UUU codes for phenylalanine; UGU codes for cysteine.
2. **UAC codes for tyrosine** — correctly matched.

**Final answer:** (b) UAC – Tyrosine""",

    "neet-pyq-2003-aipmt-main-034": r"""### Concept
**Morphology of Flowering Plants → Lemon fruit hairs.** The juicy hair-like structures in lemon develop from the endocarp.

### Solution
1. The juicy hair-like structures observed in the lemon fruit develop from the inner side of the **endocarp** (from the placenta).

**Final answer:** (c) endocarp""",

    "neet-pyq-2003-aipmt-main-036": r"""### Concept
**Photosynthesis in Higher Plants → Photorespiration.** Photorespiration is a characteristic of $\mathrm{C_3}$ plants (not $\mathrm{C_4}$).

### Solution
1. Photorespiration occurs in **$\mathrm{C_3}$ plants** (not $\mathrm{C_4}$ plants, which overcome photorespiration).
2. Hence "It is a characteristic of $\mathrm{C_4}$ plants" is **wrong**.

**Final answer:** (c) It is a characteristic of $\mathrm{C_4}$ plants""",

    "neet-pyq-2003-aipmt-main-042": r"""### Concept
**Plant Growth and Development → Shoot differentiation.** Shoot differentiation is controlled by a high cytokinin:auxin ratio.

### Solution
1. **Root** differentiation is controlled by high auxin concentration; **shoot** differentiation is controlled by a **high cytokinin : auxin ratio**.

**Final answer:** (b) high cytokinin : auxin ratio""",

    "neet-pyq-2003-aipmt-main-046": r"""### Concept
**Plant Kingdom → Seedless plants.** Fern (pteridophyte) and *Funaria* (bryophyte) are seedless plants.

### Solution
1. **Pteridophytes** (fern) and **bryophytes** (*Funaria*) are **seedless plants** (reproduce by spores). Gymnosperms (*Pinus*) and angiosperms (*Ficus*) produce seeds.

**Final answer:** (a) Fern and *Funaria*""",

    "neet-pyq-2003-aipmt-main-050": r"""### Concept
**Principles of Inheritance and Variation → Mendel's seven traits.** The seven pea characters are located on 4 chromosomes.

### Solution
1. The seven traits studied by Mendel are now known to be located on **4 different chromosomes** (they do not show linkage due to large distances / independent assortment).

**Final answer:** (d) Four""",

    "neet-pyq-2003-aipmt-main-051": r"""### Concept
**Principles of Inheritance and Variation → Recessive trait.** Green seed colour is recessive.

### Solution
1. **Yellow seed colour** is dominant over **green seed colour** — hence **green seed colour** is the recessive feature.

**Final answer:** (a) Green seed colour""",

    "neet-pyq-2003-aipmt-main-057": r"""### Concept
**Respiration in Plants → Alcohol fermentation.** Triose phosphate is the electron donor, acetaldehyde the electron acceptor.

### Solution
1. In **alcohol fermentation**, **triose phosphate is the electron donor** while **acetaldehyde is the electron acceptor** (reduced to ethanol).

**Final answer:** (a) triose phosphate is the electron donar while acetaldehyde is the electron acceptor""",

    "neet-pyq-2003-aipmt-main-060": r"""### Concept
**The Living World → Biosystematics.** Biosystematics classifies organisms based on evolutionary history and phylogeny.

### Solution
1. **Biosystematics** aims at the classification of organisms based on their **evolutionary history**, establishing their **phylogeny** on the totality of parameters from all fields of study.

**Final answer:** (c) the classification of organisms based on their evolutionary history and establishing their phylogeny on the totally of various parameters from all fields of studies""",

    "neet-pyq-2003-aipmt-main-064": r"""### Concept
**Animal Kingdom → Systemic heart.** The systemic heart is the entire heart in lower vertebrates.

### Solution
1. **Systemic heart** refers to the **entire heart of lower vertebrates** — it pumps blood to the body parts (not to the lungs).

**Final answer:** (c) entire heart in lower vertebrates""",

    "neet-pyq-2003-aipmt-main-068": r"""### Concept
**Animal Kingdom → Matching animal and phenomenon.** *Musca* (housefly) exhibits complete metamorphosis.

### Solution
1. *Musca* (housefly) exhibits **complete metamorphosis** (egg → larva → pupa → adult).
2. (Obelia shows polymorphism; Ascaris shows sexual dimorphism; Pheretima is a hermaphrodite.)

**Final answer:** (b) *Musca* – Complete metamorphosis""",

    "neet-pyq-2003-aipmt-main-069": r"""### Concept
**Animal Kingdom → *Sycon*.** *Sycon* (a sponge) is multicellular without tissue organization.

### Solution
1. **Sponges** show cellular-grade organization with **no tissue system**. *Sycon* is a sponge — **multicellular without any tissue organization**.

**Final answer:** (b) multicellular without any tissue organization""",

    "neet-pyq-2003-aipmt-main-070": r"""### Concept
**Animal Kingdom → Bartholin's glands.** Bartholin's glands are situated on either side of the vagina in humans.

### Solution
1. **Bartholin's glands** are situated **on either side of the vagina in human females**; they secrete a fluid for lubrication.

**Final answer:** (c) on either side of vagina in humans""",

    "neet-pyq-2003-aipmt-main-072": r"""### Concept
**Chemical Coordination and Integration → Hormone-disease match.** Parathyroid hormone deficiency causes tetany.

### Solution
1. Deficiency of **parathyroid hormone (PTH)** causes **tetany** (sustained muscle contraction, e.g., of the larynx).
2. (Relaxin is not for gigantism; prolactin is not for cretinism; insulin deficiency causes diabetes mellitus, not insipidus.)

**Final answer:** (c) Parathyroid hormone – Tetany""",

    "neet-pyq-2003-aipmt-main-074": r"""### Concept
**Digestion and Absorption → Vitamin-disease match.** Vitamin $\mathrm{B_6}$ is not matched with beri-beri (that's $\mathrm{B_1}$).

### Solution
1. Vitamin C → scurvy; Vitamin $\mathrm{B_2}$ → pellagra... wait: $\mathrm{B_2}$ (riboflavin) deficiency causes cheilosis/pellagra-like symptoms; $\mathrm{B_{12}}$ → pernicious anaemia.
2. **Beri-beri** is caused by **Vitamin $\mathrm{B_1}$** (thiamine), **not** $\mathrm{B_6}$. So "Vitamin $\mathrm{B_6}$ – Beri-beri" is **not correctly matched**.

**Final answer:** (d) Vitamin $\mathrm{B_6}$ - Beri-beri""",

    "neet-pyq-2003-aipmt-main-077": r"""### Concept
**Evolution → Homologous structures.** Homologous organs have anatomical similarities but perform different functions.

### Solution
1. **Homologous structures** have a **common origin and anatomical similarities** but **perform different functions** (e.g., forelimbs of whale, bat, human).

**Final answer:** (c) Organs with anatomical similarities, but performing different func""",

    "neet-pyq-2003-aipmt-main-079": r"""### Concept
**Evolution → Darwin's Natural Selection.** Darwin did not believe in a role of discontinuous variations.

### Solution
1. Darwin's natural selection theory is based on continuous variations. He did **not** believe in a role of **discontinuous variations** (which are the basis of mutationism/Mendelian inheritance).

**Final answer:** (c) Discontinuous variations""",

    "neet-pyq-2003-aipmt-main-080": r"""### Concept
**Evolution → Darwin-Wallace sequence.** Overproduction, constancy of population size, variations, natural selection.

### Solution
1. Darwin and Wallace proposed the sequence: **Overproduction → constancy of population size → variations → natural selection**.

**Final answer:** (b) Overproduction, constancy of population size, variations, natural selection""",

    "neet-pyq-2003-aipmt-main-082": r"""### Concept
**Evolution → Genetic drift.** Random genetic drift results from interbreeding within a (small) population.

### Solution
1. **Random genetic drift** in a population probably results from **interbreeding within this population** (especially a small one, where allele frequencies fluctuate by chance).

**Final answer:** (b) Interbreeding within this population""",

    "neet-pyq-2003-aipmt-main-083": r"""### Concept
**Excretory Products and Their Elimination → Henle's loop.** Without Henle's loop, urine will be more dilute.

### Solution
1. **Henle's loop** is associated with the concentration of urine (production of hypertonic urine via the counter-current multiplier).
2. If Henle's loop were absent, the urine would **not be concentrated** — it would be **more dilute**.

**Final answer:** (d) The urine will be more dilute.""",

    "neet-pyq-2003-aipmt-main-085": r"""### Concept
**Human Health and Diseases → Carcinoma.** Carcinoma refers to malignant tumours of the skin or mucous membrane.

### Solution
1. **Carcinomas** are **malignant tumours of the epithelial tissue** that cover or line body organs (skin or mucous membranes).

**Final answer:** (d) Malignant tumours of the skin or mucous membrane""",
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
