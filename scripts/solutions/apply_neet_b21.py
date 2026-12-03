#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 21: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b21.py [--dry]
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
    "neet-pyq-2016-07-24-neet-ug-phase-ii-084": r"""### Concept
**Reproduction in Organisms → Matching.** (A)-(iii), (B)-(i), (C)-(iv), (D)-(ii).

### Solution
1. **Pistils fused together** → **Syncarpous (iii)**; **Formation of gametes** → **Gametogenesis (i)**; **Hyphae of higher Ascomycetes** → **Dikaryotic (iv)**; **Unisexual female flower** → **Pistillate (ii)**.
2. Matching: **(A) - (iii); (B) - (i); (C) - (iv); (D) - (ii)**.

**Final answer:** (d) (A) - (iii); (B) - (i); (C) - (iv); (D) - (ii)""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-086": r"""### Concept
**Reproductive Health → Hormone releasing IUD.** LNG-20.

### Solution
1. **LNG-20** is the **hormone releasing IUD**; Multiload 375 and Cu7 are copper-releasing IUDs and Lippes loop is a non-medicated IUD.

**Final answer:** (b) LNG-20""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-087": r"""### Concept
**Reproductive Health → IVF embryo transfer.** Uterus.

### Solution
1. An embryo with more than 16 blastomeres formed by **in vitro fertilisation** is transferred into the **uterus** (intra-uterine transfer).

**Final answer:** (c) uterus""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-089": r"""### Concept
**Structural Organisation in Animals → Male cockroach sperm storage.** Seminal vesicles.

### Solution
1. In male cockroaches, sperms are stored in the **seminal vesicles** (small sacs on the ventral surface of the anterior part of the ejaculatory duct).

**Final answer:** (b) Seminal vesicles""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-094": r"""### Concept
**Chemical Bonding → Intramolecular H-bond.** Cellulose.

### Solution
1. $\mathrm{H_2O_2}$, HCN and concentrated acetic acid form **intermolecular** hydrogen bonding, while **cellulose** has an **intramolecular hydrogen bond**.

**Final answer:** (c) Cellulose""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-102": r"""### Concept
**S-Block Elements → Beryllium (incorrect).** Salts readily hydrolyse.

### Solution
1. **Beryllium salts are readily hydrolysed** — the statement "its salts rarely hydrolyze" is **incorrect**.

**Final answer:** (c) Its salts rarely hydrolyze.""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-112": r"""### Concept
**Hydrocarbons → Most reactive with gaseous Br₂.** C₃H₆ (propene).

### Solution
1. **Propene ($\mathrm{C_3H_6}$)** is most reactive towards gaseous $\mathrm{Br_2}$ (electrophilic addition) — more than ethene, ethyne and butane.

**Final answer:** (a) $\mathrm{C_3H_6}$""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-113": r"""### Concept
**Hydrocarbons → All atoms coplanar.** Biphenyl (option a).

### Solution
1. **Biphenyl** (option (a)) is **coplanar** as all carbon atoms are **sp² hybridised**.

**Final answer:** (a) [biphenyl]""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-115": r"""### Concept
**Organic Compounds Containing Nitrogen → Nitro-compound + nitrous acid.** Tertiary nitroalkane (c).

### Solution
1. **Tertiary nitroalkanes** (option (c)) do **not** react with nitrous acid — they lack an **α-hydrogen** atom.

**Final answer:** (c) [tertiary nitroalkane]""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-122": r"""### Concept
**Electrochemistry → Molar conductivity of AgNO₃.** 11.52 S cm²/mol.

### Solution
1. $\Lambda_m = \dfrac{\kappa \times 1000}{M} = \dfrac{5.76 \times 10^{-3} \times 1000}{0.5} = \dfrac{5.76}{0.5} = 11.52\ \mathrm{S\,cm^2/mol}$.

**Final answer:** (b) 11.52 S cm²/mol""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-124": r"""### Concept
**Ionic Equilibrium → Lewis base among fluoro-compounds.** PF₃.

### Solution
1. **PF₃** is a **Lewis base** — the P atom has a **lone pair** of electrons (others lack a lone pair or have no donor ability).

**Final answer:** (b) $\mathrm{PF_3}$""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-127": r"""### Concept
**Redox Reactions → H₂SO₄ oxidising behaviour.** CaF₂ + H₂SO₄ (no redox).

### Solution
1. $\mathrm{CaF_2 + H_2SO_4 \to CaSO_4 + 2HF}$ — the **oxidation state of every atom remains the same**, so it **does not show oxidising behaviour**.

**Final answer:** (d) $\mathrm{CaF_2 + H_2SO_4 \to CaSO_4 + 2HF}$""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-128": r"""### Concept
**Solid State → Fluorite (CaF₂) coordination.** 8 and 4.

### Solution
1. In the **fluorite (CaF₂)** structure: **C.N. of Ca²⁺ = 8** and **C.N. of F⁻ = 4**.

**Final answer:** (c) 8 and 4""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-132": r"""### Concept
**Structure of Atom → d-orbitals with density along axes.** $d_{z^2}$, $d_{x^2-y^2}$.

### Solution
1. **$d_{x^2-y^2}$** and **$d_{z^2}$** orbitals have electron density **along the axes**.

**Final answer:** (c) $d_{z^2}, d_{x^2-y^2}$""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-133": r"""### Concept
**Structure of Atom → Electrons in n=3, l=1 orbital.** 2.

### Solution
1. For $n = 3, l = 1$, the subshell is **3p**; a **particular 3p orbital** can accommodate only **2 electrons**.

**Final answer:** (a) 2""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-143": r"""### Concept
**Electrostatics → Dipole torque.** q = 2 mC.

### Solution
1. $\tau = pE\sin\theta = q\,l\,E\sin\theta \Rightarrow q = \dfrac{\tau}{l E \sin\theta} = \dfrac{4}{2 \times 10^{-2} \times 2 \times 10^5 \times \sin 30^\circ} = \dfrac{4}{2 \times 10^3 \times 0.5} = 2 \times 10^{-3} = 2\ \mathrm{mC}$.

**Final answer:** (b) 2 mC""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-147": r"""### Concept
**Center of Mass and Collision → Elastic 1-D collision.** Velocities interchanged.

### Solution
1. For equal masses in an **elastic** one-dimensional collision, velocities are **interchanged** after collision — **B gets 0.5 m/s and A gets −0.3 m/s**.

**Final answer:** (b) 0.5 m s⁻¹ and −0.3 m s⁻¹""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-151": r"""### Concept
**Gravitation → Total energy of satellite.** $-mg_0R^2 / 2(R+h)$.

### Solution
1. Total energy $E = -\dfrac{GMm}{2r}$ with $r = R + h$ and $GM = g_0R^2$ — so $E = -\dfrac{m g_0 R^2}{2(R+h)}$.

**Final answer:** (b) $-\dfrac{m g_0 R^2}{2(R+h)}$""",

    "neet-pyq-2016-07-24-neet-ug-phase-ii-174": r"""### Concept
**Semiconductor Electronics → NOR gate circuit.** Y = 1, 0.

### Solution
1. By De Morgan's law, $Y = [(A\cdot B)\cdot C]' = A' + B' + C'$.
2. When A, B, C = 0, $Y = 1$; when A, B, C = 1, $Y = 0$ — output is **1, 0**.

**Final answer:** (c) 1, 0""",

    "neet-pyq-2017-05-07-neet-ug-main-001": r"""### Concept
**Anatomy of Flowering Plants → Heartwood (wrong statement).** Does not conduct efficiently.

### Solution
1. **Heartwood** is **inactive** (dead elements, highly lignified, durable, organic deposits) — it **does not conduct water and minerals efficiently** — the wrong statement.

**Final answer:** (c) It conducts water and minerals efficiently""",

    "neet-pyq-2017-05-07-neet-ug-main-003": r"""### Concept
**Anatomy of Flowering Plants → Root hair origin.** Maturation zone.

### Solution
1. **Root hairs** develop from the **maturation zone** (zone of maturation, the differentiated zone).

**Final answer:** (c) Maturation""",

    "neet-pyq-2017-05-07-neet-ug-main-005": r"""### Concept
**Biodiversity and Conservation → Alexander von Humboldt.** Species-area relationships.

### Solution
1. **Alexander von Humboldt** described for the first time the **species-area relationships** (species richness increases with area).

**Final answer:** (c) Species area relationships""",

    "neet-pyq-2017-05-07-neet-ug-main-007": r"""### Concept
**Biodiversity and Conservation → Ex-situ conservation.** Wildlife Safari Parks.

### Solution
1. **Ex-situ conservation** (off-site) is related to **Wildlife Safari Parks** (zoological parks, botanical gardens).

**Final answer:** (d) Wildlife Safari Parks""",

    "neet-pyq-2017-05-07-neet-ug-main-008": r"""### Concept
**Biological Classification → DNA replication in bacteria.** Prior to fission.

### Solution
1. In bacteria, **DNA replication occurs in the cytoplasm prior to fission** (prokaryotes lack a nucleus/S phase).

**Final answer:** (b) prior to fission""",

    "neet-pyq-2017-05-07-neet-ug-main-009": r"""### Concept
**Biological Classification → Viroids vs viruses.** RNA without protein coat.

### Solution
1. **Viroids** are free **RNA molecules without a protein coat** (infectious agents smaller than viruses).

**Final answer:** (c) RNA molecules without protein coat""",

    "neet-pyq-2017-05-07-neet-ug-main-010": r"""### Concept
**Biological Classification → Extreme saline conditions.** Archaebacteria.

### Solution
1. **Halophiles**, a type of **archaebacteria**, occur in **extreme saline conditions** (salt pans, salt beds).

**Final answer:** (d) Archaebacteria""",

    "neet-pyq-2017-05-07-neet-ug-main-011": r"""### Concept
**Biological Classification → Smallest living cells, no cell wall.** Mycoplasma.

### Solution
1. **Mycoplasma** are the **smallest living cells**, lacking a **definite cell wall**, pathogenic to plants and animals, and can survive without oxygen.

**Final answer:** (b) Mycoplasma""",

    "neet-pyq-2017-05-07-neet-ug-main-017": r"""### Concept
**Biotechnology Principles → DNA fragments charge.** Negatively charged.

### Solution
1. **DNA fragments are negatively charged** because of the presence of the **phosphate group**.

**Final answer:** (d) Negatively charged""",

    "neet-pyq-2017-05-07-neet-ug-main-018": r"""### Concept
**Biotechnology Principles → Gel electrophoresis criterion.** Smaller fragment moves farther.

### Solution
1. In agarose gel electrophoresis, **the smaller the fragment size, the farther it moves** (sieving effect).

**Final answer:** (c) The smaller the fragment size, the farther it moves""",

    "neet-pyq-2017-05-07-neet-ug-main-019": r"""### Concept
**Biotechnology Principles → DNA staining.** Ethidium bromide.

### Solution
1. DNA fragments separated on agarose gel are visualised after staining with **ethidium bromide** (orange bands under UV).

**Final answer:** (c) Ethidium bromide""",

    "neet-pyq-2017-05-07-neet-ug-main-022": r"""### Concept
**Cell the Unit of Life → Energy from carbohydrates.** Mitochondrion.

### Solution
1. **Mitochondrion** is the cell organelle responsible for extracting energy from carbohydrates to form ATP.

**Final answer:** (b) Mitochondrion""",

    "neet-pyq-2017-05-07-neet-ug-main-023": r"""### Concept
**Ecosystem → Maximum biomass.** Forest ecosystem.

### Solution
1. **Forest ecosystem** has the **maximum biomass** (e.g. tropical rain forest).

**Final answer:** (d) Forest ecosystem""",

    "neet-pyq-2017-05-07-neet-ug-main-025": r"""### Concept
**Microbes in Human Welfare → Product match.** Saccharomyces cerevisiae : Ethanol.

### Solution
1. ***Saccharomyces cerevisiae*** (brewer's yeast) causes fermentation of carbohydrates and produces **ethanol** — correctly matched.

**Final answer:** (d) Sacchromyces cerevisiae : Ethanol""",

    "neet-pyq-2017-05-07-neet-ug-main-026": r"""### Concept
**Microbes in Human Welfare → Suspended solids removal.** Primary treatment.

### Solution
1. **Primary treatment** (a physical process of filtration and sedimentation) removes **suspended solids** in sewage treatment.

**Final answer:** (c) Primary treatment""",

    "neet-pyq-2017-05-07-neet-ug-main-027": r"""### Concept
**Microbes in Human Welfare → Mismatch.** Rhodospirillum – nitrogen fixer (not mycorrhiza).

### Solution
1. **Rhodospirillum** is a **facultative anaerobe and free-living nitrogen fixer** — not mycorrhiza — the mismatch.

**Final answer:** (a) Rhodospirillum - Mycorrhiza""",

    "neet-pyq-2017-05-07-neet-ug-main-030": r"""### Concept
**Molecular Basis of Inheritance → Base deletion at 901.** 33 codons altered.

### Solution
1. Deletion at position 901 shifts the reading frame; the remaining **98 bases** after it specify **33 codons** — so **33 codons** will be altered.

**Final answer:** (d) 33""",

    "neet-pyq-2017-05-07-neet-ug-main-032": r"""### Concept
**Molecular Basis of Inheritance → Final proof of DNA as genetic material.** Hershey and Chase.

### Solution
1. The **final proof** for DNA as the genetic material came from the experiments of **Hershey and Chase** (using bacteriophage).

**Final answer:** (d) Hershey and chase""",

    "neet-pyq-2017-05-07-neet-ug-main-033": r"""### Concept
**Molecular Basis of Inheritance → Most abundant RNA in animal cell.** rRNA.

### Solution
1. **Ribosomal RNA (rRNA)** is the **most abundant** RNA in an animal cell — it constitutes about **80% of total RNA**.

**Final answer:** (c) r-RNA""",

    "neet-pyq-2017-05-07-neet-ug-main-034": r"""### Concept
**Morphology of Flowering Plants → Coconut fruit type.** Drupe.

### Solution
1. **Coconut fruit is a drupe** — a fleshy fruit with thin skin and a central stone containing the seed.

**Final answer:** (d) drupe.""",

    "neet-pyq-2017-05-07-neet-ug-main-035": r"""### Concept
**Morphology of Flowering Plants → *Bougainvillea* thorns.** Modified stem.

### Solution
1. In *Bougainvillea*, thorns are hard, pointed structures for protection — they are modifications of the **stem**.

**Final answer:** (b) stem""",

    "neet-pyq-2017-05-07-neet-ug-main-036": r"""### Concept
**Morphology of Flowering Plants → Edible part of coconut.** Endosperm.

### Solution
1. The morphological nature of the **edible part of coconut** is the **endosperm** (coconut has double endosperm: liquid and cellular).

**Final answer:** (b) endosperm""",

    "neet-pyq-2017-05-07-neet-ug-main-037": r"""### Concept
**Organisms and Populations → Pneumatophores and vivipary.** Halophytes.

### Solution
1. Plants producing **pneumatophores** and showing **vivipary** belong to **halophytes** (growing in saline soils).

**Final answer:** (a) Halophytes""",

    "neet-pyq-2017-05-07-neet-ug-main-038": r"""### Concept
**Organisms and Populations → Mycorrhizae.** Mutualism.

### Solution
1. **Mycorrhizae** (symbiotic association between fungi and roots of higher plants) are an example of **mutualism**.

**Final answer:** (c) Mutualism""",

    "neet-pyq-2017-05-07-neet-ug-main-039": r"""### Concept
**Organisms and Populations → Logistic growth asymptote.** K = N.

### Solution
1. The **asymptote** in a logistic growth curve is obtained when the population density **N reaches the carrying capacity K** (K = N).

**Final answer:** (d) K = N""",

    "neet-pyq-2017-05-07-neet-ug-main-041": r"""### Concept
**Photosynthesis in Higher Plants → Not correct statement.** C₄ responds to higher temperature.

### Solution
1. **C₄ plants** respond to higher temperature with enhanced photosynthesis, while **C₃ plants** have a much lower temperature optimum — the given statement (reversed) is **not correct**.

**Final answer:** (b) C₃ plants respond to higher temperature with enhanced photosynthesis while C₄ plants have much lower temperature optimum.""",

    "neet-pyq-2017-05-07-neet-ug-main-042": r"""### Concept
**Photosynthesis in Higher Plants → PEP as CO₂ acceptor.** C₄ plants.

### Solution
1. **Phosphoenol pyruvate (PEP)** is the primary **CO₂ acceptor** in **C₄ plants** (in the mesophyll cell cytoplasm).

**Final answer:** (a) C₄ plants""",

    "neet-pyq-2017-05-07-neet-ug-main-043": r"""### Concept
**Plant Growth and Development → Prevent fruit/leaf drop.** Auxins.

### Solution
1. Fruit and leaf drop at early stages can be prevented by the application of **auxins** (e.g. 2,4-D).

**Final answer:** (b) auxins""",

    "neet-pyq-2017-05-07-neet-ug-main-044": r"""### Concept
**Plant Kingdom → Mismatch.** *Pinus* is monoecious.

### Solution
1. ***Pinus* is monoecious** (both male and female cones on the same plant), not dioecious — the mismatch.

**Final answer:** (d) *Pinus* - Dioecious""",

    "neet-pyq-2017-05-07-neet-ug-main-045": r"""### Concept
**Plant Kingdom → *Ectocarpus* and *Fucus* life cycles.** Haplodiplontic, diplontic.

### Solution
1. ***Ectocarpus*** possesses a **haplodiplontic** life cycle, whereas ***Fucus*** possesses a **diplontic** life cycle.

**Final answer:** (b) haplodiplontic, diplontic""",

    "neet-pyq-2017-05-07-neet-ug-main-046": r"""### Concept
**Plant Kingdom → Zygotic meiosis.** *Chlamydomonas*.

### Solution
1. **Zygotic meiosis** (zygote divides by meiosis, haplontic life cycle) is characteristic of ***Chlamydomonas***.

**Final answer:** (c) *Chlamydomonas*""",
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
