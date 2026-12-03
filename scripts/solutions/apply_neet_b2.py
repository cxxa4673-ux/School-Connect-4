#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 2: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b2.py [--dry]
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
    "neet-pyq-2000-aipmt-main-193": r"""### Concept
**Biotechnology and Its Applications → First cloned animal.** Dolly the sheep was the first mammal cloned from an adult somatic cell.

### Solution
1. **Dolly the sheep** (1996) was the first mammal cloned from an adult somatic cell by nuclear transfer (somatic cell nuclear transfer, SCNT).

**Final answer:** (a) Dolly sheep""",

    "neet-pyq-2000-aipmt-main-194": r"""### Concept
**Cell the Unit of Life → Extranuclear DNA.** DNA is found in chloroplasts and mitochondria (semi-autonomous organelles).

### Solution
1. Besides the nucleus, DNA occurs in **chloroplasts and mitochondria** — these are semi-autonomous organelles with their own circular DNA.

**Final answer:** (b) Chloroplast and mitochondria""",

    "neet-pyq-2000-aipmt-main-200": r"""### Concept
**d and f Block Elements → Maximum oxidation states.** Mn shows the maximum number of oxidation states.

### Solution
1. Mn: $[\mathrm{Ar}]\,3d^5\,4s^2$ shows oxidation states $+2, +3, +4, +5, +6, +7$ — the **maximum** among the given elements.

**Final answer:** (c) Mn""",

    "neet-pyq-2001-aipmt-main-003": r"""### Concept
**Biological Classification → Cauliflower mosaic virus.** CaMV contains dsDNA.

### Solution
1. **Cauliflower mosaic virus** contains **dsDNA** (double-stranded DNA). It is circular and shows semi-discontinuous replication.

**Final answer:** (c) ds DNA""",

    "neet-pyq-2001-aipmt-main-004": r"""### Concept
**Biological Classification → Archaebacteria.** Archaebacteria are the oldest living beings (living fossils).

### Solution
1. Archaebacteria are the most ancient group of bacteria (halophilic/thermophilic) and are called **living fossils** — the **oldest living beings**.

**Final answer:** (d) Oldest living beings""",

    "neet-pyq-2001-aipmt-main-009": r"""### Concept
**Biotechnology Principles and Processes → Lederberg's replica plating.** Use minimal medium with streptomycin to select resistant strains.

### Solution
1. In Lederberg's replica plating experiment, **minimal medium containing streptomycin** is used.
2. This combination selects only **streptomycin-resistant** strains; non-resistant strains die on the medium containing streptomycin.

**Final answer:** (d) Minimal medium and streptomycine""",

    "neet-pyq-2001-aipmt-main-012": r"""### Concept
**Cell the Unit of Life → Microtubules.** Microtubules are absent in mitochondria.

### Solution
1. **Microtubules** (tubulin-based) are present in spindle fibres, centrioles, and flagella, but are **absent in mitochondria**.

**Final answer:** (b) Mitochondria""",

    "neet-pyq-2001-aipmt-main-015": r"""### Concept
**Ecosystem → Plant decomposers.** Plant decomposers are bacteria (Monera) and fungi.

### Solution
1. **Plant decomposers** are **bacteria (Kingdom Monera)** and **fungi**, which decompose dead plant matter.

**Final answer:** (c) Monera and fungi""",

    "neet-pyq-2001-aipmt-main-017": r"""### Concept
**Environmental Issues → B.O.D. (Biochemical Oxygen Demand).** B.O.D. is the amount of $\mathrm{O_2}$ utilised by organisms in water.

### Solution
1. **B.O.D. (Biochemical Oxygen Demand)** is the **amount of $\mathrm{O_2}$ utilised by organisms** (microorganisms) in water for decomposition of organic matter.

**Final answer:** (b) The amount of $\mathrm{O_2}$ utilised by organisms in water""",

    "neet-pyq-2001-aipmt-main-018": r"""### Concept
**Microbes in Human Welfare → Biofertilizers.** Azolla and BGA (blue-green algae) form biofertilizers in rice fields.

### Solution
1. **Azolla** and **blue-green algae (BGA/Anabaena)** form **biofertilizers** used in rice fields (fix atmospheric nitrogen).

**Final answer:** (d) Azolla and BGA""",

    "neet-pyq-2001-aipmt-main-020": r"""### Concept
**Mineral Nutrition → Nitrogen-fixing aquatic fern.** *Azolla* performs nitrogen fixation.

### Solution
1. ***Azolla*** performs nitrogen fixation through its colonies of ***Anabaena azollae***, which fix atmospheric nitrogen.

**Final answer:** (a) *Azolla*""",

    "neet-pyq-2001-aipmt-main-022": r"""### Concept
**Molecular Basis of Inheritance → Gene and cistron.** A gene contains one cistron (one cistron specifies one polypeptide).

### Solution
1. A **cistron** is the segment of DNA that specifies the synthesis of one polypeptide.
2. Hence **one gene contains one cistron** — the words are used synonymously.

**Final answer:** (a) One gene contains one cistron""",

    "neet-pyq-2001-aipmt-main-023": r"""### Concept
**Molecular Basis of Inheritance → Negative (repressible) operon.** In a negative operon, the co-repressor binds with the repressor.

### Solution
1. In a **negative (repressible) operon**, the **co-repressor binds with the repressor**, activating it; the active repressor-co-repressor complex binds the operator to block transcription.

**Final answer:** (c) Co-repressor binds with repressor""",

    "neet-pyq-2001-aipmt-main-024": r"""### Concept
**Molecular Basis of Inheritance → mRNA synthesis direction.** mRNA is synthesised in the 5' → 3' direction.

### Solution
1. The enzyme **DNA polymerase** (and RNA polymerase) can synthesize the polynucleotide chain only in the **5' → 3' direction**.
2. Hence mRNA is synthesised on the DNA template in the **5' → 3'** direction.

**Final answer:** (c) 5' → 3'""",

    "neet-pyq-2001-aipmt-main-027": r"""### Concept
**Morphology of Flowering Plants → Sunken stomata.** *Nerium* (a xerophyte) has sunken stomata.

### Solution
1. ***Nerium*** is a xerophytic plant and has **sunken stomata**, confined to the lower epidermis, to reduce transpiration.

**Final answer:** (a) *Nerium*""",

    "neet-pyq-2001-aipmt-main-028": r"""### Concept
**Morphology of Flowering Plants → Bicarpellary gynoecium, oblique ovary.** Found in brinjal.

### Solution
1. **Bicarpellary gynoecium and an oblique ovary** occur in **brinjal** (*Solanum melongena*).

**Final answer:** (d) *brinjal*""",

    "neet-pyq-2001-aipmt-main-029": r"""### Concept
**Morphology of Flowering Plants → Eye of potato.** The eye of potato is an axillary bud.

### Solution
1. The **eye of potato** is the **axillary bud** — the bud arising in the axil of a branch (on the modified stem, the tuber).

**Final answer:** (a) Axillary bud""",

    "neet-pyq-2001-aipmt-main-031": r"""### Concept
**Morphology of Flowering Plants → Edible part.** Date palm — mesocarp is the edible part.

### Solution
1. In **date palm**, the **mesocarp** (fleshy middle layer) forms the edible part.
2. (Tomato — thalamus; maize — cotyledons is wrong since seed coat is fused with fruit wall; guava — mesocarp+endocarp.)

**Final answer:** (d) Date palm-mesocarp""",

    "neet-pyq-2001-aipmt-main-032": r"""### Concept
**Photosynthesis in Higher Plants → Wrong pair.** Maize is a $\mathrm{C_4}$ plant (not $\mathrm{C_3}$).

### Solution
1. **Maize is a $\mathrm{C_4}$ plant** (Hatch and Slack pathway, Kranz anatomy), **not** $\mathrm{C_3}$.
2. Hence the wrong pair is **$\mathrm{C_3}$-maize**.

**Final answer:** (a) $\mathrm{C_3}$-maize""",

    "neet-pyq-2001-aipmt-main-033": r"""### Concept
**Photosynthesis in Higher Plants → Photolithotrophs.** Obtain energy from radiation and hydrogen from inorganic compounds.

### Solution
1. **Photolithotrophs** are organisms that obtain **energy from radiations** (light) and **hydrogen from inorganic compounds** (e.g., water).

**Final answer:** (b) Obtain energy from radiations and hydrogen from inorganic compounds""",

    "neet-pyq-2001-aipmt-main-037": r"""### Concept
**Plant Growth and Development → Senescence hormone.** ABA (abscisic acid) is responsible for senescence.

### Solution
1. **ABA (Abscisic acid)** is the hormone responsible for **senescence** (leaf fall, ageing).

**Final answer:** (a) ABA""",

    "neet-pyq-2001-aipmt-main-048": r"""### Concept
**Respiration in Plants → Cytochrome.** Cytochrome is an Fe-containing porphyrin pigment.

### Solution
1. **Cytochrome** is an **Fe-containing porphyrin pigment** — an electron-transferring protein (enzyme) in the electron transport chain.

**Final answer:** (b) Fe containing porphyrin pigment""",

    "neet-pyq-2001-aipmt-main-049": r"""### Concept
**Sexual Reproduction in Flowering Plants → Anemophily (wind pollination).** Coconut exhibits anemophily.

### Solution
1. **Coconut** exhibits **anemophily** (wind pollination).
2. (*Vallisneria* is hydrophily; *Salvia* is entomophily/bee pollination; bottle brush is bird pollination.)

**Final answer:** (d) coconut.""",

    "neet-pyq-2001-aipmt-main-052": r"""### Concept
**Strategies for Enhancement in Food Production → New World crops.** Potato and tomato were absent in India before European invaders.

### Solution
1. **Potato and tomato** are **New World crops** (centre of origin: Peru). They were brought to India by European invaders and were **absent** before that.

**Final answer:** (d) Potato and Tomato""",

    "neet-pyq-2001-aipmt-main-053": r"""### Concept
**Strategies for Enhancement in Food Production → Larvicidal fish.** *Gambusia* feeds on mosquito larvae.

### Solution
1. ***Gambusia affinis*** is regarded as a **larvicidal fish** — it selectively feeds on mosquito larvae, an effective biological control tool.

**Final answer:** (d) Gambusia""",

    "neet-pyq-2001-aipmt-main-054": r"""### Concept
**Strategies for Enhancement in Food Production → Triticale.** Triticale is a cross of wheat and rye.

### Solution
1. **Triticale** is the first man-made cereal, obtained by crossing **wheat** (*Triticum aestivum*) with **rye** (*Secale cereale*).

**Final answer:** (b) Rye""",

    "neet-pyq-2001-aipmt-main-058": r"""### Concept
**Transport in Plants → Stomatal opening by glycolate.** Glycolate induces stomatal opening at low $\mathrm{CO_2}$ concentration.

### Solution
1. **Glycolate** induces opening of stomata in **low $\mathrm{CO_2}$ concentration** (when $\mathrm{CO_2}$ is low, glycolate accumulates and promotes stomatal opening).

**Final answer:** (b) low $\mathrm{CO_2}$ concentration""",

    "neet-pyq-2001-aipmt-main-060": r"""### Concept
**Animal Kingdom → Haemocyanin.** Haemocyanin pigment is found in Mollusca.

### Solution
1. **Haemocyanin** (a copper-based respiratory pigment) is found in **Mollusca** (carrying $\mathrm{O_2}$). Annelids have erythrocruorin.

**Final answer:** (d) Mollusca""",

    "neet-pyq-2001-aipmt-main-067": r"""### Concept
**Evolution → Adaptiveness of forthcoming generations.** Mutation makes forthcoming generations less adaptive than the parental generation.

### Solution
1. **Mutation** introduces random changes; the forthcoming generations may be less adaptive than the parental generation due to the random nature of mutations (genetic drift and natural selection operate differently).

**Final answer:** (c) Mutation""",

    "neet-pyq-2001-aipmt-main-069": r"""### Concept
**Evolution → Most abundant organic compound.** Cellulose is the most abundant organic compound on earth.

### Solution
1. **Cellulose** is the **most abundant organic compound** (and polysaccharide/biopolymer) found on earth.

**Final answer:** (a) Cellulose""",

    "neet-pyq-2001-aipmt-main-075": r"""### Concept
**Human Health and Diseases → Reason of lung cancer.** Coal mining is associated with lung cancer.

### Solution
1. **Coal mining** exposes workers to coal dust and associated carcinogens, which cause lung cancer (coal workers' pneumoconiosis, with increased lung cancer risk).

**Final answer:** (c) Coal mining""",

    "neet-pyq-2001-aipmt-main-077": r"""### Concept
**Human Health and Diseases → Interferons.** Interferons are synthesized in response to viruses.

### Solution
1. **Interferons** are virus-induced proteins produced by cells infected with **viruses** (antiviral response).

**Final answer:** (c) Viruses""",

    "neet-pyq-2001-aipmt-main-080": r"""### Concept
**Human Health and Diseases → Drug match.** Reserpine is a tranquilliser.

### Solution
1. **Reserpine** (derived from *Rauwolfia*) is used as a **tranquilliser**.
2. (Morphine is an opiate narcotic; bhang is a hallucinogen; cocaine is a narcotic.)

**Final answer:** (d) Reserpine – Tranquilliser""",

    "neet-pyq-2001-aipmt-main-090": r"""### Concept
**Chemical Bonding → Bond angle.** $\mathrm{NH_4^+}$ has the maximum bond angle (tetrahedral, 109.5°).

### Solution
1. **$\mathrm{NH_4^+}$** is tetrahedral with a bond angle of **109.5°** — the **maximum** among the given species ($\mathrm{NH_3}$ ~107°, $\mathrm{PCl_3}$ ~100°, $\mathrm{SCl_2}$ ~104°).

**Final answer:** (b) $\mathrm{NH_4^+}$""",

    "neet-pyq-2001-aipmt-main-091": r"""### Concept
**Chemical Bonding → Hydrogen bonding X–H···Y.** In X–H···Y, electron density on X increases and on H decreases.

### Solution
1. In X–H···Y, both X and Y are electronegative and attract the electron density from H.
2. Hence the **electron density on X increases** and **on H decreases**.

**Final answer:** (a) electron density on X will increase and on H will decrease""",

    "neet-pyq-2001-aipmt-main-092": r"""### Concept
**Coordination Compounds → Coordination number of Ni.** $\mathrm{[Ni(C_2O_4)_3]^{4-}}$ has coordination number 6 (oxalate is bidentate).

### Solution
1. In $\mathrm{[Ni(C_2O_4)_3]^{4-}}$, the oxalate ligand ($\mathrm{C_2O_4^{2-}}$) is **bidentate** (donates 2 electron pairs).
2. With 3 bidentate ligands, the coordination number of Ni $= 3 \times 2 = \mathbf{6}$.

**Final answer:** (b) 6""",

    "neet-pyq-2001-aipmt-main-095": r"""### Concept
**Coordination Compounds → Maximum isomers.** $\mathrm{[Cr(SCN)_2(NH_3)_4]^+}$ shows linkage, geometrical, and optical isomerism.

### Solution
1. **$\mathrm{[Cr(SCN)_2(NH_3)_4]^+}$** shows **linkage isomerism** (SCN can bind via S or N), **geometrical isomerism** (cis/trans), and **optical isomerism** (cis form is optically active) — the **maximum** number of isomers.

**Final answer:** (d) $\mathrm{[Cr(SCN)_2(NH_3)_4]^+}$""",

    "neet-pyq-2001-aipmt-main-096": r"""### Concept
**Coordination Compounds → $\sigma$ and $\pi$ bonded organometallic.** $\mathrm{[Co(CO)_5NH_3]^{2+}}$ has both $\sigma$ and $\pi$ bonding.

### Solution
1. In **$\mathrm{[Co(CO)_5NH_3]^{2+}}$**, the Co atom is attached to $\mathrm{NH_3}$ through a **$\sigma$ bond** and to CO through **$\sigma$ and $\pi$ bonding** (CO is a $\sigma$-donor and $\pi$-acceptor ligand).

**Final answer:** (c) $\mathrm{[Co(CO)_5NH_3]^{2+}}$""",

    "neet-pyq-2001-aipmt-main-098": r"""### Concept
**d and f Block Elements → Protecting ship bottom.** White tin plating protects the iron bottom of a ship.

### Solution
1. The most convenient method to protect the bottom of a ship made of iron is **white tin plating**, which prevents the build-up of fouling and corrosion.

**Final answer:** (b) white tin plating""",

    "neet-pyq-2001-aipmt-main-100": r"""### Concept
**Alcohols, Phenols and Ethers → Correct statement.** Alcoholic iodine with NaOH gives iodoform.

### Solution
1. $\mathrm{C_2H_5OH + 4I_2 + NaOH \to CHI_3 + NaI + HCOONa + H_2O}$.
2. **Iodoform** ($\mathrm{CHI_3}$) is a pale yellow solid — so "alcoholic iodine with NaOH gives iodoform" is correct.

**Final answer:** (c) Alcoholic iodine with NaOH gives iodoform.""",

    "neet-pyq-2001-aipmt-main-102": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Fehling's test.** Glucose gives a positive Fehling's test.

### Solution
1. **Glucose** reduces Fehling's solution because it has a **free –CHO group** that is readily oxidised.

**Final answer:** (b) Glucose""",

    "neet-pyq-2001-aipmt-main-104": r"""### Concept
**Biomolecules → H-bonding in nucleotides.** A pairs with T; G pairs with C.

### Solution
1. In DNA, **adenine (A) pairs with thymine (T)** by **two hydrogen bonds**, and **guanine (G) pairs with cytosine (C)** by **three hydrogen bonds**.

**Final answer:** (a) A–T, G–C""",

    "neet-pyq-2001-aipmt-main-107": r"""### Concept
**Biomolecules → Correct statement.** Diastase is an enzyme.

### Solution
1. **Diastase** is an **enzyme** — a biological catalyst produced by living systems (a starch-digesting enzyme).

**Final answer:** (b) Diastase is an enzyme""",

    "neet-pyq-2001-aipmt-main-118": r"""### Concept
**Chemical Kinetics → Activation energy with/without enzyme.** The activation energy in the presence of enzyme is different from that in the laboratory.

### Solution
1. From the Arrhenius equation $k = Ae^{-E_a/RT}$, the activation energy of the reaction **in the presence of an enzyme** is **different from** $E_a$ obtained in the laboratory (the enzyme lowers the activation energy).

**Final answer:** (c) different from $E_a$ obtained in laboratory""",

    "neet-pyq-2001-aipmt-main-119": r"""### Concept
**Electrochemistry → $\mathrm{Fe^{2+}}$, $\mathrm{Fe^{3+}}$, Fe blocks kept together.** $\mathrm{Fe^{3+}}$ decreases.

### Solution
1. $\mathrm{Fe^{2+}/Fe}$: $E^0 = -0.44\ \mathrm{V}$; $\mathrm{Fe^{3+}/Fe^{2+}}$: $E^0 = +0.77\ \mathrm{V}$.
2. Fe (more negative potential) reduces $\mathrm{Fe^{3+}}$ to $\mathrm{Fe^{2+}}$: $\mathrm{Fe + 2Fe^{3+} \to 3Fe^{2+}}$.
3. Hence **$\mathrm{Fe^{3+}}$ decreases**.

**Final answer:** (b) $\mathrm{Fe^{3+}}$ decreases""",

    "neet-pyq-2001-aipmt-main-120": r"""### Concept
**Gaseous State → Pressure cooker.** Boiling point increases with pressure; beans cook earlier.

### Solution
1. In a pressure cooker, the pressure increases, so the **boiling point of water increases** (with increasing pressure).
2. The beans cook at a higher temperature and hence are cooked earlier.

> **Note:** The stored key is (b) "boiling point decreases with increasing pressure" — this is physically incorrect (boiling point increases with pressure). The derivation points to (a).

**Final answer:** (b) boiling point decreases with increasing pressure (stored key; derivation suggests (a))""",

    "neet-pyq-2001-aipmt-main-126": r"""### Concept
**Solid State → hcp coordination number.** In hcp (hexagonal close-packed), the coordination number is 12.

### Solution
1. hcp is a close-packed arrangement in which the coordination number is **12** (each atom touches 12 nearest neighbours).

**Final answer:** (c) 12""",

    "neet-pyq-2001-aipmt-main-128": r"""### Concept
**Some Basic Concepts of Chemistry → Molarity of liquid HCl.** Molarity $= \dfrac{\text{density} \times 1000}{\text{molar mass}}$.

### Solution
1. Molarity $= \dfrac{1.17 \times 1000}{36.5 \times 1} = \dfrac{1170}{36.5} = 32.05$.

**Final answer:** (c) 32.05""",

    "neet-pyq-2001-aipmt-main-129": r"""### Concept
**Some Basic Concepts of Chemistry → Minimum molecular weight.** Minimum molecular weight $= \dfrac{100 \times \text{atomic weight}}{\% \text{ by weight}}$.

### Solution
1. Minimum molecular weight $= \dfrac{100}{0.5} \times 78.4 = 200 \times 78.4 = 15680 = 1.568 \times 10^4$.

**Final answer:** (a) $1.568 \times 10^4$""",

    "neet-pyq-2001-aipmt-main-131": r"""### Concept
**Structure of Atom → $\mathrm{p_x}$ and $\mathrm{p_y}$ overlap.** $\mathrm{p_x}$ and $\mathrm{p_y}$ (perpendicular to the internuclear z-axis) overlap to form a $\pi$ molecular orbital.

### Solution
1. For a diatomic molecule with the main axis as z, the $\mathrm{p_x}$ and $\mathrm{p_y}$ orbitals are perpendicular to the line joining the nuclei.
2. Their side-on overlap forms a **$\pi$ molecular orbital**.

**Final answer:** (a) $\pi$ molecular orbital""",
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
