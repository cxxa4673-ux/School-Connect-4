#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 3: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b3.py [--dry]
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
    "neet-pyq-2001-aipmt-main-132": r"""### Concept
**Structure of Atom → Quantum numbers and orbitals.** For $n=3, l=2, m=+2$, there is exactly one orbital (one of the five 3d orbitals).

### Solution
1. The set $n=3, l=2, m=+2$ specifies **one** particular orbital (one of the five $3d$ orbitals).

**Final answer:** (a) 1""",

    "neet-pyq-2001-aipmt-main-140": r"""### Concept
**Current Electricity → Specific resistance vs temperature.** For metals, resistance decreases with decreasing temperature; for semiconductors, it increases.

### Solution
1. Copper (a **metal**): specific resistance **decreases** as temperature decreases (from 300 K to 60 K).
2. Silicon (a **semiconductor**): specific resistance **increases** as temperature decreases.

**Final answer:** (a) decrease in copper but increase in silicon""",

    "neet-pyq-2001-aipmt-main-144": r"""### Concept
**Electromagnetic Waves → Biological importance of the ozone layer.** The ozone layer absorbs/stops harmful ultraviolet rays.

### Solution
1. The **ozone layer** absorbs/stops the **harmful ultraviolet (UV) rays** coming from the sun, protecting life on earth.

**Final answer:** (a) it stops ultraviolet rays""",

    "neet-pyq-2001-aipmt-main-147": r"""### Concept
**Magnetism and Matter → Temperature dependence of susceptibility.** Diamagnetism does not depend on temperature.

### Solution
1. **Diamagnetism** does not depend on temperature (it is independent of temperature, unlike paramagnetism and ferromagnetism).

**Final answer:** (a) diamagnetism""",

    "neet-pyq-2001-aipmt-main-148": r"""### Concept
**Magnetism and Matter → Tangent galvanometer.** A tangent galvanometer is used to measure current.

### Solution
1. A **tangent galvanometer** is used to measure **current** (based on the tangent law of magnetism).

**Final answer:** (b) current""",

    "neet-pyq-2001-aipmt-main-149": r"""### Concept
**Moving Charges and Magnetism → Magnetic moment of a coil.** Magnetic moment $M = niA$.

### Solution
1. The magnetic moment of a current-carrying coil $= niA$ (where $n$ = number of turns, $i$ = current, $A$ = area).

**Final answer:** (a) $niA$""",

    "neet-pyq-2001-aipmt-main-152": r"""### Concept
**Gravitation → Projection velocity for height = radius of earth.** $v = \sqrt{gR} = \sqrt{GM/R}$.

### Solution
1. Using $v^2 = \dfrac{2gh}{1 + h/R}$ with $h = R$: $v^2 = \dfrac{2gR}{1+1} = gR = \dfrac{GM}{R}$.
2. $v = \sqrt{\dfrac{GM}{R}}$.

**Final answer:** (a) $\left(\dfrac{GM}{R}\right)^{1/2}$""",

    "neet-pyq-2001-aipmt-main-157": r"""### Concept
**Laws of Motion → Frictional force on a block in an accelerating truck.**

### Solution
1. Maximum friction $= \mu mg = 0.6 \times 1 \times 9.8 = 5.88\ \mathrm{N}$.
2. The required friction to give the block the truck's acceleration $= ma = 1 \times 5 = 5\ \mathrm{N}$.
3. Since $5 < 5.88$ (required < max), the actual frictional force is **5 N**.

**Final answer:** (a) 5 N""",

    "neet-pyq-2001-aipmt-main-159": r"""### Concept
**Motion in a Plane → Angular velocity and time period.** $\omega = \dfrac{2\pi}{T}$; same $T$ gives same $\omega$.

### Solution
1. $\omega = \dfrac{2\pi}{T}$. Since the time periods are the same, $\dfrac{\omega_1}{\omega_2} = 1$.

**Final answer:** (c) 1""",

    "neet-pyq-2001-aipmt-main-161": r"""### Concept
**Oscillations → Total energy in SHM.** $E = \dfrac12 k a^2$ (depends on $k$ and $a$, not on $m$ or $x$).

### Solution
1. Total energy $= \dfrac12 m\omega^2 a^2 = \dfrac12 k a^2$ (since $k = m\omega^2$).
2. It depends on **$k$ and $a$** (not on $m$ directly or on instantaneous displacement $x$).

**Final answer:** (b) k, a""",

    "neet-pyq-2001-aipmt-main-169": r"""### Concept
**Work Energy and Power → Maximum speed on a swing.** Drop in PE = max KE.

### Solution
1. Drop in P.E. $= mg(2 - 0.75) = mg(1.25)$ = maximum K.E. $= \dfrac12 mv^2$.
2. $v^2 = 2g(1.25) = 2 \times 10 \times 1.25 = 25 \Rightarrow v = 5\ \mathrm{m/s}$.

**Final answer:** (b) 5 m/s""",

    "neet-pyq-2001-aipmt-main-171": r"""### Concept
**Atoms and Nuclei → Energy of singly ionised helium.** $E_n \propto Z^2$; for He ($Z=2$), energy is $4E_n$.

### Solution
1. $E_n = \dfrac{-2\pi^2 m K^2 Z^2 e^4}{n^2 h^2}$.
2. For singly ionised helium, $Z = 2$, so the energy $= 4E_n$.

**Final answer:** (a) $4E_n$""",

    "neet-pyq-2001-aipmt-main-172": r"""### Concept
**Atoms and Nuclei → Nuclear reaction $X(n,\alpha){}_3^7\mathrm{Li}$.**

### Solution
1. ${}_5^{10}\mathrm{B} + {}_0^1\mathrm{n} \to {}_2^4\mathrm{He} + {}_3^7\mathrm{Li}$.
2. Hence $X = {}_5^{10}\mathrm{B}$.

**Final answer:** (a) ${}_5^{10}\mathrm{B}$""",

    "neet-pyq-2001-aipmt-main-174": r"""### Concept
**Atoms and Nuclei → Positively charged rays.** $\alpha$-rays contain positively charged particles (helium nuclei).

### Solution
1. **$\alpha$-rays** contain helium nuclei (${}_2^4\mathrm{He}$) carrying **2 units of positive charge**.

**Final answer:** (a) $\alpha$-rays""",

    "neet-pyq-2001-aipmt-main-176": r"""### Concept
**Atoms and Nuclei → Energy released in nuclear fission.** Energy is released because some mass is converted into energy ($E=mc^2$).

### Solution
1. Energy released in nuclear fission is due to the conversion of **some mass into energy** (mass defect $\times c^2$).

**Final answer:** (a) some mass is converted into energy""",

    "neet-pyq-2001-aipmt-main-177": r"""### Concept
**Dual Nature of Radiation and Matter → Photo-cell and distance.** Intensity $\propto 1/d^2$; halving distance makes intensity 4×.

### Solution
1. Intensity $\propto \dfrac1{d^2}$. When distance becomes $d/2$, intensity becomes $4$ times.
2. The number of electrons emitted per second is proportional to intensity — hence it becomes **four times**.

**Final answer:** (b) four times""",

    "neet-pyq-2001-aipmt-main-178": r"""### Concept
**Dual Nature of Radiation and Matter → Particle nature of light.** The photoelectric effect shows the particle nature of light.

### Solution
1. The **photoelectric effect** demonstrates the **particle nature** of light (photons).

**Final answer:** (a) photo electric effect""",

    "neet-pyq-2001-aipmt-main-179": r"""### Concept
**Dual Nature of Radiation and Matter → Thomson mass spectrograph.** Velocity selector: $eE = evB \Rightarrow v = E/B$.

### Solution
1. In Thomson's mass spectrograph with $\vec E \perp \vec B$, the velocity selector gives $eE = evB$.
2. $v = \dfrac{|\vec E|}{|\vec B|}$.

**Final answer:** (a) $\dfrac{|\vec E|}{|\vec B|}$""",

    "neet-pyq-2001-aipmt-main-181": r"""### Concept
**Semiconductor Electronics → Current in a diode circuit.** $D_1$ reverse biased, $D_2$ forward biased; current $= 5/50$ A.

### Solution
1. $D_1$ is reverse biased (no current through it) and $D_2$ is forward biased.
2. The effective resistance $= 30 + 20 = 50\ \Omega$. Current $I = \dfrac{5}{50}\ \mathrm{A}$.

**Final answer:** (b) 5/50 A""",

    "neet-pyq-2001-aipmt-main-183": r"""### Concept
**Geometrical Optics → Optical fibre.** Optical fibres work on the principle of total internal reflection.

### Solution
1. **Optical fibres** are based on the principle of **total internal reflection** of light.

**Final answer:** (a) total internal reflection""",

    "neet-pyq-2001-aipmt-main-185": r"""### Concept
**Wave Optics → Light entering water.** Frequency remains unchanged when light enters a denser medium.

### Solution
1. When light enters water, the **frequency remains the same** ($n = n'$); wavelength and velocity change.

**Final answer:** (b) $n = n'$""",

    "neet-pyq-2001-aipmt-main-186": r"""### Concept
**Properties of Matter → Wien's displacement law.** $\lambda_m T = \text{constant}$.

### Solution
1. By Wien's displacement law, $\lambda_m T = \text{constant}$.
2. $\lambda_m' = \lambda_m \times \dfrac{2000}{3000} = \dfrac23 \lambda_m$.

**Final answer:** (b) $(2/3)\lambda_m$""",

    "neet-pyq-2001-aipmt-main-187": r"""### Concept
**Semiconductor Electronics → BCC nearest-atom distance.** In BCC, nearest atoms touch along the body diagonal: distance $= \dfrac{\sqrt3}{2}a$.

### Solution
1. In BCC, the nearest neighbours touch along the body diagonal: $2r = \dfrac{\sqrt3}{2}a$.
2. The distance between two nearest atoms $= \dfrac{\sqrt3}{2}a$.

**Final answer:** (b) $(\sqrt3/2)a$""",

    "neet-pyq-2001-aipmt-main-192": r"""### Concept
**Evolution → Centre of origin of plants.** At the centre of origin, the frequency of dominant genes is higher.

### Solution
1. At the **centre of origin** of a plant, there is greater genetic diversity, and the **frequency of dominant genes is more**.

**Final answer:** (b) Frequency of dominant gene is more""",

    "neet-pyq-2001-aipmt-main-194": r"""### Concept
**Mineral Nutrition → Best soil pH for cultivation.** Most crops grow best at pH 5.5–6.5 (slightly acidic).

### Solution
1. Most crops grow best in slightly acidic soil, with the **best pH for cultivation being 5.5 – 6.5** (where nutrient availability is maximal).

**Final answer:** (d) 5.5 – 6.5""",

    "neet-pyq-2001-aipmt-main-197": r"""### Concept
**Principles of Inheritance and Variation → Extranuclear inheritance.** The killer trait in Paramecium (kappa particles) is extranuclear inheritance.

### Solution
1. The **killer trait in Paramecium** (due to kappa particles in the cytoplasm) is the classic example of **extranuclear (cytoplasmic) inheritance**.

**Final answer:** (a) Killer paramaecium""",

    "neet-pyq-2001-aipmt-main-198": r"""### Concept
**Cell the Unit of Life → Extranuclear chromosomes.** Chloroplasts and mitochondria carry extranuclear (circular) DNA/chromosomes.

### Solution
1. **Chloroplasts and mitochondria** carry their own **extranuclear (circular) DNA/chromosomes**.

**Final answer:** (b) Chloroplast and Mitochondria""",

    "neet-pyq-2002-aipmt-main-005": r"""### Concept
**Biodiversity and Conservation → New World crops in India.** Cashewnut, potato, and rubber were brought to India from the New World.

### Solution
1. **Cashewnut, potato, and rubber** are **New World crops** brought to India from the New World.

**Final answer:** (d) Cashewnut, potato, rubber""",

    "neet-pyq-2002-aipmt-main-010": r"""### Concept
**Biological Classification → Bacterial growth curve.** The growth curve of a bacterial population plotted against time is hyperbolic (in the log phase).

### Solution
1. The growth curve of a bacterial population in the lab (when the log of population is plotted against time during exponential growth) is **hyperbolic** (an ascending straight line on semi-log, but the population-time graph is hyperbolic/S-shaped overall).

**Final answer:** (b) Hyperbolic""",

    "neet-pyq-2002-aipmt-main-013": r"""### Concept
**Biological Classification → Toxin-secreting fungus during storage.** *Aspergillus* secretes aflatoxin during storage.

### Solution
1. ***Aspergillus flavus*** produces the **carcinogenic toxin aflatoxin** during the storage condition of crop plants.

**Final answer:** (a) *Aspergillus*""",

    "neet-pyq-2002-aipmt-main-014": r"""### Concept
**Biological Classification → Fungal disease spread by seed and flower.** Loose smut of wheat spreads by seed and flowers.

### Solution
1. ***Ustilago*** causes **loose smut of wheat** — the grain and flower get converted into a powdered mass, spreading the disease by seed and flowers.

**Final answer:** (a) Loose smut of wheat""",

    "neet-pyq-2002-aipmt-main-021": r"""### Concept
**Cell Cycle and Cell Division → Embryoid from pollen.** Cellular totipotency allows pollen grains to form embryoids in tissue culture.

### Solution
1. **Cellular totipotency** is the ability of living cells to form all types of tissues. The formation of an embryoid from a pollen grain in tissue culture is due to **cellular totipotency**.

**Final answer:** (c) Cellular totipotency""",

    "neet-pyq-2002-aipmt-main-025": r"""### Concept
**Environmental Issues → Absent in polluted water.** Stone fly larva requires well-aerated, non-polluted water.

### Solution
1. The **larva of the stone fly** (*Plecoptera* order) requires well-aerated, **non-polluted** water — it is **absent in polluted water**.

**Final answer:** (a) Larva of stone fly""",

    "neet-pyq-2002-aipmt-main-026": r"""### Concept
**Environmental Issues → Maximum greenhouse gas emitter.** The U.S.A. releases the maximum greenhouse gases.

### Solution
1. The **U.S.A.** releases the **maximum greenhouse gases** (highest historical and per-capita greenhouse gas emissions among the given countries).

**Final answer:** (d) U.S.A.""",

    "neet-pyq-2002-aipmt-main-027": r"""### Concept
**Microbes in Human Welfare → Porous bread.** Yeast releases $\mathrm{CO_2}$ during fermentation, making bread porous.

### Solution
1. **Yeast** carries out fermentation, releasing **$\mathrm{CO_2}$** which makes bread soft and **porous**.

**Final answer:** (c) Yeast""",

    "neet-pyq-2002-aipmt-main-028": r"""### Concept
**Microbes in Human Welfare → Gobar gas plant.** Methanogens produce methane in gobar (cow-dung) gas plants.

### Solution
1. **Methanogens** (*Methanobacillus*) occur in marshes and dung; they produce **$\mathrm{CH_4}$** gas under anaerobic conditions in gobar gas plants.

**Final answer:** (b) Methanogens""",

    "neet-pyq-2002-aipmt-main-033": r"""### Concept
**Molecular Basis of Inheritance → Operon concept applicability.** The operon concept is applicable to all prokaryotes and all eukaryotes.

### Solution
1. Jacob and Monod proposed the operon concept for lactose metabolism in *E. coli*. The operon concept is applicable to **all prokaryotes and all eukaryotes** (gene regulation in eukaryotes is more complex but the concept applies).

**Final answer:** (a) All prokaryotes and all eukaryotes""",

    "neet-pyq-2002-aipmt-main-040": r"""### Concept
**Morphology of Flowering Plants → Edible part of mango.** The edible part of mango is the mesocarp.

### Solution
1. Mango (*Mangifera indica*, family Anacardiaceae) is a drupe. The **edible part in mango is the mesocarp** (fleshy middle layer).

**Final answer:** (a) mesocarp""",

    "neet-pyq-2002-aipmt-main-042": r"""### Concept
**Organisms and Populations → Individuals of the same species.** Individuals of the same species can interbreed.

### Solution
1. Individuals of the **same species** can **interbreed** (and produce fertile offspring). No two individuals share the same ecological niche.

**Final answer:** (c) Interbreeding""",

    "neet-pyq-2002-aipmt-main-044": r"""### Concept
**Photosynthesis in Higher Plants → Energy transfer from light to dark reaction.** Energy is transferred as ATP.

### Solution
1. The **ATP** molecules produced in the light reaction are used in the dark reaction (Calvin cycle) to fix $\mathrm{CO_2}$ into organic compounds.

**Final answer:** (b) ATP""",

    "neet-pyq-2002-aipmt-main-045": r"""### Concept
**Photosynthesis in Higher Plants → Light absorption.** Chlorophyll absorbs light energy for photosynthesis.

### Solution
1. **Chlorophyll** absorbs light energy (in the blue and red regions) for photosynthesis.

**Final answer:** (a) Chlorophyll""",

    "neet-pyq-2002-aipmt-main-047": r"""### Concept
**Plant Growth and Development → Seed dormancy.** Seed dormancy is due to abscisic acid.

### Solution
1. **Abscisic acid (ABA)** induces dormancy in seeds, buds, and underground storage organs (while ethylene breaks dormancy).

**Final answer:** (b) abscisic acid""",

    "neet-pyq-2002-aipmt-main-063": r"""### Concept
**Animal Kingdom → Notochord in chordates.** A notochord is present in the embryonic stage of all chordates.

### Solution
1. The presence of a **notochord** at any stage of the life cycle is a major chordate characteristic — it is present in the embryonic stage of **all chordates**.

**Final answer:** (a) All chordates""",

    "neet-pyq-2002-aipmt-main-076": r"""### Concept
**Evolution → Genetic drift.** Genetic drift operates in small isolated populations.

### Solution
1. **Genetic drift** (random change in allele frequencies) operates effectively in a **small isolated population** (where chance events have a large impact).

**Final answer:** (b) Small isolated population""",

    "neet-pyq-2002-aipmt-main-080": r"""### Concept
**Evolution → Constant gene ratio.** Random mating keeps the gene ratio constant.

### Solution
1. Under **random mating** (Hardy-Weinberg equilibrium), the gene (allele) ratio remains constant in a population (no evolution occurs).

**Final answer:** (d) Random mating""",

    "neet-pyq-2002-aipmt-main-081": r"""### Concept
**Evolution → Homologous organs.** Wings of birds and pectoral fins of fish are homologous (same basic structure/origin).

### Solution
1. **Homologous organs** have the same basic structure and origin but differ in external appearance and function.
2. **Wings of birds and pectoral fins of fish** are homologous (both are modified forelimbs).

**Final answer:** (a) Wings of birds & Pectoral fins of fish""",

    "neet-pyq-2002-aipmt-main-091": r"""### Concept
**Structural Organisation in Animals → Collagen.** Collagen is a fibrous protein.

### Solution
1. **Collagen** is a major **fibrous protein** of connective tissue, occurring as white fibres produced by fibroblasts.

**Final answer:** (b) Fibrous protein""",

    "neet-pyq-2002-aipmt-main-101": r"""### Concept
**d and f Block Elements → Maximum oxidation states.** Mn shows the maximum number of oxidation states.

### Solution
1. Mn: $[\mathrm{Ar}]\,3d^5\,4s^2$ shows oxidation states $+2, +3, +4, +5, +6, +7$ — the **maximum** among the given elements.

**Final answer:** (c) Mn""",

    "neet-pyq-2002-aipmt-main-102": r"""### Concept
**d and f Block Elements → Electronic configuration of lanthanides.**

### Solution
1. The general electronic configuration of lanthanides is:
   $(n-2)f^{1-14}\,(n-1)s^2p^6d^{0-1}\,ns^2$.

**Final answer:** (a) $(n-2)f^{1-14}\,(n-1)s^2p^6d^{0-1}\,ns^2$""",

    "neet-pyq-2002-aipmt-main-107": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Resonating structures.** The shown structures are resonating structures.

### Solution
1. The given structures are **resonating structures** — the positions of the atomic nuclei remain the same and only the electron distribution changes.

**Final answer:** (a) resonating structures""",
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
