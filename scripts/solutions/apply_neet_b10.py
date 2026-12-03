#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 10: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b10.py [--dry]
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
    "neet-pyq-2009-aipmt-main-104": r"""### Concept
**P-Block Elements → Strongest oxidising agent.** F₂ (highest standard reduction potential).

### Solution
1. Standard reduction potentials of halogens are positive and **decrease from fluorine to iodine**.
2. **F₂** is the **strongest oxidising agent**.

**Final answer:** (d) $\mathrm{F_2}$""",

    "neet-pyq-2009-aipmt-main-107": r"""### Concept
**S-Block Elements → Oxide not reacting with NaOH.** CaO (basic oxide).

### Solution
1. NaOH (strong alkali) combines with acidic and amphoteric oxides to form salts.
2. **CaO** is a **basic oxide** — it is **not expected to react with NaOH**.

**Final answer:** (a) CaO""",

    "neet-pyq-2009-aipmt-main-114": r"""### Concept
**Biomolecules → DNA segment for protein synthesis.** Gene.

### Solution
1. The **DNA sequence that codes for a specific protein** is called a **gene** — the instrumental manual for protein synthesis.

**Final answer:** (b) gene""",

    "neet-pyq-2009-aipmt-main-115": r"""### Concept
**Chemistry in Everyday Life → Tranquilizer.** Equanil.

### Solution
1. **Equanil** is employed as a **tranquilizer** (used in depression and hypertension).

**Final answer:** (d) Equanil""",

    "neet-pyq-2009-aipmt-main-116": r"""### Concept
**Haloalkanes and Haloarenes → Nucleophilic substitution.** RX + KOH → ROH + KX.

### Solution
1. In nucleophilic substitution, a nucleophile provides an electron pair and the leaving group departs.
2. **$\mathrm{RX + KOH \to ROH + KX}$** is a nucleophilic substitution (OH⁻ is the nucleophile, KX the leaving group product).

**Final answer:** (d) RX + KOH → ROH + KX""",

    "neet-pyq-2009-aipmt-main-127": r"""### Concept
**Chemical Kinetics → First-order rate constant from half-life.** $k = 0.693/t_{1/2}$.

### Solution
1. $k = \dfrac{0.693}{t_{1/2}} = \dfrac{0.693}{1386} = 0.5 \times 10^{-3}\ \mathrm{s^{-1}}$.

**Final answer:** (b) $0.5 \times 10^{-3}\ \mathrm{s^{-1}}$""",

    "neet-pyq-2009-aipmt-main-133": r"""### Concept
**Ionic Equilibrium → Lewis acid.** $(\mathrm{CH_3})_3\mathrm{B}$ (electron-deficient).

### Solution
1. $(\mathrm{CH_3})_3\mathrm{B}$ is an **electron-deficient** compound (incomplete octet of B) — it behaves as a **Lewis acid**.

**Final answer:** (d) $(\mathrm{CH_3})_3\mathrm{B}$""",

    "neet-pyq-2009-aipmt-main-141": r"""### Concept
**Structure of Atom → Max electrons in a subshell.** $4l + 2$.

### Solution
1. Maximum electrons in a subshell $= 2(2l+1) = 4l + 2$.

**Final answer:** (d) $4l + 2$""",

    "neet-pyq-2009-aipmt-main-148": r"""### Concept
**Current Electricity → Mean free path and electric field.** $E = 2/\lambda$.

### Solution
1. Energy gained $= eE\lambda$; $2\ \mathrm{eV} = eE\lambda \Rightarrow E = \dfrac{2}{\lambda} = \dfrac{2}{4 \times 10^{-8}} = 5 \times 10^{7}\ \mathrm{V/m}$.

**Final answer:** (c) $5 \times 10^{7}$""",

    "neet-pyq-2009-aipmt-main-156": r"""### Concept
**Magnetism and Matter → Work done rotating magnet.** $W = MB(\cos\theta_1 - \cos\theta_2)$.

### Solution
1. $W = MB(\cos\theta_1 - \cos\theta_2) = MB(1 - \cos60°) = MB(1 - 1/2) = \dfrac{2 \times 10^4 \times 6 \times 10^{-4}}{2} = 6\ \mathrm{J}$.

**Final answer:** (b) 6 J""",

    "neet-pyq-2009-aipmt-main-157": r"""### Concept
**Magnetism and Matter → Diamagnetic substance near magnet.** Repelled by both poles.

### Solution
1. A diamagnetic substance is weakly magnetised in a direction **opposite** to the applied field — it is **repelled by both poles**.

**Final answer:** (d) repelled by both the poles""",

    "neet-pyq-2009-aipmt-main-172": r"""### Concept
**Properties of Matter → Heat conduction through rod.** $\dfrac{dQ}{dt} = \dfrac{kA(T_1-T_2)}{L}$.

### Solution
1. Similar to $I = V/R$: $\dfrac{dQ}{dt} = \dfrac{kA}{L}(T_1 - T_2)$, where $k$ is the thermal conductivity.

**Final answer:** (c) $\dfrac{dQ}{dt} = \dfrac{kA(T_1 - T_2)}{L}$""",

    "neet-pyq-2009-aipmt-main-184": r"""### Concept
**Atoms and Nuclei → Hydrogen emission.** 6 wavelengths → n = 4; max wavelength = n=4→3.

### Solution
1. Number of emission lines $\dfrac{n(n-1)}{2} = 6 \Rightarrow n = 4$.
2. Maximum wavelength (minimum energy) transition: **$n = 4$ to $n = 3$**.

**Final answer:** (c) $n = 4$ to $n = 3$ states""",

    "neet-pyq-2009-aipmt-main-187": r"""### Concept
**Atoms and Nuclei → Rutherford scattering.** Energy ∝ z₁z₂.

### Solution
1. Energy of projectile $= \dfrac{1}{4\pi\varepsilon_0}\dfrac{z_1 z_2}{r_0}$ — **directly proportional to $z_1 z_2$**.

**Final answer:** (a) directly proportional to $z_1z_2$""",

    "neet-pyq-2009-aipmt-main-189": r"""### Concept
**Dual Nature of Radiation and Matter → Number of photoelectrons.** Proportional to intensity.

### Solution
1. The **number of photoelectrons emitted** is proportional to the **intensity of incident light** (saturation current).

**Final answer:** (b) intensity of light""",

    "neet-pyq-2009-aipmt-main-190": r"""### Concept
**Dual Nature of Radiation and Matter → Photo current vs anode potential.** Curves (a) and (b): same frequency, different intensities.

### Solution
1. Retarding (stopping) potential depends on the **frequency** of incident radiation but is independent of intensity.
2. Curves (a) and (b) have the **same stopping potential** (same frequency) but different saturation currents (different intensities) — **same frequency, different intensities**.

**Final answer:** (a) Curves (a) and (b) represent incident radiations of same frequency but of different intensities.""",

    "neet-pyq-2009-aipmt-main-193": r"""### Concept
**Semiconductor Electronics → Logic gate symbols.** OR = (iv), NOT = (ii), NAND = (i).

### Solution
1. The logic symbols for **OR, NOT and NAND** gates are respectively **(iv), (ii), (i)**.

**Final answer:** (b) (iv), (ii), (i)""",

    "neet-pyq-2010-aipmt-mains-001": r"""### Concept
**Anatomy of Flowering Plants → Food transport.** Sieve elements (phloem).

### Solution
1. Transport of food material in higher plants takes place through **phloem**, whose conducting elements are the **sieve elements** (sieve tubes).

**Final answer:** (a) Sieve elements""",

    "neet-pyq-2010-aipmt-mains-002": r"""### Concept
**Biodiversity and Conservation → Indian Rhinoceros.** Assam.

### Solution
1. The **Indian rhinoceros** is a natural inhabitant of **Assam** (Kaziranga National Park is famous for it).

**Final answer:** (b) Assam""",

    "neet-pyq-2010-aipmt-mains-003": r"""### Concept
**Biological Classification → Bacteriophage parts.** Head, sheath, collar, tail fibres.

### Solution
1. For the bacteriophage: **A → Head, B → Sheath, C → Collar, D → Tail fibres**.

**Final answer:** (c) A → Head, B → Sheath, C → Collar, D → Tail fibres""",

    "neet-pyq-2010-aipmt-mains-006": r"""### Concept
**Biomolecules → Enzyme reaction graph.** Transition state, potential energy, activation energy.

### Solution
1. In the enzyme-catalysed reaction graph: **A = Transition state, B = Potential energy, C = Activation energy (without enzyme), D = Activation energy (with enzyme)**.

**Final answer:** (b) A → Transition state, B → Potential energy, C → Activation energy without enzyme, D → Activation energy with enzyme""",

    "neet-pyq-2010-aipmt-mains-007": r"""### Concept
**Biomolecules → Enzyme statement (wrong).** Some enzymes are RNA, not lipids.

### Solution
1. Most enzymes are proteins, but some are **RNA (ribozymes)** — **no lipid working as an enzyme is known**.
2. Hence "Most enzymes are proteins but some are lipids" is **wrong**.

**Final answer:** (d) Most enzymes are proteins but some are lipids.""",

    "neet-pyq-2010-aipmt-mains-010": r"""### Concept
**Cell the Unit of Life → Cell diagram.** RER, SER, nucleus, cytoplasm.

### Solution
1. **A → Rough endoplasmic reticulum (v), B → Smooth endoplasmic reticulum (iv), C → Nucleus (viii), D → Cytoplasm (iii)**.

**Final answer:** (a) (A) → (v), (B) → (iv), (C) → (viii), (D) → (iii)""",

    "neet-pyq-2010-aipmt-mains-011": r"""### Concept
**Cell the Unit of Life → Cytoskeleton.** Filamentous proteinaceous network maintaining cell shape.

### Solution
1. The elaborate network of filamentous proteinaceous structures in the cytoplasm that helps maintain cell shape is the **cytoskeleton**.

**Final answer:** (a) Cytoskeleton""",

    "neet-pyq-2010-aipmt-mains-015": r"""### Concept
**Mineral Nutrition → Nitrogen cycle blanks.** Denitrification, ammonification, plants, animals.

### Solution
1. **A → Denitrification, B → Ammonification, C → Plants, D → Animals** (nitrogen cycle).

**Final answer:** (b) Denitrification | Ammonification | Plants | Animals""",

    "neet-pyq-2010-aipmt-mains-016": r"""### Concept
**Mineral Nutrition → Nitrogen fixation (not correct).** Nitrogenase is sensitive to oxygen.

### Solution
1. Leghaemoglobin scavenges oxygen (pinkish); nodules are sites of fixation; nitrogenase catalyses $\mathrm{N_2 \to NH_3}$.
2. **Nitrogenase is sensitive to oxygen** — the statement "insensitive to oxygen" is **not correct**.

**Final answer:** (d) Nitrogenase is insensitive to oxygen.""",

    "neet-pyq-2010-aipmt-mains-024": r"""### Concept
**Morphology of Flowering Plants → Aestivation of cotton petals.** Valvate (b).

### Solution
1. In **cotton** (also china rose, lady's finger), the margins of sepals/petals just touch each other without overlapping — **valvate** aestivation — shown in option (b).

**Final answer:** (b) [fig: valvate aestivation]""",

    "neet-pyq-2010-aipmt-mains-026": r"""### Concept
**Photosynthesis in Higher Plants → C₄ pathway.** Fixation, decarboxylation, regeneration.

### Solution
1. **A → Fixation** (of CO₂ by PEP carboxylase), **B → Decarboxylation**, **C → Regeneration** (of PEP).

**Final answer:** (d) A → Fixation, B → Decarboxylation, C → Regeneration""",

    "neet-pyq-2010-aipmt-mains-029": r"""### Concept
**Plant Growth and Development → Root development.** Ethylene.

### Solution
1. **Ethylene** promotes **root growth and root hair formation** (at low concentration).

**Final answer:** (d) ethylene.""",

    "neet-pyq-2010-aipmt-mains-031": r"""### Concept
**Plant Kingdom → Monoecious.** *Pinus*.

### Solution
1. **Monoecious** plants have separate male and female flowers on the **same plant** — ***Pinus*** is monoecious.

**Final answer:** (c) *Pinus*""",

    "neet-pyq-2010-aipmt-mains-032": r"""### Concept
**Plant Kingdom → Figures A-D.** Selaginella, Equisetum, Salvinia, Ginkgo.

### Solution
1. **A → Selaginella, B → Equisetum, C → Salvinia, D → Ginkgo** — all correctly identified.

**Final answer:** (d) (A) → Selaginella, (B) → Equisetum, (C) → Salvinia, (D) → Ginkgo""",

    "neet-pyq-2010-aipmt-mains-038": r"""### Concept
**Sexual Reproduction in Flowering Plants → Structures.** Offset, antheridiophore, antipodals, oogonium.

### Solution
1. **A → offset** (of water hyacinth *Eichhornia*), **B → Antheridiophore** (of *Marchantia*), **C → Antipodals** (of the mature embryo sac), **D → Oogonium**.

**Final answer:** (a) A → offset, B → Antheridiophore, C → Antipodals, D → Oogonium""",

    "neet-pyq-2010-aipmt-mains-039": r"""### Concept
**Transport in Plants → Stomatal apparatus.** Epidermal cell, subsidiary cell, aperture, guard cell.

### Solution
1. **A → Epidermal cell, B → Subsidiary cell, C → Stomatal aperture, D → Guard cell** — correctly identified.

**Final answer:** (a) A → Epidermal cell, B → Subsidiary cell, C → Stomatal aperture, D → Guard cell""",

    "neet-pyq-2010-aipmt-mains-048": r"""### Concept
**Evolution → Statements with blanks.** Small variations, survival; convergent.

### Solution
1. (A) Wings of butterfly and birds → **convergent** evolution.
2. (D) Darwin: evolution due to **small variations** and **survival** of the fittest.

**Final answer:** (b) (D) - (i) small variations, (ii) survival, (A) - (i) convergent""",

    "neet-pyq-2010-aipmt-mains-054": r"""### Concept
**Locomotion and Movement → Correctly matched structures.** Cartilage and cornea — no blood supply.

### Solution
1. **Cartilage** is avascular (blood vessels innervate only the perichondrium, through which nutrition diffuses); the **cornea** has no blood supply but requires oxygen for respiratory need — correctly matched.

**Final answer:** (c) Cartilage and cornea → No blood supply but do require oxygen for respiratory need""",

    "neet-pyq-2010-aipmt-mains-058": r"""### Concept
**D and F Block Elements → Substance–process matching.** H₂SO₄—Contact; Steel—Bessemer; NaOH—Leblanc; NH₃—Haber.

### Solution
1. Sulphuric acid — **Contact process (iv)**; Steel — **Bessemer's process (ii)**; Sodium hydroxide — **Leblanc process (iii)**; Ammonia — **Haber's process (i)**.

**Final answer:** (d) (A) → (iv); (B) → (ii); (C) → (iii); (D) → (i)""",

    "neet-pyq-2010-aipmt-mains-073": r"""### Concept
**Organic Chemistry Basics → Not electrophilic.** $\mathrm{H_3O^+}$.

### Solution
1. **$\mathrm{H_3O^+}$** has a **lone pair of electrons** on oxygen — it is **not electrophilic** (it is a nucleophile/Lewis base).

**Final answer:** (c) $\mathrm{H_3O^+}$""",

    "neet-pyq-2010-aipmt-mains-075": r"""### Concept
**Chemical Kinetics → Rate constant.** Increased by increasing temperature.

### Solution
1. The value of the **rate constant** can be increased by **increasing the temperature** (it is independent of initial concentrations of reactants).

**Final answer:** (a) increasing the temperature""",

    "neet-pyq-2010-aipmt-mains-077": r"""### Concept
**Electrochemistry → Equivalent conductance at infinite dilution.** $\Lambda^\circ_{\mathrm{Al^{3+}}} + \Lambda^\circ_{\mathrm{SO_4^{2-}}}$.

### Solution
1. Equivalent conductance at infinite dilution = sum of equivalent conductances of the ions: $\Lambda^\circ_{\mathrm{Al^{3+}}} + \Lambda^\circ_{\mathrm{SO_4^{2-}}}$.

**Final answer:** (b) $\Lambda^\circ_{\mathrm{Al^{3+}}} + \Lambda^\circ_{\mathrm{SO_4^{2-}}}$""",

    "neet-pyq-2010-aipmt-mains-083": r"""### Concept
**Thermodynamics → Free expansion into vacuum.** Work done = 0.

### Solution
1. For spontaneous expansion into vacuum, $P_{\text{ext}} = 0$.
2. Work done $= P_{\text{ext}} \Delta V = 0$ — **zero**.

**Final answer:** (d) zero""",

    "neet-pyq-2010-aipmt-mains-087": r"""### Concept
**Electrostatics → Field inside charged shell.** Zero.

### Solution
1. The electric field **inside** a charged conducting spherical shell is always **zero** (at $R/2 < R$).

**Final answer:** (a) zero""",

    "neet-pyq-2010-aipmt-mains-088": r"""### Concept
**Magnetism and Matter → Force on stationary charge.** Zero.

### Solution
1. Magnetic field exerts force only on **moving** charges. The charge Q is **at rest** → **zero force**.

**Final answer:** (a) zero""",

    "neet-pyq-2010-aipmt-mains-089": r"""### Concept
**Magnetism and Matter → Diamagnetic atom magnetic moment.** Zero.

### Solution
1. The magnetic moment of a **diamagnetic atom is equal to zero**.

**Final answer:** (d) equal to zero""",

    "neet-pyq-2010-aipmt-mains-109": r"""### Concept
**Semiconductor Electronics → Logic gate.** NAND.

### Solution
1. Output Y is low when **both inputs are high**, otherwise high — this is the **NAND gate**.

**Final answer:** (d) NAND gate""",

    "neet-pyq-2010-aipmt-mains-113": r"""### Concept
**Current Electricity → Neutral temperature.** $dE/d\theta = 0$.

### Solution
1. $E = 30\theta - \theta^2/15$; $\dfrac{dE}{d\theta} = 30 - \dfrac{2\theta}{15} = 0 \Rightarrow \theta = 225°C$.
2. Neutral temperature $= 225°C$.

**Final answer:** (c) 225°C""",

    "neet-pyq-2010-aipmt-prelims-012": r"""### Concept
**Biotechnology Applications → Transgenic basmati rice.** High yield, rich in vitamin A.

### Solution
1. An improved variety of **transgenic basmati rice** **gives high yield and is rich in vitamin A**.

**Final answer:** (d) gives high yield and is rich in vitamin A""",

    "neet-pyq-2010-aipmt-prelims-013": r"""### Concept
**Biotechnology Applications → Biofortification.** High minerals, vitamins, proteins.

### Solution
1. Breeding of crops with high levels of minerals, vitamins and proteins is called **biofortification**.

**Final answer:** (a) Biofortification""",

    "neet-pyq-2010-aipmt-prelims-017": r"""### Concept
**Biotechnology Principles → Vector for higher organisms.** Retrovirus.

### Solution
1. **Retrovirus** is used as a vector for cloning genes into higher organisms (it can transform normal cells and integrate DNA).

**Final answer:** (a) Retrovirus""",

    "neet-pyq-2010-aipmt-prelims-020": r"""### Concept
**Cell Cycle and Cell Division → Disappearance of ER and nucleolus.** Late prophase.

### Solution
1. During mitosis, ER and nucleolus begin to disappear at **late prophase**.

**Final answer:** (a) late prophase""",

    "neet-pyq-2010-aipmt-prelims-021": r"""### Concept
**Cell Cycle and Cell Division → Stages of cell division.** Late anaphase, prophase.

### Solution
1. Figure A represents **late anaphase**; figure B represents **prophase** stage of mitosis.

**Final answer:** (d) A → Late anaphase, B → Prophase""",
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
