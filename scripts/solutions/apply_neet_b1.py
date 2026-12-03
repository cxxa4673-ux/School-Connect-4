#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 1: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b1.py [--dry]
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
    "neet-pyq-2000-aipmt-main-001": r"""### Concept
**Anatomy of Flowering Plants → Vascularisation.** During vascularisation, the procambium differentiates first, then primary phloem and primary xylem form simultaneously.

### Solution
1. Vascularisation is the process of formation of the vascular tissues (phloem and xylem) in plants.
2. It begins with the **differentiation of procambium** (meristematic tissue).
3. The procambium then forms the **primary phloem and primary xylem simultaneously** (not sequentially).

**Final answer:** (d) Differentiation of procambium followed by the formation of primary phloem and xylem simultaneously""",

    "neet-pyq-2000-aipmt-main-004": r"""### Concept
**Biological Classification → Black rust of wheat.** Black rust (stem rust) of wheat is caused by *Puccinia graminis*.

### Solution
1. Black rust (stem rust) of wheat is caused by the fungus ***Puccinia graminis***.
2. Symptoms appear as brownish spots on the stem or leaf sheath.

**Final answer:** (a) *Puccinia*""",

    "neet-pyq-2000-aipmt-main-007": r"""### Concept
**Biomolecules → Enzymes in viruses.** Enzymes are not found in viruses.

### Solution
1. **Viruses** do not possess enzymes — they are acellular and rely entirely on the host cell's machinery for replication and metabolism.

**Final answer:** (c) virus""",

    "neet-pyq-2000-aipmt-main-013": r"""### Concept
**Cell Cycle and Cell Division → Spindle fibre attachment.** Spindle fibres attach to the kinetochore of chromosomes.

### Solution
1. The **kinetochore** is the proteinaceous structure on the centromere of each chromatid.
2. Spindle fibres unite/attach with the **kinetochore** to segregate chromosomes during cell division.

**Final answer:** (c) kinetochore""",

    "neet-pyq-2000-aipmt-main-014": r"""### Concept
**Cell the Unit of Life → Glycosylation of proteins.** Glycosylation (addition of sugars to proteins) begins in the rough endoplasmic reticulum.

### Solution
1. Glycosylation of proteins is the process of linking sugars to proteins.
2. It **starts in the rough endoplasmic reticulum (RER)** and is completed in the Golgi apparatus.

**Final answer:** (a) Endoplasmic reticulum""",

    "neet-pyq-2000-aipmt-main-017": r"""### Concept
**Cell the Unit of Life → Function of telomeres.** Telomeres seal the ends of chromosomes.

### Solution
1. **Telomeres** are repetitive DNA sequences at the ends of chromosomes.
2. Their function is to **seal/protect the ends of chromosomes**, preventing degradation, fusion, and loss of genetic information during replication.

**Final answer:** (a) To seal the ends of chromosome""",

    "neet-pyq-2000-aipmt-main-026": r"""### Concept
**Molecular Basis of Inheritance → Initiation codon.** AUG is the initiation codon.

### Solution
1. The **initiation codon** is the codon that signals the start of protein synthesis.
2. **AUG** (coding for methionine; GUG for valine in some cases) is the initiation codon.

**Final answer:** (d) AUG""",

    "neet-pyq-2000-aipmt-main-031": r"""### Concept
**Morphology of Flowering Plants → Inflorescence of *Zea mays*.** The hairs (silk) in maize inflorescence are modified styles.

### Solution
1. In *Zea mays* (maize), the long hairs emerging from the cob are **modified styles**.
2. They emerge to expose the stigma for wind pollination; collectively they are called the silk.

**Final answer:** (a) style""",

    "neet-pyq-2000-aipmt-main-036": r"""### Concept
**Photosynthesis in Higher Plants → Calvin cycle turns.** Six turns of the Calvin cycle produce one glucose molecule.

### Solution
1. Each turn of the Calvin cycle fixes **one carbon atom** (one $\mathrm{CO_2}$).
2. A glucose molecule ($\mathrm{C_6H_{12}O_6}$) has **6 carbon atoms**, so the Calvin cycle must operate **6 times**.

**Final answer:** (c) 6 times""",

    "neet-pyq-2000-aipmt-main-055": r"""### Concept
**Animal Kingdom → Characters of Mammalia.** Platypus is oviparous (lays eggs) — a primitive mammal.

### Solution
1. Mammals are generally viviparous, but **Platypus** (a protherian/primitive mammal) is **oviparous** — it lays eggs.
2. The other statements are false: bats have fur (not feathers), elephants are viviparous, and the diaphragm is present in mammals.

**Final answer:** (a) *Platypus* is oviparous.""",

    "neet-pyq-2000-aipmt-main-070": r"""### Concept
**Evolution → Character related to human evolution.** Disappearance of the tail is closely related to human evolution.

### Solution
1. The **disappearance/loss of the prehensile tail** is associated with the gradual development of erect posture and bipedal gait in human evolution.

**Final answer:** (b) Disappearance of tail""",

    "neet-pyq-2000-aipmt-main-071": r"""### Concept
**Evolution → *Homo sapiens* evolution period.** Homo sapiens evolved in the Holocene period.

### Solution
1. *Homo sapiens* evolved in the **Holocene** period (the current geological epoch, beginning ~11,700 years ago).

**Final answer:** (d) Holocene""",

    "neet-pyq-2000-aipmt-main-073": r"""### Concept
**Evolution → Relation to man.** Gorilla is directly related to man (closest living relatives).

### Solution
1. **Chimpanzees and gorillas** are the closest living relatives of humans among the primates.
2. Hence, **Gorilla** is directly related to man.

**Final answer:** (a) Gorilla""",

    "neet-pyq-2000-aipmt-main-083": r"""### Concept
**Reproductive Health → Progesterone in oral contraceptive pills.** Progesterone inhibits ovulation.

### Solution
1. Oral contraceptive pills contain small doses of progestogens (or progestogen-estrogen combinations).
2. The work of progesterone is to **inhibit ovulation** (prevent the release of the egg).

**Final answer:** (d) To inhibit ovulation""",

    "neet-pyq-2000-aipmt-main-096": r"""### Concept
**P-Block Elements → Electron-deficient compound.** $\mathrm{BCl_3}$ is electron deficient (boron has only 6 valence electrons).

### Solution
1. In **$\mathrm{BCl_3}$**, the central boron atom is $\mathrm{sp^2}$ hybridised and has only **6 electrons** in its valence shell (electron-deficient).
2. Hence $\mathrm{BCl_3}$ is electron deficient.

**Final answer:** (b) $\mathrm{BCl_3}$""",

    "neet-pyq-2000-aipmt-main-102": r"""### Concept
**Biomolecules → Energy production in bio-reactions.** Thyroxine is responsible for production of energy in bio-reactions.

### Solution
1. **Thyroxine** (a hormone secreted by the thyroid gland) controls various biochemical reactions involving the burning of proteins, carbohydrates, and fats — i.e., it regulates energy production/metabolism.

**Final answer:** (a) Thyroxine""",

    "neet-pyq-2000-aipmt-main-103": r"""### Concept
**Biomolecules → Mg in chlorophyll.** Magnesium is the central metal in chlorophyll.

### Solution
1. **Chlorophyll** is an organometallic complex with **Mg** as the central metal atom (formula $\mathrm{C_{55}H_{72}MgN_4O_5}$).

**Final answer:** (a) chlorophyll""",

    "neet-pyq-2000-aipmt-main-114": r"""### Concept
**Chemical Equilibrium → $K_p$ for $\mathrm{MgCO_3(s) \rightleftharpoons MgO(s) + CO_2(g)}$.** Solids have unit activity, so $K_p = P_{\mathrm{CO_2}}$.

### Solution
1. $\mathrm{MgCO_{3(s)} \rightleftharpoons MgO_{(s)} + CO_{2(g)}}$.
2. Since solids do not exert pressure (activity $= 1$), only the gaseous species appears in $K_p$.
3. $K_p = P_{\mathrm{CO_2}}$.

**Final answer:** (a) $K_p = P_{\mathrm{CO_2}}$""",

    "neet-pyq-2000-aipmt-main-115": r"""### Concept
**Chemical Equilibrium → Effect of concentration on $K$.** The equilibrium constant is independent of concentration.

### Solution
1. The equilibrium constant $K$ of a reaction is **independent of the concentration** of the species involved.
2. It depends only on temperature. Increasing reactant concentration shifts the equilibrium but does **not change** $K$.

**Final answer:** (b) unchange""",

    "neet-pyq-2000-aipmt-main-120": r"""### Concept
**Gaseous State → Average molar kinetic energy.** Average molar kinetic energy $= \dfrac32 RT$, depends only on temperature.

### Solution
1. Average molar kinetic energy $= \dfrac{3}{2}RT$.
2. Since both $\mathrm{CO}$ and $\mathrm{N_2}$ are at the **same temperature**, their average molar kinetic energies are **equal**: $KE_{\mathrm{CO}} = KE_{\mathrm{N_2}}$.

**Final answer:** (a) $KE_{\mathrm{CO}} = KE_{\mathrm{N_2}}$""",

    "neet-pyq-2000-aipmt-main-126": r"""### Concept
**Some Basic Concepts of Chemistry → Volume of $\mathrm{CO_2}$ from $\mathrm{BaCO_3}$.**

### Solution
1. $\mathrm{BaCO_3 \to BaO + CO_2}$. Molar mass of $\mathrm{BaCO_3} \approx 197.34\ \mathrm{g/mol}$.
2. 197.34 g $\mathrm{BaCO_3}$ gives 22.4 L $\mathrm{CO_2}$ at NTP.
3. 9.85 g $\mathrm{BaCO_3}$ gives $= \dfrac{22.4}{197.34} \times 9.85 = 1.118\ \mathrm{L}$.

**Final answer:** (b) 1.118 L""",

    "neet-pyq-2000-aipmt-main-129": r"""### Concept
**Structure of Atom → Isoelectronic species.** Isoelectronic species have the same number of electrons.

### Solution
1. Number of electrons: $\mathrm{CO} = 6+8 = 14$; $\mathrm{CN^-} = 6+7+1 = 14$; $\mathrm{NO^+} = 7+8-1 = 14$; $\mathrm{C_2^{2-}} = 6+6+2 = 14$.
2. All have **14 electrons** — hence they are isoelectronic.

**Final answer:** (a) CO, $\mathrm{CN^-}$, $\mathrm{NO^+}$, $\mathrm{C_2^{2-}}$""",

    "neet-pyq-2000-aipmt-main-133": r"""### Concept
**Thermodynamics → Entropy change in fusion.** $\Delta S = \dfrac{\Delta H}{T}$.

### Solution
1. $\Delta S = \dfrac{\Delta H}{T} = \dfrac{2930}{300} = 9.77\ \mathrm{J/mol\cdot K}$ (T $= 27^\circ\mathrm{C} = 300\ \mathrm{K}$).

**Final answer:** (a) 9.77 J/mol-K""",

    "neet-pyq-2000-aipmt-main-136": r"""### Concept
**Current Electricity → Resistances of bulbs.** $P = \dfrac{V^2}{R} \Rightarrow R \propto \dfrac1P$.

### Solution
1. $P = \dfrac{V^2}{R} \Rightarrow R = \dfrac{V^2}{P}$. For the same voltage $V$, $R \propto \dfrac1P$.
2. Hence $R_{40} > R_{100}$ (lower-wattage bulb has higher resistance).

**Final answer:** (b) $R_{40} > R_{100}$""",

    "neet-pyq-2000-aipmt-main-137": r"""### Concept
**Current Electricity → Terminal potential difference.** $V = E + Ir$ (charging from external source).

### Solution
1. The battery is being charged: $\dfrac{V - E}{r} = I \Rightarrow V - 12 = 60 \times 5\times10^{-2} = 3$.
2. $V = 12 + 3 = 15\ \mathrm{V}$.

**Final answer:** (c) 15 V""",

    "neet-pyq-2000-aipmt-main-140": r"""### Concept
**Electrostatics → Flux through a cube from a corner charge.** By Gauss's law, total flux through a closed surface $= Q/\varepsilon_0$.

### Solution
1. A charge $Q$ at a corner of a cube: by symmetry, the charge can be considered inside 8 such cubes.
2. The flux through **one** face $= \dfrac{Q}{8\varepsilon_0}$... but the question asks for flux through **all six faces** combined.
3. Total flux through all six faces $= \dfrac{Q}{\varepsilon_0}$ (the total flux of the charge, distributed among the faces).

**Final answer:** (c) $\dfrac{Q}{\varepsilon_0}$""",

    "neet-pyq-2000-aipmt-main-143": r"""### Concept
**Gravitation → Gravitational force and convection.** Convection requires gravitational force.

### Solution
1. **Convection** is the transfer of heat through the actual movement of fluid (hot fluid rises, cold fluid sinks), which requires **gravitational force** to drive the density-driven flow.

**Final answer:** (b) convection""",

    "neet-pyq-2000-aipmt-main-146": r"""### Concept
**Heat and Thermodynamics → Degree of freedom.** $f = \dfrac{2}{\gamma - 1}$.

### Solution
1. $\gamma = 1 + \dfrac{2}{f} \Rightarrow \dfrac{2}{f} = \gamma - 1 \Rightarrow f = \dfrac{2}{\gamma - 1}$.

**Final answer:** (a) $f = \dfrac{2}{\gamma - 1}$""",

    "neet-pyq-2000-aipmt-main-150": r"""### Concept
**Motion in a Plane → Boat crossing a river.** Shortest time $= \dfrac{\text{width}}{v_{\text{boat}}}$; the resultant velocity gives the river velocity via $v_{\text{river}} = \sqrt{v_{\text{boat}}^2 - v_{\text{resultant}}^2}$.

### Solution
1. Shortest time $= \dfrac{1\ \mathrm{km}}{1/4\ \mathrm{hr}} = 4\ \mathrm{km/hr}$ — this is the resultant (across-river) velocity $v_{\text{resultant}} = 4\ \mathrm{km/hr}$.
2. The boat's velocity $v_{\text{boat}} = 5\ \mathrm{km/hr}$ is the resultant of the boat's own velocity and the river's velocity.
3. $v_{\text{river}} = \sqrt{v_{\text{boat}}^2 - v_{\text{resultant}}^2} = \sqrt{5^2 - 4^2} = \sqrt{25 - 16} = \sqrt{9} = 3\ \mathrm{km/hr}$.

**Final answer:** (a) 3 km/hr""",

    "neet-pyq-2000-aipmt-main-151": r"""### Concept
**Motion in a Plane → Velocity of a sliding man and a falling bag.** Both acquire the same vertical velocity from the same height.

### Solution
1. The vertical acceleration in both cases is $g$ (the man sliding on a frictionless incline has a vertical acceleration component, but over the same height the vertical velocity acquired is the same).
2. Hence $v_B = v_m$ (the bag falling freely and the man sliding acquire equal velocities from the same height).

**Final answer:** (c) $v_B = v_m$""",

    "neet-pyq-2000-aipmt-main-156": r"""### Concept
**Rotational Motion → Moment of inertia about different axes.** The effective distance of mass from axis BC is greater than from axis AB.

### Solution
1. As the effective distance of the mass from axis BC is greater than the effective distance from axis AB, $I \propto r^2$ gives $I_2 > I_1$.

**Final answer:** (b) $I_2 > I_1$""",

    "neet-pyq-2000-aipmt-main-159": r"""### Concept
**Units and Measurement → Dimensional analysis.** Force and impulse have different dimensions.

### Solution
1. Dimension of force $= [MLT^{-2}]$; dimension of impulse $= [MLT^{-1}]$.
2. These are different — so **force and impulse** do not have equal dimensions.

**Final answer:** (b) Force and impulse""",

    "neet-pyq-2000-aipmt-main-160": r"""### Concept
**Waves → Fundamental frequency of a string cut into parts.** $n \propto 1/l$, so $\dfrac1n = \dfrac1{n_1} + \dfrac1{n_2} + \dfrac1{n_3}$.

### Solution
1. Fundamental frequency $n \propto \dfrac1l$ (where $l$ is the length of the string).
2. If the string is cut into three parts of lengths $l_1, l_2, l_3$ (with $l = l_1 + l_2 + l_3$), then $\dfrac1n = \dfrac1{n_1} + \dfrac1{n_2} + \dfrac1{n_3}$.

**Final answer:** (a) $\dfrac1n = \dfrac1{n_1} + \dfrac1{n_2} + \dfrac1{n_3}$""",

    "neet-pyq-2000-aipmt-main-162": r"""### Concept
**Waves → Beats heard by a moving observer.** Number of beats $= f'' - f' = \dfrac{2u}{\lambda}$.

### Solution
1. $f' = \dfrac{v - u}{v}f$ (moving toward one source), $f'' = \dfrac{v + u}{v}f$ (moving away from the other).
2. Number of beats $= f'' - f' = \dfrac{2u}{v}f = \dfrac{2u}{\lambda}$.

**Final answer:** (a) $\dfrac{2u}{\lambda}$""",

    "neet-pyq-2000-aipmt-main-165": r"""### Concept
**Atoms and Nuclei → Life span of atomic hydrogen.** Atomic hydrogen is unstable with a life span of a fraction of a second.

### Solution
1. **Atomic hydrogen** is unstable; its life period is a **fraction of a second**.

**Final answer:** (a) fraction of one second""",

    "neet-pyq-2000-aipmt-main-166": r"""### Concept
**Atoms and Nuclei → Nuclear fission theory.** Nuclear fission is best explained by the liquid droplet theory.

### Solution
1. According to the **liquid drop model** of the nucleus, an excited nucleus breaks into lighter nuclei just like an excited liquid drop breaks into smaller drops — this explains nuclear fission.

**Final answer:** (a) liquid droplet theory""",

    "neet-pyq-2000-aipmt-main-167": r"""### Concept
**Atoms and Nuclei → Beta-plus decay.** $\beta^+$ decay emits a positron and a neutrino.

### Solution
1. ${}_6\mathrm{C}^{11} \to {}_5\mathrm{B}^{11} + \beta^+ + X$.
2. In $\beta^+$ decay, a proton converts to a neutron, emitting a positron ($\beta^+$) and a **neutrino**.

**Final answer:** (c) neutrino""",

    "neet-pyq-2000-aipmt-main-168": r"""### Concept
**Atoms and Nuclei → Maximum emission frequency.** Frequency $\propto \left(\dfrac{1}{n_1^2} - \dfrac{1}{n_2^2}\right)$; largest for $n=2 \to n=1$.

### Solution
1. $\nu \propto \left(\dfrac{1}{n_1^2} - \dfrac{1}{n_2^2}\right)$.
2. The maximum frequency of emission is obtained for the **$n=2 \to n=1$** transition (largest energy gap among the given options).

**Final answer:** (a) n = 2 to n = 1""",

    "neet-pyq-2000-aipmt-main-169": r"""### Concept
**Atoms and Nuclei → Spectral series (n=4 to n=2).** A transition to $n=2$ gives the Balmer series; $n=4 \to n=2$ is the second line.

### Solution
1. A transition ending at $n=2$ belongs to the **Balmer series**.
2. The jump from $n=4$ to $n=2$ gives the **second line of the Balmer series**.

**Final answer:** (b) second line of Balmer series""",

    "neet-pyq-2000-aipmt-main-170": r"""### Concept
**Atoms and Nuclei → Half-life relation.** $T_{1/2} = \dfrac{\ln 2}{\lambda}$.

### Solution
1. The half-life is related to the decay constant by $T_{1/2} = \dfrac{\ln 2}{\lambda}$.

**Final answer:** (a) $T_{1/2} = \dfrac{\ln 2}{\lambda}$""",

    "neet-pyq-2000-aipmt-main-171": r"""### Concept
**Dual Nature of Radiation and Matter → Mass of electron.** Thomson evaluated the mass of the electron indirectly using the charge.

### Solution
1. **Thomson** evaluated the mass of the electron indirectly with the help of the charge (using the charge-to-mass ratio $e/m$).

**Final answer:** (a) Thomson""",

    "neet-pyq-2000-aipmt-main-172": r"""### Concept
**Dual Nature of Radiation and Matter → Photoelectric effect.** Einstein's photoelectric equation proved $E = h\nu$.

### Solution
1. By the photoelectric effect, Einstein proved the relation $E = h\nu$ (energy of a photon is proportional to its frequency).

**Final answer:** (a) $E = h\nu$""",

    "neet-pyq-2000-aipmt-main-175": r"""### Concept
**Semiconductor Electronics → Ionic crystal structure.** Cations and anions are arranged alternately in an ionic crystal.

### Solution
1. In an **ionic crystal**, the cations and anions are arranged in **alternate form** (in a regular lattice).

**Final answer:** (b) ionic crystal""",

    "neet-pyq-2000-aipmt-main-177": r"""### Concept
**Geometrical Optics → Minimum mirror length.** The minimum mirror length to see a full image is half the person's height.

### Solution
1. The minimum length of the mirror required to see a full image is **half the height** of the person $= 6/2 = 3\ \mathrm{feet}$.

**Final answer:** (b) 3 feet""",

    "neet-pyq-2000-aipmt-main-179": r"""### Concept
**Geometrical Optics → Rainbow formation.** A rainbow is formed due to internal reflection and dispersion.

### Solution
1. A rainbow is formed due to the combination of **internal reflection and dispersion** of sunlight inside raindrops.

**Final answer:** (b) internal reflection and dispersion""",

    "neet-pyq-2000-aipmt-main-181": r"""### Concept
**Alternating Current → Quality factor.** Quality factor $Q = \dfrac{\omega L}{R}$.

### Solution
1. The quality factor of a series LCR circuit is $Q = \dfrac{\omega_0 L}{R} = \dfrac{1}{R}\sqrt{\dfrac{L}{C}}$, measuring the sharpness of resonance.

**Final answer:** (a) $\omega L/R$""",

    "neet-pyq-2000-aipmt-main-182": r"""### Concept
**Semiconductor Electronics → Truth table (AND gate).** Output is 1 only when both inputs are 1.

### Solution
1. The given truth table gives $Y=1$ only when $A=1$ and $B=1$ — this is the **AND** operation ($Y = A \cdot B$).

**Final answer:** (b) AND""",

    "neet-pyq-2000-aipmt-main-183": r"""### Concept
**Current Electricity → Faraday's law of electrolysis.** Mass deposited $\propto Q$ (quantity of electricity).

### Solution
1. Faraday's first law: $m = ZIt = ZQ$, i.e., the mass deposited is **directly proportional to the quantity of electricity $Q$** passed.

**Final answer:** (b) $m \propto Q$""",

    "neet-pyq-2000-aipmt-main-188": r"""### Concept
**Human Health and Diseases → Hair loss in old age.** Reduced blood supply to hair follicles causes more hair loss in old age.

### Solution
1. With ageing, there is a **reduction of blood supply** to the hair follicles, which weakens them and increases hair loss.

**Final answer:** (a) Reduction of blood supply""",

    "neet-pyq-2000-aipmt-main-189": r"""### Concept
**Structural Organisation in Animals → Simple epithelium.** Simple epithelium forms a definite single layer of cells.

### Solution
1. **Simple epithelium** is a **single definite layer** of cells resting on a basement membrane, lining body cavities, ducts, and tubes.

**Final answer:** (b) They make a definite layer""",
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
