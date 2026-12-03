#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 18: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b18.py [--dry]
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
    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-089": r"""### Concept
**Reproductive Health → Not an STD.** Encephalitis.

### Solution
1. **Encephalitis** is inflammation of the brain — it is **not sexually transmitted** (most commonly caused by viruses/bacteria via other routes).
2. Trichomoniasis, syphilis, and AIDS are sexually transmitted diseases.

**Final answer:** (c) Encephalitis""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-090": r"""### Concept
**Structural Organisation in Animals → Cockroach body joining.** Arthrodial membrane.

### Solution
1. The **terga, sterna and pleura** of the cockroach body are joined by the **arthrodial membrane** (a flexible membrane between sclerites).

**Final answer:** (c) Arthrodial membrane""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-100": r"""### Concept
**D and F Block Elements → Lanthanoid contraction.** Zr(40) and Hf(72).

### Solution
1. Due to **lanthanoid contraction**, **Zr (40)** and **Hf (72)** have nearly the same atomic radii (Zr ≈ 160 pm, Hf ≈ 158 pm).

**Final answer:** (a) Zr(40) and Hf(72)""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-101": r"""### Concept
**P-Block Elements → NO₂ vs SO₂ (food preservative).** SO₂ only.

### Solution
1. **SO₂** is widely used in the food and drinks industries as a **preservative and antioxidant**, while **NO₂** is not — this property is shown by one but not the other.

**Final answer:** (b) Is used as a food preservative.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-102": r"""### Concept
**Periodic Table → Radii of isoelectronic Ar, K⁺, Ca²⁺.** Ca²⁺ < K⁺ < Ar.

### Solution
1. For isoelectronic species, radius decreases with increasing nuclear charge: **$\mathrm{Ca^{2+} < K^+ < Ar}$**.

**Final answer:** (a) $\mathrm{Ca^{2+} < K^+ < Ar}$""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-103": r"""### Concept
**Processes of Isolation of Elements → Metal nitrates in ores.** I false, II true.

### Solution
1. **Metal nitrates** are **highly soluble in water** (true — so they are washed away) but they are **stable** (not highly unstable) — so **I is false, II is true**.

**Final answer:** (a) I is false but II is true.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-104": r"""### Concept
**S-Block Elements → Solubility of alkaline earth sulphates.** Mg > Ca > Sr > Ba.

### Solution
1. Solubility of alkaline earth metal sulphates **decreases down the group** (hydration energy decreases): **Mg > Ca > Sr > Ba**.

**Final answer:** (c) Mg > Ca > Sr > Ba""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-105": r"""### Concept
**S-Block Elements → Sodium pump constituent.** K⁺.

### Solution
1. **K⁺** is a constituent of the **sodium pump** (Na⁺-K⁺ ATPase) — a biologically important ion.

**Final answer:** (a) $\mathrm{K^+}$""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-106": r"""### Concept
**Alcohols, Phenols and Ethers → Ether formation.** Williamson synthesis.

### Solution
1. The reaction (an alkoxide + alkyl halide → ether) is the **Williamson synthesis** — the best method for preparation of ethers.

**Final answer:** (c) Williamson synthesis""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-109": r"""### Concept
**Chemistry in Everyday Life → Bithional in soap.** Antiseptic.

### Solution
1. **Bithionol** is added to soaps to impart **antiseptic** properties.

**Final answer:** (b) antiseptic""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-116": r"""### Concept
**Organic Chemistry → Hyperconjugation.** III only.

### Solution
1. **Hyperconjugation** occurs only in structure **(III)**, which has **α-H in conjugation** with the free radical.

**Final answer:** (a) III only""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-117": r"""### Concept
**Organic Chemistry → Enolic form of ethyl acetoacetate.** 18 σ, 2 π.

### Solution
1. The enolic form of ethyl acetoacetate has **18 sigma bonds and 2 pi-bonds**.

**Final answer:** (c) 18 sigma bonds and 2 pi-bonds""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-118": r"""### Concept
**Organic Chemistry → π-bond electrons.** 8.

### Solution
1. Number of double bonds = 4; number of **π-bond electrons** $= 2 \times 4 = 8$.

**Final answer:** (d) 8""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-122": r"""### Concept
**Chemical Equilibrium → K = 1.6×10¹².** Mostly products.

### Solution
1. $K = 1.6 \times 10^{12}$ is very high — the reaction proceeds almost to completion, so the system contains **mostly products**.

**Final answer:** (a) mostly products""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-124": r"""### Concept
**Chemical Kinetics → Half-life independent of concentration.** First order.

### Solution
1. Half-life of a **first-order** reaction is **independent of initial concentration**: $t_{1/2} = 0.693/k$.

**Final answer:** (d) first.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-126": r"""### Concept
**Electrochemistry → Combustion to electrical energy.** Fuel cell.

### Solution
1. A device that converts the energy of combustion of fuels like hydrogen and methane **directly into electrical energy** is a **fuel cell**.

**Final answer:** (c) fuel cell""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-128": r"""### Concept
**Solid State → fcc radius.** $r = a/(2\sqrt2)$.

### Solution
1. $Z = 4 \Rightarrow$ **fcc** structure; $r = \dfrac{a}{2\sqrt2} = \dfrac{361}{2\sqrt2} \approx 127\ \mathrm{pm}$.

**Final answer:** (d) 127 pm""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-131": r"""### Concept
**Solutions → Ideal solution (not zero).** $\Delta S_{mix}$.

### Solution
1. For an ideal solution, $\Delta H_{mix} = 0$, $\Delta V_{mix} = 0$, $\Delta P = 0$ — but **$\Delta S_{mix} > 0$** (not equal to zero).

**Final answer:** (d) $\Delta S_{mix}$""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-133": r"""### Concept
**Structure of Atom → d-electrons in Fe²⁺.** Not equal to p-electrons in Cl.

### Solution
1. **d-electrons in $\mathrm{Fe^{2+}}$** $= 6$ (Fe²⁺ = [Ar] 3d⁶).
2. **p-electrons in Cl (Z=17)** $= 11$ (1s²2s²2p⁶3s²3p⁵ → 6+5 = 11) — **not equal**.

**Final answer:** (d) p-electrons in Cl (Z = 17)""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-134": r"""### Concept
**Structure of Atom → Angular momentum in d orbital.** $\sqrt6\,\hbar$.

### Solution
1. Angular momentum $= \sqrt{l(l+1)}\hbar$; for d orbital $l=2$: $= \sqrt{6}\,\hbar$.

**Final answer:** (c) $\sqrt6\,\hbar$""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-135": r"""### Concept
**Surface Chemistry → Property independent of charge.** Tyndall effect.

### Solution
1. The **Tyndall effect** (scattering of light by sol particles) is **independent of the charge** on colloidal particles.

**Final answer:** (b) Tyndall effect""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-141": r"""### Concept
**Electromagnetic Waves → Momentum on perfectly reflecting surface.** 2E/C.

### Solution
1. Momentum transferred $= p_f - p_i = \dfrac{E}{C} - \left(-\dfrac{E}{C}\right) = \dfrac{2E}{C}$.

**Final answer:** (d) $\dfrac{2E}{C}$""",

    "neet-pyq-2015-07-25-aipmt-re-test-002": r"""### Concept
**Biodiversity and Conservation → Species confined to a region.** Endemic.

### Solution
1. A species confined to a particular region and not found elsewhere is termed **endemic**.

**Final answer:** (c) Endemic""",

    "neet-pyq-2015-07-25-aipmt-re-test-004": r"""### Concept
**Biological Classification → Wrong statement.** Monera lacks nuclear membrane.

### Solution
1. **Monera** (bacteria) are prokaryotes — they **lack a nuclear membrane** — the statement "Nuclear membrane is present in Monera" is **wrong**.

**Final answer:** (b) Nuclear membrane is present in Monera.""",

    "neet-pyq-2015-07-25-aipmt-re-test-005": r"""### Concept
**Biological Classification → Wrong statement.** Viroids discovered by T.O. Diener.

### Solution
1. **Viroids** were discovered by **T.O. Diener (1971)**, not D.J. Ivanowsky (who discovered viruses) — the statement is **wrong**.

**Final answer:** (c) The viroids were discovered by D.J. Ivanowsky.""",

    "neet-pyq-2015-07-25-aipmt-re-test-006": r"""### Concept
**Biological Classification → Wrong statement.** Morels and truffles are edible.

### Solution
1. **Morels and truffles** are **edible** (used as food), members of Ascomycetes — not poisonous — the statement is **wrong**.

**Final answer:** (a) Morels and truffles are poisonous mushrooms.""",

    "neet-pyq-2015-07-25-aipmt-re-test-009": r"""### Concept
**Biological Classification → Imperfect fungi decomposers.** Deuteromycetes.

### Solution
1. The **imperfect fungi** (decomposers of litter, helping in mineral cycling) belong to **Deuteromycetes**.

**Final answer:** (d) Deuteromycetes""",

    "neet-pyq-2015-07-25-aipmt-re-test-011": r"""### Concept
**Biomolecules → Phosphodiester bond.** Nucleic acids.

### Solution
1. **Nucleic acids** (in a nucleotide) have a **phosphodiester bond** (linking the sugar of one nucleotide to the phosphate of the next).

**Final answer:** (b) Nucleic acids in a nucleotide""",

    "neet-pyq-2015-07-25-aipmt-re-test-013": r"""### Concept
**Biotechnology Applications → t-DNA introduction.** *Agrobacterium tumefaciens*.

### Solution
1. The introduction of **t-DNA into plants** involves **infection of the plant by *Agrobacterium tumefaciens***.

**Final answer:** (b) Infection of the plant by Agrobacterium tumefaciens""",

    "neet-pyq-2015-07-25-aipmt-re-test-015": r"""### Concept
**Biotechnology Principles → Cutting DNA at specific locations.** Restriction enzymes.

### Solution
1. The cutting of DNA at specific locations became possible with the discovery of **restriction enzymes**.

**Final answer:** (a) Restriction enzymes""",

    "neet-pyq-2015-07-25-aipmt-re-test-020": r"""### Concept
**Cell the Unit of Life → Membrane-bound organelles.** Lysosomes, Golgi, mitochondria.

### Solution
1. **Lysosomes, Golgi apparatus and mitochondria** are cellular organelles with membranes (ribosomes are not membrane-bound).

**Final answer:** (b) lysosomes, Golgi apparatus and mitochondria""",

    "neet-pyq-2015-07-25-aipmt-re-test-021": r"""### Concept
**Ecosystem → Ecological succession.** Gradual predictable change in species composition.

### Solution
1. During **ecological succession**, the **gradual and predictable change in species composition** occurs in a given area.

**Final answer:** (d) the gradual and predictable change in species composition occurs in a given area""",

    "neet-pyq-2015-07-25-aipmt-re-test-022": r"""### Concept
**Ecosystem → Nutrient cycles.** Carbon & Nitrogen gaseous; Sulphur & Phosphorus sedimentary.

### Solution
1. **Gaseous nutrient cycle**: **Carbon and Nitrogen**; **Sedimentary nutrient cycle**: **Sulphur and Phosphorus** — both pairs correctly combined.

**Final answer:** (d) Gaseous: Carbon and Nitrogen; Sedimentary: Sulphur and Phosphorus""",

    "neet-pyq-2015-07-25-aipmt-re-test-023": r"""### Concept
**Ecosystem → Deep oceanic animals.** Detritivores.

### Solution
1. Most animals that live in **deep oceanic waters** are **detritivores** (feeding on dead plant and animal residues).

**Final answer:** (b) detritivores""",

    "neet-pyq-2015-07-25-aipmt-re-test-024": r"""### Concept
**Environmental Issues → Eutrophication kills fish.** Oxygen.

### Solution
1. **Eutrophication** of water bodies leading to killing of fishes is mainly due to non-availability of **oxygen**.

**Final answer:** (d) oxygen""",

    "neet-pyq-2015-07-25-aipmt-re-test-025": r"""### Concept
**Environmental Issues → Toxicant increase at trophic levels.** Biomagnification.

### Solution
1. Increase in concentration of a toxicant at successive trophic levels is known as **biomagnification**.

**Final answer:** (a) Biomagnification""",

    "neet-pyq-2015-07-25-aipmt-re-test-026": r"""### Concept
**Environmental Issues → UN COP 2012.** Doha.

### Solution
1. The **UN Conference of Parties on climate change in 2012** was held at **Doha** (Qatar), extending the Kyoto Protocol.

**Final answer:** (c) Doha""",

    "neet-pyq-2015-07-25-aipmt-re-test-028": r"""### Concept
**Environmental Issues → SO₂ pollution indicators.** Lichens.

### Solution
1. **Lichens** are the most suitable indicators of **SO₂ pollution** (they cannot grow where SO₂ is present).

**Final answer:** (d) Lichens""",

    "neet-pyq-2015-07-25-aipmt-re-test-029": r"""### Concept
**Microbes in Human Welfare → Microbe–importance matching.** (a)-(iii), (b)-(iv), (c)-(i), (d)-(ii).

### Solution
1. *Saccharomyces cerevisiae* — **commercial production of ethanol (iii)**; *Monascus purpureus* — **blood cholesterol lowering agents (iv)**; *Trichoderma polysporum* — **immunosuppressive agent (i)**; *Propionibacterium sharmanii* — **ripening of Swiss cheese (ii)**.
2. Matching: **(a) - (iii), (b) - (iv), (c) - (i), (d) - (ii)**.

**Final answer:** (b) (a) - (iii), (b) - (iv), (c) - (i), (d) - (ii)""",

    "neet-pyq-2015-07-25-aipmt-re-test-031": r"""### Concept
**Mineral Nutrition → O₂ evolution from water.** Manganese and chlorine.

### Solution
1. During photosynthesis, **photolysis of water** (releasing O₂) is induced by **Mn²⁺ and Cl⁻ ions**.

**Final answer:** (c) Manganese and chlorine""",

    "neet-pyq-2015-07-25-aipmt-re-test-033": r"""### Concept
**Molecular Basis of Inheritance → Balbiani rings.** RNA and protein synthesis.

### Solution
1. **Balbiani rings** are sites of **RNA and protein synthesis**.

**Final answer:** (c) RNA and protein synthesis""",

    "neet-pyq-2015-07-25-aipmt-re-test-037": r"""### Concept
**Morphology of Flowering Plants → Axile placentation.** Lemon.

### Solution
1. **Axile placentation** (placenta axial in a multilocular ovary) is present in **lemon**.

**Final answer:** (d) lemon.""",

    "neet-pyq-2015-07-25-aipmt-re-test-039": r"""### Concept
**Morphology of Flowering Plants → Superior ovary plants.** Six.

### Solution
1. Plants with **superior ovary**: China rose, mustard, brinjal, potato, onion, tulip — **six** plants (guava and cucumber have inferior ovary).

**Final answer:** (d) Six""",

    "neet-pyq-2015-07-25-aipmt-re-test-041": r"""### Concept
**Organisms and Populations → Association of different species.** Biotic community.

### Solution
1. An association of individuals of different species living in the same habitat and having functional interactions is a **biotic community**.

**Final answer:** (d) Biotic community""",

    "neet-pyq-2015-07-25-aipmt-re-test-043": r"""### Concept
**Photosynthesis in Higher Plants → Chromatophores.** Photosynthesis.

### Solution
1. **Chromatophores** take part in **photosynthesis** (they contain pigments).

**Final answer:** (c) photosynthesis""",

    "neet-pyq-2015-07-25-aipmt-re-test-044": r"""### Concept
**Plant Growth and Development → Auxin bioassay.** *Avena* coleoptile curvature.

### Solution
1. Auxin can be bioassayed by ***Avena* coleoptile curvature**.

**Final answer:** (c) *Avena* coleoptile curvature""",

    "neet-pyq-2015-07-25-aipmt-re-test-046": r"""### Concept
**Principles of Inheritance and Variation → Pleiotropic gene.** Controls multiple traits.

### Solution
1. A **pleiotropic gene** **controls multiple traits** in an individual (e.g. the gene for phenylketonuria affects many traits).

**Final answer:** (c) Controls multiple traits in an individual""",

    "neet-pyq-2015-07-25-aipmt-re-test-048": r"""### Concept
**Principles of Inheritance and Variation → Mendel's traits (not used).** Pod length.

### Solution
1. In his classic experiments on pea plants, Mendel did **not** use **pod length** (he used seed colour, flower position, seed shape, etc.).

**Final answer:** (d) Pod length""",

    "neet-pyq-2015-07-25-aipmt-re-test-050": r"""### Concept
**Principles of Inheritance and Variation → Codominance.** Both alleles expressed in heterozygote.

### Solution
1. A gene showing **codominance** has **both alleles independently expressed in the heterozygote** (e.g. ABO blood group).

**Final answer:** (c) both alleles independently expressed in the heterozygote""",

    "neet-pyq-2015-07-25-aipmt-re-test-053": r"""### Concept
**Sexual Reproduction in Flowering Plants → Unisexual flowers.** Cucumber.

### Solution
1. **Flowers are unisexual** in **cucumber** (it has separate male and female flowers).

**Final answer:** (d) cucumber.""",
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
