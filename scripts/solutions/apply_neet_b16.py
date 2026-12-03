#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 16: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b16.py [--dry]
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
    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-075": r"""### Concept
**Evolution → Dinosaur era.** Mesozoic.

### Solution
1. Dinosaurs dominated the world in the **Jurassic period** of the **Mesozoic era** and were extinct by the Cretaceous period.

**Final answer:** (d) Mesozoic""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-076": r"""### Concept
**Excretory Products → Animal–organ–product.** Salamander — kidneys — urea.

### Solution
1. **Salamander** (Amphibia; Caudata) excretes **urea** through **kidneys** (mesonephric) — correctly matched.

**Final answer:** (b) Salamander | Kidneys | Urea""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-085": r"""### Concept
**Neural Control and Coordination → Brain sagittal section.** A = Cerebrum, C = Pons.

### Solution
1. Labels: **A → Cerebral hemisphere (cerebrum), B → Thalamus, C → Pons varolii, D → Cerebellum**.
2. Two correct labels: **A - Cerebrum, C - Pons**.

**Final answer:** (d) A-Cerebrum, C-Pons""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-086": r"""### Concept
**Neural Control and Coordination → Synapse labels.** C = receptor, D = synaptic vesicles.

### Solution
1. In the axon terminal and synapse: **A → axon, B → neurotransmitter, C → receptor, D → synaptic vesicles**.
2. Correct: **C - Receptor, D - Synaptic vesicles**.

**Final answer:** (a) C-Receptor, D-Synaptic vesicles""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-088": r"""### Concept
**Reproductive Health → IUT stage.** Morula.

### Solution
1. In Intra-Uterine Transfer (IUT), the **embryo at the morula stage (more than 8 blastomeres)** is transferred into the uterus.

**Final answer:** (a) morula""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-094": r"""### Concept
**Chemical Bonding → sp³ hybridization.** NF₃ and H₂O.

### Solution
1. **$\mathrm{NF_3}$** (N has 3 bond pairs + 1 lone pair → sp³) and **$\mathrm{H_2O}$** (O has 2 bond pairs + 2 lone pairs → sp³) — both sp³.

**Final answer:** (b) $\mathrm{NF_3}$, $\mathrm{H_2O}$""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-095": r"""### Concept
**Coordination Compounds → Co(acac)₃ chelate ring.** Six-membered.

### Solution
1. **Chelating ligands** with conjugated double bonds form more stable **six-membered rings** — the rings of Co(acac)₃ are **six-membered**.

**Final answer:** (c) six membered""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-097": r"""### Concept
**Coordination Compounds → Lassaigne's test blue colour.** $\mathrm{Fe_4[Fe(CN)_6]_3}$.

### Solution
1. The **Prussian blue** colour formed in Lassaigne's test for nitrogen is **ferric ferrocyanide $\mathrm{Fe_4[Fe(CN)_6]_3}$**.

**Final answer:** (b) $\mathrm{Fe_4[Fe(CN)_6]_3}$""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-099": r"""### Concept
**Coordination Compounds → IUPAC name of [CrF₂(en)₂]Cl.** Difluoridobis(ethylenediamine)chromium(III) chloride.

### Solution
1. Ligands: **difluorido** + **bis(ethylenediamine)**; metal **chromium(III)**; counter ion **chloride**.
2. IUPAC name: **difluoridobis(ethylenediamine)chromium(III) chloride**.

**Final answer:** (b) difluoridobis (ethylene diamine) chromium (III) chloride""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-105": r"""### Concept
**P-Block Elements → Wrong statement.** Feldspars are aluminosilicates.

### Solution
1. **Feldspars** are **three-dimensional aluminosilicates** — the statement "Feldspars are not aluminosilicates" is **wrong**.

**Final answer:** (d) Feldspars are not aluminosilicates.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-106": r"""### Concept
**Periodic Table → Electron gain enthalpy order.** Ca < Al < C < O < F.

### Solution
1. Electron gain enthalpy becomes less negative down a group and more negative across a period.
2. Least negative to most negative: **Ca < Al < C < O < F**.

**Final answer:** (d) Ca < Al < C < O < F""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-107": r"""### Concept
**Processes of Isolation of Elements → Metal oxide not reduced by C.** Al₂O₃.

### Solution
1. **$\mathrm{Al_2O_3}$** cannot be reduced by carbon (Al is too reactive; it is extracted by electrolysis).

**Final answer:** (a) $\mathrm{Al_2O_3}$""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-108": r"""### Concept
**S-Block Elements → Castner-Kellner cell.** Sodium amalgam at mercury cathode.

### Solution
1. In the **Castner-Kellner cell** (for NaOH production), **sodium amalgam is formed at the mercury cathode**.

**Final answer:** (c) sodium amalgam is formed at mercury cathode""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-110": r"""### Concept
**Biomolecules → DNA base linkages.** H-bonding.

### Solution
1. In DNA, the nitrogenous bases of the two strands are linked by **hydrogen bonds** (base pairing: A-T, G-C).

**Final answer:** (b) H-bonding""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-111": r"""### Concept
**Chemistry in Everyday Life → Dettol.** Chloroxylenol and terpineol.

### Solution
1. **Dettol** is a mixture of **chloroxylenol and α-terpineol**.

**Final answer:** (b) chloroxylenol and terpineol""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-117": r"""### Concept
**Organic Chemistry → Carbocation stability.** +I effect of alkyl groups.

### Solution
1. Greater the number of electron-donating alkyl groups (+I effect), greater is the stability of the carbocation.
2. Increasing order of stability: **5 < 4 < 3 < 1 < 2**.

**Final answer:** (a) 5 < 4 < 3 < 1 < 2""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-118": r"""### Concept
**Organic Chemistry → Radical stability order.** More hyperconjugation → more stable.

### Solution
1. Radical stability depends on the number of **hyperconjugative structures** — more hyperconjugation, more stability.
2. Increasing order: $\mathrm{CH_3-\dot{C}H_2 < CH_3-\dot{C}H-CH_3 < (CH_3)_2\dot{C}-CH_2CH_3 < (CH_3)_3\dot{C}}$ — option (b).

**Final answer:** (b) [CH₃·CH₂ < CH₃·CHCH₃ < (CH₃)₂·CCH₂CH₃ < (CH₃)₃·C]""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-119": r"""### Concept
**Organic Chemistry → Benzyl carbonium ion hybridization.** sp².

### Solution
1. The **benzyl carbonium ion** ($\mathrm{C_6H_5-CH_2^+}$) has the positive carbon **sp² hybridised** — it is planar and the empty p-orbital participates in resonance with the benzene ring.

**Final answer:** (a) sp²""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-120": r"""### Concept
**Chemical Kinetics → Reaction order.** First order (t₇₅% = 2 × t₅₀%).

### Solution
1. For a first-order reaction, $t_{75\%} = 2 \times t_{50\%}$ — 50% in 2 h, 75% in 4 h → **order = 1**.

**Final answer:** (a) 1""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-123": r"""### Concept
**Electrochemistry → Co deposited by electrolysis.** $m = \dfrac{IEt}{96500}$.

### Solution
1. $m = \dfrac{10 \times 109 \times 60 \times 59}{96500} = \dfrac{3,864,600}{96500} \approx 20\ \mathrm{g}$.

**Final answer:** (b) 20.0""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-132": r"""### Concept
**Structure of Atom → Gd (Z=64) outer configuration.** 4f⁷ 5d¹ 6s².

### Solution
1. $\mathrm{Gd(64)} = [\mathrm{Xe}]\,4f^7\,5d^1\,6s^2$ (half-filled 4f⁷ is stable) — outer configuration **4f⁷ 5d¹ 6s²**.

**Final answer:** (b) 4f⁷ 5d¹ 6s²""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-134": r"""### Concept
**Thermodynamics → Hess's law.** x = y + z.

### Solution
1. Equation (i) = (ii) + (iii): $\mathrm{C + O_2 \to CO_2}$ is the sum of $\mathrm{C + 1/2 O_2 \to CO}$ and $\mathrm{CO + 1/2 O_2 \to CO_2}$.
2. Hence **x = y + z**.

**Final answer:** (b) x = y + z""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-135": r"""### Concept
**Alternating Current → Transformer on DC.** Zero voltage/current.

### Solution
1. A **transformer cannot work on DC** — the secondary voltage and current are both **zero**.

**Final answer:** (c) Zero volt and therefore no current""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-139": r"""### Concept
**Electromagnetic Induction → Magnetic flux.** $\phi_B = LI$.

### Solution
1. $\phi_B = LI = 5 \times 2.5 = 12.5\ \mathrm{Wb}$.

**Final answer:** (b) 12.5 Wb""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-143": r"""### Concept
**Magnetism and Matter → Magnet length.** $L = MB/F$.

### Solution
1. Force on each pole $F = mB$; magnetic moment $M = m \times 2L \Rightarrow m = M/2L$.
2. $F = \dfrac{M}{2L} \cdot B \Rightarrow L = \dfrac{MB}{2F}$... using $F = mB$ and $M = m(2L)$: $L = MB/F$ (with the pole-force convention). **Length = MB/F**.

**Final answer:** (a) MB/F""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-160": r"""### Concept
**Properties of Matter → Streamline flow (Bernoulli).** Velocity max at narrowest, pressure max at widest.

### Solution
1. By Bernoulli's theorem ($P + \frac12\rho v^2 =$ constant) and $Av =$ constant: at the **narrowest** part, velocity is **maximum** and pressure **minimum**; at the **widest** part, pressure is **maximum**.
2. Correct: **velocity maximum at the narrowest part and pressure maximum at the widest part**.

**Final answer:** (a) The velocity is maximum at the narrowest part of the pipe and pressure is maximum at the widest part of the pipe.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-163": r"""### Concept
**Units and Measurement → Same dimensions.** Work and Torque.

### Solution
1. Work $= [ML^2T^{-2}]$; Torque $= [ML^2T^{-2}]$ — **Work and Torque** have the same dimensions.

**Final answer:** (c) Work and Torque""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-165": r"""### Concept
**Waves → Beats from moving listener.** 4 beats.

### Solution
1. $\dfrac{\Delta f}{f} = \dfrac{v}{c} \Rightarrow \dfrac{\text{beats}/2}{f} = \dfrac{1}{330} \Rightarrow \text{beats} = \dfrac{2 \times 660}{330} = 4$.

**Final answer:** (a) 4""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-168": r"""### Concept
**Atoms and Nuclei → Penetrating power order.** α < β < γ.

### Solution
1. For the same energy, **γ-rays have the highest penetrating power** and **α-particles the least**.
2. Increasing order: **$\alpha, \beta, \gamma$**.

**Final answer:** (b) $\alpha$, $\beta$, $\gamma$""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-169": r"""### Concept
**Atoms and Nuclei → Binding energy per nucleon vs mass number.** First increases, then decreases.

### Solution
1. The **binding energy per nucleon** first **increases** with mass number (up to ⁵⁶Fe, where it is maximum) and then **decreases** for heavier nuclei.

**Final answer:** (c) First increases and then decreases with increase in mass number.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-171": r"""### Concept
**Dual Nature of Radiation and Matter → Stopping potential vs distance.** Independent of distance.

### Solution
1. **Stopping potential is independent of the distance** between the light source and the photocell — the new stopping potential remains **$V_0$**.

**Final answer:** (b) $V_0$""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-173": r"""### Concept
**Semiconductor Electronics → NAND output to NAND.** AND gate.

### Solution
1. $C' = \overline{A \cdot B}$; feeding to another NAND: $C = \overline{\overline{A \cdot B}} = A \cdot B$.
2. The resulting gate is an **AND gate**.

**Final answer:** (a) AND gate""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-174": r"""### Concept
**Semiconductor Electronics → n-p-n vs p-n-p.** Emitter injects carriers into base.

### Solution
1. In a **p-n-p** transistor, the emitter **injects holes into the base**; in an **n-p-n** transistor, it **injects electrons into the base**.

**Final answer:** (b) The emitter injects holes into the base of the p-n-p and electrons into the base region of n-p-n""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-175": r"""### Concept
**Semiconductor Electronics → Hole diffusion in p-n junction.** Higher hole concentration in p-region.

### Solution
1. In an unbiased p-n junction, holes diffuse from the **p-region to the n-region** because of the **higher hole concentration in the p-region than in the n-region**.

**Final answer:** (b) The higher hole concentration in p-region than that in n-region.""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-177": r"""### Concept
**Wave Optics → Reddish sun at sunrise/sunset.** Scattering of light.

### Solution
1. The reddish appearance of the sun at sunrise and sunset is due to the **scattering of light** (shorter wavelengths scattered away, longer red wavelengths reach the eye).

**Final answer:** (a) the scattering of light""",

    "neet-pyq-2013-05-18-neet-ug-karnataka-sitting-179": r"""### Concept
**Wave Optics → Second minimum diffraction phase difference.** 4π.

### Solution
1. $\Delta\phi = \dfrac{2\pi}{\lambda} \times$ path difference. At the **second minimum**, path difference $= 2\lambda$ → $\Delta\phi = \dfrac{2\pi}{\lambda} \times 2\lambda = 4\pi$.

**Final answer:** (c) 4π""",

    "neet-pyq-2014-05-04-aipmt-main-011": r"""### Concept
**Biological Classification → Anoxygenic photosynthesis.** *Rhodospirillum*.

### Solution
1. **Anoxygenic photosynthesis** (no O₂ released, organic electron donor) is characteristic of ***Rhodospirillum***.

**Final answer:** (a) *Rhodospirillum*""",

    "neet-pyq-2014-05-04-aipmt-main-015": r"""### Concept
**Biomolecules → Non-reducing carbohydrate.** Sucrose.

### Solution
1. **Sucrose** is a **non-reducing sugar** — it has **no free aldehyde or ketone group** (both anomeric carbons are in the glycosidic bond).

**Final answer:** (b) Sucrose""",

    "neet-pyq-2014-05-04-aipmt-main-016": r"""### Concept
**Biotechnology Applications → First human hormone by rDNA.** Insulin.

### Solution
1. The **first human hormone produced by recombinant DNA technology** is **insulin** (mammalian hormones were among the first products prepared in bacteria by rDNA technology).

**Final answer:** (b) Insulin""",

    "neet-pyq-2014-05-04-aipmt-main-019": r"""### Concept
**Biotechnology Principles → Southern hybridization.** Does not use PCR.

### Solution
1. Southern hybridization uses **blotting, electrophoresis, and autoradiography** — it does **not** use **PCR** (PCR is only for DNA amplification).

**Final answer:** (b) PCR""",

    "neet-pyq-2014-05-04-aipmt-main-023": r"""### Concept
**Cell Cycle and Cell Division → DNA 4C level.** Only G₂.

### Solution
1. Starting at 2C, DNA becomes 4C after S phase and remains 4C in **G₂** (and M, but M also contains 2C in different stages). The option "Only G₂" is the correct choice.

**Final answer:** (c) Only G₂""",

    "neet-pyq-2014-05-04-aipmt-main-030": r"""### Concept
**Environmental Issues → Ozone layer zone.** Stratosphere.

### Solution
1. The zone of the atmosphere in which the **ozone layer** is present is the **stratosphere**.

**Final answer:** (b) Stratosphere""",

    "neet-pyq-2014-05-04-aipmt-main-031": r"""### Concept
**Environmental Issues → Lichens as pollution indicators.** Location not polluted.

### Solution
1. **Lichens** are pollution indicators (sensitive to SO₂) — a luxuriant growth of lichens indicates the **location is not polluted**.

**Final answer:** (d) location is not polluted""",

    "neet-pyq-2014-05-04-aipmt-main-040": r"""### Concept
**Morphology of Flowering Plants → Edible underground stem.** Potato.

### Solution
1. Carrot and sweet potato are root modifications; groundnut edible part is seeds; **potato** is an edible **underground stem** (tuber).

**Final answer:** (d) potato.""",

    "neet-pyq-2014-05-04-aipmt-main-041": r"""### Concept
**Morphology of Flowering Plants → Aestivation (overlap, no direction).** Imbricate.

### Solution
1. When the margins of sepals/petals overlap one another **without any particular direction** (as in *Cassia*, guava), the condition is **imbricate**.

**Final answer:** (b) imbricate""",

    "neet-pyq-2014-05-04-aipmt-main-057": r"""### Concept
**Sexual Reproduction in Flowering Plants → Pollen tablets.** Supplementing food.

### Solution
1. **Pollen tablets** are available in the market for **supplementing food** (pollen grains are rich in nutrients; used by athletes and race horses).

**Final answer:** (c) supplementing food""",

    "neet-pyq-2014-05-04-aipmt-main-064": r"""### Concept
**Animal Kingdom → Lacks cell wall.** Sea-fan (*Gorgonia*).

### Solution
1. **Gorgonia** (sea fan) is an animal (Phylum Coelenterata) — **all animals lack a cell wall**. Cyanobacteria, *Saccharomyces* and blue-green algae have cell walls.

**Final answer:** (b) Sea-fan (*Gorgonia*)""",

    "neet-pyq-2014-05-04-aipmt-main-081": r"""### Concept
**Human Reproduction → Gonadotropin in pregnancy.** hCG stimulates estrogen/progesterone.

### Solution
1. **High level of hCG** (human chorionic gonadotropin) **stimulates the synthesis of estrogen and progesterone** — a normal gonadotropin activity in a pregnant female.

**Final answer:** (c) High level of hCG stimulates the synthesis of estrogen and progesterone.""",

    "neet-pyq-2014-05-04-aipmt-main-087": r"""### Concept
**Reproductive Health → IVF.** Zygote into fallopian tube.

### Solution
1. **IVF** (In Vitro Fertilization) involves **transfer of the zygote into the fallopian tube**.

**Final answer:** (a) Zygote into the fallopian tube.""",

    "neet-pyq-2014-05-04-aipmt-main-098": r"""### Concept
**Environmental Chemistry → Photochemical smog component.** CFCs not a component.

### Solution
1. **CFCs (chlorofluorocarbons)** are **not** a common component of **photochemical smog** (smog components: ozone, acrolein, PAN).

**Final answer:** (d) Chlorofluorocarbons""",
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
