#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 5: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b5.py [--dry]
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
    "neet-pyq-2003-aipmt-main-087": r"""### Concept
**Human Reproduction → Embryonic polarity.** The establishment of polarity along body axes during embryonic development is called the organizer phenomenon.

### Solution
1. An **organizer** is a signalling centre that directs the development of the embryo. The establishment of polarity along anterior/posterior, dorsal/ventral, or medial/lateral axes is the **organizer phenomenon**.

**Final answer:** (a) Organizer phenomena""",

    "neet-pyq-2003-aipmt-main-092": r"""### Concept
**Chemical Bonding → $\sigma$ and $\pi$ bonds.** The $\sigma$ bond is stronger than the $\pi$ bond; the given bond energies are swapped (not correct).

### Solution
1. The $\sigma$-bond is **stronger** than the $\pi$-bond, so it has a **higher** bond energy.
2. The statement "Bond energies of $\sigma$- and $\pi$-bonds are of the order of 264 kJ/mol and 347 kJ/mol, respectively" is **not correct** (the values are interchanged — $\sigma \approx 347$, $\pi \approx 264$ kJ/mol).

**Final answer:** (b) Bond energies of sigma- and pi-bonds are of the order of 264 kJ/mol and 347 kJ/mol, respectively""",

    "neet-pyq-2003-aipmt-main-097": r"""### Concept
**d and f Block Elements → Catalytic activity of transition metals.** Catalytic activity is associated with variable oxidation states.

### Solution
1. The **catalytic activity** of transition metals is due to their **variable oxidation states**, which allow them to form intermediates and provide alternative reaction pathways.

**Final answer:** (d) Variable oxidation states""",

    "neet-pyq-2003-aipmt-main-098": r"""### Concept
**P-Block Elements → Halogen properties.** HF is a weaker acid than HCl (not stronger).

### Solution
1. F is more electronegative than Cl, so the H–F bond is stronger than H–Cl and the proton is not given off easily — **HF is a weaker acid than HCl**.
2. Hence "HF is a stronger acid than HCl" is **not true**.

**Final answer:** (d) HF is a stronger acid than HCl.""",

    "neet-pyq-2003-aipmt-main-101": r"""### Concept
**Processes of Isolation of Elements → Zone refining.** Based on greater solubility of the impurity in the molten state than in the solid.

### Solution
1. **Zone refining** is based on the principle that the **impurity is more soluble in the molten (liquid) state than in the solid** — the impurity concentrates in the molten zone and is carried along as the zone moves.

**Final answer:** (d) greater solubility of the impurity in the molten state than in the solid""",

    "neet-pyq-2003-aipmt-main-106": r"""### Concept
**Biomolecules → Vitamin $\mathrm{B_{12}}$.** Vitamin $\mathrm{B_{12}}$ (cyanocobalamin) contains Co(III).

### Solution
1. **Vitamin $\mathrm{B_{12}}$** (cyanocobalamin), the anti-pernicious anaemia vitamin, contains **Co(III)** (cobalt in the +3 oxidation state).

**Final answer:** (b) Co (III)""",

    "neet-pyq-2003-aipmt-main-108": r"""### Concept
**Biomolecules → Chargaff's rule.** A = T and G = C.

### Solution
1. **Chargaff's rule** states that in an organism, the amount of **adenine (A) = thymine (T)** and the amount of **guanine (G) = cytosine (C)**.

**Final answer:** (a) amount of adenine (A) is equal to that of thymine (T) and the amount of guanine (G) is equal to that of cytosine (C)""",

    "neet-pyq-2003-aipmt-main-115": r"""### Concept
**Polymers → Neoprene monomer.** Neoprene is formed by polymerisation of chloroprene (2-chloro-1,3-butadiene).

### Solution
1. **Chloroprene** (2-chloro-1,3-butadiene, $\mathrm{CH_2=CCl-CH=CH_2}$) on addition polymerisation gives **neoprene**.
2. The monomer is option (c).

**Final answer:** (c) chloroprene (2-chloro-1,3-butadiene, option c figure)""",

    "neet-pyq-2003-aipmt-main-117": r"""### Concept
**Some Basic Concepts of Organic Chemistry → Enantiomers.** Enantiomers are non-superimposable mirror images.

### Solution
1. The pair in option (a) are **non-superimposable mirror images** of each other — hence they are **enantiomers**.

**Final answer:** (a) the enantiomeric pair (option a figure)""",

    "neet-pyq-2003-aipmt-main-119": r"""### Concept
**Chemical Equilibrium → Reaction quotient.** Reaction proceeds right-to-left when $Q > K_c$.

### Solution
1. For the reaction to proceed in the **forward** direction, $Q < K_c$; if $Q > K_c$, the reaction proceeds **backward (right to left)**.
2. Hence the reaction proceeds from right to left when **$Q > K_c$**.

**Final answer:** (c) $Q > K_c$""",

    "neet-pyq-2003-aipmt-main-122": r"""### Concept
**Chemical Kinetics → Order when rate = rate constant.** For zero-order, rate $= k$.

### Solution
1. Rate $= k[A]^n$. If $n = 0$, rate $= k[A]^0 = k$ — the **rate equals the rate constant**.
2. Hence the order of the reaction is **0** (zero order).

**Final answer:** (a) 0""",

    "neet-pyq-2003-aipmt-main-132": r"""### Concept
**Surface Chemistry → Adsorption theory of catalysis.** Adsorption lowers the activation energy.

### Solution
1. According to the adsorption theory of catalysis, the speed of the reaction increases because **adsorption lowers the activation energy** of the reaction.

**Final answer:** (d) adsorption lowers the activation energy of the reaction.""",

    "neet-pyq-2003-aipmt-main-137": r"""### Concept
**Thermodynamics → Ideal solution enthalpy.** $\Delta H_{\text{soln}} = \Delta H_1 + \Delta H_2 + \Delta H_3$.

### Solution
1. For an **ideal solution**, the enthalpy of formation is the sum of the three steps: $\Delta H_{\text{soln}} = \Delta H_1 + \Delta H_2 + \Delta H_3$ (no heat of mixing).

**Final answer:** (a) $\Delta H_{\text{soln}} = \Delta H_1 + \Delta H_2 + \Delta H_3$""",

    "neet-pyq-2003-aipmt-main-140": r"""### Concept
**Current Electricity → Fuse wire.** Fuse wire has high resistance and low melting point.

### Solution
1. A **fuse wire** should have **high resistance and low melting point** so that it melts (and breaks the circuit) when excessive current flows.

**Final answer:** (b) high resistance and low melting point""",

    "neet-pyq-2003-aipmt-main-144": r"""### Concept
**Electromagnetic Waves → Human body radiation.** The human body emits radiation in the infrared region.

### Solution
1. Every body at all temperatures (except $T=0$) emits radiation. The radiation emitted by the human body falls in the **infra-red region**.

**Final answer:** (a) The radiation emitted is in the infra-red region""",

    "neet-pyq-2003-aipmt-main-147": r"""### Concept
**Magnetism and Matter → Curie's law.** $\chi \propto 1/T$.

### Solution
1. According to **Curie's law**, the magnetic susceptibility $\chi \propto \dfrac{1}{T}$.

**Final answer:** (a) $1/T$""",

    "neet-pyq-2003-aipmt-main-148": r"""### Concept
**Magnetism and Matter → Diamagnetic material in a field.** Diamagnetic materials move from stronger to weaker field.

### Solution
1. A **diamagnetic material** in a magnetic field moves **from stronger to the weaker parts of the field** (it is repelled by the field).

**Final answer:** (a) from stronger to the weaker parts of the field""",

    "neet-pyq-2003-aipmt-main-154": r"""### Concept
**Gravitation → Force in a medium.** Gravitational force is independent of the medium.

### Solution
1. **Gravitational force** depends only on the masses and the distance between them — it is **independent of the medium**.
2. Hence, filling the space with a liquid of specific gravity 3 leaves the gravitational force **unchanged** ($F$).

**Final answer:** (b) F""",

    "neet-pyq-2003-aipmt-main-157": r"""### Concept
**Laws of Motion → Weight in an accelerating lift.** Apparent weight $= m(g+a)$.

### Solution
1. Reading of the scale (apparent weight) $= m(g + a) = 80(10 + 5) = 80 \times 15 = 1200\ \mathrm{N}$.

**Final answer:** (d) 1200 N""",

    "neet-pyq-2003-aipmt-main-163": r"""### Concept
**Oscillations → Forced vibration resonance peak.** The resonance peak is sharp when the damping force is small.

### Solution
1. In forced vibrations, the **resonance peak becomes very sharp** when the **damping force is small**.

**Final answer:** (a) damping force is small""",

    "neet-pyq-2003-aipmt-main-164": r"""### Concept
**Oscillations → Potential energy in SHM.** PE varies parabolically, minimum at the mean position.

### Solution
1. The potential energy of a particle performing SHM varies **parabolically** — it is **minimum (zero) at the mean position (O)** and maximum at the extreme positions ($x_1, x_2$).
2. The correct graph is option (a).

**Final answer:** (a) the PE graph (option a figure)""",

    "neet-pyq-2003-aipmt-main-169": r"""### Concept
**Waves → Doppler effect (observer moving).** $f' = \dfrac{v + v_0}{v}f$; wavelength unchanged.

### Solution
1. Apparent frequency $f' = \dfrac{v + v_0}{v}f = \dfrac{v + v/5}{v}f = 1.2f$.
2. The **wavelength does not change** (it remains $\lambda$), since the medium and source are unchanged.

**Final answer:** (b) $1.2f,\ \lambda$""",

    "neet-pyq-2003-aipmt-main-172": r"""### Concept
**Atoms and Nuclei → Solar energy.** Solar energy is mainly caused by fusion of protons.

### Solution
1. Solar energy is mainly caused by the **fusion of protons** during the synthesis of heavier elements in the Sun (nuclear fusion releases enormous heat).

**Final answer:** (c) fusion of protons during synthesis of heavier elements""",

    "neet-pyq-2003-aipmt-main-173": r"""### Concept
**Atoms and Nuclei → $\beta$-decay.** Emission of an electron and an antineutrino represents $\beta$-decay.

### Solution
1. ${}_ZX^A \to {}_{Z+1}Y^A + {}_{-1}e^0 + \bar\nu$.
2. Emission of an **electron ($e^-$) and an antineutrino ($\bar\nu$)** represents **$\beta$-decay**.

**Final answer:** (a) $\beta$-decay""",

    "neet-pyq-2003-aipmt-main-183": r"""### Concept
**Semiconductor Electronics → Reverse bias.** Reverse bias raises the potential barrier.

### Solution
1. In **reverse bias**, the size of the depletion region increases, thereby **raising the potential barrier**.

**Final answer:** (b) raises the potential barrier""",

    "neet-pyq-2003-aipmt-main-184": r"""### Concept
**Semiconductor Electronics → Full-wave rectifier ripple.** Ripple frequency $= 2 \times$ input frequency.

### Solution
1. In a full-wave rectifier, the fundamental frequency in the ripple is **twice** the input frequency: $2 \times 50 = 100\ \mathrm{Hz}$.

**Final answer:** (d) 100 Hz""",

    "neet-pyq-2003-aipmt-main-185": r"""### Concept
**Semiconductor Electronics → Barrier potential.** Barrier potential does not depend on diode design.

### Solution
1. The **barrier potential** of a p-n junction diode does **not depend on the diode design**; it depends on temperature and doping density.

**Final answer:** (a) diode design""",

    "neet-pyq-2004-aipmt-main-018": r"""### Concept
**Cell the Unit of Life → Telomeres.** Telomeres consist of guanine-rich repeats.

### Solution
1. The **telomeres** of eukaryotic chromosomes are non-sticky terminal ends of heterochromatin with repetitive DNA consisting of **guanine-rich repeats**.

**Final answer:** (d) Guanine rich repeats""",

    "neet-pyq-2004-aipmt-main-020": r"""### Concept
**Ecosystem → Stability and resilience.** Easily damaged (low stability) but recovers (high resilience).

### Solution
1. An ecosystem that **can be easily damaged** has **low stability**, and one that **recovers after some time** has **high resilience**.

**Final answer:** (b) Low stability and high resilience""",

    "neet-pyq-2004-aipmt-main-023": r"""### Concept
**Environmental Issues → Lead concentration.** Lead concentration above ~25–30 µg/100 ml is alarming.

### Solution
1. The normal lead concentration in blood is about 25 µg/100 ml. Any value above this — **30 µg/100 ml** — is considered **alarming**.

**Final answer:** (b) 30 µg/100 ml""",

    "neet-pyq-2004-aipmt-main-025": r"""### Concept
**Microbes in Human Welfare → Gobar gas.** Methane is the major component of gobar gas.

### Solution
1. **Methane** ($\mathrm{CH_4}$) forms the **major component** of gobar gas (biogas). Ammonia is toxic; ethane and butane are not major components.

**Final answer:** (b) methane""",

    "neet-pyq-2004-aipmt-main-031": r"""### Concept
**Molecular Basis of Inheritance → tRNA structure.** tRNA has a clover-leaf structure.

### Solution
1. **tRNA (transfer RNA)** has a structure resembling a **clover leaf** (with an anticodon loop, amino-acid attachment site, etc.).

**Final answer:** (c) t-RNA""",

    "neet-pyq-2004-aipmt-main-035": r"""### Concept
**Morphology of Flowering Plants → Edible part of mango.** The edible part is the mesocarp.

### Solution
1. Mango (*Mangifera indica*, family Anacardiaceae) is a drupe. The **edible part in mango is the mesocarp**.

**Final answer:** (d) mesocarp.""",

    "neet-pyq-2004-aipmt-main-038": r"""### Concept
**Organisms and Populations → Diurnal soil temperature variation.** Deserts show the maximum variation.

### Solution
1. **Deserts** show the **maximum difference between day and night (diurnal) temperature** of the soil surface.

**Final answer:** (b) Desert""",

    "neet-pyq-2004-aipmt-main-043": r"""### Concept
**Plant Growth and Development → Cell elongation.** Gibberellins induce elongation of internodes.

### Solution
1. **Gibberellins** induce **elongation of internodes** (cell elongation in internodal regions of green plants).

**Final answer:** (c) gibberellins""",

    "neet-pyq-2004-aipmt-main-044": r"""### Concept
**Plant Growth and Development → Photoperiodism.** Short-day plants need a long uninterrupted dark period.

### Solution
1. **Short-day plants** require a **long uninterrupted dark period** for flowering. If the night is interrupted by a flash of light, they **do not flower**.

**Final answer:** (d) Short day""",

    "neet-pyq-2004-aipmt-main-049": r"""### Concept
**Principles of Inheritance and Variation → Lack of independent assortment.** Due to linkage.

### Solution
1. The **lack of independent assortment** of two genes A and B in *Drosophila* is due to **linkage** (the genes are on the same chromosome).

**Final answer:** (a) Linkage""",

    "neet-pyq-2004-aipmt-main-053": r"""### Concept
**Respiration in Plants → Glycolysis oxidation.** Electrons are removed by $\mathrm{NAD^+}$.

### Solution
1. In **glycolysis**, during oxidation the electrons are removed by **$\mathrm{NAD^+}$** (reduced to $\mathrm{NADH}$).

**Final answer:** (c) $\mathrm{NAD^+}$""",

    "neet-pyq-2004-aipmt-main-054": r"""### Concept
**Sexual Reproduction in Flowering Plants → Anthesis.** Anthesis is the opening of the flower bud.

### Solution
1. **Anthesis** is the phenomenon referring to the **opening of the flower bud** (reception of pollen by stigma is pollination; formation of pollen is in microsporangia).

**Final answer:** (d) opening of flower bud.""",

    "neet-pyq-2004-aipmt-main-061": r"""### Concept
**Animal Kingdom → Contractile vacuole in marine water.** Exosmosis causes the vacuole to decrease in size.

### Solution
1. A fresh-water protozoan placed in **marine water** undergoes **exosmosis** (water loss). The **contractile vacuole decreases in size** (less water to expel).

**Final answer:** (d) decrease in size""",

    "neet-pyq-2004-aipmt-main-066": r"""### Concept
**Breathing and Exchange of Gases → $\mathrm{CO_2}$ and breathing.** Increased $\mathrm{CO_2}$ makes breathing faster and deeper.

### Solution
1. When $\mathrm{CO_2}$ concentration in blood increases, breathing becomes **faster and deeper** (to oxygenate the blood at a fast rate and expel $\mathrm{CO_2}$).

**Final answer:** (d) faster and deeper""",

    "neet-pyq-2004-aipmt-main-068": r"""### Concept
**Chemical Coordination and Integration → Hormone type.** Epinephrine is a modified amino acid.

### Solution
1. **Epinephrine** (adrenaline) is synthesised from the amino acid **tyrosine** — it is a **modified amino acid** (biogenic amine). Estrogen/progesterone are modified steroids.

**Final answer:** (a) Epinephrine""",

    "neet-pyq-2004-aipmt-main-070": r"""### Concept
**Chemical Coordination and Integration → Hormone chemistry.** Hormones are proteins, steroids, and biogenic amines.

### Solution
1. Chemically, **hormones are proteins, steroids, and biogenic amines** (a mix of all three types).

**Final answer:** (b) proteins, steroids and biogenic amines""",

    "neet-pyq-2004-aipmt-main-071": r"""### Concept
**Digestion and Absorption → Vitamin $\mathrm{B_{12}}$ sources.** Goat's liver and *Spirulina*.

### Solution
1. The richest sources of **vitamin $\mathrm{B_{12}}$** are **goat's liver and *Spirulina*** (carrots are a source of vitamin A; egg is a source of vitamin E).

**Final answer:** (a) goat's liver and *Spirulina*""",

    "neet-pyq-2004-aipmt-main-076": r"""### Concept
**Evolution → Man and chimpanzee relation.** Evidence from DNA extracted from sex chromosomes and autosomes.

### Solution
1. Evidence that man is more closely related to chimpanzee than to other hominoid apes comes from **DNA extracted from sex chromosomes and autosomes** (reflecting the entire genomic sequence).

**Final answer:** (b) Evidence from DNA extracted from sex chromosomes, autosomes""",

    "neet-pyq-2004-aipmt-main-092": r"""### Concept
**Coordination Compounds → Anticancer species.** cis-Platin (diaminodichloroplatinum(II)) is anticancer.

### Solution
1. **cis-Platin** (diaminodichloroplatinum(II), $\mathrm{[Pt(NH_3)_2Cl_2]}$) is the **anticancer species** (option c).

**Final answer:** (c) cis-platin (option c figure)""",

    "neet-pyq-2004-aipmt-main-094": r"""### Concept
**Coordination Compounds → $\mathrm{CN^-}$ strong-field ligand.** Due to it being a pseudohalide.

### Solution
1. $\mathrm{CN^-}$ is a **pseudohalide** — it is a strong coordinating ligand with the ability to form $\sigma$-bonds and $\pi$-back bonding, making it a **strong field ligand**.

**Final answer:** (b) it is a pseudohalide""",

    "neet-pyq-2004-aipmt-main-103": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Replacing –OH/–COOH by –Cl.** Use phosphorus pentachloride.

### Solution
1. $\mathrm{ROH + PCl_5 \to RCl + POCl_3 + HCl}$
2. $\mathrm{RCOOH + PCl_5 \to RCOCl + POCl_3 + HCl}$
3. Hence **phosphorus pentachloride** replaces the –OH of an alcohol or –COOH of a carboxylic acid by –Cl.

**Final answer:** (a) phosphorus pentachloride""",

    "neet-pyq-2004-aipmt-main-122": r"""### Concept
**Nuclear Chemistry → Co-60 by (n,p) reaction.** Target nucleus is ${}_{28}^{60}\mathrm{Ni}$.

### Solution
1. ${}_{28}^{60}\mathrm{Ni} + {}_0^1\mathrm{n} \to {}_{27}^{60}\mathrm{Co} + {}_1^1\mathrm{p}$.
2. The target nucleus is ${}_{28}^{60}\mathrm{Ni}$.

**Final answer:** (c) ${}_{28}^{60}\mathrm{Ni}$""",

    "neet-pyq-2004-aipmt-main-127": r"""### Concept
**Surface Chemistry → Triglyceride hydrolysis.** Lipase hydrolyses triglycerides.

### Solution
1. **Triglycerides** are lipids; they are hydrolysed by **lipases** to glycerol and fatty acids.

**Final answer:** (b) lipase""",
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
