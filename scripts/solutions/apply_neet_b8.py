#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 8: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b8.py [--dry]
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
    "neet-pyq-2006-aipmt-main-182": r"""### Concept
**Dual Nature of Radiation and Matter → Discharge tube ionization.** Ionization produced by collisions between negative electrons and neutral atoms/molecules.

### Solution
1. In a discharge tube, ionization of the enclosed gas is produced due to collisions between **negative electrons and neutral atoms/molecules**.

**Final answer:** (c) negative electrons and neutral atoms/molecules""",

    "neet-pyq-2006-aipmt-main-185": r"""### Concept
**Semiconductor Electronics → Forward bias diode.** The p-side is at higher potential than the n-side.

### Solution
1. A diode is **forward biased** when the **p-side is at higher potential than the n-side** of the p-n junction (option (d) shows this).

**Final answer:** (d) [fig: p-side at higher potential than n-side]""",

    "neet-pyq-2006-aipmt-main-190": r"""### Concept
**Current Electricity → Electrolysis / E.C.E.** $m = ZIt$.

### Solution
1. $I = \dfrac{P}{V} = \dfrac{100}{125} = 0.8\ \mathrm{A}$.
2. Mass liberated $m = ZIt = (0.367 \times 10^{-6})(0.8)(60) = 17.6 \times 10^{-6}\ \mathrm{kg} = \mathbf{17.6\ mg}$.

**Final answer:** (a) 17.6 mg""",

    "neet-pyq-2006-aipmt-main-200": r"""### Concept
**Magnetism and Matter → Curie temperature.** Above it, ferromagnetic → paramagnetic.

### Solution
1. **Curie temperature** is the temperature above which a **ferromagnetic material becomes paramagnetic**.

**Final answer:** (c) ferromagnetic material becomes paramagnetic material""",

    "neet-pyq-2007-aipmt-main-016": r"""### Concept
**Environmental Issues → Chemical fertilizers.** Extensive use causes eutrophication.

### Solution
1. **Extensive use of chemical fertilizers may lead to eutrophication** of nearby water bodies (nutrient enrichment causing algal growth).

**Final answer:** (d) Extensive use of chemical fertilizers may lead to eutrophication of nearby water bodies""",

    "neet-pyq-2007-aipmt-main-022": r"""### Concept
**Mineral Nutrition → Micronutrients.** Ca is a macronutrient.

### Solution
1. Essential micronutrients: Fe, Mn, Zn, B, Cu, Mo. Macronutrients: C, H, N, P, S, **Ca**, K, Mg.
2. **Ca** is a **macronutrient**, **not** a micronutrient.

**Final answer:** (c) Ca""",

    "neet-pyq-2007-aipmt-main-026": r"""### Concept
**Organisms and Populations → Mean = Median.** Normal distribution.

### Solution
1. If the mean and median of a population are of the same value, a **normal distribution** is most likely to occur (symmetrical distribution).

**Final answer:** (a) A normal distribution""",

    "neet-pyq-2007-aipmt-main-028": r"""### Concept
**Photosynthesis in Higher Plants → C₄ pathway.** Malic acid forms in mesophyll.

### Solution
1. In C₄ plants, the **C₄ cycle** (malic acid formation during CO₂ fixation) occurs in the **mesophyll** cells; the C₃ cycle occurs in bundle sheath cells.

**Final answer:** (d) mesophyll.""",

    "neet-pyq-2007-aipmt-main-030": r"""### Concept
**Plant Growth and Development → Not correctly matched.** Gibberellic acid → Leaf fall (incorrect).

### Solution
1. **Gibberellic acid** stimulates cell growth/expansion of leaves and stem — it is **not** responsible for **leaf fall** (that is the function of abscisic acid).
2. Hence **Gibberellic acid - Leaf fall** is **not correctly matched**.

**Final answer:** (a) Gibberellic acid - Leaf fall""",

    "neet-pyq-2007-aipmt-main-031": r"""### Concept
**Plant Growth and Development → Opening of floral buds.** Autonomic movement of growth.

### Solution
1. Opening of floral buds into flowers is a type of **autonomic movement of growth** (due to differential growth — epinasty).

**Final answer:** (c) autonomic movement of growth""",

    "neet-pyq-2007-aipmt-main-033": r"""### Concept
**Plant Kingdom → Classification of algae.** Types of pigments.

### Solution
1. To classify algae into distinct groups, the **types of pigments present in the cell** should be chosen (e.g. Rhodophyceae — phycoerythrin; Chlorophyceae — chlorophyll).

**Final answer:** (d) Types of pigments present in the cell""",

    "neet-pyq-2007-aipmt-main-034": r"""### Concept
**Plant Kingdom → Flagellated male gametes.** *Riccia, Dryopteris*, *Cycas*.

### Solution
1. **Flagellated male gametes** (antherozoids) are present in all three of ***Riccia, Dryopteris* and *Cycas*** (mosses, pteridophytes, and gymnosperms respectively).

**Final answer:** (c) *Riccia, Dryopteris* and *Cycas*""",

    "neet-pyq-2007-aipmt-main-037": r"""### Concept
**Plant Kingdom → Prothallus of vascular cryptogam.** Antherozoids and eggs mature at different times → self-fertilization prevented.

### Solution
1. In the prothallus of a vascular cryptogam, antherozoids and eggs mature at different times (**protandry/protogyny**), so **self-fertilization is prevented**.

**Final answer:** (c) self fertilization is prevented""",

    "neet-pyq-2007-aipmt-main-039": r"""### Concept
**Principles of Inheritance and Variation → Skin colour.** Polygenic inheritance.

### Solution
1. Inheritance of skin colour in humans is controlled by three genes (A, B, C) — an example of **polygenic inheritance**.

**Final answer:** (b) Polygenic inheritance""",

    "neet-pyq-2007-aipmt-main-040": r"""### Concept
**Principles of Inheritance and Variation → Genotype from gametes.** AaBb produces AB, Ab, aB, ab.

### Solution
1. Sperms produced are AB, Ab, aB, ab (in equal proportions) — the person is **heterozygous for both loci**.
2. Corresponding genotype: **AaBb**.

**Final answer:** (a) AaBb""",

    "neet-pyq-2007-aipmt-main-046": r"""### Concept
**Sexual Reproduction in Flowering Plants → Male gametes.** Formed by division of the generative cell.

### Solution
1. In angiosperms, **male gametes** are formed by the division of the **generative cell** (a cell of the male gametophyte/pollen grain).

**Final answer:** (a) generative cell""",

    "neet-pyq-2007-aipmt-main-048": r"""### Concept
**Strategies for Enhancement in Food Production → Cattle cloning.** Eight-cell stage separation and culture.

### Solution
1. In cloning of cattle, a fertilized egg is taken out of the mother's womb and **in the eight-cell stage, cells are separated and cultured until small embryos are formed, which are implanted into the womb of other cows**.

**Final answer:** (c) In the eight cell stage, cells are separated and cultured until small embryos are formed which are implanted into the womb of other cows.""",

    "neet-pyq-2007-aipmt-main-051": r"""### Concept
**Strategies for Enhancement in Food Production → Bullock docile.** Lower blood testosterone.

### Solution
1. A **bullock** is castrated, so the secretion of **testosterone** is not adequate — hence it is **docile** compared to a bull (lower blood testosterone).

**Final answer:** (b) Lower levels of blood testosterone""",

    "neet-pyq-2007-aipmt-main-055": r"""### Concept
**Animal Kingdom → *Nereis*, scorpion, cockroach, silver fish.** All possess dorsal heart.

### Solution
1. *Nereis* (Annelida), scorpion, cockroach, and silver fish (Arthropoda) **all possess a dorsal heart**.

**Final answer:** (a) They all possess dorsal heart.""",

    "neet-pyq-2007-aipmt-main-056": r"""### Concept
**Animal Kingdom → Correctly matched pairs.** (i) Crocodile — 4-chambered heart; (iii) *Obelia* — metagenesis; (iv) Lemur — thecodont.

### Solution
1. Crocodile (Reptilia) — **4-chambered heart** ✓; Lemur (Mammalia) — teeth embedded in sockets (**thecodont**) ✓; *Obelia* (Coelenterata) — **metagenesis** ✓.
2. Sea urchin does **not** have parapodia. Correct pairs: **(i), (iii) and (iv)**.

**Final answer:** (d) (i), (iii) and (iv)""",

    "neet-pyq-2007-aipmt-main-057": r"""### Concept
**Animal Kingdom → Body feature and animal.** Ventral central nervous system — Leech.

### Solution
1. **Leech** has a **ventral central nervous system** (nerve ring and a solid, double, mid-ventral nerve cord).

**Final answer:** (a) Ventral central nervous system - Leech""",

    "neet-pyq-2007-aipmt-main-061": r"""### Concept
**Chemical Coordination and Integration → Calcium/phosphorus metabolism.** Parathyroid.

### Solution
1. **Parathyroid** gland disorders cause lowering of blood calcium level (raising nerve excitability and affecting calcium/phosphorus metabolism).

**Final answer:** (d) Parathyroid""",

    "neet-pyq-2007-aipmt-main-062": r"""### Concept
**Digestion and Absorption → Fat-soluble vitamin.** Retinol — Xerophthalmia.

### Solution
1. Fat-soluble vitamins are A, D, E, K. Deficiency of vitamin A (**retinol**) causes **xerophthalmia**.

**Final answer:** (a) Retinol - Xerophthalmia""",

    "neet-pyq-2007-aipmt-main-065": r"""### Concept
**Evolution → Similar species of different genealogy.** Convergent evolution.

### Solution
1. When two species of different genealogy come to resemble each other as a result of adaptation, the phenomenon is **convergent evolution** (analogous organs).

**Final answer:** (b) Convergent evolution""",

    "neet-pyq-2007-aipmt-main-067": r"""### Concept
**Evolution → Finches of Galapagos islands.** Biogeographical evolution.

### Solution
1. The finches of the **Galapagos islands** provide an evidence in favour of **biogeographical evolution** (Darwin's finches).

**Final answer:** (b) Biogeographical Evolution""",

    "neet-pyq-2007-aipmt-main-071": r"""### Concept
**Human Health and Diseases → Lysozyme.** Destroys certain types of bacteria.

### Solution
1. **Lysozyme** (present in perspiration, saliva, tears) is an antibacterial agent that destroys **certain types of bacteria**.

**Final answer:** (a) Certain types of bacteria""",

    "neet-pyq-2007-aipmt-main-074": r"""### Concept
**Locomotion and Movement → Anatomical correctness.** Floating ribs — 2 pairs.

### Solution
1. Collar bones (clavicle) — 2 pairs; salivary glands — 3 pairs; cranial nerves — 12 pairs. **Floating ribs** (11th and 12th) — **2 pairs** ✓.

**Final answer:** (d) Floating ribs - 2 pairs""",

    "neet-pyq-2007-aipmt-main-085": r"""### Concept
**P-Block Elements → Silicates.** Chain silicate anion: $(SiO_3^{2-})_n$.

### Solution
1. **$[\mathrm{SiO_3^{2-}}]_n$** and $[\mathrm{Si_4O_{11}}]^{6-}$ have a **chain structure** of silicates.

**Final answer:** (b) $(\mathrm{SiO_3^{2-}})_n$""",

    "neet-pyq-2007-aipmt-main-091": r"""### Concept
**Processes of Isolation of Elements → Roasting of sulphide ore.** Carbon and H₂ not suitable reducing agents for sulphides.

### Solution
1. Roasting sulphide ore to oxide is thermodynamically feasible ($\Delta G_f^\circ$ negative); $\Delta G_f^\circ$ of sulphide > those for $\mathrm{CS_2}$ and $\mathrm{H_2S}$.
2. **Carbon and hydrogen are NOT suitable reducing agents for metal sulphides** — this statement is **not true**.

**Final answer:** (d) Carbon and hydrogen are suitable reducing agents for metal sulphides.""",

    "neet-pyq-2007-aipmt-main-101": r"""### Concept
**Biomolecules → Water-soluble vitamin.** Vitamin B.

### Solution
1. **Vitamin B** is **water-soluble**; vitamins A, E, K are water-insoluble (fat-soluble).

**Final answer:** (d) Vitamin B""",

    "neet-pyq-2007-aipmt-main-110": r"""### Concept
**Organic Chemistry Basics → Nucleophilicity.** Increases down the group.

### Solution
1. Nucleophilicity increases down the periodic table: $\mathrm{I^- > Br^- > Cl^- > F^-}$.
2. Increasing order: $\mathrm{Cl^- < Br^- < I^-}$.

**Final answer:** (a) $\mathrm{Cl^- < Br^- < I^-}$""",

    "neet-pyq-2007-aipmt-main-114": r"""### Concept
**Electrochemistry → Equilibrium constant from $E^\circ$.** $\log K = \dfrac{nE^\circ}{0.0591}$.

### Solution
1. $\log K = \dfrac{nE^\circ}{0.0591} = \dfrac{2 \times 0.46}{0.0591} \approx 15.57$.
2. $K \approx 4.0 \times 10^{15}$.

**Final answer:** (c) $4.0 \times 10^{15}$""",

    "neet-pyq-2007-aipmt-main-115": r"""### Concept
**Electrochemistry → Fuel cell efficiency.** $\phi = \Delta G/\Delta H$.

### Solution
1. Efficiency of a fuel cell $\phi = \dfrac{\Delta G}{\Delta H} \times 100$.

**Final answer:** (b) $\Delta G/\Delta H$""",

    "neet-pyq-2007-aipmt-main-117": r"""### Concept
**Ionic Equilibrium → pOH.** $[\mathrm{H_3O^+}] = 1\times10^{-10}$ → pH = 10 → pOH = 4.

### Solution
1. $[\mathrm{H_3O^+}] = 1 \times 10^{-10} \Rightarrow \mathrm{pH} = 10$.
2. $\mathrm{pH} + \mathrm{pOH} = 14 \Rightarrow \mathrm{pOH} = 14 - 10 = 4.000$.

**Final answer:** (a) 4.000""",

    "neet-pyq-2007-aipmt-main-119": r"""### Concept
**Solid State → Packing fraction of simple cubic.** $\pi/6$.

### Solution
1. In a simple cubic lattice, packing fraction $= \dfrac{\pi}{6}$ (fraction of total volume occupied by atoms).

**Final answer:** (d) $\pi/6$""",

    "neet-pyq-2007-aipmt-main-127": r"""### Concept
**Alternating Current → Transformer efficiency.** $P_{out}/P_{in}$.

### Solution
1. $P_{out} = 100\ \mathrm{W}$; $P_{in} = V I = 220 \times 0.5 = 110\ \mathrm{W}$.
2. Efficiency $= \dfrac{100}{110} \times 100 \approx 90\%$.

**Final answer:** (b) 90%""",

    "neet-pyq-2007-aipmt-main-131": r"""### Concept
**Current Electricity → Power dissipated.** $P = V^2/R$.

### Solution
1. Power dissipated $= \dfrac{V^2}{R} = \dfrac{18^2}{6} = \dfrac{324}{6} = 54\ \mathrm{W}$.

**Final answer:** (b) 54""",

    "neet-pyq-2007-aipmt-main-133": r"""### Concept
**Electromagnetic Waves → E and B fields.** In phase and perpendicular.

### Solution
1. In electromagnetic waves, the electric and magnetic fields are **in phase and perpendicular to each other**.

**Final answer:** (c) in phase and perpendicular to each other""",

    "neet-pyq-2007-aipmt-main-137": r"""### Concept
**Magnetism and Matter → Nickel above Curie temperature.** Paramagnetism.

### Solution
1. Above the **Curie temperature**, a ferromagnetic material (nickel) becomes **paramagnetic**.

**Final answer:** (d) paramagnetism.""",

    "neet-pyq-2007-aipmt-main-139": r"""### Concept
**Moving Charges and Magnetism → Ammeter shunt.** $\dfrac{I}{I_s} = 1 + \dfrac{G}{S}$.

### Solution
1. $\dfrac{I}{I_s} = 1 + \dfrac{G}{S} \Rightarrow \dfrac{750}{100} = 1 + \dfrac{13}{S} \Rightarrow 7.5 - 1 = \dfrac{13}{S}$.
2. $S = \dfrac{13}{6.5} = 2\ \Omega$.

**Final answer:** (a) 2 Ω""",

    "neet-pyq-2007-aipmt-main-166": r"""### Concept
**Dual Nature of Radiation and Matter → Electron in magnetic field.** Circular orbit.

### Solution
1. With the electric field switched off and the magnetic field maintained, electrons (charged particles) move **in a circular orbit** under the magnetic force.

**Final answer:** (a) in a circular orbit""",

    "neet-pyq-2007-aipmt-main-168": r"""### Concept
**Semiconductor Electronics → Cubic crystal.** $a = b = c$; $\alpha = \beta = \gamma = 90°$.

### Solution
1. In a cubic crystal structure: **$a = b = c$ and $\alpha = \beta = \gamma = 90^\circ$**.

**Final answer:** (c) $a = b = c$ and $\alpha = \beta = \gamma = 90^\circ$""",

    "neet-pyq-2007-aipmt-main-169": r"""### Concept
**Semiconductor Electronics → Truth table.** $Y = A + B$.

### Solution
1. $Y' = \overline{A+B}$; $Y = \overline{Y'} = A + B$.
2. Truth table: $0+0=0$, $0+1=1$, $1+0=1$, $1+1=1$ — matches option (c).

**Final answer:** (c) [truth table: 0,0→0; 0,1→1; 1,0→1; 1,1→1]""",

    "neet-pyq-2007-aipmt-main-174": r"""### Concept
**Biological Classification → Ergot of rye.** *Claviceps*.

### Solution
1. **Ergot of rye** is caused by the ascomycete fungus ***Claviceps* (*Claviceps purpurea*)**.

**Final answer:** (a) *Claviceps*""",

    "neet-pyq-2007-aipmt-main-177": r"""### Concept
**Evolution → Human ancestors brain size > 1000 CC.** *Homo neanderthalensis*.

### Solution
1. Cranial capacities: *H. habilis* 680–720 cc; *H. erectus* ~900–1100 cc; ***H. neanderthalensis* 1300–1600 cc** — more than 1000 cc.

**Final answer:** (b) Homo neanderthalensis""",

    "neet-pyq-2007-aipmt-main-179": r"""### Concept
**Plant Growth and Development → Foolish seedling disease.** GA (gibberellic acid).

### Solution
1. **Bakanae (foolish seedling) disease** of rice is caused by *Gibberella fujikuroi*; Yabuta and Sumiki isolated **gibberellic acid (GA)** from it.

**Final answer:** (b) GA""",

    "neet-pyq-2007-aipmt-main-180": r"""### Concept
**Molecular Basis of Inheritance → One gene-one enzyme.** *Neurospora crassa*.

### Solution
1. Beadle and Tatum established the **one gene–one enzyme** hypothesis for the first time in ***Neurospora crassa*** (red bread mould).

**Final answer:** (b) *Neurospora crassa*""",

    "neet-pyq-2007-aipmt-main-181": r"""### Concept
**Body Fluids and Circulation → Aerobic glucose metabolism.** Red blood cells.

### Solution
1. **Mature mammalian red blood cells lack mitochondria**, so they **cannot metabolise glucose to CO₂ aerobically** — they rely on anaerobic glycolysis.

**Final answer:** (a) Red blood cells""",

    "neet-pyq-2007-aipmt-main-182": r"""### Concept
**Strategies for Enhancement in Food Production → Biodiesel source.** Pongamia.

### Solution
1. **Pongamia** (Kanjar) seed oil is utilized as a source of **biodiesel** in the Indian countryside (Pongamia and Jatropha are petrocrops).

**Final answer:** (a) Pongamia""",

    "neet-pyq-2007-aipmt-main-184": r"""### Concept
**Molecular Basis of Inheritance → Okazaki fragments.** Polymerize 5'→3'.

### Solution
1. DNA polymerase extends only in the **5'→3' direction**, so **Okazaki fragments** (on the lagging strand) **polymerize in the 5'→3' direction**, while the strand as a whole grows 3'→5'.

**Final answer:** (a) Polymerize in the 5'-3' direction and explain 3'-5' DNA replication""",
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
