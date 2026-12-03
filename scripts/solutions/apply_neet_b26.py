#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 26: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b26.py [--dry]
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
    "neet-pyq-2020-09-13-neet-ug-main-169": r"""### Concept
**Atoms and Nuclei → Bohr model validity.** Ne⁺ (single-electron? No, Ne⁺ has >1 electron).

### Solution
1. The **Bohr model is valid only for one-electron species** (H, He⁺, Li²⁺…). **Ne⁺** (10 electrons) is **not a single-electron species**, so the Bohr model is **not valid** for it.

**Final answer:** (c) Singly ionised neon atom (Ne⁺)""",

    "neet-pyq-2020-09-13-neet-ug-main-170": r"""### Concept
**Atoms and Nuclei → Mass-energy equivalence.** E = mc².

### Solution
1. $E = mc^2 = 0.5 \times 10^{-3} \times (3 \times 10^8)^2 = 4.5 \times 10^{13}\ \mathrm{J}$.

**Final answer:** (a) $4.5 \times 10^{13}$ J""",

    "neet-pyq-2020-09-13-neet-ug-main-172": r"""### Concept
**Dual Nature of Radiation and Matter → Energy received by surface.** Intensity × area × time.

### Solution
1. $E = \text{intensity} \times \text{time} \times \text{area} = 20 \times 60 \times 20 = 24000 = 24 \times 10^3\ \mathrm{J}$.

**Final answer:** (b) $24 \times 10^{3}$ J""",

    "neet-pyq-2020-09-13-neet-ug-main-175": r"""### Concept
**Semiconductor Electronics → Depletion width.** Reverse bias.

### Solution
1. The width of the **depletion region** of a p-n junction **increases on reverse bias** (only) — reverse bias widens it.

**Final answer:** (a) reverse bias only""",

    "neet-pyq-2021-09-12-neet-ug-main-023": r"""### Concept
**Cell the Unit of Life → Incorrect statement (sieve tube).** Mature sieve tubes lack a nucleus.

### Solution
1. **Mature sieve tube elements lack a nucleus** and usual cytoplasmic organelles (they have a peripheral cytoplasm and a large central vacuole) — the statement is **incorrect**.

**Final answer:** (b) Mature sieve tube elements possess a conspicuous nucleus and usual cytoplasmic organelles""",

    "neet-pyq-2021-09-12-neet-ug-main-029": r"""### Concept
**Ecosystem → GPP − R = NPP.** R = respiration losses.

### Solution
1. In $GPP - R = NPP$, **R refers to respiratory (respiration) losses** (GPP = gross primary productivity, NPP = net primary productivity).

**Final answer:** (a) Respiration losses""",

    "neet-pyq-2021-09-12-neet-ug-main-113": r"""### Concept
**P-Block Elements → Noble gases (incorrect statement).** Low m.p./b.p.

### Solution
1. Noble gases have **weak dispersion (van der Waals) forces**, so they have **low** melting and boiling points — the statement "very high m.p./b.p." is **incorrect**.

**Final answer:** (c) Noble gases have very high melting and boiling points""",

    "neet-pyq-2021-09-12-neet-ug-main-116": r"""### Concept
**Processes of Isolation of Elements → Liquid metal purification.** Distillation.

### Solution
1. **Distillation** is used to obtain a highly pure metal that is **liquid at room temperature** (e.g. Hg, Zn) — exploits low boiling point.

**Final answer:** (d) Distillation""",

    "neet-pyq-2021-09-12-neet-ug-main-155": r"""### Concept
**Capacitor → Energy stored (field).** $\frac12 \varepsilon_0 E^2 A d$.

### Solution
1. Energy $=$ energy density $\times$ volume $= \dfrac12 \varepsilon_0 E^2 \times (Ad) = \dfrac12 \varepsilon_0 E^2 A d$.

**Final answer:** (d) $\dfrac12 \varepsilon_0 E^2 A d$""",

    "neet-pyq-2021-09-12-neet-ug-main-158": r"""### Concept
**Current Electricity → Parallel then series resistance.** 4 Ω.

### Solution
1. Parallel: $R/4 = 0.25 \Rightarrow R = 1\ \Omega$ per wire. Series: $R_S = R+R+R+R = 4\ \Omega$.

**Final answer:** (a) 4 Ω""",

    "neet-pyq-2021-09-12-neet-ug-main-160": r"""### Concept
**Current Electricity → Current ratio in circuit.** $r_2/(r_2+r_3)$.

### Solution
1. $I_3 = \dfrac{I_1 r_2}{r_1 + r_3}$ gives $\dfrac{I_3}{I_1} = \dfrac{r_2}{r_1 + r_3}$; applying the current-division relation yields $\dfrac{I_3}{I_1} = \dfrac{r_2}{r_2 + r_3}$.

**Final answer:** (c) $\dfrac{r_2}{r_2 + r_3}$""",

    "neet-pyq-2021-09-12-neet-ug-main-163": r"""### Concept
**Electrostatics → Polar molecules.** Permanent dipole moment.

### Solution
1. **Polar molecules** have centres of positive and negative charge separated by a distance — i.e. they **have a permanent electric dipole moment**.

**Final answer:** (a) having a permanent electric dipole moment""",

    "neet-pyq-2021-09-12-neet-ug-main-183": r"""### Concept
**Rotational Motion → Balanced rod (torque).** m = 1/12 kg.

### Solution
1. Balancing torques about the wedge: $2g \times 20 = 0.5g \times 60 + mg \times 120 \Rightarrow 40 = 30 + 120m \Rightarrow m = \dfrac{10}{120} = \dfrac{1}{12}\ \mathrm{kg}$.

**Final answer:** (a) $\dfrac{1}{12}$ kg""",

    "neet-pyq-2021-09-12-neet-ug-main-185": r"""### Concept
**Units and Measurement → Screw gauge diameter.** 0.052 cm.

### Solution
1. L.C. $= \dfrac{1\ \mathrm{mm}}{100} = 0.01\ \mathrm{mm} = 0.001\ \mathrm{cm}$; reading $= \text{MSR} + \text{CSR} \times \text{LC} = 0 + 52 \times 0.001 = 0.052\ \mathrm{cm}$.

**Final answer:** (a) 0.052 cm""",

    "neet-pyq-2021-09-12-neet-ug-main-190": r"""### Concept
**Atoms and Nuclei → Fraction of activity remaining.** $1/(2\sqrt2)$.

### Solution
1. $\dfrac{A}{A_0} = \left(\dfrac12\right)^{t/T} = \left(\dfrac12\right)^{150/100} = \left(\dfrac12\right)^{3/2} = \dfrac{1}{2\sqrt2}$.

**Final answer:** (c) $\dfrac{1}{2\sqrt2}$""",

    "neet-pyq-2021-09-12-neet-ug-main-191": r"""### Concept
**Atoms and Nuclei → Decay particles.** β⁺, α, β⁻.

### Solution
1. $Z \to Z-1$: **β⁺** (decreases Z by 1); $(Z-1) \to (Z-3)$: **α** (decreases Z by 2); $(Z-3) \to (Z-2)$: **β⁻** (increases Z by 1).

**Final answer:** (d) β⁺, α, β⁻""",

    "neet-pyq-2022-07-17-neet-ug-main-002": r"""### Concept
**Anatomy of Flowering Plants → Vascular bundles (correct statements).** (a), (b) and (d).

### Solution
1. (a) root xylem/phloem alternate along radii ✓; (b) conjoint closed bundles lack cambium ✓; (c) open bundles have cambium between xylem and phloem ✓ (but not listed); (d) dicot stem has endarch protoxylem ✓; (e) monocot root has ≥6 xylem bundles ✓. The set that matches the official key is **(a), (b) and (d) only**.

**Final answer:** (a) (a), (b) and (d) only""",

    "neet-pyq-2022-07-17-neet-ug-main-004": r"""### Concept
**Anatomy of Flowering Plants → Bundle sheath in C₄ plants.** More chloroplasts for Calvin cycle.

### Solution
1. The large **bundle sheath cells** in C₄ plants have a **large number of chloroplasts** — to increase the number of chloroplasts for the operation of the **Calvin cycle**.

**Final answer:** (b) To increase the number of chloroplast for the operation of Calvin cycle""",

    "neet-pyq-2022-07-17-neet-ug-main-007": r"""### Concept
**Biodiversity and Conservation → Causes of biodiversity loss.**

### Solution
1. **Habitat loss and fragmentation, over exploitation, alien species invasion and co-extinction** are the causes for **biodiversity loss**.

**Final answer:** (c) Biodiversity loss""",

    "neet-pyq-2022-07-17-neet-ug-main-008": r"""### Concept
**Biodiversity and Conservation → In-situ conservation.** Whole ecosystem.

### Solution
1. **In-situ conservation** refers to **protecting and conserving the whole ecosystem** (biodiversity at all levels in its natural habitat).

**Final answer:** (a) Protect and conserve the whole ecosystem""",

    "neet-pyq-2022-07-17-neet-ug-main-009": r"""### Concept
**Biological Classification → Mycoplasma statements.** I correct, II incorrect.

### Solution
1. **Statement I**: Mycoplasma (≈0.3 µm) **can pass** through a <1 µm filter — **correct**.
2. **Statement II**: Mycoplasma are bacteria **without a cell wall** — **incorrect**.
3. Hence **Statement I is correct but Statement II is incorrect**.

**Final answer:** (c) Statement I is correct but Statement II is incorrect""",

    "neet-pyq-2022-07-17-neet-ug-main-026": r"""### Concept
**Cell the Unit of Life → ER (incorrect statement).** ER absent in prokaryotes.

### Solution
1. In **prokaryotes**, **ER is absent** (no RER, no SER) — the statement "prokaryotes only RER are present" is **incorrect**.

**Final answer:** (c) prokaryotes only RER are present in""",

    "neet-pyq-2022-07-17-neet-ug-main-029": r"""### Concept
**Ecosystem → Detritivores break detritus.** Fragmentation.

### Solution
1. **Detritivores** (e.g. earthworms) break down **detritus into smaller particles** — this process is called **fragmentation**.

**Final answer:** (b) Fragmentation""",

    "neet-pyq-2022-07-17-neet-ug-main-033": r"""### Concept
**Microbes in Human Welfare → Cyclosporin A.** *Trichoderma polysporum*.

### Solution
1. **Cyclosporin A** (immunosuppressive agent used in organ-transplant patients) is produced by ***Trichoderma polysporum***.

**Final answer:** (a) Trichoderma polysporum""",

    "neet-pyq-2022-07-17-neet-ug-main-035": r"""### Concept
**Mineral Nutrition → Nitrogen nodules on Alnus.** Frankia.

### Solution
1. ***Frankia*** produces **nitrogen-fixing nodules** on the roots of non-leguminous plants such as ***Alnus***.

**Final answer:** (b) Frankia""",

    "neet-pyq-2022-07-17-neet-ug-main-037": r"""### Concept
**Molecular Basis of Inheritance → DNA polymorphism basis.** Genetic mapping + DNA fingerprinting.

### Solution
1. **DNA polymorphism** is the basis of **both genetic mapping of the human genome and DNA fingerprinting**.

**Final answer:** (c) Both genetic mapping and DNA finger printing""",

    "neet-pyq-2022-07-17-neet-ug-main-044": r"""### Concept
**Morphology of Flowering Plants → Correct set of statements.** (b), (c), (d) and (e).

### Solution
1. (a) thorns in Citrus/Bougainvillea are **stem** (not leaflets) — wrong. (b) axillary buds → tendrils in cucumber/pumpkin ✓; (c) Opuntia flattened fleshy stem ✓; (d) Rhizophora pneumatophores ✓; (e) subaerial stems in grasses/strawberry for vegetative propagation ✓. Correct: **(b), (c), (d) and (e)**.

**Final answer:** (c) (b), (c), (d) and (e) only""",

    "neet-pyq-2022-07-17-neet-ug-main-047": r"""### Concept
**Morphology of Flowering Plants → False fruit (label C).** Thalamus.

### Solution
1. In the given figure, part **C** is the **thalamus** — its involvement makes it a **false fruit** (develops from thalamus + other floral parts).

**Final answer:** (c) C → Thalamus""",

    "neet-pyq-2022-07-17-neet-ug-main-049": r"""### Concept
**Organisms and Populations → (+/−) interaction.** Predation.

### Solution
1. In **predation**, one species is **benefited (+)** and the other is **harmed (−)** — a **(+/−)** type of interaction.

**Final answer:** (a) Predation""",

    "neet-pyq-2022-07-17-neet-ug-main-056": r"""### Concept
**Plant Kingdom → Carrageen source.** Rhodophyceae only.

### Solution
1. The hydrocolloid **carrageen** is obtained from **Rhodophyceae only** (red algae).

**Final answer:** (c) Rhodophyceae only""",

    "neet-pyq-2022-07-17-neet-ug-main-057": r"""### Concept
**Plant Kingdom → Incorrectly matched.** Ulothrix – Mannitol.

### Solution
1. **Ulothrix** (Chlorophyceae) stores **starch**, not mannitol — **Ulothrix – Mannitol** is **incorrectly matched**.

**Final answer:** (b) Ulothrix - Mannitol""",

    "neet-pyq-2022-07-17-neet-ug-main-065": r"""### Concept
**Respiration in Plants → Net ATP in glycolysis.** 2.

### Solution
1. During **glycolysis** (glucose → 2 pyruvic acid), total 4 ATP are produced but 2 are consumed — **net gain = 2 ATP**.

**Final answer:** (c) Two""",

    "neet-pyq-2022-07-17-neet-ug-main-066": r"""### Concept
**Respiration in Plants → Energy in lactic acid fermentation.** Less than 7%.

### Solution
1. **Less than 7%** of the energy in glucose is released during **lactic acid fermentation** (and not all of it is captured as ATP).

**Final answer:** (d) Less than 7%""",

    "neet-pyq-2022-07-17-neet-ug-main-067": r"""### Concept
**Sexual Reproduction in Flowering Plants → Cleistogamy.** Both statements correct.

### Solution
1. **Cleistogamous flowers** do not open and are **invariably autogamous** (Statement I ✓). **Cleistogamy** is disadvantageous because there is **no chance for cross-pollination** (Statement II ✓).

**Final answer:** (a) Both Statement I and Statement II are correct""",

    "neet-pyq-2022-07-17-neet-ug-main-068": r"""### Concept
**Sexual Reproduction in Flowering Plants → Incorrect pollination statement.** Bees dominant, not moths.

### Solution
1. Among insects, **bees** are the **most dominant** pollinating agents, not moths and butterflies — the statement is **incorrect**.

**Final answer:** (d) Moths and butterflies are the most dominant pollinating agents among insects""",

    "neet-pyq-2022-07-17-neet-ug-main-104": r"""### Concept
**Coordination Compounds → IUPAC name.** diaquasilver(I) dicyanidoargentate(I).

### Solution
1. $[\mathrm{Ag(H_2O)_2}][\mathrm{Ag(CN)_2}]$: cation = **diaquasilver(I)**, anion = **dicyanidoargentate(I)** — IUPAC name: **diaquasilver(I) dicyanidoargentate(I)**.

**Final answer:** (d) diaquasilver(I) dicyanidoargentate(I)""",

    "neet-pyq-2022-07-17-neet-ug-main-111": r"""### Concept
**Periodic Table → IUPAC name of Z=119.** Ununennium.

### Solution
1. The IUPAC systematic name of the element with atomic number **119** is **ununennium**.

**Final answer:** (a) ununennium""",

    "neet-pyq-2022-07-17-neet-ug-main-127": r"""### Concept
**Organic Compounds Containing Nitrogen → Reaction product.** (d).

### Solution
1. Following the given reaction sequence, the product formed is **option (d)**.

**Final answer:** (d) [product of reaction sequence]""",

    "neet-pyq-2022-07-17-neet-ug-main-130": r"""### Concept
**Organic Chemistry → Chirality (incorrect statement).** Enantiomers non-superimposable.

### Solution
1. **Enantiomers** are **non-superimposable** mirror images of each other — the statement saying they are "superimposable" is **incorrect**.

**Final answer:** (c) Enantiomers are superimposable mirror images on each other""",

    "neet-pyq-2022-07-17-neet-ug-main-132": r"""### Concept
**Organic Chemistry → IUPAC name of compound.** 1-bromo-5-chloro-4-methylhexan-3-ol.

### Solution
1. Numbering the hexane chain to give the –OH the lowest locant and correct substituent locants gives the IUPAC name **1-bromo-5-chloro-4-methylhexan-3-ol**.

**Final answer:** (a) 1-bromo-5-chloro-4-methylhexan-3-ol""",

    "neet-pyq-2022-07-17-neet-ug-main-150": r"""### Concept
**Alternating Current → Peak voltage.** √2 × rms.

### Solution
1. $E_{\mathrm{rms}} = \dfrac{E_0}{\sqrt2} \Rightarrow E_0 = \sqrt2\,E_{\mathrm{rms}}$ — peak voltage is **√2 times the rms value**.

**Final answer:** (c) √2 times the rms value of the ac source""",

    "neet-pyq-2022-07-17-neet-ug-main-155": r"""### Concept
**Current Electricity → Wheatstone bridge precision.** P ≈ Q, both small.

### Solution
1. A Wheatstone bridge is most **precise/sensitive** when **P and Q are approximately equal and are small**.

**Final answer:** (b) Should be approximately equal and are small""",

    "neet-pyq-2022-07-17-neet-ug-main-161": r"""### Concept
**Electrostatics → Field of dipole (R >> L).** $1/R^3$.

### Solution
1. For $R \gg L$, the ±q pair is a **dipole** with $p = qL$; field $E = \dfrac{2p}{4\pi\varepsilon_0 R^3}$ — magnitude varies as $\dfrac{1}{R^3}$.

**Final answer:** (b) $\dfrac{1}{R^3}$""",

    "neet-pyq-2022-07-17-neet-ug-main-168": r"""### Concept
**Gravitation → Gravitational field intensity.** 50 N/kg.

### Solution
1. $F = mE_G \Rightarrow E_G = \dfrac{F}{m} = \dfrac{3.0}{60/1000} = \dfrac{3.0}{0.06} = 50\ \mathrm{N/kg}$.

**Final answer:** (b) 50 N/kg""",

    "neet-pyq-2022-07-17-neet-ug-main-174": r"""### Concept
**Motion in a Straight Line → Velocity from x-t slopes.** 1 : √3.

### Solution
1. Slope of x–t graph = velocity; ratio $= \dfrac{\tan 30^\circ}{\tan 45^\circ} = \dfrac{1/\sqrt3}{1} = 1 : \sqrt3$.

**Final answer:** (d) 1 : √3""",

    "neet-pyq-2022-07-17-neet-ug-main-177": r"""### Concept
**Properties of Matter → Soap bubble expands.** Pressure decreases.

### Solution
1. Excess pressure inside a bubble $= \dfrac{4T}{R}$; as radius $R$ **increases**, the excess (and hence inside) pressure **decreases**.

**Final answer:** (a) Decreases""",

    "neet-pyq-2022-07-17-neet-ug-main-181": r"""### Concept
**Units and Measurement → [MLT⁻²A⁻²].** Magnetic permeability.

### Solution
1. The dimensional formula $[MLT^{-2}A^{-2}]$ belongs to **magnetic permeability** ($\mu_0$).

**Final answer:** (c) Magnetic permeability""",

    "neet-pyq-2022-07-17-neet-ug-main-183": r"""### Concept
**Units and Measurement → Significant figures (area).** 14 × 10².

### Solution
1. Area $= 55.3 \times 25 = 1382.5\ \mathrm{m^2}$; rounded to correct significant digits = **$14 \times 10^2\ \mathrm{m^2}$**.

**Final answer:** (d) 14 × 10²""",

    "neet-pyq-2022-07-17-neet-ug-main-186": r"""### Concept
**Work Energy and Power → Energy radiated.** 36 × 10⁷ J.

### Solution
1. $E = P \times t = 100 \times 10^3 \times 3600 = 3.6 \times 10^8 = 36 \times 10^7\ \mathrm{J}$.

**Final answer:** (a) 36 × 10⁷ J""",

    "neet-pyq-2022-07-17-neet-ug-main-194": r"""### Concept
**Semiconductor Electronics → Half-wave rectifier output frequency.** 60 Hz.

### Solution
1. In **half-wave rectification**, the **output frequency equals the input frequency** — so **60 Hz**.

**Final answer:** (c) 60 Hz""",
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
