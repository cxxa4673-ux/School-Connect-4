#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 7: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b7.py [--dry]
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
    "neet-pyq-2005-aipmt-main-094": r"""### Concept
**Structural Organisation in Animals → Least replaceable cells.** Neurons are least likely to be replaced.

### Solution
1. **Neurons** are specialised cells that conduct electrochemical currents. Neurons **do not have the capability to divide/replace** themselves — they are the cells least likely to be replaced by new cells.

**Final answer:** (c) Neurons""",

    "neet-pyq-2005-aipmt-main-097": r"""### Concept
**Chemical Bonding → Surface tension.** H₂O has maximum surface tension (strongest H-bonding).

### Solution
1. Hydrogen bonding: $\mathrm{H_2O > C_2H_5OH > CH_3OH}$.
2. Hence **$\mathrm{H_2O}$** has the **maximum surface tension**.

**Final answer:** (c) $\mathrm{H_2O}$""",

    "neet-pyq-2005-aipmt-main-112": r"""### Concept
**Biomolecules → Disulphide bond in proteins.** Thiol (–SH) groups participate in disulphide bond formation.

### Solution
1. **Disulphide bonds** (–S–S–) in proteins are formed between **thiol (–SH)** groups of cysteine residues (and can be reduced back to thiol by $\mathrm{NaBH_4}$).

**Final answer:** (c) Thiol""",

    "neet-pyq-2005-aipmt-main-113": r"""### Concept
**Biomolecules → Cell membrane composition.** Mainly phospholipids.

### Solution
1. **Cell membranes** (plasma membranes) constitute a bilayer of **phospholipids** with embedded proteins.

**Final answer:** (c) phospholipids""",

    "neet-pyq-2005-aipmt-main-133": r"""### Concept
**Solid State → FCC unit cell sharing.** A unit cell is shared equally by 6 unit cells (6 faces).

### Solution
1. In a face-centered cubic lattice, a unit cell is shared equally by **six faces** of different unit cells — hence by **6** unit cells.

**Final answer:** (c) 6""",

    "neet-pyq-2005-aipmt-main-146": r"""### Concept
**Current Electricity → Fuse wire resistance.** $P = I^2R$.

### Solution
1. $P = I^2R \Rightarrow 1 = 25 \times R \Rightarrow R = \dfrac{1}{25} = 0.04\ \Omega$.

**Final answer:** (a) 0.04 ohm""",

    "neet-pyq-2005-aipmt-main-149": r"""### Concept
**Electromagnetic Induction → Work done moving charge around induced emf.** $W = QV$.

### Solution
1. Work done in taking a charge $Q$ once along the loop $= Q \times$ (induced emf) $= QV$.

**Final answer:** (a) QV""",

    "neet-pyq-2005-aipmt-main-150": r"""### Concept
**Electromagnetic Waves → Wavelength order.** $\lambda_m > \lambda_v > \lambda_x$.

### Solution
1. Microwaves have the longest wavelength, visible light is in between, and X-rays have the shortest.
2. $\lambda_m > \lambda_v > \lambda_x$.

**Final answer:** (b) $\lambda_m > \lambda_v > \lambda_x$""",

    "neet-pyq-2005-aipmt-main-176": r"""### Concept
**Atoms and Nuclei → Energy released in fusion.** $= BE_{\text{products}} - BE_{\text{reactants}}$.

### Solution
1. ${}_1^2\mathrm{H} + {}_1^3\mathrm{H} \to {}_2^4\mathrm{He} + {}_0^1\mathrm{n}$.
2. Energy released $= BE_{\text{products}} - BE_{\text{reactants}} = c - (a + b) = c - a - b$.

**Final answer:** (c) $c - a - b$""",

    "neet-pyq-2005-aipmt-main-178": r"""### Concept
**Atoms and Nuclei → Fission and binding energy per nucleon.** Decreases with mass number at high mass numbers.

### Solution
1. For nuclei with mass number $A > 56$, the **binding energy per nucleon gradually decreases** — this is why fission of heavy nuclei is possible (energy is released).

**Final answer:** (d) decreases with mass number at high mass numbers.""",

    "neet-pyq-2005-aipmt-main-180": r"""### Concept
**Atoms and Nuclei → Isotones.** Same number of neutrons.

### Solution
1. **Isotones** have the same number of neutrons.
2. ${}_{34}\mathrm{Se}^{74}$: neutrons $= 74-34 = 40$; ${}_{31}\mathrm{Ga}^{71}$: neutrons $= 71-31 = 40$. Same neutrons — **isotones**.

**Final answer:** (a) ${}_{34}\mathrm{Se}^{74}$, ${}_{31}\mathrm{Ga}^{71}$""",

    "neet-pyq-2005-aipmt-main-181": r"""### Concept
**Atoms and Nuclei → KE in hydrogen excited state.** $KE = -TE$.

### Solution
1. By Bohr's model, for hydrogen: $KE = -TE$. Given $TE = -3.4\ \mathrm{eV}$.
2. $KE = +3.4\ \mathrm{eV}$.

**Final answer:** (a) 3.4 eV""",

    "neet-pyq-2005-aipmt-main-182": r"""### Concept
**Dual Nature of Radiation and Matter → Photoelectric emission.** Photon energy $= 3\ \mathrm{eV}$; A and B emit.

### Solution
1. Energy of photon $= \dfrac{12400}{4100} = 3\ \mathrm{eV}$ (using $\lambda$ in Å).
2. Metals with work function $< 3\ \mathrm{eV}$ emit: A (1.92 eV) and B (2.0 eV); C (5 eV) does not.
3. Hence **A and B only**.

**Final answer:** (b) A and B only""",

    "neet-pyq-2005-aipmt-main-184": r"""### Concept
**Semiconductor Electronics → Band gaps.** Carbon has a larger band gap than silicon.

### Solution
1. Band gap of carbon $\approx 5.5\ \mathrm{eV}$, that of silicon $\approx 1.1\ \mathrm{eV}$.
2. $(E_g)_C > (E_g)_{Si}$.

**Final answer:** (a) $(E_g)_C > (E_g)_{Si}$""",

    "neet-pyq-2005-aipmt-main-186": r"""### Concept
**Semiconductor Electronics → Zener diode.** Used for stabilisation (voltage regulation).

### Solution
1. A **Zener diode** is used for **stabilisation** (voltage regulation); a p-n junction diode is used for rectification.

**Final answer:** (c) stabilisation""",

    "neet-pyq-2005-aipmt-main-188": r"""### Concept
**Semiconductor Electronics → FCC lattice constant.** $a = \text{interatomic spacing} \times \sqrt2$.

### Solution
1. For fcc, lattice constant $a = \text{interatomic spacing} \times \sqrt2 = 2.54 \times 1.414 = 3.59\ \mathrm{Å}$.

**Final answer:** (b) 3.59 Å""",

    "neet-pyq-2005-aipmt-main-191": r"""### Concept
**Oscillations → Frequency from max speed.** $v_{\max} = a\omega = a \cdot 2\pi f$.

### Solution
1. $v_{\max} = a \cdot 2\pi f \Rightarrow 31.4 = 5 \times 2\pi f \Rightarrow f = \dfrac{31.4}{10\pi} = 1\ \mathrm{Hz}$.

**Final answer:** (a) 1 Hz""",

    "neet-pyq-2006-aipmt-main-002": r"""### Concept
**Biodiversity and Conservation → Endangered animal and National Park.** Rhinoceros — Kaziranga.

### Solution
1. **Kaziranga National Park** (Assam) is known for the conservation of the **rhinoceros**.

**Final answer:** (d) Rhinoceros – Kaziranga National Park""",

    "neet-pyq-2006-aipmt-main-004": r"""### Concept
**Biodiversity and Conservation → Endangered organisms.** *Bentinckia nicobarica* (plant) and Red Panda (animal).

### Solution
1. The endangered plant is ***Bentinckia nicobarica*** and the endangered animal is the **Red Panda** (*Ailurus fulgens*).

**Final answer:** (d) Bentinckia nicobarica and Red Panda""",

    "neet-pyq-2006-aipmt-main-014": r"""### Concept
**Cell the Unit of Life → Mitochondrial membrane (not correct).** ETC enzymes are in the inner membrane.

### Solution
1. The inner mitochondrial membrane is highly convoluted (cristae); the outer membrane is permeable/sieve-like.
2. The enzymes of the **electron transfer chain are embedded in the inner membrane**, **not** the outer membrane — this statement is **not correct**.

**Final answer:** (d) The enzymes of the electron transfer chain are embedded in the outer membrane""",

    "neet-pyq-2006-aipmt-main-016": r"""### Concept
**Environmental Issues → BOD limit.** < 30 ppm.

### Solution
1. According to the Central Pollution Control Board, the limit of BOD prescribed for discharge of industrial and municipal waste waters into natural surface waters is **< 30 ppm** (mg/L) for 3 days at 27°C.

**Final answer:** (a) < 30 ppm""",

    "neet-pyq-2006-aipmt-main-023": r"""### Concept
**Molecular Basis of Inheritance → Antibiotic inhibiting tRNA–mRNA interaction.** Neomycin.

### Solution
1. **Neomycin** inhibits the interaction between tRNA and mRNA during bacterial protein synthesis (translation).

**Final answer:** (a) Neomycin""",

    "neet-pyq-2006-aipmt-main-025": r"""### Concept
**Morphology of Flowering Plants → Maize silk.** Long filamentous threads are styles.

### Solution
1. The long filamentous threads protruding at the end of a young maize cob are the **styles** of the ovaries (the longest styles in the plant, for wind pollination).

**Final answer:** (c) styles""",

    "neet-pyq-2006-aipmt-main-026": r"""### Concept
**Morphology of Flowering Plants → Pineapple fruit.** Develops from a cluster of flowers on a common axis (sorosis).

### Solution
1. **Pineapple** (*Ananas sativus*) is a **sorosis** fruit developed from a **cluster of compactly borne flowers on a common axis** (composite inflorescence).

**Final answer:** (d) a cluster of compactly borne flowers on a common axis.""",

    "neet-pyq-2006-aipmt-main-046": r"""### Concept
**Principles of Inheritance and Variation → Gametes from AABbCC.** Two kinds (ABC, AbC).

### Solution
1. Genotype $AABbCC$: only the $Bb$ locus is heterozygous. Gametes: **ABC** and **AbC** — **two** different kinds.

**Final answer:** (a) Two""",

    "neet-pyq-2006-aipmt-main-052": r"""### Concept
**Strategies for Enhancement in Food Production → Virus-free plants.** Meristem culture.

### Solution
1. **Meristem culture** is done for the development of **virus-free plants** (meristematic tissue is usually free of viruses).

**Final answer:** (c) Meristem culture""",

    "neet-pyq-2006-aipmt-main-053": r"""### Concept
**Strategies for Enhancement in Food Production → Monoculture crops.** Highly prone to pests.

### Solution
1. Crop plants grown in **monoculture** are **highly prone to pests** (lack of diversity makes them vulnerable).

**Final answer:** (b) Highly prone to pests""",

    "neet-pyq-2006-aipmt-main-056": r"""### Concept
**Transport in Plants → Translocation in sieve tubes.** Supported by P-proteins.

### Solution
1. The translocation of organic solutes in sieve tube members is supported by **P-proteins**.

**Final answer:** (c) P-proteins""",

    "neet-pyq-2006-aipmt-main-057": r"""### Concept
**Animal Kingdom → *Trypanosoma*, *Noctiluca*, *Monocystis*, *Giardia*.** All unicellular protists.

### Solution
1. ***Trypanosoma, Noctiluca, Monocystis* and *Giardia*** are all **unicellular protists** (unicellular eukaryotes).

**Final answer:** (b) These are all unicellular protists.""",

    "neet-pyq-2006-aipmt-main-058": r"""### Concept
**Animal Kingdom → Annual migration.** Salamander does not migrate annually.

### Solution
1. **Salamander** does **not** undergo annual migration (migration occurs in Siberian crane, Arctic tern, and salmon).

**Final answer:** (d) salamander""",

    "neet-pyq-2006-aipmt-main-062": r"""### Concept
**Animal Kingdom → Centipede, cockroach, crab common characters.** Jointed legs and chitinous exoskeleton.

### Solution
1. **Jointed legs and a chitinous exoskeleton** are common characters found in centipede, cockroach, and crab (all arthropods).

**Final answer:** (c) jointed legs and chitinous exoskeleton""",

    "neet-pyq-2006-aipmt-main-064": r"""### Concept
**Animal Kingdom → Not a living fossil.** *Archaeopteryx*.

### Solution
1. ***Archaeopteryx*** is a **fossil** (dead, from Mesozoic rocks) — a connecting link between reptiles and birds, **not a living fossil**.

**Final answer:** (d) *Archaeopteryx*""",

    "neet-pyq-2006-aipmt-main-076": r"""### Concept
**Evolution → Praying mantis.** Camouflage.

### Solution
1. The **praying mantis** shows **camouflage** by blending itself into the background, enabling it to escape detection.

**Final answer:** (b) Camouflage""",

    "neet-pyq-2006-aipmt-main-079": r"""### Concept
**Excretory Products and Their Elimination → Angiotensinogen.** Produced by liver cells.

### Solution
1. **Angiotensinogen** is a protein produced and secreted by the **liver cells**.

**Final answer:** (d) liver cells.""",

    "neet-pyq-2006-aipmt-main-088": r"""### Concept
**Neural Control and Coordination → Bowman's glands.** Found in olfactory epithelium.

### Solution
1. **Bowman's glands** are found in the **olfactory epithelium** — they secrete mucus to keep the olfactory epithelium moist.

**Final answer:** (b) Olfactory epithelium""",

    "neet-pyq-2006-aipmt-main-094": r"""### Concept
**Chemical Bonding → Not correct statement.** Every $\mathrm{AB_5}$ molecule does NOT have square pyramid structure.

### Solution
1. An $\mathrm{AB_5}$ molecule generally has a **trigonal bipyramidal** structure (sometimes distorted to square pyramidal due to a lone pair).
2. Hence "Every $\mathrm{AB_5}$ molecule does in fact have square pyramid structure" is **not correct**.

**Final answer:** (d) Every AB₅ molecule does in fact have square pyramid structure.""",

    "neet-pyq-2006-aipmt-main-103": r"""### Concept
**P-Block Elements → Most basic oxide.** $\mathrm{Bi_2O_3}$.

### Solution
1. $\mathrm{SeO_2}$ — acidic; $\mathrm{Al_2O_3}$ — amphoteric; $\mathrm{Sb_2O_3}$ — amphoteric; $\mathrm{Bi_2O_3}$ — **basic** (down Group 15, the oxides become more basic).
2. Hence **$\mathrm{Bi_2O_3}$** is the most basic oxide.

**Final answer:** (d) $\mathrm{Bi_2O_3}$""",

    "neet-pyq-2006-aipmt-main-108": r"""### Concept
**Alcohols, Phenols and Ethers → Alkanol formula.** $\mathrm{C_nH_{2n+2}O}$.

### Solution
1. All alkanols (alcohols) follow the general molecular formula **$\mathrm{C_nH_{2n+2}O}$**.

**Final answer:** (c) $\mathrm{C_nH_{2n+2}O}$""",

    "neet-pyq-2006-aipmt-main-115": r"""### Concept
**Biomolecules → Peptide hormone.** Glucagon.

### Solution
1. **Glucagon** is a single-chain **peptide** hormone of 29 amino acids, synthesised by the $\alpha$-cells of the islets of Langerhans.

**Final answer:** (b) Glucagon""",

    "neet-pyq-2006-aipmt-main-117": r"""### Concept
**Biomolecules → Human body does not produce.** Vitamins.

### Solution
1. **Vitamins** are **not produced** in the human body (mostly) and must be taken from an outside source (diet).

**Final answer:** (c) vitamins""",

    "neet-pyq-2006-aipmt-main-120": r"""### Concept
**Polymers → Copolymer.** Formed by condensation of adipic acid and hexamethylenediamine.

### Solution
1. The shown polymer (nylon-6,6) is formed by the condensation of **adipic acid and hexamethylenediamine** — it is a **copolymer**.

**Final answer:** (b) copolymer""",

    "neet-pyq-2006-aipmt-main-128": r"""### Concept
**Ionic Equilibrium → Buffer.** $\mathrm{HNO_2}$ (weak acid) + $\mathrm{NaNO_2}$ (its salt).

### Solution
1. **$\mathrm{HNO_2}$** is a weak acid and **$\mathrm{NaNO_2}$** is its salt — together they constitute an **acidic buffer**.

**Final answer:** (b) $\mathrm{HNO_2}$ and $\mathrm{NaNO_2}$""",

    "neet-pyq-2006-aipmt-main-129": r"""### Concept
**Solid State → Colour in alkali metal halides.** F-centres.

### Solution
1. **F-centres** are sites where anions are missing and electrons are present in their place — they are responsible for the **colour** in solid alkali metal halides.

**Final answer:** (b) F-centres""",

    "neet-pyq-2006-aipmt-main-134": r"""### Concept
**Solutions → Freezing point depression.** $\Delta T_f = K_f \cdot m$.

### Solution
1. Molality $= \dfrac{1}{250 \times 0.0512} = 0.0781\ \mathrm{m}$.
2. $\Delta T_f = K_f \cdot m = 5.12 \times 0.0781 = 0.4\ \mathrm{K}$.

**Final answer:** (b) 0.4 K""",

    "neet-pyq-2006-aipmt-main-136": r"""### Concept
**Structure of Atom → Orientation of orbital.** Governed by magnetic quantum number.

### Solution
1. The **orientation** of an atomic orbital is governed by the **magnetic quantum number** ($m_l$).

**Final answer:** (d) magnetic quantum number.""",

    "neet-pyq-2006-aipmt-main-144": r"""### Concept
**Alternating Current → Laminated transformer core.** To minimise eddy current losses.

### Solution
1. The core of a transformer is **laminated** to **minimise energy losses due to eddy currents**.

**Final answer:** (b) energy losses due to eddy currents may be minimised""",

    "neet-pyq-2006-aipmt-main-158": r"""### Concept
**Heat and Thermodynamics → Ratio of specific heats.** $C_P/C_V = 7/5$.

### Solution
1. $C_P = \dfrac72 R$; $C_V = C_P - R = \dfrac72 R - R = \dfrac52 R$.
2. $\dfrac{C_P}{C_V} = \dfrac{7/2}{5/2} = \dfrac75$.

**Final answer:** (b) 7/5""",

    "neet-pyq-2006-aipmt-main-173": r"""### Concept
**Waves → Beats per second.** $f_1 = 66$ Hz, $f_2 = 60$ Hz; beats $= 6$.

### Solution
1. Frequencies: $\dfrac{330}{5} = 66\ \mathrm{Hz}$ and $\dfrac{330}{5.5} = 60\ \mathrm{Hz}$.
2. Number of beats per second $= 66 - 60 = 6$.

**Final answer:** (a) 6""",

    "neet-pyq-2006-aipmt-main-178": r"""### Concept
**Atoms and Nuclei → Energy released in deuteron fusion.** $= 28 - 2 \times 2.2$.

### Solution
1. ${}_1^2\mathrm{H} + {}_1^2\mathrm{H} \to {}_2^4\mathrm{He} + \text{energy}$.
2. Energy released $= 28 - 2 \times 2.2 = 28 - 4.4 = 23.6\ \mathrm{MeV}$.

**Final answer:** (c) 23.6 MeV""",

    "neet-pyq-2006-aipmt-main-181": r"""### Concept
**Dual Nature of Radiation and Matter → Photon momentum.** $p = E/c$.

### Solution
1. Momentum of photon $p = \dfrac{E}{c} = \dfrac{1 \times 10^6 \times 1.6 \times 10^{-19}}{3 \times 10^8} = \dfrac{1.6 \times 10^{-13}}{3 \times 10^8} \approx 5.33 \times 10^{-22}\ \mathrm{kg\,m/s}$.
2. Approximating: **$5 \times 10^{-22}$**.

**Final answer:** (a) $5 \times 10^{-22}$""",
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
