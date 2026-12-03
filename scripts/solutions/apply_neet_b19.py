#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 19: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b19.py [--dry]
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
    "neet-pyq-2015-07-25-aipmt-re-test-055": r"""### Concept
**Sexual Reproduction in Flowering Plants → Coconut water.** Free nuclear endosperm.

### Solution
1. **Coconut water** from a tender coconut is the **free nuclear endosperm** (used as the liquid endosperm of the coconut).

**Final answer:** (d) free nuclear endosperm.""",

    "neet-pyq-2015-07-25-aipmt-re-test-057": r"""### Concept
**Sexual Reproduction in Flowering Plants → Parthenocarpic fruit.** Banana.

### Solution
1. **Parthenocarpic fruits** are formed without fertilisation (seedless). **Banana** is a naturally parthenocarpic fruit.

**Final answer:** (b) Banana""",

    "neet-pyq-2015-07-25-aipmt-re-test-058": r"""### Concept
**Strategies for Enhancement in Food Production → Protoplast.** Without cell wall.

### Solution
1. A **protoplast** is a cell **without a cell wall** (the plasma membrane is retained).

**Final answer:** (d) without cell wall""",

    "neet-pyq-2015-07-25-aipmt-re-test-060": r"""### Concept
**Transport in Plants → Xylem water column.** Tensile strength of water.

### Solution
1. A column of water within xylem vessels of tall trees does not break under its weight because of the **tensile strength of water** (cohesion-tension).

**Final answer:** (d) tensile strength of water.""",

    "neet-pyq-2015-07-25-aipmt-re-test-061": r"""### Concept
**Transport in Plants → Root pressure.** Active absorption.

### Solution
1. **Root pressure** develops due to **active absorption** (expenditure of energy for ion movement into roots, creating osmotic pressure).

**Final answer:** (b) active absorption""",

    "neet-pyq-2015-07-25-aipmt-re-test-062": r"""### Concept
**Animal Kingdom → Meshwork of cells, food-filtering flagellated cells.** Porifera.

### Solution
1. Body having a **meshwork of cells**, internal cavities lined with **food-filtering flagellated cells** (choanocytes) and **indirect development** are characteristics of **Porifera**.

**Final answer:** (d) Porifera.""",

    "neet-pyq-2015-07-25-aipmt-re-test-064": r"""### Concept
**Animal Kingdom → Jawless fish, ammocoetes larvae.** *Petromyzon*.

### Solution
1. A **jawless fish** that lays eggs in fresh water, whose **ammocoetes larvae** after metamorphosis return to the ocean, is ***Petromyzon*** (sea lamprey).

**Final answer:** (b) *Petromyzon*""",

    "neet-pyq-2015-07-25-aipmt-re-test-066": r"""### Concept
**Body Fluids and Circulation → Second heart sound.** Semilunar valve closure.

### Solution
1. The **second heart sound** (dup) is heard when **semilunar valves close down** after blood flows from ventricles into vessels.

**Final answer:** (d) Semilunar valves close down after the blood flows into vessels from ventricles.""",

    "neet-pyq-2015-07-25-aipmt-re-test-067": r"""### Concept
**Breathing and Exchange of Gases → Reduced alveolar surface.** Emphysema.

### Solution
1. In **emphysema**, the alveolar surface area involved in gas exchange is drastically reduced due to damage in the alveolar walls.

**Final answer:** (d) Emphysema""",

    "neet-pyq-2015-07-25-aipmt-re-test-068": r"""### Concept
**Chemical Coordination and Integration → Hormone synthesized elsewhere, stored in master gland.** ADH.

### Solution
1. **Antidiuretic hormone (ADH)** is synthesized by the **hypothalamus** but **stored and released by the posterior pituitary** (master gland).

**Final answer:** (c) Antidiuretic hormone""",

    "neet-pyq-2015-07-25-aipmt-re-test-069": r"""### Concept
**Chemical Coordination and Integration → Not involved in sugar metabolism.** Aldosterone.

### Solution
1. **Aldosterone** regulates **Na⁺ and K⁺** balance (salt/water), **not sugar metabolism** — insulin, glucagon, cortisone are involved in sugar metabolism.

**Final answer:** (d) Aldosterone""",

    "neet-pyq-2015-07-25-aipmt-re-test-070": r"""### Concept
**Digestion and Absorption → Primary vs permanent dentition.** Premolars absent.

### Solution
1. The dental formula of milk teeth is $2102/2102$ — **premolars are absent** in primary (milk) dentition.

**Final answer:** (d) Premolars""",

    "neet-pyq-2015-07-25-aipmt-re-test-074": r"""### Concept
**Excretory Products → Why urine is acidic.** H⁺ actively secreted.

### Solution
1. Human urine is usually acidic because **hydrogen ions (H⁺) are actively secreted** into the filtrate.

**Final answer:** (b) hydrogen ions are actively secreted into the filtrate""",

    "neet-pyq-2015-07-25-aipmt-re-test-080": r"""### Concept
**Human Reproduction → Meiosis-II completion in females.** Fertilisation.

### Solution
1. In human females, **meiosis-II is not completed until fertilisation** occurs (the secondary oocyte completes it only after sperm entry).

**Final answer:** (d) fertilisation""",

    "neet-pyq-2015-07-25-aipmt-re-test-081": r"""### Concept
**Human Reproduction → Ectopic pregnancy.** Implantation outside uterus.

### Solution
1. **Ectopic pregnancies** refer to **implantation of the embryo at a site other than the uterus** (e.g. fallopian tube).

**Final answer:** (d) implantation of embryo at site other than uterus.""",

    "neet-pyq-2015-07-25-aipmt-re-test-082": r"""### Concept
**Human Reproduction → Acellular layer in antral follicle.** Zona pellucida.

### Solution
1. **Zona pellucida** is the **acellular** layer in an antral follicle (formed around the secondary oocyte).

**Final answer:** (b) Zona pellucida""",

    "neet-pyq-2015-07-25-aipmt-re-test-084": r"""### Concept
**Locomotion and Movement → Not a function of skeleton.** Production of body heat.

### Solution
1. **Production of body heat** is caused by metabolism (respiration), **not** a function of the skeletal system (which supports, protects, moves, produces erythrocytes, stores minerals).

**Final answer:** (a) Production of body heat""",

    "neet-pyq-2015-07-25-aipmt-re-test-087": r"""### Concept
**Reproduction in Organisms → Not correctly matched.** Binary fission — *Sargassum*.

### Solution
1. **Binary fission** occurs in *Amoeba*, *Paramecium*, *Euglena* — **not** in *Sargassum* (a brown alga) — this pair is **not correctly matched**.

**Final answer:** (a) Binary fission | *Sargassum*""",

    "neet-pyq-2015-07-25-aipmt-re-test-095": r"""### Concept
**Coordination Compounds → [Fe(CN)₆]³⁻.** Hexacyanidoferrate (III).

### Solution
1. In $[\mathrm{Fe(CN)_6}]^{3-}$: $x - 6 = -3 \Rightarrow x = +3$; the name is **hexacyanidoferrate (III) ion**.

**Final answer:** (c) hexacyanidoferrate (III) ion""",

    "neet-pyq-2015-07-25-aipmt-re-test-097": r"""### Concept
**D and F Block Elements → Least KMnO₄ oxidation.** FeSO₄.

### Solution
1. **FeSO₄** requires the **least amount of acidified KMnO₄** for complete oxidation (Fe²⁺ → Fe³⁺ involves only 1-electron change per mole).

**Final answer:** (d) $\mathrm{FeSO_4}$""",

    "neet-pyq-2015-07-25-aipmt-re-test-098": r"""### Concept
**D and F Block Elements → Gd (Z=64) configuration.** [Xe] 4f⁷ 5d¹ 6s².

### Solution
1. **Gadolinium (64)** has the configuration **$[\mathrm{Xe}]4f^7 5d^1 6s^2$** (half-filled 4f is favoured).

**Final answer:** (b) $[\mathrm{Xe}]4f^7 5d^1 6s^2$""",

    "neet-pyq-2015-07-25-aipmt-re-test-100": r"""### Concept
**P-Block Elements → Incorrect statement.** OF₂ is a fluoride of oxygen.

### Solution
1. **OF₂ (oxygen difluoride)** is a **fluoride of oxygen** (fluorine is more electronegative), **not** an oxide of fluorine — the statement is **incorrect**.

**Final answer:** (c) $\mathrm{OF_2}$ is an oxides of fluorine.""",

    "neet-pyq-2015-07-25-aipmt-re-test-104": r"""### Concept
**Processes of Isolation of Elements → Copper extraction.** Cu₂S reduces Cu₂O.

### Solution
1. In copper extraction from sulphide ore, the metal is finally obtained by reduction of cuprous oxide with **copper (I) sulphide**: $\mathrm{Cu_2S + 2Cu_2O \to 6Cu + SO_2}$.

**Final answer:** (b) copper (I) sulphide""",

    "neet-pyq-2015-07-25-aipmt-re-test-116": r"""### Concept
**Organic Compounds Containing Nitrogen → Amide synthesis.** Schotten-Baumann reaction.

### Solution
1. The reaction (amine + acid chloride → amide) is the **Schotten-Baumann reaction** — a method to synthesize amides from amines and acid chlorides.

**Final answer:** (c) Schotten-Baumann reaction""",

    "neet-pyq-2015-07-25-aipmt-re-test-117": r"""### Concept
**Organic Compounds Containing Nitrogen → Cannot prepare aniline.** Potassium phthalimide + chlorobenzene.

### Solution
1. **Arylhalides do not undergo nucleophilic substitution** with potassium phthalimide easily — so this method **cannot prepare aniline**.

**Final answer:** (c) potassium salt of phthalimide treated with chlorobenzene followed by hydrolysis with aqueous NaOH solution""",

    "neet-pyq-2015-07-25-aipmt-re-test-124": r"""### Concept
**Electrochemistry → Best conductor.** HCl.

### Solution
1. **HCl** completely dissociates into $\mathrm{H^+}$ and $\mathrm{Cl^-}$ ions — the best conductor (strong electrolyte) among the options.

**Final answer:** (a) Hydrochloric acid, HCl""",

    "neet-pyq-2015-07-25-aipmt-re-test-125": r"""### Concept
**Gaseous State → Ideal gas behaviour.** High temperature, low pressure.

### Solution
1. A real gas (like CO) obeys the ideal gas law most likely at **high temperature and low pressure** (intermolecular forces negligible).

**Final answer:** (d) high temperature and low pressures.""",

    "neet-pyq-2015-07-25-aipmt-re-test-129": r"""### Concept
**Solid State → Vacant space in bcc.** 32%.

### Solution
1. Packing efficiency of **bcc** lattice = **68%** → vacant space $= 100 - 68 = 32\%$.

**Final answer:** (c) 32%""",

    "neet-pyq-2015-07-25-aipmt-re-test-131": r"""### Concept
**Some Basic Concepts of Chemistry → Mole fraction in 1.00 m solution.** 0.0177.

### Solution
1. Moles of water in 1000 g $= 1000/18 = 55.56$ mol; mole fraction of solute $= 1/(55.56 + 1) = 1/56.56 \approx 0.0177$.

**Final answer:** (c) 0.0177""",

    "neet-pyq-2015-07-25-aipmt-re-test-134": r"""### Concept
**Structure of Atom → Increasing orbital energy (Ti, Z=22).** 3s 3p 4s 3d.

### Solution
1. Ti (22) $= 1s^2 2s^2 2p^6 3s^2 3p^6 4s^2 3d^2$; increasing energy order: **3s < 3p < 4s < 3d**.

**Final answer:** (c) 3s 3p 4s 3d""",

    "neet-pyq-2015-07-25-aipmt-re-test-142": r"""### Concept
**Electromagnetic Waves → 15 keV spectrum.** X-rays.

### Solution
1. Energy of **X-rays** is of the order **100 eV to 100 keV** — so 15 keV belongs to **X-rays**.

**Final answer:** (c) X-rays""",

    "neet-pyq-2015-07-25-aipmt-re-test-156": r"""### Concept
**Properties of Matter → Capillary tube shorter than h.** Rises to top, no overflow.

### Solution
1. If the capillary tube is shorter than $h$, **water rises up to the top of the tube and stays there without overflowing** (radius of curvature changes).

**Final answer:** (d) water rises upto the top of capillary tube and stays there without overflowing.""",

    "neet-pyq-2015-07-25-aipmt-re-test-176": r"""### Concept
**Semiconductor Electronics → Diode circuit current.** 30 mA.

### Solution
1. Potential across $R = 3.5 - 0.5 = 3.0\ \mathrm{V}$; $I = V/R = 3/100 = 30\ \mathrm{mA}$.

**Final answer:** (c) 30 mA""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-001": r"""### Concept
**Anatomy of Flowering Plants → Epidermal cells around guard cells.** Subsidiary cells.

### Solution
1. Specialised epidermal cells surrounding the **guard cells** are called **subsidiary cells** (accessory cells).

**Final answer:** (d) Subsidiary cells""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-005": r"""### Concept
**Biological Classification → Fungal cell wall.** Chitin.

### Solution
1. One of the major components of the cell wall of most fungi is **chitin**.

**Final answer:** (c) chitin""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-007": r"""### Concept
**Biological Classification → Chrysophytes, Euglenoids, etc.** Protista.

### Solution
1. **Chrysophytes, Euglenoids, Dinoflagellates and Slime moulds** are included in the Kingdom **Protista** (unicellular eukaryotes).

**Final answer:** (d) Protista.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-008": r"""### Concept
**Biological Classification → Wrong statement.** Eubacteria = true bacteria.

### Solution
1. **Eubacteria** are also called **true bacteria** — not false bacteria — the statement is **wrong**.

**Final answer:** (a) Eubacteria are also called false bacteria.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-015": r"""### Concept
**Biotechnology Principles → Taq polymerase.** *Thermus aquaticus*.

### Solution
1. The **Taq polymerase** enzyme is obtained from ***Thermus aquaticus*** (a thermophilic bacterium living in hot springs).

**Final answer:** (a) Thermus aquaticus""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-016": r"""### Concept
**Biotechnology Principles → Not a feature of plasmids.** Single-stranded.

### Solution
1. A plasmid is an extra-chromosomal, **double-stranded circular DNA** — **single-stranded** is **not** a feature.

**Final answer:** (a) Single-stranded""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-024": r"""### Concept
**Ecosystem → Term coined by.** A.G. Tansley.

### Solution
1. The term **ecosystem** was coined by **A.G. Tansley** (English botanist, pioneer of ecology).

**Final answer:** (d) A.G. Tansley""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-030": r"""### Concept
**Mineral Nutrition → Macronutrients.** Nitrogen, phosphorus, sulphur.

### Solution
1. **Nitrogen, phosphorus and sulphur** are all **macronutrients** (along with K, Ca, Mg).

**Final answer:** (b) Nitrogen, phosphorus, sulphur""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-033": r"""### Concept
**Molecular Basis of Inheritance → Lac operon inducer.** Lactose.

### Solution
1. In the **Lac operon**, **lactose** is the **inducer** — it binds with the repressor and inactivates it, allowing RNA polymerase access.

**Final answer:** (a) lactose""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-046": r"""### Concept
**Photosynthesis in Higher Plants → No photorespiration, high temp.** C₄.

### Solution
1. **C₄ plants** avoid photorespiratory losses, have improved water-use efficiency, high photosynthesis at high temperatures and efficient nitrogen utilisation (Kranz anatomy).

**Final answer:** (d) $\mathrm{C_4}$""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-048": r"""### Concept
**Plant Kingdom → Male gamete transport in bryophytes/pteridophytes.** Water.

### Solution
1. In **bryophytes and pteridophytes**, sperms are **flagellated** and require an external supply of **water** to reach the egg.

**Final answer:** (b) water""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-049": r"""### Concept
**Plant Kingdom → Correct statement.** *Sequoia* is one of the tallest trees.

### Solution
1. ***Sequoia sempervirens*** is one of the **tallest trees** — the correct statement.

**Final answer:** (a) *Sequoia* is one of the tallest trees.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-051": r"""### Concept
**Principles of Inheritance and Variation → Correct statements.** (a), (b) and (c).

### Solution
1. (a) Haemophilia — sex-linked recessive ✓; (b) Down's syndrome — aneuploidy (trisomy 21) ✓; (c) Phenylketonuria — autosomal recessive ✓; (d) Sickle cell anaemia — **autosomal** recessive, not X-linked ✗.
2. Correct: **(a), (b) and (c)**.

**Final answer:** (a) (a), (b) and (c) are correct""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-053": r"""### Concept
**Principles of Inheritance and Variation → Haemophilia.** X-linked recessive.

### Solution
1. **Haemophilia** is an **X-linked recessive gene disorder** (sex-linked recessive).

**Final answer:** (b) X-linked recessive gene disorder""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-058": r"""### Concept
**Sexual Reproduction in Flowering Plants → Not true.** Tapetum — nutrition, not dehiscence.

### Solution
1. **Tapetum** is important for the **nutrition and development of pollen grains** (source of sporopollenin precursors) — it does **not** help in dehiscence of anther — the statement is **not true**.

**Final answer:** (c) Tapetum helps in the dehiscence of anther.""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-060": r"""### Concept
**Sexual Reproduction in Flowering Plants → Proximal end of filament.** Thalamus.

### Solution
1. The **proximal end** of the filament of a stamen is attached to the **thalamus** (the distal end bears the anther).

**Final answer:** (b) thalamus or prtal""",

    "neet-pyq-2016-05-01-neet-ug-phase-i-aipmt-061": r"""### Concept
**Strategies for Enhancement in Food Production → Crop rotation with legume/grass.** Ley farming.

### Solution
1. A system of **rotating crops with legume or grass pasture** to improve soil structure and fertility is called **ley farming**.

**Final answer:** (c) Ley farming""",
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
