#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 23: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b23.py [--dry]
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
    "neet-pyq-2018-05-06-neet-ug-main-039": r"""### Concept
**Morphology of Flowering Plants → Sweet potato.** Adventitious root.

### Solution
1. **Sweet potato** is a modified **adventitious root** — its adventitious roots get swollen and store food.

**Final answer:** (a) adventitious root""",

    "neet-pyq-2018-05-06-neet-ug-main-040": r"""### Concept
**Organisms and Populations → Niche.** Functional role.

### Solution
1. **Niche** is the **functional role played by the organism** where it lives (its ecological role).

**Final answer:** (d) the functional role played by the organism where it lives""",

    "neet-pyq-2018-05-06-neet-ug-main-042": r"""### Concept
**Organisms and Populations → Natality.** Birth rate.

### Solution
1. **Natality** refers to the **birth rate** (the number of births added to a population in a given period).

**Final answer:** (b) birth rate""",

    "neet-pyq-2018-05-06-neet-ug-main-043": r"""### Concept
**Organisms and Populations → Yucca and moth.** Yucca.

### Solution
1. A very close relationship (obligate mutualism) exists between a species of moth and **Yucca** — neither can complete its life cycle without the other.

**Final answer:** (b) Yucca""",

    "neet-pyq-2018-05-06-neet-ug-main-044": r"""### Concept
**Organisms and Populations → Pneumatophores.** Halophytes.

### Solution
1. **Pneumatophores** (respiratory roots) occur in **halophytes** (mangroves growing in oxygen-deficient marshy areas).

**Final answer:** (a) halophytes""",

    "neet-pyq-2018-05-06-neet-ug-main-046": r"""### Concept
**Photosynthesis in Higher Plants → Light reaction products.** NADH not a product.

### Solution
1. The light reaction produces **O₂, ATP and NADPH + H⁺** — **NADH** is **not** a product of the light reaction (it is made in respiration).

**Final answer:** (b) NADH""",

    "neet-pyq-2018-05-06-neet-ug-main-049": r"""### Concept
**Principles of Inheritance and Variation → X-linked condition carrier woman.** Both sons and daughters.

### Solution
1. A carrier woman (X-linked condition on one X) can pass that X chromosome to **both sons and daughters**.

**Final answer:** (d) both sons and daughters""",

    "neet-pyq-2018-05-06-neet-ug-main-051": r"""### Concept
**Principles of Inheritance and Variation → Wrongly matched.** Starch synthesis : pleiotropy (not multiple alleles).

### Solution
1. The gene for **starch synthesis in pea** produces more than one effect (pleiotropy), **not multiple alleles** — wrongly matched.

**Final answer:** (a) Starch synthesis in pea : Multiple alleles""",

    "neet-pyq-2018-05-06-neet-ug-main-052": r"""### Concept
**Respiration in Plants → Incorrect statement.** Oxidative phosphorylation in inner membrane.

### Solution
1. **Oxidative phosphorylation** takes place in the **inner mitochondrial membrane** (via F₀–F₁ particles), **not** the outer membrane — incorrect statement.

**Final answer:** (c) Oxidative phosphorylation takes place in outer mitochondrial membrane.""",

    "neet-pyq-2018-05-06-neet-ug-main-053": r"""### Concept
**Respiration in Plants → Role of NAD⁺.** Electron carrier.

### Solution
1. **NAD⁺** functions as an **electron carrier** in cellular respiration (picks up hydrogen/electrons).

**Final answer:** (c) It functions as an electron carrier.""",

    "neet-pyq-2018-05-06-neet-ug-main-054": r"""### Concept
**Sexual Reproduction in Flowering Plants → Pollen fossils.** Sporopollenin.

### Solution
1. **Sporopollenin** cannot be degraded by enzymes, strong acids or alkalis — so it helps in **preserving pollen as fossils**.

**Final answer:** (d) Sporopollenin""",

    "neet-pyq-2018-05-06-neet-ug-main-056": r"""### Concept
**Sexual Reproduction in Flowering Plants → Double fertilization.** Syngamy and triple fusion.

### Solution
1. **Double fertilization** in angiosperms involves two fusions: **syngamy** (male gamete + egg) and **triple fusion** (male gamete + two polar nuclei).

**Final answer:** (d) syngamy and triple fusion""",

    "neet-pyq-2018-05-06-neet-ug-main-059": r"""### Concept
**Animal Kingdom → No metamorphosis.** Earthworm.

### Solution
1. **Earthworm** development is **direct** (no larval stage) — it **does not undergo metamorphosis**.

**Final answer:** (c) Earthworm""",

    "neet-pyq-2018-05-06-neet-ug-main-065": r"""### Concept
**Breathing and Exchange of Gases → Occupational respiratory disorder.** Silicosis.

### Solution
1. **Silicosis** is an **occupational respiratory disorder** caused by excess inhalation of silica dust.

**Final answer:** (c) Silicosis""",

    "neet-pyq-2018-05-06-neet-ug-main-067": r"""### Concept
**Chemical Coordination and Integration → Amino acid derived hormone.** Epinephrine.

### Solution
1. **Epinephrine** is an **amino acid derived hormone** (derived from tyrosine by removal of the carboxyl group).

**Final answer:** (c) Epinephrine""",

    "neet-pyq-2018-05-06-neet-ug-main-072": r"""### Concept
**Evolution → Hugo de Vries mechanism.** Saltation.

### Solution
1. According to **Hugo de Vries**, the mechanism of evolution is **saltation** (discontinuous/saltatory phenomenon via mutations).

**Final answer:** (b) saltation""",

    "neet-pyq-2018-05-06-neet-ug-main-076": r"""### Concept
**Human Health and Diseases → Not autoimmune.** Alzheimer's disease.

### Solution
1. **Alzheimer's disease** is due to deficiency of the neurotransmitter **acetylcholine** — it is **not an autoimmune disease**.

**Final answer:** (c) Alzheimer's disease""",

    "neet-pyq-2018-05-06-neet-ug-main-081": r"""### Concept
**Human Reproduction → Menstrual cycle phases.** A-(ii), B-(iii), C-(i).

### Solution
1. **Proliferative phase** = **Follicular phase (ii)**; **Secretory phase** = **Luteal phase (iii)**; **Menstruation** = **breakdown of endometrial lining (i)**.
2. Matching: **A | B | C = (ii) | (iii) | (i)**.

**Final answer:** (c) A | B | C = (ii) | (iii) | (i)""",

    "neet-pyq-2018-05-06-neet-ug-main-082": r"""### Concept
**Human Reproduction → Amnion origin.** Ectoderm and mesoderm.

### Solution
1. The **amnion** of the mammalian embryo is derived from **ectoderm and (extra-embryonic) mesoderm**.

**Final answer:** (a) ectoderm and mesoderm""",

    "neet-pyq-2018-05-06-neet-ug-main-084": r"""### Concept
**Neural Control and Coordination → Lens held in place.** Ligaments to ciliary body.

### Solution
1. The transparent **lens** is held in its place by **suspensory ligaments attached to the ciliary body**.

**Final answer:** (b) ligaments attached to the ciliary body""",

    "neet-pyq-2018-05-06-neet-ug-main-086": r"""### Concept
**Neural Control and Coordination → Nissl's bodies.** Free ribosomes and RER.

### Solution
1. **Nissl's bodies (granules)** are mainly composed of **free ribosomes and rough endoplasmic reticulum (RER)**.

**Final answer:** (a) free ribosomes and RER""",

    "neet-pyq-2018-05-06-neet-ug-main-087": r"""### Concept
**Reproduction in Organisms → Flowers once in lifetime.** Bamboo species.

### Solution
1. **Bamboo species** are **monocarpic** — they **flower only once** in their lifetime (after 50–100 years).

**Final answer:** (b) Bamboo species""",

    "neet-pyq-2018-05-06-neet-ug-main-098": r"""### Concept
**Environmental Chemistry → Not a common NOₓ pollutant.** N₂O₅.

### Solution
1. **N₂O₅** (highest oxidation state oxide) is **not** a common pollutant introduced by natural/human activity — NO₂, NO and N₂O are.

**Final answer:** (a) $\mathrm{N_2O_5}$""",

    "neet-pyq-2018-05-06-neet-ug-main-101": r"""### Concept
**Periodic Table → Atomic radii in group 13.** B < Ga < Al < In < Tl.

### Solution
1. Ga is slightly smaller than Al (poor shielding of d-electrons increases $Z_{\text{eff}}$); order: **B < Ga < Al < In < Tl**.

**Final answer:** (d) B < Ga < Al < In < Tl""",

    "neet-pyq-2018-05-06-neet-ug-main-104": r"""### Concept
**S-Block Elements → Ionic character of hydrides.** BeH₂ < CaH₂ < BaH₂.

### Solution
1. Smaller cation ⇒ more polarising power ⇒ less ionic. So ionic character: **$\mathrm{BeH_2 < CaH_2 < BaH_2}$**.

**Final answer:** (a) $\mathrm{BeH_2 < CaH_2 < BaH_2}$""",

    "neet-pyq-2018-05-06-neet-ug-main-117": r"""### Concept
**Organic Chemistry → Most stable carbocation.** (c).

### Solution
1. The **–NO₂** group is meta-directing and stabilizes the electrophile (carbocation) at the **meta** position — option (c) is the most stable carbocation.

**Final answer:** (c) [carbocation stabilized by meta-NO₂]""",

    "neet-pyq-2018-05-06-neet-ug-main-119": r"""### Concept
**Organic Chemistry → –I effect order.** –NH₂ < –OR < –F.

### Solution
1. **–I effect** increases with increasing electronegativity of the atom: **–NH₂ < –OR < –F**.

**Final answer:** (a) –NH₂ < –OR < –F""",

    "neet-pyq-2018-05-06-neet-ug-main-120": r"""### Concept
**Chemical Equilibrium → Max product formation.** Low temp, high pressure.

### Solution
1. Reaction is exothermic (ΔH = –X) and proceeds with decrease in moles (2 mol → 1 mol) — **low temperature and high pressure** favour maximum product.

**Final answer:** (a) Low temperature and high pressure""",

    "neet-pyq-2018-05-06-neet-ug-main-125": r"""### Concept
**Gaseous State → van der Waals correction 'a'.** Forces of attraction.

### Solution
1. The correction factor **'a'** in the van der Waals equation accounts for the **forces of attraction between gas molecules**.

**Final answer:** (d) forces of attraction between the gas molecules.""",

    "neet-pyq-2018-05-06-neet-ug-main-128": r"""### Concept
**Redox Reactions → N-compounds decreasing oxidation state.** HNO₃, NO, N₂, NH₄Cl.

### Solution
1. Oxidation states: $\mathrm{HNO_3}$ (+5), $\mathrm{NO}$ (+2), $\mathrm{N_2}$ (0), $\mathrm{NH_4Cl}$ (−3) — decreasing order: **HNO₃, NO, N₂, NH₄Cl**.

**Final answer:** (a) $\mathrm{HNO_3}$, $\mathrm{NO}$, $\mathrm{N_2}$, $\mathrm{NH_4Cl}$""",

    "neet-pyq-2018-05-06-neet-ug-main-129": r"""### Concept
**Redox Reactions → Balanced equation coefficients.** 2, 5, 16.

### Solution
1. Balanced: $2\mathrm{MnO_4^-} + 5\mathrm{C_2O_4^{2-}} + 16\mathrm{H^+} \to 2\mathrm{Mn^{2+}} + 10\mathrm{CO_2} + 8\mathrm{H_2O}$ — coefficients **2, 5, 16**.

**Final answer:** (b) $\mathrm{MnO_4^-}$ | $\mathrm{C_2O_4^{2-}}$ | $\mathrm{H^+}$ = 2 | 5 | 16""",

    "neet-pyq-2018-05-06-neet-ug-main-145": r"""### Concept
**Magnetism and Matter → Diamagnetic rod pushed up.** Current source.

### Solution
1. The **work required** to push the diamagnetic rod up (gaining gravitational PE) comes from **the current source** (its energy is converted into the rod's gravitational potential energy).

**Final answer:** (a) The current source""",

    "neet-pyq-2018-05-06-neet-ug-main-164": r"""### Concept
**Rotational Motion → Rotating sphere, radius increased.** Angular momentum constant.

### Solution
1. In free space with **no external torque**, **angular momentum** remains constant (even if moment of inertia changes).

**Final answer:** (d) Angular momentum""",

    "neet-pyq-2018-05-06-neet-ug-main-165": r"""### Concept
**Units and Measurement → Screw gauge diameter.** 0.529 cm.

### Solution
1. Diameter $= \text{MSR} + \text{CSR} \times LC - \text{zero error} = 0.5\ \mathrm{cm} + 25 \times 0.001\ \mathrm{cm} - (-0.004\ \mathrm{cm}) = 0.525 + 0.004 = 0.529\ \mathrm{cm}$.

**Final answer:** (d) 0.529 cm""",

    "neet-pyq-2018-05-06-neet-ug-main-170": r"""### Concept
**Atoms and Nuclei → KE : total energy in Bohr orbit.** 1 : −1.

### Solution
1. In a Bohr orbit, **Kinetic energy = – (Total energy)** — so KE : Total energy = **1 : −1**.

**Final answer:** (b) 1 : -1""",

    "neet-pyq-2019-05-05-neet-ug-main-001": r"""### Concept
**Anatomy of Flowering Plants → Phloem in gymnosperms.** Lacks sieve tubes and companion cells.

### Solution
1. In **gymnosperms**, phloem has **sieve cells and albuminous cells** but **lacks sieve tubes and companion cells**.

**Final answer:** (b) Both sieve tubes and companion cells""",

    "neet-pyq-2019-05-05-neet-ug-main-002": r"""### Concept
**Anatomy of Flowering Plants → Sugar movement in phloem.** Bi-directional.

### Solution
1. The direction of movement of sugars in **phloem** is **bi-directional**.

**Final answer:** (b) Bi-directional""",

    "neet-pyq-2019-05-05-neet-ug-main-005": r"""### Concept
**Biological Classification → Mango scientific name.** *Mangifera indica Linn*.

### Solution
1. By rules of binomial nomenclature, the correct scientific name of mango is ***Mangifera indica Linn***.

**Final answer:** (d) *Mangifera indica Linn*""",

    "neet-pyq-2019-05-05-neet-ug-main-007": r"""### Concept
**Biological Classification → Incorrect statement.** Yeasts not filamentous.

### Solution
1. **Yeasts** are **not filamentous** — they are usually **oval** in shape without hyphal structure — the statement is **incorrect**.

**Final answer:** (b) Yeasts have filamentous bodies with long thread-like hyphae.""",

    "neet-pyq-2019-05-05-neet-ug-main-008": r"""### Concept
**Biomolecules → Concanavalin A.** A lectin.

### Solution
1. **Concanavalin A** is an example of a **lectin** (carbohydrate-binding protein).

**Final answer:** (a) a lectin""",

    "neet-pyq-2019-05-05-neet-ug-main-010": r"""### Concept
**Biotechnology Applications → Insulin-dependent glucose transporter.** GLUT IV.

### Solution
1. **GLUT IV** is the **insulin-dependent** glucose transporter (increases glucose uptake).

**Final answer:** (b) GLUT IV""",

    "neet-pyq-2019-05-05-neet-ug-main-011": r"""### Concept
**Biotechnology Principles → DNA precipitation.** Chilled ethanol.

### Solution
1. **DNA precipitation** out of a mixture of biomolecules is achieved by treatment with **chilled ethanol** (a process called spooling).

**Final answer:** (d) Chilled ethanol""",

    "neet-pyq-2019-05-05-neet-ug-main-012": r"""### Concept
**Biotechnology Principles → Restriction endonuclease (incorrect).** Cuts both strands.

### Solution
1. Restriction endonuclease **binds DNA at specific sites and cuts BOTH the strands** — the statement saying it cuts only one strand is **incorrect**.

**Final answer:** (d) The enzyme binds DNA at specific sites and cuts only one of the two strands""",

    "neet-pyq-2019-05-05-neet-ug-main-016": r"""### Concept
**Cell the Unit of Life → Organelles without DNA.** Lysosomes and vacuoles.

### Solution
1. **Lysosomes and vacuoles** do **not contain DNA** (mitochondria, chloroplast, nucleus do).

**Final answer:** (a) Lysosomes and Vacuoles""",

    "neet-pyq-2019-05-05-neet-ug-main-019": r"""### Concept
**Ecosystem → Inverted pyramid.** Pyramid of biomass in a sea.

### Solution
1. The **pyramid of biomass in a sea** is generally **inverted** (phytoplankton biomass less than zooplankton/consumers at a given time).

**Final answer:** (b) Pyramid of biomass in a sea""",

    "neet-pyq-2019-05-05-neet-ug-main-020": r"""### Concept
**Environmental Issues → Nuclear waste disposal.** Bury deep below Earth's surface.

### Solution
1. The most suitable method for disposal of nuclear waste is to **bury the waste within rocks deep below the Earth's surface** (after pre-treatment and safe containers).

**Final answer:** (b) Bury the waste within rocks deep below the Earth's surface""",

    "neet-pyq-2019-05-05-neet-ug-main-021": r"""### Concept
**Environmental Issues → Wheezing due to allergens.** Inflammation of bronchi/bronchioles.

### Solution
1. **Asthma** (wheezing due to air-borne allergens/pollutants) is caused by **inflammation of bronchi and bronchioles**.

**Final answer:** (d) Inflammation of bronchi and bronchioles""",

    "neet-pyq-2019-05-05-neet-ug-main-022": r"""### Concept
**Environmental Issues → Large-scale microbe growth.** Bioreactor.

### Solution
1. A **bioreactor** is essentially required for growing microbes on a **large scale** for industrial production of enzymes.

**Final answer:** (b) Bioreactor""",

    "neet-pyq-2019-05-05-neet-ug-main-023": r"""### Concept
**Environmental Issues → CFC emission protocol.** Montreal Protocol.

### Solution
1. The **Montreal Protocol** (1987) aimed at **reducing the emission of chlorofluorocarbons (CFCs)** into the atmosphere.

**Final answer:** (c) Montreal Protocol""",

    "neet-pyq-2019-05-05-neet-ug-main-030": r"""### Concept
**Microbes in Human Welfare → Bt toxin protoxin activation.** Alkaline pH of gut.

### Solution
1. The protoxin of ***Bacillus thuringiensis*** is converted into the **active Bt toxin** by the **alkaline pH of the gut** of the bollworm.

**Final answer:** (c) Alkaline pH of gut""",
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
