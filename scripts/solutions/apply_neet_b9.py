#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 9: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b9.py [--dry]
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
    "neet-pyq-2007-aipmt-main-185": r"""### Concept
**Molecular Basis of Inheritance → Organ differentiation.** Modulation in transcription by transcription factors.

### Solution
1. Molecular basis of organ differentiation depends on modulation in transcription by **transcription factors**, which regulate specific gene sets.

**Final answer:** (d) Transcription factor""",

    "neet-pyq-2007-aipmt-main-186": r"""### Concept
**Cell the Unit of Life → Telomeres.** Prevent chromosome loss.

### Solution
1. **Telomeres** seal the ends of eukaryotic chromosomes (telomerase maintains them), **preventing chromosome loss** (loss of genes during replication).

**Final answer:** (a) Prevent chromosome loss""",

    "neet-pyq-2007-aipmt-main-187": r"""### Concept
**Molecular Basis of Inheritance → RNA polymerase promoter binding.** TATA (Pribnow) box.

### Solution
1. Bacterial RNA polymerase holoenzyme recognises the promoter **TATA box** (Pribnow box), where it binds DNA (saddle-like structure).

**Final answer:** (a) TATA""",

    "neet-pyq-2007-aipmt-main-188": r"""### Concept
**Principles of Inheritance and Variation → Linkage in maize.** Close linkage → parental types dominate.

### Solution
1. R and Y are very close on the linkage map, so crossing over is largely suppressed.
2. F2 segregation shows a **higher number of the parental types**.

**Final answer:** (a) Higher number of the parental types""",

    "neet-pyq-2007-aipmt-main-189": r"""### Concept
**Molecular Basis of Inheritance → Organ/tissue differentiation.** Differential expression of genes.

### Solution
1. All cells carry the same genome; differentiation of organs/tissues is due to **differential expression of genes** (switching on/off).

**Final answer:** (c) Differential expression of genes""",

    "neet-pyq-2007-aipmt-main-190": r"""### Concept
**Molecular Basis of Inheritance → Packaging DNA.** Supercoiling in nucleosomes.

### Solution
1. DNA wraps around histone octamers forming **nucleosomes**, which **supercoil** — this accommodates the long DNA molecule within the small nucleus.

**Final answer:** (c) Super-coiling in nucleosomes""",

    "neet-pyq-2007-aipmt-main-191": r"""### Concept
**Molecular Basis of Inheritance → DNA polynucleotide chains.** Antiparallel.

### Solution
1. The two polynucleotide chains in DNA are **antiparallel** — one runs 5'→3' and the other 3'→5'.

**Final answer:** (d) Antiparallel""",

    "neet-pyq-2007-aipmt-main-192": r"""### Concept
**Animal Kingdom → Mismatched pair.** *Pila globosa* — pearl.

### Solution
1. Pearl comes from the bivalve ***Pinctada vulgaris***, **not** the apple snail *Pila globosa*. The other pairs (silk, honey, lac) are correctly matched.
2. Mismatched: **Pila globosa - pearl**.

**Final answer:** (b) Pila globosa - pearl""",

    "neet-pyq-2007-aipmt-main-193": r"""### Concept
**Human Health and Diseases → Sonography ultrasound.** 1-15 MHz.

### Solution
1. Diagnostic **sonography** uses ultrasound of about **1–15 MHz** frequency beamed into the human body.

**Final answer:** (d) 1-15 MHz""",

    "neet-pyq-2007-aipmt-main-194": r"""### Concept
**Redox Reactions → KMnO₄ and sulphite in acidic medium.** $2\mathrm{MnO_4^-} + 5\mathrm{SO_3^{2-}} + 6\mathrm{H^+} \to 2\mathrm{Mn^{2+}} + 5\mathrm{SO_4^{2-}} + 3\mathrm{H_2O}$.

### Solution
1. Balanced: $2\mathrm{MnO_4^-} + 5\mathrm{SO_3^{2-}} + 6\mathrm{H^+} \to 2\mathrm{Mn^{2+}} + 5\mathrm{SO_4^{2-}} + 3\mathrm{H_2O}$.
2. 5 mol sulphite need 2 mol $\mathrm{KMnO_4}$ → 1 mol sulphite needs $2/5$ mol $\mathrm{KMnO_4}$.

**Final answer:** (d) 2/5""",

    "neet-pyq-2007-aipmt-main-195": r"""### Concept
**Chemical Equilibrium → Equilibrium constant manipulation.** $K = K_2 K_3^3 / K_1$.

### Solution
1. Target: $2\mathrm{NH_3} + \tfrac52\mathrm{O_2} \to 2\mathrm{NO} + 3\mathrm{H_2O}$.
2. This is (ii) + 3×(iii) − (i): $K = \dfrac{K_2 K_3^3}{K_1}$.

**Final answer:** (a) $K_2K_3^3/K_1$""",

    "neet-pyq-2007-aipmt-main-196": r"""### Concept
**Current Electricity → Electrochemical deposition.** $m = Zit$.

### Solution
1. $m = Zit = (30 \times 10^{-5}) \times 1.5 \times (10 \times 60) = 30 \times 10^{-5} \times 1.5 \times 600 = 0.27\ \mathrm{g}$.

**Final answer:** (a) 0.27 gm""",

    "neet-pyq-2007-aipmt-main-197": r"""### Concept
**Current Electricity → Thermocouple.** $T_i - T_n = T_n - T_0$.

### Solution
1. $T_i - T_n = T_n - T_0$ (cold junction at $T_0$). With $T_0 = 0$, $T_i = 2T_n$, i.e. $T_n = T_i/2$.

**Final answer:** (a) Tn = Ti/2""",

    "neet-pyq-2007-aipmt-main-198": r"""### Concept
**Semiconductor Electronics → Common emitter power gain.** $A_v \times \beta$.

### Solution
1. $A_v = \beta \cdot \dfrac{R_o}{R_i} \Rightarrow 50 = \beta \cdot \dfrac{200}{100} \Rightarrow \beta = 25$.
2. Power gain $= A_v \times \beta = 50 \times 25 = 1250$.

**Final answer:** (d) 1250""",

    "neet-pyq-2008-aipmt-main-009": r"""### Concept
**Biological Classification → *Thermococcus, Methanococcus, Methanobacterium*.** Archaebacteria with core histones.

### Solution
1. *Thermococcus, Methanococcus* and *Methanobacterium* exemplify **archaebacteria that contain proteins homologous to eukaryotic core histones**.

**Final answer:** (c) archaebacteria that contain protein homologous to eukaryotic core histones""",

    "neet-pyq-2008-aipmt-main-012": r"""### Concept
**Biomolecules → Modern detergents.** Alkaliphiles (alkaline protease).

### Solution
1. Modern detergents contain enzyme preparations of **alkaliphiles** (alkaline proteases) for removing dirt.

**Final answer:** (d) alkaliphiles.""",

    "neet-pyq-2008-aipmt-main-025": r"""### Concept
**Ecosystem → Decomposition of fallen logs.** Low moisture content.

### Solution
1. Low moisture content leads to a decrease in decomposers (they need optimum moisture), causing the **slow rate of decomposition** of fallen logs.

**Final answer:** (a) low moisture content""",

    "neet-pyq-2008-aipmt-main-032": r"""### Concept
**Microbes in Human Welfare → Biological control of nematodes.** *Paecilomyces lilacinus*.

### Solution
1. ***Paecilomyces lilacinus*** proved effective for biological control of nematodal disease in plants.

**Final answer:** (b) *Paecilomyces lilacinus*""",

    "neet-pyq-2008-aipmt-main-034": r"""### Concept
**Molecular Basis of Inheritance → Polysome.** Several ribosomes on a single mRNA.

### Solution
1. A **polysome** (polyribosome) is formed by **several ribosomes attached to a single mRNA** molecule.

**Final answer:** (a) several ribosomes attached to a single mRNA""",

    "neet-pyq-2008-aipmt-main-050": r"""### Concept
**Plant Kingdom → Gametophytes not free-living.** *Cedrus*.

### Solution
1. **Male and female gametophytes of *Cedrus* do not have free-living independent existence** (*Cedrus* is a conifer).

**Final answer:** (b) *Cedrus*""",

    "neet-pyq-2008-aipmt-main-057": r"""### Concept
**Sexual Reproduction in Flowering Plants → Haploid structures.** Egg cell and antipodal cells.

### Solution
1. **Egg cell and antipodal cells** have a **haploid** number of chromosomes (the egg nucleus and secondary nucleus are also haploid).

**Final answer:** (d) Egg cell and antipodal cells""",

    "neet-pyq-2008-aipmt-main-064": r"""### Concept
**Animal Kingdom → Phylum and characteristics.** Arthropoda — body divided into head, thorax, abdomen; respiration by tracheae.

### Solution
1. **Arthropoda**: body divided into head, thorax and abdomen, respiration by **tracheae** — correctly matched. (Echinodermata — internal fertilization is wrong; Mollusca and Chordata statements are not correctly matched.)

**Final answer:** (c) Arthropoda - body divided into head, thorax and abdomen and respiration by tracheae""",

    "neet-pyq-2008-aipmt-main-081": r"""### Concept
**Human Health and Diseases → Disease–pathogen matching.** Amoebiasis — sterilized food; Diphtheria — DPT; Cholera — ORS; Syphilis — *Treponema*.

### Solution
1. Amoebiasis — **use only sterilized food and water**; Diphtheria — **DPT vaccine**; Cholera — **oral rehydration**; Syphilis — ***Treponema pallidum***.
2. $A = (\mathrm{ii}), B = (\mathrm{iii}), C = (\mathrm{iv}), D = (\mathrm{i})$.

**Final answer:** (d) A = (ii), B = (iii), C = (iv), D = (i)""",

    "neet-pyq-2008-aipmt-main-090": r"""### Concept
**Reproductive Health → Contraception matching.** Pill—ovulation; Condom—sperm reaching cervix; Vasectomy—no sperms in semen; CuT—implantation.

### Solution
1. **The pill** — prevents **ovulation** (c); **Condom** — prevents sperm **reaching cervix** (a); **Vasectomy** — semen contains **no sperms** (d); **CuT** — prevents **implantation** (b).
2. $1 = (c), 2 = (a), 3 = (d), 4 = (b)$.

**Final answer:** (c) 1 = (c), 2 = (a), 3 = (d), 4 = (b)""",

    "neet-pyq-2008-aipmt-main-107": r"""### Concept
**Biomolecules → Amine hormone.** Thyroxine.

### Solution
1. **Thyroxine** is an **amine hormone** (derived from tyrosine); insulin and progesterone are peptide/steroid hormones.

**Final answer:** (c) Thyroxine""",

    "neet-pyq-2008-aipmt-main-113": r"""### Concept
**Polymers → Not true.** Natural rubber has *trans*-configuration.

### Solution
1. **Natural rubber is *cis*-1,3-polyisoprene** — it has **only *cis*-configuration** about the double bond, **not *trans***.
2. Hence "Natural rubber has the *trans*-configuration at every double bond" is **not true**.

**Final answer:** (d) Natural rubber has the *trans*-configuration at every double bond.""",

    "neet-pyq-2008-aipmt-main-115": r"""### Concept
**Organic Chemistry Basics → Carbanion stability.** More s-character → more stable.

### Solution
1. A carbanion with more **s-character** is more stable (the sp-hybridized carbanion is most stable).
2. Order of stability: **(i) > (ii) > (iii) > (iv)**.

**Final answer:** (c) (i) > (ii) > (iii) > (iv)""",

    "neet-pyq-2008-aipmt-main-138": r"""### Concept
**Structure of Atom → Heisenberg uncertainty.** $\Delta v = \Delta p / m$.

### Solution
1. $\Delta v = \dfrac{\Delta p}{m} = \dfrac{1 \times 10^{-18}}{9 \times 10^{-28}} \approx 1.1 \times 10^{9}\ \mathrm{cm\,s^{-1}} \approx 1 \times 10^{9}\ \mathrm{cm\,s^{-1}}$.

**Final answer:** (c) $1 \times 10^{9}$ cm s⁻¹""",

    "neet-pyq-2008-aipmt-main-143": r"""### Concept
**Alternating Current → Average power over a cycle.** $\dfrac{E_0 I_0}{2}\cos\phi$.

### Solution
1. Average power over one cycle $= \dfrac{E_0 I_0}{2}\cos\phi$.

**Final answer:** (a) $\dfrac{E_0 I_0}{2}\cos\phi$""",

    "neet-pyq-2008-aipmt-main-151": r"""### Concept
**Electromagnetic Waves → Velocity in a medium.** $c = 1/\sqrt{\mu_0 \varepsilon_0}$.

### Solution
1. Velocity of electromagnetic radiation $= \dfrac{1}{\sqrt{\mu_0 \varepsilon_0}}$.

**Final answer:** (a) $\dfrac{1}{\sqrt{\mu_0 \varepsilon_0}}$""",

    "neet-pyq-2008-aipmt-main-154": r"""### Concept
**Magnetism and Matter → Curie temperature.** Ferromagnetic → paramagnetic.

### Solution
1. **Curie temperature** is the temperature above which a **ferromagnetic material becomes paramagnetic**.

**Final answer:** (c) ferromagnetic material becomes paramagnetic material""",

    "neet-pyq-2008-aipmt-main-165": r"""### Concept
**Motion in a Plane → Distance-time graph.** Max slope → max instantaneous velocity.

### Solution
1. Instantaneous velocity $= \dfrac{ds}{dt}$ (slope). The slope is **maximum at point C**, so the maximum instantaneous velocity is around **C**.

**Final answer:** (d) C""",

    "neet-pyq-2008-aipmt-main-188": r"""### Concept
**Geometrical Optics → Lenses in contact.** Power $= 1/f_1 + 1/f_2$.

### Solution
1. $\dfrac{1}{f} = \dfrac{1}{f_1} + \dfrac{1}{f_2} \Rightarrow P = \dfrac{1}{f} = \dfrac{f_1 + f_2}{f_1 f_2}$.

**Final answer:** (b) $\dfrac{f_1 + f_2}{f_1 f_2}$""",

    "neet-pyq-2008-aipmt-main-199": r"""### Concept
**Chemical Bonding → Bond order increasing order.** He₂⁺ (0.5) < O₂⁻ (1.5) < NO (2.5) < C₂²⁻ (3).

### Solution
1. Bond orders: NO = 2.5; O₂⁻ = 1.5; C₂²⁻ = 3.0; He₂⁺ = 0.5.
2. Increasing order: **$\mathrm{He_2^+ < O_2^- < NO < C_2^{2-}}$**.

**Final answer:** (d) $\mathrm{He_2^+ < O_2^- < NO < C_2^{2-}}$""",

    "neet-pyq-2009-aipmt-main-001": r"""### Concept
**Anatomy of Flowering Plants → Barley stem vascular bundles.** Closed and scattered.

### Solution
1. In **barley** stem (a monocot), vascular bundles are **closed and scattered**.

**Final answer:** (a) Closed and scattered""",

    "neet-pyq-2009-aipmt-main-003": r"""### Concept
**Anatomy of Flowering Plants → Protoxylem.** Annular/spirally thickened elements develop when elongating.

### Solution
1. Annular and spirally thickened conducting elements generally develop in the **protoxylem** when the root or stem is **elongating** — this allows the xylem to stretch with growth.
2. **Key-note:** The stored `correctOptionIndex` is (d) Differentiating; the correct AIPMT answer is **(c) Elongating**.

**Final answer:** (c) Elongating""",

    "neet-pyq-2009-aipmt-main-007": r"""### Concept
**Biological Classification → Oxygenic photosynthesis.** *Oscillatoria*.

### Solution
1. **Oxygenic photosynthesis** occurs in ***Oscillatoria*** (a filamentous cyanobacterium).

**Final answer:** (a) *Oscillatoria*""",

    "neet-pyq-2009-aipmt-main-010": r"""### Concept
**Biological Classification → Symbiotic nitrogen fixer.** *Frankia*.

### Solution
1. ***Frankia*** is a **symbiotic nitrogen fixer** in root nodules of several non-legume plants (e.g. *Casuarina*, *Alnus*).

**Final answer:** (b) *Frankia*""",

    "neet-pyq-2009-aipmt-main-013": r"""### Concept
**Biotechnology → Transgenic plants.** Introducing foreign DNA and regenerating.

### Solution
1. **Transgenic plants** are generated by **introducing foreign DNA into a cell and regenerating a plant from that cell**.

**Final answer:** (c) Generated by introducing foreign DNA into a cell and regenerating a plant from that cell""",

    "neet-pyq-2009-aipmt-main-031": r"""### Concept
**Microbes in Human Welfare → Wrongly matched.** Alcohol – nitrogenase.

### Solution
1. **Alcohol – nitrogenase** is **wrongly matched** (ethanol production uses yeast; nitrogenase is for nitrogen fixation).

**Final answer:** (c) Alcohol – nitrogenase""",

    "neet-pyq-2009-aipmt-main-032": r"""### Concept
**Microbes in Human Welfare → Biopesticide.** *Xanthomonas campestris* not a biopesticide.

### Solution
1. **Xanthomonas campestris** is a **plant pathogen** (causes black rot) — **not used as a biopesticide**.

**Final answer:** (d) Xanthomonas Campestris""",

    "neet-pyq-2009-aipmt-main-043": r"""### Concept
**Organisms and Populations → Age-sex pyramids.** "A" more recent, slight reduction.

### Solution
1. **"A" is more recent** and shows a **slight reduction in the growth rate** (measures taken to reduce population growth over 20 years).

**Final answer:** (a) "A" is more recent shows slight reduction in the growth rate""",

    "neet-pyq-2009-aipmt-main-044": r"""### Concept
**Organisms and Populations → Hydrophytes.** Reduced vascular/mechanical tissue and cuticle.

### Solution
1. Reduction in vascular tissue, mechanical tissue and cuticle is characteristic of **hydrophytes** (water plants).

**Final answer:** (c) Hydrophytes""",

    "neet-pyq-2009-aipmt-main-055": r"""### Concept
**Principles of Inheritance and Variation → ABO blood group.** "O" = no A/B antigens.

### Solution
1. In ABO blood grouping, **"O" refers to having no antigens A and B on RBCs**.

**Final answer:** (b) No antigens A and B on RBCs""",

    "neet-pyq-2009-aipmt-main-056": r"""### Concept
**Principles of Inheritance and Variation → Incorrect statement.** Baldness is sex-influenced (not sex-limited).

### Solution
1. **Baldness is a sex-influenced trait** (dominance may differ in heterozygotes of the two sexes), **not sex-limited** — the statement is incorrect.

**Final answer:** (a) Baldness is a sex limited trait""",

    "neet-pyq-2009-aipmt-main-058": r"""### Concept
**Principles of Inheritance and Variation → ADA deficiency cure.** Bone marrow cells at early embryonic stages.

### Solution
1. **ADA deficiency** may be cured permanently by **introducing bone marrow cells producing ADA into cells at early embryonic stages** (gene therapy).

**Final answer:** (a) Introducing bone marrow cells producing ADA into cells at early embryonic stages""",

    "neet-pyq-2009-aipmt-main-065": r"""### Concept
**Body Fluids and Circulation → ECG.** P-wave = atrial depolarisation.

### Solution
1. In a standard ECG, the **P-wave** indicates **depolarisation of the atria**.

**Final answer:** (c) P - depolarisation of the atria""",

    "neet-pyq-2009-aipmt-main-070": r"""### Concept
**Digestion and Absorption → Food reaching stomach undigested.** Fat and cellulose.

### Solution
1. **Fat and cellulose** are the pair of food components in humans that reach the stomach **totally undigested** (no fat digestion in mouth; humans cannot digest cellulose).

**Final answer:** (b) Fat and cellulose""",

    "neet-pyq-2009-aipmt-main-088": r"""### Concept
**Locomotion and Movement → Correct matching.** Ilium, ischium, pubis — coxal bones of pelvic girdle.

### Solution
1. The **pelvic girdle** is formed by two innominate (hip) bones; each consists of three separate bones — **ilium, ischium, pubis** (coxal bones). Correctly matched.

**Final answer:** (a) Ilium, ischium, pubis | Coxal bones of pelvic girdle""",

    "neet-pyq-2009-aipmt-main-097": r"""### Concept
**Chemical Bonding → sp² hybridised central atom.** BF₃ and NO₂⁻.

### Solution
1. $\mathrm{BF_3}$: 3 bond pairs, no lone pair → **sp²**; $\mathrm{NO_2^-}$: 2 bond pairs + 1 lone pair → **sp²**; $\mathrm{NH_2^-}$ and $\mathrm{H_2O}$: sp³.
2. Correct: **$\mathrm{BF_3}$ and $\mathrm{NO_2^-}$**.

**Final answer:** (c) BF₃ and NO₂⁻""",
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
