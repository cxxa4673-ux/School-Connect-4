#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 22: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b22.py [--dry]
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
    "neet-pyq-2017-05-07-neet-ug-main-047": r"""### Concept
**Plant Kingdom → Colonial alga.** *Volvox*.

### Solution
1. ***Volvox*** is a motile **colonial** freshwater green alga — it forms spherical colonies.

**Final answer:** (a) *Volvox*""",

    "neet-pyq-2017-05-07-neet-ug-main-049": r"""### Concept
**Principles of Inheritance and Variation → Autosomal primary non-disjunction.** Down's Syndrome.

### Solution
1. **Down's Syndrome** is caused by **autosomal primary non-disjunction** of chromosome 21 (trisomy 21).

**Final answer:** (b) Down's Syndrome""",

    "neet-pyq-2017-05-07-neet-ug-main-053": r"""### Concept
**Respiration in Plants → Wrong statement about Krebs' cycle.** Acetyl CoA + oxaloacetic acid.

### Solution
1. The Krebs cycle begins with condensation of **acetyl CoA with oxaloacetic acid** (not pyruvic acid) to form citric acid — the given statement is **wrong**.

**Final answer:** (c) The cyclic starts with condensation of acetyl group (acetyl CoA) with pyruvic acid to yield citric acid.""",

    "neet-pyq-2017-05-07-neet-ug-main-056": r"""### Concept
**Sexual Reproduction in Flowering Plants → Functional megaspore.** Embryo sac.

### Solution
1. The **functional megaspore** in an angiosperm is the first cell of the female gametophyte — it develops into the **embryo sac**.

**Final answer:** (b) embryo sac""",

    "neet-pyq-2017-05-07-neet-ug-main-059": r"""### Concept
**Strategies for Enhancement in Food Production → Homozygous purelines in cattle.** Inbreeding.

### Solution
1. **Inbreeding** (mating of related individuals of the same breed) increases homozygosity — so homozygous purelines in cattle are obtained by **mating of related individuals of same breed**.

**Final answer:** (a) mating of related individuals of same breed""",

    "neet-pyq-2017-05-07-neet-ug-main-061": r"""### Concept
**Transport in Plants → Water potential of pure water.** Zero.

### Solution
1. By convention, the **water potential of pure water** (at standard temperature, no pressure) is **zero**.

**Final answer:** (d) zero""",

    "neet-pyq-2017-05-07-neet-ug-main-062": r"""### Concept
**Transport in Plants → Stomatal opening.** Radial cellulose microfibrils.

### Solution
1. **Radial orientation of cellulose microfibrils** in the cell wall of guard cells makes it easy for the **stomatal aperture to open**.

**Final answer:** (b) Radial orientation of cellulose microfibrils in the cell wall of guard cells""",

    "neet-pyq-2017-05-07-neet-ug-main-064": r"""### Concept
**Animal Kingdom → Order of Horse.** Perissodactyla.

### Solution
1. Horse: **Order – Perissodactyla**; Family – Equidae; Genus – Equus; Species – ferus.

**Final answer:** (a) Perissodactyla""",

    "neet-pyq-2017-05-07-neet-ug-main-066": r"""### Concept
**Animal Kingdom → Aquatic mammals.** Whales, Dolphins, Seals.

### Solution
1. **Whales, Dolphins and Seals** are the correct combination of **aquatic mammals** (Trygon and sharks are cartilaginous fishes).

**Final answer:** (b) Whales, Dolphins, Seals""",

    "neet-pyq-2017-05-07-neet-ug-main-067": r"""### Concept
**Body Fluids and Circulation → Hepatic portal vein.** Drains from intestine.

### Solution
1. In the hepatic portal system, the **hepatic portal vein drains blood to the liver from the intestine**.

**Final answer:** (c) intestine""",

    "neet-pyq-2017-05-07-neet-ug-main-071": r"""### Concept
**Chemical Coordination and Integration → Temporary endocrine gland.** Corpus luteum.

### Solution
1. The **corpus luteum** is a **temporary endocrine gland** formed in the ovary after ovulation (releases progesterone).

**Final answer:** (b) corpus luteum""",

    "neet-pyq-2017-05-07-neet-ug-main-074": r"""### Concept
**Digestion and Absorption → Pancreatic juice enzymes.** Lipase, Amylase, Trypsinogen, Procarboxypeptidase.

### Solution
1. Pancreatic juice contains **lipase, amylase, trypsinogen and procarboxypeptidase** (rennin and pepsin are gastric; maltase is intestinal).

**Final answer:** (c) Lipase, Amylase, Trypsinogen, Procarbo-xypeptidase""",

    "neet-pyq-2017-05-07-neet-ug-main-075": r"""### Concept
**Digestion and Absorption → Primary dentition (20 teeth).** Premolars absent.

### Solution
1. A child has **20 teeth** in primary dentition — the **premolars are absent** in milk teeth.

**Final answer:** (b) Pre-molars""",

    "neet-pyq-2017-05-07-neet-ug-main-078": r"""### Concept
**Human Health and Diseases → Transplant rejection.** Cell-mediated immune response.

### Solution
1. Transplantation rejections are due to the **cell-mediated immune response** (T-cells attack the graft).

**Final answer:** (a) Cell-mediated immune response""",

    "neet-pyq-2017-05-07-neet-ug-main-081": r"""### Concept
**Locomotion and Movement → Human ribs.** X=12, Y=7.

### Solution
1. Humans have **12 pairs of ribs**, of which **7 pairs (1st to 7th)** are **true ribs** — attached dorsally to the vertebral column and ventrally to the sternum.

**Final answer:** (d) X=12, Y=7; True ribs attached dorsally to vertebral column and ventrally to sternum""",

    "neet-pyq-2017-05-07-neet-ug-main-082": r"""### Concept
**Locomotion and Movement → Atlas-axis joint.** Synovial.

### Solution
1. The **pivot joint** between **atlas and axis** is a type of **synovial joint** (allowing free movement).

**Final answer:** (b) synovial joint""",

    "neet-pyq-2017-05-07-neet-ug-main-086": r"""### Concept
**Reproductive Health → Copper ions in IUD.** Suppress sperm motility.

### Solution
1. **Cu²⁺ ions** in copper-releasing IUDs **suppress sperm motility and fertilising capacity of sperms**.

**Final answer:** (a) They suppress sperm motility and fertilising capacity of sperms.""",

    "neet-pyq-2017-05-07-neet-ug-main-087": r"""### Concept
**Reproductive Health → STDs and causative agents.** (a)-(ii), (b)-(iii), (c)-(iv), (d)-(i).

### Solution
1. **Gonorrhea** – *Neisseria* (ii); **Syphilis** – *Treponema* (iii); **Genital Warts** – Human papilloma virus (iv); **AIDS** – HIV (i).
2. Matching: **(a) - (ii), (b) - (iii), (c) - (iv), (d) - (i)**.

**Final answer:** (c) (a) - (ii). (b) - (iii), (c) - (iv), (d) - (i)""",

    "neet-pyq-2017-05-07-neet-ug-main-090": r"""### Concept
**Structural Organisation in Animals → Frog heart continues to beat.** (c) and (d).

### Solution
1. The frog heart is **myogenic** (c) in nature and **autoexcitable** (d) — so it keeps beating when taken out of the body.

**Final answer:** (d) (c) and (d)""",

    "neet-pyq-2017-05-07-neet-ug-main-091": r"""### Concept
**Chemical Bonding → Same bond order.** CN⁻ and CO.

### Solution
1. **CN⁻** and **CO** have the same number of electrons and the **same bond order = 3**.

**Final answer:** (b) $\mathrm{CN^-}$, $\mathrm{CO}$""",

    "neet-pyq-2017-05-07-neet-ug-main-092": r"""### Concept
**Chemical Bonding → Bond angle 120°.** BCl₃.

### Solution
1. **BCl₃** is **trigonal planar, sp² hybridised** with a **120°** bond angle.

**Final answer:** (c) $\mathrm{BCl_3}$""",

    "neet-pyq-2017-05-07-neet-ug-main-101": r"""### Concept
**Environmental Chemistry → Sink for CO.** Microorganisms in soil.

### Solution
1. **Microorganisms present in the soil** are a **sink for CO** (carbon monoxide).

**Final answer:** (a) Microorganisms present in the soil""",

    "neet-pyq-2017-05-07-neet-ug-main-112": r"""### Concept
**Biomolecules → Not correct statement.** Denaturation inactivates.

### Solution
1. **Denaturation** changes the structure of a protein and the protein **loses its activity** — the statement "denaturation makes proteins more active" is **not correct**.

**Final answer:** (c) Denaturation makes the proteins more active.""",

    "neet-pyq-2017-05-07-neet-ug-main-113": r"""### Concept
**Chemistry in Everyday Life → Chloroxylenol + terpineol.** Antiseptic.

### Solution
1. A mixture of **chloroxylenol and α-terpineol** acts as an **antiseptic** (Dettol).

**Final answer:** (a) antiseptic""",

    "neet-pyq-2017-05-07-neet-ug-main-121": r"""### Concept
**Organic Chemistry → Electrophile.** Neutral or positive, accepts electrons from nucleophile.

### Solution
1. An **electrophile** can be **either neutral or positively charged** and forms a bond by **accepting a pair of electrons from a nucleophile**.

**Final answer:** (c) electrophile can be either neutral or positively charged species and can form a bond by accepting a pair of electrons from a nucleophile""",

    "neet-pyq-2017-05-07-neet-ug-main-132": r"""### Concept
**Structure of Atom → Wrong statement.** 2s energy not less than 2p in H-like atoms.

### Solution
1. In **hydrogen-like atoms**, energy depends only on the **principal quantum number** — the energy of 2s is **equal to** (not less than) 2p — the statement is **wrong**.

**Final answer:** (c) The energy of 2s-orbital is less than the energy of 2p-orbital in case of hydrogen like atoms.""",

    "neet-pyq-2017-05-07-neet-ug-main-150": r"""### Concept
**Heat and Thermodynamics → Matching processes.** P→C, Q→A, R→D, S→B.

### Solution
1. **Process I** (constant volume) → **Isochoric (C)**; **Process II** (no heat exchange) → **Adiabatic (A)**; **Process III** (constant temperature) → **Isothermal (D)**; **Process IV** (constant pressure) → **Isobaric (B)**.
2. Matching: **P → C, Q → A, R → D, S → B**.

**Final answer:** (a) P → C, Q → A, R → D, S → B""",

    "neet-pyq-2017-05-07-neet-ug-main-153": r"""### Concept
**Laws of Motion → Particle on string (circular motion).** Net force = T.

### Solution
1. The **centripetal force** ($mv^2/l$) is provided entirely by the **tension** $T$ — the **net force on the particle** (towards centre) is **$T$**.

**Final answer:** (d) $T$""",

    "neet-pyq-2017-05-07-neet-ug-main-166": r"""### Concept
**Waves → Closed-open tube harmonics.** 20 Hz.

### Solution
1. Difference of nearest harmonics: $\dfrac{2v}{4l} = 260 - 220 = 40$ Hz; so fundamental frequency $= \dfrac{40}{2} = 20\ \mathrm{Hz}$.

**Final answer:** (a) 20 Hz""",

    "neet-pyq-2017-05-07-neet-ug-main-174": r"""### Concept
**Semiconductor Electronics → Forward biased diode.** (d).

### Solution
1. A diode is **forward biased** when the **p-side is at higher potential than the n-side** — option (d).

**Final answer:** (d) [forward-biased diode circuit]""",

    "neet-pyq-2018-05-06-neet-ug-main-001": r"""### Concept
**Anatomy of Flowering Plants → Stomata in grass leaf.** Dumb-bell shaped.

### Solution
1. Grass (a monocot) has **dumb-bell shaped** stomata in its leaves.

**Final answer:** (c) dumb-bell shaped""",

    "neet-pyq-2018-05-06-neet-ug-main-003": r"""### Concept
**Anatomy of Flowering Plants → Casparian strips.** Endodermis.

### Solution
1. **Casparian strips** occur in the **endodermis** (radial and inner tangential walls, rich in suberin).

**Final answer:** (c) endodermis.""",

    "neet-pyq-2018-05-06-neet-ug-main-004": r"""### Concept
**Anatomy of Flowering Plants → Little/no secondary growth.** Grasses.

### Solution
1. **Grasses** are monocots and monocots usually have **little or no secondary growth**.

**Final answer:** (b) grasses""",

    "neet-pyq-2018-05-06-neet-ug-main-005": r"""### Concept
**Biodiversity and Conservation → Ex-situ (except).** Sacred groves.

### Solution
1. **Sacred groves** are a type of **in-situ** conservation — **not** included in ex-situ conservation (which includes wildlife safari parks, botanical gardens, seed banks).

**Final answer:** (b) sacred groves""",

    "neet-pyq-2018-05-06-neet-ug-main-006": r"""### Concept
**Biodiversity and Conservation → Pollen storage.** −196°C.

### Solution
1. Pollen grains can be stored for several years in **liquid nitrogen at −196°C** (cryopreservation).

**Final answer:** (c) −196°C""",

    "neet-pyq-2018-05-06-neet-ug-main-007": r"""### Concept
**Biological Classification → Chief producers in oceans.** Diatoms.

### Solution
1. **Diatoms** are the **chief producers in the oceans**.

**Final answer:** (d) Diatoms""",

    "neet-pyq-2018-05-06-neet-ug-main-009": r"""### Concept
**Biological Classification → No O₂ in photosynthesis.** Green sulphur bacteria.

### Solution
1. **Green sulphur bacteria** do not use $\mathrm{H_2O}$ as the source of protons — they **do not evolve O₂** during photosynthesis.

**Final answer:** (b) Green sulphur bacteria""",

    "neet-pyq-2018-05-06-neet-ug-main-011": r"""### Concept
**Biological Classification → Ciliates differ.** Two types of nuclei.

### Solution
1. **Ciliates** differ from all other protozoans in **having two types of nuclei** (e.g. *Paramecium* — macro- and micronucleus).

**Final answer:** (b) having two types of nuclei.""",

    "neet-pyq-2018-05-06-neet-ug-main-013": r"""### Concept
**Biomolecules → Functional groups of sugars.** Carbonyl and hydroxyl.

### Solution
1. Sugars are polyhydroxy aldehydes/ketones — the two functional groups are **carbonyl and hydroxyl**.

**Final answer:** (b) carbonyl and hydroxyl.""",

    "neet-pyq-2018-05-06-neet-ug-main-014": r"""### Concept
**Biotechnology Applications → Vector for human lymphocytes.** Retrovirus.

### Solution
1. A **retrovirus** is commonly used as a **vector** for introducing a DNA fragment in **human lymphocytes**.

**Final answer:** (a) Retrovirus""",

    "neet-pyq-2018-05-06-neet-ug-main-018": r"""### Concept
**Biotechnology Principles → PCR steps order.** Denaturation, annealing, extension.

### Solution
1. Each PCR cycle has three steps: **denaturation → annealing → extension** of primers.

**Final answer:** (d) denaturation, annealing, extension""",

    "neet-pyq-2018-05-06-neet-ug-main-021": r"""### Concept
**Cell the Unit of Life → Events not in RER.** Phospholipid synthesis.

### Solution
1. **Phospholipid synthesis** does **not** occur in the **rough ER** — it occurs in the **smooth ER** (RER does cleavage of signal peptide, protein folding, glycosylation).

**Final answer:** (b) Phospholipid synthesis""",

    "neet-pyq-2018-05-06-neet-ug-main-023": r"""### Concept
**Cell the Unit of Life → Incorrect match.** Polytene chromosomes – salivary glands (not oocytes).

### Solution
1. **Polytene chromosomes** are found in the **salivary glands of insects**, not in oocytes of amphibians (lampbrush chromosomes are in oocytes) — incorrect match.

**Final answer:** (d) Polytene chromosomes – Oocytes of amphibians""",

    "neet-pyq-2018-05-06-neet-ug-main-025": r"""### Concept
**Environmental Issues → World Ozone Day.** 16th September.

### Solution
1. **World Ozone Day** is celebrated on **16th September**.

**Final answer:** (c) 16th September""",

    "neet-pyq-2018-05-06-neet-ug-main-029": r"""### Concept
**Microbes in Human Welfare → Milk to curd.** Vitamin B₁₂.

### Solution
1. Conversion of milk to curd improves its nutritional value by increasing the amount of **vitamin B₁₂**.

**Final answer:** (c) vitamin $\mathrm{B_{12}}$""",

    "neet-pyq-2018-05-06-neet-ug-main-030": r"""### Concept
**Mineral Nutrition → Iron absorbed form.** Ferric.

### Solution
1. **Iron** is absorbed by plants in the form of **ferric ions (Fe³⁺)**.

**Final answer:** (c) Ferric""",

    "neet-pyq-2018-05-06-neet-ug-main-032": r"""### Concept
**Molecular Basis of Inheritance → Semi-conservative replication proof.** Bacterium.

### Solution
1. The experimental proof for **semi-conservative replication** of DNA was first shown in a **bacterium** (*E. coli*, by Meselson and Stahl).

**Final answer:** (b) bacterium""",

    "neet-pyq-2018-05-06-neet-ug-main-034": r"""### Concept
**Molecular Basis of Inheritance → mRNA from coding strand.** AGGUAUCGCAU.

### Solution
1. Coding strand and mRNA have the same sequence except **T is replaced by U** in mRNA: $\mathrm{AGGTATCGCAT \to AGGUAUCGCAU}$.

**Final answer:** (a) AGGUAUCGCAU""",

    "neet-pyq-2018-05-06-neet-ug-main-036": r"""### Concept
**Molecular Basis of Inheritance → Operon parts.** Enhancer not part.

### Solution
1. An **operon** (prokaryotic) consists of an **operator, structural genes and a promoter** — **enhancer** sequences are eukaryotic, not part of an operon.

**Final answer:** (c) an enhancer""",

    "neet-pyq-2018-05-06-neet-ug-main-037": r"""### Concept
**Molecular Basis of Inheritance → Correct match.** Ribozyme – Nucleic acid.

### Solution
1. **Ribozyme** is a catalytic **RNA**, which is a **nucleic acid** — correctly matched.

**Final answer:** (a) Ribozyme - Nucleic acid""",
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
