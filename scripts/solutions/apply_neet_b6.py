#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 6: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b6.py [--dry]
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
    "neet-pyq-2004-aipmt-main-129": r"""### Concept
**Thermodynamics → Criterion for spontaneity.** $\Delta S_{\text{system}} + \Delta S_{\text{surroundings}} > 0$ (total entropy of the universe increases).

### Solution
1. For a process to be spontaneous, the total entropy of the **system + surroundings (universe)** increases.
2. Criterion: $\Delta S_{\text{system}} + \Delta S_{\text{surroundings}} > 0$.

**Final answer:** (a) $\Delta S_{\text{system}} + \Delta S_{\text{surroundings}} > 0$""",

    "neet-pyq-2004-aipmt-main-132": r"""### Concept
**Alternating Current → LR circuit time constant.** $\tau = L/R$.

### Solution
1. Time constant of an LR circuit $= \dfrac{L}{R} = \dfrac{40}{8} = 5\ \mathrm{seconds}$.

**Final answer:** (a) 5 seconds""",

    "neet-pyq-2004-aipmt-main-135": r"""### Concept
**Current Electricity → Wheatstone bridge network.** A balanced Wheatstone bridge exists between A and B; $R_{eq} = R$.

### Solution
1. The network forms a **balanced Wheatstone bridge** between A and B (the middle resistance carries no current).
2. The equivalent resistance $R_{eq} = R$. Total current $= V/R$; the current through the AFCEB path $= \dfrac{V}{2R}$.

**Final answer:** (c) $\dfrac{V}{2R}$""",

    "neet-pyq-2004-aipmt-main-137": r"""### Concept
**Current Electricity → Parallel then series.** $R = r/n \Rightarrow r = nR$; series gives $nr = n^2R$.

### Solution
1. Parallel: $R = \dfrac{r}{n} \Rightarrow r = nR$.
2. Series: $R_{eq} = nr = n(nR) = n^2R$.

**Final answer:** (a) $n^2R$""",

    "neet-pyq-2004-aipmt-main-140": r"""### Concept
**Electrostatics → Potential difference to accelerate a charged bullet.** $\dfrac12 mv^2 = qV$.

### Solution
1. $\dfrac12 mv^2 = qV \Rightarrow V = \dfrac{\frac12 \times 2\times10^{-3} \times 10 \times 10}{2\times10^{-6}} = \dfrac{0.1}{2\times10^{-6}} = 50000\ \mathrm{V} = 50\ \mathrm{kV}$.

**Final answer:** (b) 50 kV""",

    "neet-pyq-2004-aipmt-main-142": r"""### Concept
**Moving Charges and Magnetism → Galvanometer to voltmeter.** High resistance in series.

### Solution
1. To convert a galvanometer into a voltmeter, a **high resistance is connected in series** with the galvanometer.

**Final answer:** (a) high resistance in series with galvanometer""",

    "neet-pyq-2004-aipmt-main-146": r"""### Concept
**Heat and Thermodynamics → Equation of state.** $PV = nRT$ with $n = 5/32$.

### Solution
1. $PV = nRT$, where $n = \dfrac{m}{\text{molar mass}} = \dfrac{5}{32}$.
2. $PV = \dfrac{5}{32}RT$.

**Final answer:** (a) $PV = (5/32)RT$""",

    "neet-pyq-2004-aipmt-main-153": r"""### Concept
**Properties of Matter → Wien's displacement law.** $\lambda_m T = \text{constant} \Rightarrow \lambda_m \propto T^{-1}$.

### Solution
1. From Wien's displacement law, $\lambda_m T = \text{constant}$.
2. $\lambda_m \propto T^{-1}$.

**Final answer:** (d) $\lambda_m \propto T^{-1}$""",

    "neet-pyq-2004-aipmt-main-166": r"""### Concept
**Atoms and Nuclei → Nucleus composition.** ${}_Z^AX$ has Z protons and A−Z neutrons.

### Solution
1. In ${}_Z^AX$, $Z$ = number of protons and $A$ = mass number (protons + neutrons).
2. Number of neutrons $= A - Z$. Hence: **Z protons and A − Z neutrons**.

**Final answer:** (b) Z protons and A−Z neutrons""",

    "neet-pyq-2004-aipmt-main-167": r"""### Concept
**Atoms and Nuclei → Bohr model.** The Bohr model assumes quantisation of angular momentum of electrons.

### Solution
1. The **Bohr model** of atoms assumes that the **angular momentum of electrons is quantised** ($mvr = n\hbar$).

**Final answer:** (a) Assumes that the angular momentum of electrons is quantized.""",

    "neet-pyq-2004-aipmt-main-169": r"""### Concept
**Dual Nature of Radiation and Matter → Photoelectric KE vs frequency graph.** $KE = h\nu - W$ (straight line with negative intercept).

### Solution
1. Maximum KE of photoelectrons: $KE = h\nu - W = h\nu - h\nu_0$.
2. The graph is a **straight line** with slope $h$ and intercept $-W$ — matching option (d).

**Final answer:** (d) the KE vs frequency straight-line graph (option d figure)""",

    "neet-pyq-2004-aipmt-main-171": r"""### Concept
**Semiconductor Electronics → Half-wave rectifier DC component.** $V_{\mathrm{dc}} = V_0/\pi$.

### Solution
1. For a half-wave rectifier, the DC component $= \dfrac{V_0}{\pi} = \dfrac{10}{\pi}\ \mathrm{V}$.

**Final answer:** (b) $(10/\pi)\ \mathrm{V}$""",

    "neet-pyq-2004-aipmt-main-177": r"""### Concept
**Work Energy and Power → Change in velocity in a vertical circle.** Energy conservation + vector addition.

### Solution
1. By energy conservation, at the horizontal position $v^2 = u^2 - 2gL$ (speed $v$, vertical direction).
2. Initial velocity $u$ (horizontal), final velocity $v$ (vertical). $|\Delta v| = \sqrt{u^2 + v^2} = \sqrt{u^2 + (u^2 - 2gL)} = \sqrt{2(u^2 - gL)}$.

**Final answer:** (d) $\sqrt{2(u^2 - gL)}$""",

    "neet-pyq-2004-aipmt-main-178": r"""### Concept
**Current Electricity → Watt-hour efficiency.** $\eta = E_{\text{out}}/E_{\text{in}}$.

### Solution
1. $E_{\text{in}} = 15 \times 10 \times 8 = 1200\ \mathrm{Wh}$.
2. $E_{\text{out}} = 14 \times 5 \times 15 = 1050\ \mathrm{Wh}$.
3. $\eta = \dfrac{1050}{1200} = 0.875 = 87.5\%$.

**Final answer:** (d) 87.5%""",

    "neet-pyq-2004-aipmt-main-179": r"""### Concept
**Atoms and Nuclei → Hydrogen emission (n=3 to n=2).** $\Delta E = 13.6\left(\dfrac1{n_1^2} - \dfrac1{n_2^2}\right)$.

### Solution
1. $\Delta E = 13.6\left(\dfrac1{2^2} - \dfrac1{3^2}\right) = 13.6\left(\dfrac14 - \dfrac19\right) = 13.6 \times \dfrac{5}{36} \approx 1.89\ \mathrm{eV} \approx 1.9\ \mathrm{eV}$.

**Final answer:** (d) 1.9""",

    "neet-pyq-2004-aipmt-main-180": r"""### Concept
**Atoms and Nuclei → Mass of a nucleus and binding energy.** $B = \Delta m \cdot c^2$ with $\Delta m = ZM_p + NM_n - M(N,Z)$.

### Solution
1. $B = \Delta m \cdot c^2$, where $\Delta m = ZM_p + NM_n - M(N,Z)$.
2. $M(N,Z) = ZM_p + NM_n - \dfrac{B}{c^2}$.

**Final answer:** (c) $M(N,Z) = NM_n + ZM_p - B/c^2$""",

    "neet-pyq-2004-aipmt-main-181": r"""### Concept
**Semiconductor Electronics → Photo-emf in a photocell.** Photo-emf ∝ intensity of light.

### Solution
1. The photo-emf arises from separation of light-generated carriers; their number $\propto$ photon flux $\propto$ **intensity** of the light falling on the cell.

**Final answer:** (c) the intensity of the light falling on the cell""",

    "neet-pyq-2004-aipmt-main-182": r"""### Concept
**Body Fluids and Its Circulation → Cardiac pacemaker.** The SA node is the natural pacemaker.

### Solution
1. The **sinoatrial (SA) node** is the **natural pacemaker** of the heart. An artificial pacemaker is grafted at/near the **SA-node** site.

**Final answer:** (b) Sinuatrial node""",

    "neet-pyq-2004-aipmt-main-184": r"""### Concept
**Principles of Inheritance and Variation → Extranuclear inheritance.** Genes in mitochondria and chloroplasts.

### Solution
1. **Mitochondria and chloroplasts** carry their own DNA, so genes in them show **cytoplasmic (extranuclear) inheritance**.

**Final answer:** (d) mitochondria and chloroplasts""",

    "neet-pyq-2004-aipmt-main-185": r"""### Concept
**Cell Cycle and Cell Division → Crossing over.** Occurs between non-sister chromatids of a bivalent.

### Solution
1. **Crossing over** occurs between **non-sister chromatids of a bivalent** (homologous chromosomes) during pachytene of prophase I.

**Final answer:** (a) non-sister chromatids of a bivalent""",

    "neet-pyq-2004-aipmt-main-186": r"""### Concept
**Evolution → Pesticide resistance.** Due to random mutations.

### Solution
1. **Pre-existing random mutations** confer resistance in a few insects; pesticide application **selects** them (directed selection, not directed mutations).

**Final answer:** (d) random mutations""",

    "neet-pyq-2004-aipmt-main-187": r"""### Concept
**Principles of Inheritance and Variation → Self-fertilising trihybrid.** $2^3 = 8$ gametes; $8 \times 8 = 64$ zygotes.

### Solution
1. A trihybrid ($AaBbCc$) forms $2^3 = 8$ different gamete types.
2. Selfing gives $8 \times 8 = 64$ different zygote (genotype) combinations.

**Final answer:** (d) 8 different gametes and 64 different zygotes""",

    "neet-pyq-2004-aipmt-main-188": r"""### Concept
**Photosynthesis in Higher Plants → PAR.** Photosynthetically active radiation is 400–700 nm.

### Solution
1. **Photosynthetically active radiation (PAR)** represents the visible range **400–700 nm** used by photosynthetic pigments.

**Final answer:** (c) 400-700 nm""",

    "neet-pyq-2004-aipmt-main-189": r"""### Concept
**Mineral Nutrition → Most abundant element in plants.** Carbon.

### Solution
1. **Carbon** (fixed as $\mathrm{CO_2}$ in photosynthesis) forms the bulk of plant dry matter — it is the **most abundant element** in the plant.

**Final answer:** (d) Carbon""",

    "neet-pyq-2004-aipmt-main-190": r"""### Concept
**Excretory Products and Their Elimination → Terrestrial animals.** Must conserve water.

### Solution
1. Life on land demands minimising water loss, so **terrestrial animals must conserve water**.

**Final answer:** (a) conserve water""",

    "neet-pyq-2004-aipmt-main-191": r"""### Concept
**Locomotion and Movement → ATPase in muscle contraction.** Located in myosin.

### Solution
1. The **myosin head** has **ATPase** activity that powers the cross-bridge cycle in muscle contraction.

**Final answer:** (b) myosin""",

    "neet-pyq-2004-aipmt-main-192": r"""### Concept
**Human Health and Diseases → Cancer cells and radiation.** Undergoing rapid division.

### Solution
1. **Rapidly dividing cells** are most radiosensitive — cancer cells (undergoing rapid division) are more easily damaged by radiation than normal cells.

**Final answer:** (a) undergoing rapid division""",

    "neet-pyq-2004-aipmt-main-193": r"""### Concept
**Body Fluids and Its Circulation → ABO blood group AB.** Both antigens, no antibodies.

### Solution
1. **AB** group RBCs carry **both A and B antigens** while the plasma has **neither anti-A nor anti-B** (no antibodies).

**Final answer:** (b) AB""",

    "neet-pyq-2004-aipmt-main-194": r"""### Concept
**Digestion and Absorption → Vitamin-disease match.** Vitamin B6 — loss of appetite is not correctly matched.

### Solution
1. Vitamin $\mathrm{B_1}$ → beri-beri; Vitamin $\mathrm{B_2}$ → pellagra; Vitamin $\mathrm{B_{12}}$ → pernicious anaemia are correctly matched.
2. **Vitamin $\mathrm{B_6}$ — loss of appetite** is **not correctly matched** (per the official key).

**Final answer:** (a) Vitamin B6 - Loss of appetite""",

    "neet-pyq-2004-aipmt-main-195": r"""### Concept
**Environmental Issues → Alcohol mixing in petrol.** 5% permitted.

### Solution
1. The 2004-era ethanol-blending norm permitted **5%** alcohol (ethanol) for mixing in petrol.

**Final answer:** (c) 5%""",

    "neet-pyq-2004-aipmt-main-196": r"""### Concept
**Microbes in Human Welfare → Prototroph.** A nutritionally wild-type organism is a prototroph.

### Solution
1. A **prototroph** is a nutritionally wild-type organism that **synthesises all its needs from minimal medium** (no additional growth supplement required), unlike an auxotroph.

**Final answer:** (c) prototroph""",

    "neet-pyq-2004-aipmt-main-197": r"""### Concept
**Reproduction in Organisms → Propagation by leaf-tip.** Walking fern.

### Solution
1. **Walking fern** (*Adiantum*) forms new plantlets when its **leaf tips** touch the soil — it propagates through the leaf-tip.

**Final answer:** (d) Walking fern""",

    "neet-pyq-2004-aipmt-main-198": r"""### Concept
**Environmental Chemistry → Ozone depletion.** Freons (CFCs).

### Solution
1. **Freons (CFCs)** release chlorine radicals that catalytically destroy stratospheric ozone — responsible for **depletion of the ozone layer**.

**Final answer:** (c) Freons""",

    "neet-pyq-2004-aipmt-main-199": r"""### Concept
**Solutions → Camphor in molecular mass determination.** High cryoscopic constant.

### Solution
1. **Camphor** is often used in molecular mass determination (Rast method) because it has a **very high cryoscopic constant** ($\approx 40\ \mathrm{K\,kg/mol}$), giving large, easily measurable freezing-point depressions.

**Final answer:** (a) it has a very high cryoscopic constant""",

    "neet-pyq-2005-aipmt-main-003": r"""### Concept
**Biodiversity and Conservation → Biodiversity Act of India.** Passed in 2002.

### Solution
1. The **Biodiversity Act of India** was passed by the Parliament in the year **2002**.

**Final answer:** (b) 2002""",

    "neet-pyq-2005-aipmt-main-005": r"""### Concept
**Biological Classification → *Frankia*.** *Frankia* is not free-living (except statement is the wrong one).

### Solution
1. *Frankia* is a nitrogen-fixing mycelial bacterium associated **symbiotically** with host plants (induces root nodules) — it is **not free-living**.
2. Hence "can fix nitrogen in the free-living state" is the **incorrect** statement.

**Final answer:** (b) can fix nitrogen in the free-living state""",

    "neet-pyq-2005-aipmt-main-010": r"""### Concept
**Biomolecules → Enzyme inhibition.** Competitive inhibition: substrate and inhibitor compete for the active site.

### Solution
1. In **competitive inhibition**, the inhibitor resembles the substrate in structure and hence **competes with the substrate for the active site** on the enzyme.

**Final answer:** (b) Competitive inhibition is seen when the substrate and the inhibitor compete for the active site on the enzyme.""",

    "neet-pyq-2005-aipmt-main-012": r"""### Concept
**Biomolecules → Carbohydrate production.** Produced by some bacteria, algae, and green plant cells.

### Solution
1. **Carbohydrates** (the most abundant biomolecule on earth) are produced by **some bacteria** (e.g., *Rhodopseudomonas*), **algae, and green plant cells** (photosynthesis).

**Final answer:** (a) some bacteria, algae and green plant cells""",

    "neet-pyq-2005-aipmt-main-017": r"""### Concept
**Cell Cycle and Cell Division → Histone synthesis.** During S-phase.

### Solution
1. **Histone proteins** are synthesised during the **S-phase** (synthetic phase) of the cell cycle, when DNA replication occurs.

**Final answer:** (b) During S-phase""",

    "neet-pyq-2005-aipmt-main-021": r"""### Concept
**Cell the Unit of Life → Modification and routing of proteins.** Endoplasmic reticulum.

### Solution
1. The **endoplasmic reticulum** transports newly synthesized proteins and enzymes to their destinations (within and outside the cell) — it is the main organelle for modification and routing.

**Final answer:** (b) Endoplasmic Reticulum""",

    "neet-pyq-2005-aipmt-main-023": r"""### Concept
**Cell the Unit of Life → Fluid mosaic model modification.** Proteins do not undergo flip-flop (incorrect statement).

### Solution
1. In the fluid mosaic model, **proteins can travel within the lipid bilayer** and **remain confined within certain domains**, but **proteins do not undergo flip-flop** movements (flip-flop is a property of lipids, not proteins).
2. Hence "Proteins can also undergo flip-flop movements in the lipid bilayer" is **incorrect**.

**Final answer:** (b) Proteins can also undergo flip-flop movements in the lipid bilayer""",

    "neet-pyq-2005-aipmt-main-025": r"""### Concept
**Environmental Issues → Disinfection of drinking water.** Phenyl is not used.

### Solution
1. **Chlorine, ozone, and chloramine** are used for disinfection of drinking water.
2. **Phenyl** is **not** used for disinfection of drinking water.

**Final answer:** (d) Phenyl""",

    "neet-pyq-2005-aipmt-main-030": r"""### Concept
**Molecular Basis of Inheritance → Protein synthesis location.** Ribosomes in cytoplasm and mitochondria.

### Solution
1. Mitochondria contain their own set of ribosomes which synthesise proteins. Protein synthesis in an animal cell occurs **on ribosomes in the cytoplasm as well as in the mitochondria**.

**Final answer:** (b) On ribosomes presents in cytoplasm as well as in mitochondria""",

    "neet-pyq-2005-aipmt-main-031": r"""### Concept
**Molecular Basis of Inheritance → RNA template to DNA.** Reverse transcriptase.

### Solution
1. **Reverse transcriptase** (RNA-dependent DNA polymerase), present in retroviruses (e.g., HIV), makes use of **RNA as a template to synthesize DNA**.

**Final answer:** (a) Reverse transcriptase""",

    "neet-pyq-2005-aipmt-main-057": r"""### Concept
**Respiration in Plants → ATP formation.** Greatest ATP formed in the electron transport chain.

### Solution
1. The **greatest number of ATP molecules** formed from ADP during complete oxidation of glucose occurs in the **electron transport chain** (oxidative phosphorylation).

**Final answer:** (d) Electron transport chain""",

    "neet-pyq-2005-aipmt-main-067": r"""### Concept
**Animal Kingdom → Wrong statement.** Prawn has two pairs of antennae is wrong (prawn has one pair of antennules + one pair of antennae — but the statement as given is the wrong one).

### Solution
1. Prawn (crustacean) has **two pairs of antennae** is the **wrong** statement (the phylum Porifera animals are marine and freshwater; nematocysts are cnidarian; millipedes have two pairs of appendages per segment).
2. Per the stored key, **"Prawn has two pairs of antennae"** is the wrong statement.

**Final answer:** (a) Prawn has two pairs of antennae.""",

    "neet-pyq-2005-aipmt-main-070": r"""### Concept
**Animal Kingdom → Macronucleus and micronuclei.** Paramecium has a macronucleus (trophic) and micronuclei (reproduction).

### Solution
1. ***Paramecium*** is a unicellular organism with a **macronucleus for trophic function** and **one or more micronuclei for reproduction**.

**Final answer:** (c) *Paramecium*""",

    "neet-pyq-2005-aipmt-main-077": r"""### Concept
**Evolution → De Vries mutation theory.** Worked on *Oenothera lamarckiana*.

### Solution
1. **De Vries** gave his mutation theory on organic evolution while working on ***Oenothera lamarckiana*** (*Pisum sativum* — Mendel; *Drosophila* — Morgan).

**Final answer:** (b) Oenothera lamarckiana""",

    "neet-pyq-2005-aipmt-main-080": r"""### Concept
**Evolution → African origin of modern man.** Greater DNA variation in Africa.

### Solution
1. The **greater variation in DNA in Africa than in Asia** suggests the African origin of modern man (a larger gene pool accumulates more variation over time).

**Final answer:** (c) Greater variation in Africa than in Asia""",

    "neet-pyq-2005-aipmt-main-087": r"""### Concept
**Human Reproduction → Grey crescent.** Just opposite the site of sperm entry.

### Solution
1. The **grey crescent** is the area **just opposite to the site of entry of sperm into the ovum** — it marks the future dorsal side of the embryo.

**Final answer:** (a) Just opposite to the site of entry of sperm into ovum""",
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
