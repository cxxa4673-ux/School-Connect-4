#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 15: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b15.py [--dry]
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
    "neet-pyq-2013-05-05-neet-ug-main-018": r"""### Concept
**Cell the Unit of Life → Lipid synthesis.** SER.

### Solution
1. The **smooth endoplasmic reticulum (SER)** is the **major site for synthesis of lipids** (steroids in animal cells).

**Final answer:** (c) SER""",

    "neet-pyq-2013-05-05-neet-ug-main-026": r"""### Concept
**Environmental Issues → Air Act.** 1981.

### Solution
1. In India, the **Air (Prevention and Control of Pollution) Act** came into force in **1981** (amended in 1987).

**Final answer:** (b) 1981""",

    "neet-pyq-2013-05-05-neet-ug-main-027": r"""### Concept
**Microbes in Human Welfare → Citric acid producer.** *Aspergillus*.

### Solution
1. A good producer of **citric acid** is ***Aspergillus niger*** (a fungus).

**Final answer:** (c) Aspergillus""",

    "neet-pyq-2013-05-05-neet-ug-main-031": r"""### Concept
**Molecular Basis of Inheritance → 50% recombination frequency.** Not tightly linked.

### Solution
1. A **50% recombination frequency** means the genes are **not tightly linked** — they assort independently (either on different chromosomes or far apart on the same chromosome with multiple crossovers).
2. Hence "The genes are tightly linked" is **not true**.

**Final answer:** (a) The genes are tightly linked""",

    "neet-pyq-2013-05-05-neet-ug-main-032": r"""### Concept
**Morphology of Flowering Plants → China rose flower.** Actinomorphic, hypogynous, twisted aestivation.

### Solution
1. In **China rose** (*Hibiscus rosa-sinensis*), the flowers are **actinomorphic, hypogynous with twisted aestivation** in the corolla.

**Final answer:** (c) actinomorphic, hypogynous with twisted aestivation""",

    "neet-pyq-2013-05-05-neet-ug-main-035": r"""### Concept
**Organisms and Populations → Net population increase.** (Natality + Immigration) − (Mortality + Emigration).

### Solution
1. Net increase $= (250 + 20) - (240 + 30) = 270 - 270 = 0$.
2. Net increase in population is **zero**.

**Final answer:** (d) zero""",

    "neet-pyq-2013-05-05-neet-ug-main-038": r"""### Concept
**Plant Kingdom → Monoecious *Chara*.** Upper oogonium, lower antheridium.

### Solution
1. In the **monoecious plant of *Chara***, the **upper oogonium and lower antheridium** occur on the same plant (male = globule/antheridium, female = oogonium).

**Final answer:** (b) upper oogonium and lower antheridium on the same plant""",

    "neet-pyq-2013-05-05-neet-ug-main-041": r"""### Concept
**Plant Kingdom → Wrong statement (gametes).** In Oomycetes female is large and non-motile.

### Solution
1. In **Oomycetes**, like other oogamous organisms, the **female gamete is large and non-motile**, while the male gamete is small and motile.
2. Hence "female gamete is smaller and motile, male larger and non-motile" is **wrong**.

**Final answer:** (a) In Oomycetes, female gamete is smaller and motile, while male gamete is larger and non-motile.""",

    "neet-pyq-2013-05-05-neet-ug-main-055": r"""### Concept
**Sexual Reproduction in Flowering Plants → Meiosis site.** Meiocyte.

### Solution
1. **Meiosis** takes place in the **meiocyte** (megaspore mother cell / microspore mother cell); conidia and gemmule are asexual, megaspore is haploid.

**Final answer:** (c) meiocyte""",

    "neet-pyq-2013-05-05-neet-ug-main-059": r"""### Concept
**Animal Kingdom → Phylum Arthropoda representative.** Silver fish.

### Solution
1. A representative of **Phylum Arthropoda** is the **silver fish** (Arthropoda is the largest phylum of Animalia).

**Final answer:** (d) silver fish.""",

    "neet-pyq-2013-05-05-neet-ug-main-060": r"""### Concept
**Animal Kingdom → Correctly matched (Insecta).** House fly, butterfly, tse-tse fly, silverfish — Insecta.

### Solution
1. **House fly, butterfly, tse-tse fly, silverfish** all belong to **Insecta** (Arthropoda).

**Final answer:** (a) House fly, butterfly, tse tse fly, silverfish - Insecta""",

    "neet-pyq-2013-05-05-neet-ug-main-061": r"""### Concept
**Animal Kingdom → Animal–character–phylum.** *Petronmyzon* — ectoparasite — Cyclostomata.

### Solution
1. *Ichthyophis* — Amphibia; *Limulus* — Arthropoda; *Adamsia* — Cnidaria; ***Petronmyzon*** — **jawssless vertebrate & ectoparasite** — **Cyclostomata** — correctly matched.

**Final answer:** (c) *Petronmyzon* | Ectoparasite | Cyclostomata""",

    "neet-pyq-2013-05-05-neet-ug-main-080": r"""### Concept
**Locomotion and Movement → H-zone.** Central gap between actin filaments through myosin.

### Solution
1. The **H-zone** in the skeletal muscle fibre is the **central gap between actin filaments extending through myosin filaments in the A-band** (the region of thick filaments not overlapped by thin filaments).

**Final answer:** (a) the central gap between actin filaments extending through myosin filaments in the A-bond""",

    "neet-pyq-2013-05-05-neet-ug-main-085": r"""### Concept
**Neural Control and Coordination → Most abundant intracellular cation.** K⁺.

### Solution
1. **K⁺ ions predominate in the intracellular fluid** (Na⁺ predominates in the extracellular fluid) — K⁺ is the most abundant intracellular cation.

**Final answer:** (b) $\mathrm{K^+}$""",

    "neet-pyq-2013-05-05-neet-ug-main-090": r"""### Concept
**Chemical Bonding → Dipole-induced dipole.** HCl (polar) and He (non-polar).

### Solution
1. **HCl** is polar ($\mu \ne 0$) and **He** is non-polar ($\mu = 0$) → **dipole-induced dipole interaction**.

**Final answer:** (a) HCl and He atoms""",

    "neet-pyq-2013-05-05-neet-ug-main-091": r"""### Concept
**Chemical Bonding → Electron-deficient.** $(\mathrm{BH_3})_2$.

### Solution
1. **Boron hydrides** like $(\mathrm{BH_3})_2$ are **electron-deficient** compounds (boron has only three half-filled orbitals in the excited state).

**Final answer:** (a) $(\mathrm{BH_3})_2$""",

    "neet-pyq-2013-05-05-neet-ug-main-093": r"""### Concept
**Chemical Bonding → Paramagnetic.** $\mathrm{O_2^-}$ (one unpaired electron).

### Solution
1. **$\mathrm{O_2^-}$** (superoxide) has **one unpaired electron** — it is **paramagnetic**.

**Final answer:** (d) $\mathrm{O_2^-}$""",

    "neet-pyq-2013-05-05-neet-ug-main-096": r"""### Concept
**Coordination Compounds → AgCl from [Cr(H₂O)₄Cl₂]Cl.** 1 ionizable Cl⁻.

### Solution
1. $\mathrm{[Cr(H_2O)_4Cl_2]Cl}$ has **one ionizable Cl⁻** outside the coordination sphere.
2. Moles $= 0.01 \times \dfrac{100}{1000} = 0.001\ \mathrm{mol}$ — **0.001 mol AgCl** precipitated.

**Final answer:** (c) 0.001""",

    "neet-pyq-2013-05-05-neet-ug-main-097": r"""### Concept
**D and F Block Elements → Interstitial compounds (incorrect).** Chemically inert.

### Solution
1. **Interstitial compounds** are generally **chemically inert** (they retain metallic conductivity, are harder, and have higher melting points).
2. Hence "They are chemically reactive" is **incorrect**.

**Final answer:** (d) They are chemically reactive.""",

    "neet-pyq-2013-05-05-neet-ug-main-099": r"""### Concept
**P-Block Elements → Basic structural unit of silicates.** $\mathrm{SiO_4^{4-}}$.

### Solution
1. The **basic structural unit of silicates** is the **orthosilicate ion $\mathrm{SiO_4^{4-}}$**.

**Final answer:** (d) $\mathrm{SiO_4^{4-}}$""",

    "neet-pyq-2013-05-05-neet-ug-main-100": r"""### Concept
**P-Block Elements → Silicone monomer.** $\mathrm{Me_3SiCl}$ (only one Cl).

### Solution
1. **$\mathrm{Me_3SiCl}$** contains **only one Cl** — it **cannot form a high molecular mass silicone polymer**.

**Final answer:** (a) $\mathrm{Me_3SiCl}$""",

    "neet-pyq-2013-05-05-neet-ug-main-101": r"""### Concept
**P-Block Elements → Similar to graphite.** BN.

### Solution
1. **Boron nitride (BN)** is known as **inorganic graphite** (hexagonal form has a layered structure similar to graphite).

**Final answer:** (c) BN""",

    "neet-pyq-2013-05-05-neet-ug-main-102": r"""### Concept
**P-Block Elements → Strongest acid.** HClO₄.

### Solution
1. **$\mathrm{HClO_4}$** has the **highest oxidation number** of Cl and its conjugate base is resonance-stabilised → it is the **strongest acid**.

**Final answer:** (a) $\mathrm{HClO_4}$""",

    "neet-pyq-2013-05-05-neet-ug-main-109": r"""### Concept
**Chemistry in Everyday Life → Antiseptics/disinfectants (not true).** Dilute boric acid/H₂O₂ are weak antiseptics.

### Solution
1. **Dilute solutions of boric acid and hydrogen peroxide are weak antiseptics** — the statement "strong antiseptics" is **not true**.

**Final answer:** (a) Dilute solutions of boric acid and hydrogen peroxide are strong antiseptics.""",

    "neet-pyq-2013-05-05-neet-ug-main-110": r"""### Concept
**Hydrocarbons → Friedel-Crafts (not easily).** Nitrobenzene.

### Solution
1. **Nitrobenzene** is **strongly deactivated** (−NO₂ is strongly deactivating) → it **will not undergo Friedel-Crafts reaction easily**.

**Final answer:** (a) Nitrobenzene""",

    "neet-pyq-2013-05-05-neet-ug-main-112": r"""### Concept
**Organic Compounds Containing Nitrogen → Reduction of nitro compound.** $\mathrm{H_3PO_2}$ and $\mathrm{H_2O}$.

### Solution
1. In the reduction reaction (of an aromatic nitro compound to amine), ***A* is $\mathrm{H_3PO_2}$ and $\mathrm{H_2O}$** (acting as the reducing agent).

**Final answer:** (a) $\mathrm{H_3PO_2}$ and $\mathrm{H_2O}$""",

    "neet-pyq-2013-05-05-neet-ug-main-113": r"""### Concept
**Polymers → Nylon.** Polyamide.

### Solution
1. **Nylon** is an example of a **polyamide**.

**Final answer:** (a) polyamide""",

    "neet-pyq-2013-05-05-neet-ug-main-115": r"""### Concept
**Organic Chemistry → Most deactivating meta-director.** −NO₂.

### Solution
1. **−NO₂** is the **most deactivating** meta-directing group due to its **−I and −M effects**.

**Final answer:** (b) −NO₂""",

    "neet-pyq-2013-05-05-neet-ug-main-120": r"""### Concept
**Electrochemistry → Degree of ionisation of NH₄OH.** $\alpha = \Lambda_m/\Lambda_m^\circ$.

### Solution
1. $\alpha = \dfrac{9.54}{238} = 0.04008 = 4.008\%$.

**Final answer:** (a) 4.008%""",

    "neet-pyq-2013-05-05-neet-ug-main-125": r"""### Concept
**Ionic Equilibrium → Least likely Lewis base.** BF₃.

### Solution
1. **$\mathrm{BF_3}$** acts as a **Lewis acid** (electron-pair acceptor) — it is **least likely to act as a Lewis base**.

**Final answer:** (a) $\mathrm{BF_3}$""",

    "neet-pyq-2013-05-05-neet-ug-main-126": r"""### Concept
**Solid State → C atoms per diamond unit cell.** 8.

### Solution
1. Total C atoms per unit cell $= 8 \times \dfrac18 + 6 \times \dfrac12 + 4 = 1 + 3 + 4 = 8$.

**Final answer:** (d) 8""",

    "neet-pyq-2013-05-05-neet-ug-main-130": r"""### Concept
**Structure of Atom → Electrons for n=3, l=1, m=−1.** 2.

### Solution
1. $n=3, l=1$ is the **3p** subshell; $m=-1$ specifies **one orbital**, which can accommodate **2 electrons** (spin ±½).

**Final answer:** (b) 2""",

    "neet-pyq-2013-05-05-neet-ug-main-131": r"""### Concept
**Structure of Atom → Wavelength of light.** $\lambda = c/\nu$.

### Solution
1. $\lambda = \dfrac{c}{\nu} = \dfrac{3 \times 10^{17}}{6 \times 10^{15}} = 50\ \mathrm{nm}$.

**Final answer:** (a) 50""",

    "neet-pyq-2013-05-05-neet-ug-main-132": r"""### Concept
**Structure of Atom → Bohr energy (not correct).** Electron more tightly bound in n=1.

### Solution
1. For $n=1$, the electron has a **more negative** energy than for $n=6$ — but this means the electron is **more tightly bound** (not loosely bound) in the smallest allowed orbit.
2. Hence that conclusion is **not correct**.

**Final answer:** (b) For n = 1, the electron has a more negative energy than it does for n = 6 which means that the electron is more loosely bound in the smallest allowed orbit.""",

    "neet-pyq-2013-05-05-neet-ug-main-139": r"""### Concept
**Electromagnetic Waves → Microwave oven heating.** Frequency matches resonant frequency of water.

### Solution
1. A microwave oven heats food efficiently when **the frequency of the microwaves matches the resonant frequency of the water molecules**.

**Final answer:** (c) The frequency of the microwaves must match the resonant frequency of the water molecules.""",

    "neet-pyq-2013-05-05-neet-ug-main-141": r"""### Concept
**Electrostatics → Potential in uniform field.** Decreases along field; max at B.

### Solution
1. In the direction of the electric field, the electric potential **decreases**: $V_B > V_C > V_A$.
2. Potential is **maximum at B**.

**Final answer:** (d) maximum at B""",

    "neet-pyq-2013-05-05-neet-ug-main-149": r"""### Concept
**Heat and Thermodynamics → Net work in cycle.** Area of triangle ABC.

### Solution
1. $W_{\text{net}} = \text{Area of triangle ABC} = \dfrac12 \times AC \times BC = \dfrac12 \times 5 \times 400 = 1000\ \mathrm{J}$.

**Final answer:** (d) 1000 J""",

    "neet-pyq-2013-05-05-neet-ug-main-156": r"""### Concept
**Properties of Matter → $C_V$ from $\gamma$ and R.** $C_V = R/(\gamma - 1)$.

### Solution
1. $C_P - C_V = R$ and $\gamma = C_P/C_V \Rightarrow C_V = \dfrac{R}{\gamma - 1}$.

**Final answer:** (d) $\dfrac{R}{(\gamma - 1)}$""",

    "neet-pyq-2013-05-05-neet-ug-main-159": r"""### Concept
**Properties of Matter → Wettability.** Angle of contact.

### Solution
1. The **wettability** of a surface by a liquid depends primarily on the **angle of contact between the surface and the liquid**.

**Final answer:** (b) angle of contact between the surface and the liquid""",

    "neet-pyq-2013-05-05-neet-ug-main-163": r"""### Concept
**Waves → Pipe open at both ends (not true).** Pressure change minimum at ends.

### Solution
1. For a pipe open at both ends, all harmonics are produced; open ends are **antinodes** for displacement; **pressure change is minimum (zero) at both ends** — so "Pressure change will be maximum at both ends" is **not true**.

**Final answer:** (b) Pressure change will be maximum at both ends.""",

    "neet-pyq-2013-05-05-neet-ug-main-174": r"""### Concept
**Semiconductor Electronics → Logic circuit output.** $X = A \cdot B$.

### Solution
1. $X = \overline{\overline{A \cdot B}} = A \cdot B$ — **$X = A \cdot B$**.

**Final answer:** (a) X = A . B""",

    "neet-pyq-2013-05-05-neet-ug-main-175": r"""### Concept
**Semiconductor Electronics → n-type semiconductor.** Holes minority, pentavalent dopant.

### Solution
1. In an **n-type** semiconductor, **electrons are majority carriers and holes are minority carriers**; **pentavalent atoms are the dopants**.

**Final answer:** (a) Holes are minority carries and pentavalent atoms are dopants.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-005": r"""### Concept
**Biodiversity and Conservation → Largest tiger reserve.** Nagarjunsagar-Srisailam.

### Solution
1. **Nagarjunsagar-Srisailam** is the **largest tiger reserve** in India.

**Final answer:** (a) Nagarjunsagar - Srisailam""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-009": r"""### Concept
**Biomolecules → Enzyme statement (wrong).** Some enzymes are RNA (ribozymes), not lipids.

### Solution
1. Almost all enzymes are proteins; some **nucleic acids (ribozymes)** behave like enzymes — **no lipid enzyme is known**.
2. Hence "Enzymes are mostly proteins but some are lipids also" is **wrong**.

**Final answer:** (b) Enzymes are mostly proteins but some are lipids also.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-010": r"""### Concept
**Biomolecules → Tetrapeptide labels.** D is not glutamic acid.

### Solution
1. **Glutamic acid** and **aspartic acid** are **acidic amino acids** (two carboxylic groups, one amino group).
2. **D is not the acidic amino acid glutamic acid** — correct.

**Final answer:** (a) D is not acidic amino acid-glutamic acid.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-011": r"""### Concept
**Biomolecules → Uridine.** Nucleoside.

### Solution
1. A **nucleoside** is a pentose sugar + base (without phosphate). **Uracil** is present as **uridine** in RNA — uridine is a **nucleoside**.

**Final answer:** (a) nucleoside""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-020": r"""### Concept
**Cell the Unit of Life → Feedback in development.** X secretes something inducing Y.

### Solution
1. Feedback in development: **as tissue (X) develops, it secretes something that induces tissue (Y) to develop** (organizer signal).

**Final answer:** (a) As tissue (X) develops, it secretes something that induces tissue (Y) to develop""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-043": r"""### Concept
**Organisms and Populations → Benthic organisms.** Sediment characteristics.

### Solution
1. **Benthic organisms** are affected most by the **sediment characteristics of aquatic ecosystems**.

**Final answer:** (d) Sediment characteristics of aquatic ecosystems""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-049": r"""### Concept
**Plant Kingdom → *Funaria, Dryopteris, Ginkgo* common.** Presence of archegonia.

### Solution
1. The female sex organ **archegonium** is formed in bryophytes (*Funaria*), pteridophytes (*Dryopteris*) and gymnosperms (*Ginkgo*) — common to all three.

**Final answer:** (a) Presence of archegonia""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-057": r"""### Concept
**Sexual Reproduction in Flowering Plants → Animal vector pollination.** Cucumber.

### Solution
1. *Vallisneria* — water pollination; mulberry and maize — wind pollination; **cucumber** — **animal (insect) vector pollination**.

**Final answer:** (c) cucumber""",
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
