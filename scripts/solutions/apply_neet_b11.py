#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 11: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b11.py [--dry]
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
    "neet-pyq-2010-aipmt-prelims-028": r"""### Concept
**Environmental Issues → Greenhouse gases.** CO₂ and CH₄.

### Solution
1. The two gases making the **highest relative contribution** to greenhouse gases are **carbon dioxide (CO₂)** and **methane (CH₄)**.

**Final answer:** (c) CO₂ and CH₄""",

    "neet-pyq-2010-aipmt-prelims-029": r"""### Concept
**Environmental Issues → dB.** Decibel for noise (pollutant).

### Solution
1. **dB** (decibel) is a standard abbreviation for the quantitative expression of **noise** — unwanted sound, a **particular pollutant**.

**Final answer:** (d) a particular pollutant""",

    "neet-pyq-2010-aipmt-prelims-038": r"""### Concept
**Molecular Basis of Inheritance → Central dogma.** HIV (RNA → DNA reverse transcription).

### Solution
1. The central dogma is a one-way flow: DNA → mRNA → protein.
2. **HIV** (a retrovirus) does **not follow** the central dogma — it reverse-transcribes RNA → DNA.

**Final answer:** (b) HIV""",

    "neet-pyq-2010-aipmt-prelims-041": r"""### Concept
**Morphology of Flowering Plants → Androecium of China rose.** Monadelphous.

### Solution
1. *Hibiscus rosa-sinensis* (China rose, family Malvaceae) has numerous stamens united into a bundle — **monadelphous** androecium.

**Final answer:** (a) monadelphous""",

    "neet-pyq-2010-aipmt-prelims-042": r"""### Concept
**Morphology of Flowering Plants → Scutellum.** Modified cotyledon.

### Solution
1. The **scutellum** in a grain of wheat or maize is a **modified cotyledon** (comparable to the cotyledon in other monocotyledons), lying between the embryo and endosperm.

**Final answer:** (a) Cotyledon""",

    "neet-pyq-2010-aipmt-prelims-047": r"""### Concept
**Photosynthesis in Higher Plants → First CO₂ fixation product (PGA).** Alga (Calvin).

### Solution
1. **PGA** (3-phosphoglyceric acid) is the first stable product of CO₂ fixation — discovered by Calvin, Benson and Bassham in **algae** (*Chlorella*).

**Final answer:** (d) alga.""",

    "neet-pyq-2010-aipmt-prelims-060": r"""### Concept
**Sexual Reproduction in Flowering Plants → Pollen transfer.** Geitonogamy.

### Solution
1. Transfer of pollen from the anther to the stigma of **another flower of the same plant** is called **geitonogamy**.

**Final answer:** (b) geitonogamy""",

    "neet-pyq-2010-aipmt-prelims-064": r"""### Concept
**Animal Kingdom → Triploblastic animals.** Flatworms.

### Solution
1. **Triploblastic** (three germ layers) condition is seen in **flatworms** (Platyhelminthes). Ctenophores, sponges and corals are diploblastic.

**Final answer:** (a) Flatworms""",

    "neet-pyq-2010-aipmt-prelims-071": r"""### Concept
**Chemical Coordination and Integration → Low Ca²⁺.** Tetany.

### Solution
1. **Low Ca²⁺** in body fluid (due to underactive parathyroid) may cause **tetany** (muscle spasms/cramps).

**Final answer:** (a) tetany""",

    "neet-pyq-2010-aipmt-prelims-081": r"""### Concept
**Human Health and Diseases → Widal test.** Typhoid.

### Solution
1. The **Widal test** is used for the diagnosis of **typhoid** fever (caused by *Salmonella typhi*).

**Final answer:** (c) Typhoid""",

    "neet-pyq-2010-aipmt-prelims-082": r"""### Concept
**Human Health and Diseases → AIDS.** HIV enters helper T-lymphocytes.

### Solution
1. AIDS is caused by the **HIV retrovirus**, which **enters helper T-lymphocytes and reduces their numbers**.

**Final answer:** (a) The causative HIV retrovirus enters helper T-lymphocytes thus reducing their numbers""",

    "neet-pyq-2010-aipmt-prelims-088": r"""### Concept
**Human Reproduction → Morula.** Equal cytoplasm, more DNA.

### Solution
1. The **morula** is a solid ball within the zona pellucida; it has **almost equal quantity of cytoplasm** as an uncleaved zygote but **much more DNA** (cells have divided, DNA replicated).

**Final answer:** (a) It has almost equal quantity of cytoplasm as an uncleaved zygote but much more DNA""",

    "neet-pyq-2010-aipmt-prelims-094": r"""### Concept
**Reproductive Health → Amniocentesis.** Detecting genetic abnormality.

### Solution
1. **Amniocentesis** is used for the **detection of any genetic abnormality** (prenatal diagnosis of metabolic/genetic disorders).

**Final answer:** (b) Detecting any genetic abnormality""",

    "neet-pyq-2010-aipmt-prelims-104": r"""### Concept
**D and F Block Elements → Same size ions.** Zr⁴⁺ and Hf⁴⁺ (lanthanide contraction).

### Solution
1. Due to **lanthanide contraction**, the size of **Zr⁴⁺ and Hf⁴⁺** become nearly the same.

**Final answer:** (c) $\mathrm{Zr^{4+}, Hf^{4+}}$""",

    "neet-pyq-2010-aipmt-prelims-109": r"""### Concept
**P-Block Elements → Bond angle order.** $\mathrm{ClO_2^- < Cl_2O < ClO_2}$.

### Solution
1. The correct order of **increasing bond angles** is: **$\mathrm{ClO_2^- < Cl_2O < ClO_2}$**.

**Final answer:** (d) $\mathrm{ClO_2^- < Cl_2O < ClO_2}$""",

    "neet-pyq-2010-aipmt-prelims-119": r"""### Concept
**Biomolecules → Mutarotation.** Sucrose does not show it.

### Solution
1. Mutarotation requires a **free aldehyde or ketone group**.
2. **Sucrose** has no free anomeric carbon (both ends are involved in the glycosidic bond) — it **does not exhibit mutarotation**.

**Final answer:** (a) (+) Sucrose""",

    "neet-pyq-2010-aipmt-prelims-120": r"""### Concept
**Chemistry in Everyday Life → Tranquilizer.** Valium.

### Solution
1. **Valium** is employed as a **tranquilizer** drug.

**Final answer:** (b) Valium""",

    "neet-pyq-2010-aipmt-prelims-135": r"""### Concept
**Electrochemistry → Equivalent conductance of strong electrolyte.** Ionic mobility.

### Solution
1. An increase in equivalent conductance of a strong electrolyte with dilution is mainly due to **increase in ionic mobility of ions** (strong electrolytes are ~100% ionised even at normal dilution).

**Final answer:** (a) increase in ionic mobility of ions""",

    "neet-pyq-2010-aipmt-prelims-139": r"""### Concept
**Solid State → BCC lattice ion distance.** $r^+ + r^- = \sqrt3 a/2$.

### Solution
1. For a bcc lattice: $2(r^+ + r^-) = \sqrt3\,a \Rightarrow r^+ + r^- = \dfrac{\sqrt3 \times 387}{2} = \dfrac{1.732 \times 387}{2} \approx 335\ \mathrm{pm}$.
2. Distance between oppositely charged ions $= 335\ \mathrm{pm}$.

**Final answer:** (a) 335 pm""",

    "neet-pyq-2010-aipmt-prelims-156": r"""### Concept
**Magnetism and Matter → Electromagnets and soft iron.** Low retentivity, low coercive force.

### Solution
1. Electromagnets are made of **soft iron** because it has **low retentivity and low coercive force** (so it loses magnetism easily when current is switched off).

**Final answer:** (c) low retentivity and low coercive force""",

    "neet-pyq-2010-aipmt-prelims-159": r"""### Concept
**Center of Mass → Internal attraction, no external force.** CM speed = zero.

### Solution
1. If no external force acts on the system, the **centre of mass remains at rest** (initially at rest) — speed of centre of mass $= $ **zero**.

**Final answer:** (b) zero""",

    "neet-pyq-2010-aipmt-prelims-182": r"""### Concept
**Atoms and Nuclei → He⁺ first excited state energy.** $E_n = -13.6 Z^2/n^2$.

### Solution
1. For $\mathrm{He^+}$ ($Z=2$), first excited state ($n=2$): $E = -13.6 \times \dfrac{4}{4} = -13.6\ \mathrm{eV}$.

**Final answer:** (a) −13.6 eV""",

    "neet-pyq-2010-aipmt-prelims-189": r"""### Concept
**Semiconductor Electronics → Complete electronic circuit.** Integrated circuit.

### Solution
1. The device that can act as a **complete electronic circuit** is the **integrated circuit**.

**Final answer:** (b) integrated circuit""",

    "neet-pyq-2010-aipmt-prelims-190": r"""### Concept
**Semiconductor Electronics → Solid reflecting light, conductivity decreases with T.** Metallic bonding.

### Solution
1. **Metallic bonding** produces a solid that reflects light in the visible region, has **high melting point**, and whose **electrical conductivity decreases with temperature**.

**Final answer:** (a) metallic bonding""",

    "neet-pyq-2010-aipmt-prelims-191": r"""### Concept
**Semiconductor Electronics → False statement.** Majority carriers in n-type are electrons (not holes).

### Solution
1. In an **n-type** semiconductor, **electrons are majority carriers** and holes are minority — the statement "Majority carriers in an n-type semiconductor are holes" is **false**.

**Final answer:** (b) Majority carries in a n-type semiconductor are holes.""",

    "neet-pyq-2011-aipmt-mains-003": r"""### Concept
**Biodiversity and Conservation → Statements with blanks.** Hibernation, escape, expanding, hot spot.

### Solution
1. (A) Bears go into **hibernation** during winter to **escape** cold weather.
2. (B) A conical age pyramid with a broad base represents an **expanding** human population.
3. (C) A wasp pollinating a fig flower — mutualism; (D) An area with high species richness is a **hot spot**.

**Final answer:** (c) (1) - hibernation, (2) - escape, (3) - expanding, (5) - hot spot""",

    "neet-pyq-2011-aipmt-mains-004": r"""### Concept
**Biodiversity and Conservation → Biodiversity of a region.** Diversity in organisms living in the region.

### Solution
1. **Biodiversity** of a geographical region represents **the diversity in the organisms living in the region**.

**Final answer:** (a) The diversity in the organisms living in the region""",

    "neet-pyq-2011-aipmt-mains-005": r"""### Concept
**Biological Classification → *Microsporum*.** Same kingdom as *Rhizopus* (fungi).

### Solution
1. ***Microsporum*** (ringworm pathogen) is a fungus (Deuteromycetes); ***Rhizopus*** (a mould) is also a fungus (Zygomycetes) — same kingdom **Fungi**.

**Final answer:** (c) *Rhizopus*, a mould""",

    "neet-pyq-2011-aipmt-mains-011": r"""### Concept
**Cell the Unit of Life → Endomembrane system.** Peroxisome is NOT part.

### Solution
1. Vacuole, lysosome and Golgi complex are part of the endomembrane system; **peroxisome** is **not** considered part of it.

**Final answer:** (d) Peroxisome""",

    "neet-pyq-2011-aipmt-mains-013": r"""### Concept
**Ecosystem → More than one trophic level.** Sparrow.

### Solution
1. A **sparrow** may occupy **more than one trophic level** at the same time — it is **herbivorous** (eating seeds/fruits) as well as **carnivorous** (eating insects).

**Final answer:** (d) Sparrow""",

    "neet-pyq-2011-aipmt-mains-015": r"""### Concept
**Ecosystem → Breakdown of detritus by earthworm.** Fragmentation.

### Solution
1. The breakdown of detritus into smaller particles by an earthworm is the process of **fragmentation**.

**Final answer:** (a) Fragmentation""",

    "neet-pyq-2011-aipmt-mains-017": r"""### Concept
**Microbes in Human Welfare → Cyclosporin A.** Organ-transplant, *Trichoderma*.

### Solution
1. **Cyclosporin A** (an immunosuppressive drug used for **organ-transplant** patients) is obtained from the fungus ***Trichoderma***.

**Final answer:** (a) A → Organ-transplant, B → Trichoderma""",

    "neet-pyq-2011-aipmt-mains-018": r"""### Concept
**Microbes in Human Welfare → Organic farming.** (B) and (C) only.

### Solution
1. Organic farming uses only naturally produced inputs (compost) (B) and does **not** use pesticides and urea (C).
2. It does **not** utilize genetically modified crops like Bt cotton (A), and the vitamin/mineral richness (D) is not a defining correct statement.
3. Correct: **(B) and (C) only**.

**Final answer:** (a) (B) and (C) only""",

    "neet-pyq-2011-aipmt-mains-020": r"""### Concept
**Mineral Nutrition → Not essential mineral.** Cadmium.

### Solution
1. **Cadmium** is **not an essential mineral element** for plants; phosphorus (macronutrient) and iron, manganese (micronutrients) are essential.

**Final answer:** (c) Cadmium""",

    "neet-pyq-2011-aipmt-mains-022": r"""### Concept
**Morphology of Flowering Plants → Wrongly matched.** Water hyacinth — runner.

### Solution
1. **Water hyacinth** is a **free-floating** perennial plant, **not** a runner — the pair **Water hyacinth – runner** is wrongly matched.

**Final answer:** (b) Water hyacinth - runner""",

    "neet-pyq-2011-aipmt-mains-025": r"""### Concept
**Morphology of Flowering Plants → Whorled, simple, reticulate venation.** *Alstonia*.

### Solution
1. **Whorled** phyllotaxy with simple leaves and reticulate venation is present in ***Alstonia*** (five leaves in a whorl).

**Final answer:** (d) *Alstonia*.""",

    "neet-pyq-2011-aipmt-mains-028": r"""### Concept
**Photosynthesis in Higher Plants → Kranz anatomy.** Thick walls, no intercellular spaces, many chloroplasts.

### Solution
1. In **Kranz anatomy**, the **bundle sheath cells** have **thick walls, no intercellular spaces, and a large number of chloroplasts**.

**Final answer:** (b) thick walls, no intercellular spaces and large number of chloroplasts""",

    "neet-pyq-2011-aipmt-mains-029": r"""### Concept
**Plant Kingdom → Female thallus of *Marchantia*.** Archegoniophore, female thallus, gemmacup, rhizoids.

### Solution
1. The figure is of the **female thallus of *Marchantia***: **A → Archegoniophore, B → Female thallus, C → Gemmacup, D → Rhizoids**.

**Final answer:** (a) (A) Archegoniophore, (B) Female thallus, (C) Gemmacup, (D) Rhizoids""",

    "neet-pyq-2011-aipmt-mains-031": r"""### Concept
**Plant Kingdom → *Selaginella* and *Salvinia* (seed habit).** Embryo retained on parent sporophyte.

### Solution
1. *Selaginella* and *Salvinia* represent a significant step toward the seed habit because the **embryo develops in the female gametophyte which is retained on the parent sporophyte**.

**Final answer:** (d) embryo develops in female gametophyte which is retained on parent sporophyte.""",

    "neet-pyq-2011-aipmt-mains-032": r"""### Concept
**Principles of Inheritance and Variation → Test cross.** F₁ hybrid × double recessive.

### Solution
1. A **test cross** involves crossing the **F₁ hybrid with a double recessive genotype** to determine the genotype of the dominant-phenotype organism.

**Final answer:** (a) the F₁ hybrid with a double recessive genotype""",

    "neet-pyq-2011-aipmt-mains-033": r"""### Concept
**Principles of Inheritance and Variation → Female zygote.** Two X chromosomes.

### Solution
1. A normal human female child has a zygotic cell with **two X chromosomes** (XX).

**Final answer:** (d) two X chromosomes""",

    "neet-pyq-2011-aipmt-mains-034": r"""### Concept
**Respiration in Plants → Proton accumulation in mitochondria.** Intermembrane space.

### Solution
1. In respiration, **protons accumulate in the intermembrane space** of the mitochondria when electrons move through the electron transport chain.

**Final answer:** (c) intermembrane space""",

    "neet-pyq-2011-aipmt-mains-035": r"""### Concept
**Sexual Reproduction in Flowering Plants → Functional megaspore.** Embryo sac.

### Solution
1. In angiosperms, the **functional megaspore** develops into the **embryo sac** (megagametogenesis).

**Final answer:** (a) embryo sac""",

    "neet-pyq-2011-aipmt-mains-037": r"""### Concept
**The Living World → Exclusive characteristic of living things.** Perception and memory.

### Solution
1. **Perception of events happening in the environment and their memory** is an **exclusive characteristic** of living things (all living things respond to stimuli).

**Final answer:** (c) Perception of events happening in the environment and their memory.""",

    "neet-pyq-2011-aipmt-mains-039": r"""### Concept
**Animal Kingdom → Figures (A–D) common characteristic.** (C) and (D) have a true coelom.

### Solution
1. From Annelida to Chordata all organisms are **eucoelomate**. **C (Mollusca — Octopus) and D (Arthropoda — Scorpion)** have a **true coelom**.

**Final answer:** (c) (C) and (D) have a true coelom""",

    "neet-pyq-2011-aipmt-mains-040": r"""### Concept
**Animal Kingdom → Notochord (totally wrong statement).** Notochord present in human embryo.

### Solution
1. The notochord is present in the **embryonic stage** of humans and is later replaced by a bony vertebral column.
2. Hence "It is absent throughout life in humans from the very beginning" is **totally wrong**.

**Final answer:** (c) It is absent throughout life in humans form the very beginning.""",

    "neet-pyq-2011-aipmt-mains-041": r"""### Concept
**Animal Kingdom → *Rana tigrina* statements.** A-T, B-F, C-F, D-T.

### Solution
1. (A) On dry land, frog would die due to lack of O₂ if mouth kept closed — **T** (cutaneous respiration).
2. (B) It has a **three-chambered** heart — **F**.
3. (C) Frog is ureotelic on land, not uricotelic — **F**.
4. (D) Its life-history is carried out in pond water — **T**.
5. A-T, B-F, C-F, D-T.

**Final answer:** (a) A-T, B-F, C-F, D-T""",

    "neet-pyq-2011-aipmt-mains-048": r"""### Concept
**Digestion and Absorption → Human dental formula.** $\dfrac{2}{2},\dfrac{1}{1},\dfrac{2}{2},\dfrac{3}{3}$.

### Solution
1. The normal adult human dental formula is: **Incisor $\dfrac{2}{2}$, Canine $\dfrac{1}{1}$, Premolar $\dfrac{2}{2}$, Molar $\dfrac{3}{3}$**.

**Final answer:** (c) $\dfrac{2}{2},\dfrac{1}{1},\dfrac{2}{2},\dfrac{3}{3}$""",

    "neet-pyq-2011-aipmt-mains-049": r"""### Concept
**Human Health and Diseases → Disease–organism–mode matching.** Pneumonia, *Streptococcus pneumoniae*, droplet.

### Solution
1. **Pneumonia** — caused by ***Streptococcus pneumoniae*** — mode of infection **droplet infection** — correctly matched.

**Final answer:** (a) Disease → Pneumonia, Causative Organisms → Streptococcus pneumoniae, Mode of Infection → Droplet infection""",

    "neet-pyq-2011-aipmt-mains-050": r"""### Concept
**Human Health and Diseases → Common cold and antibiotics.** Caused by a virus.

### Solution
1. **Common cold** is due to **rhinovirus** (a virus); antibiotics do not kill viruses, so it is **not cured by antibiotics**.

**Final answer:** (d) caused by a virus""",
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
