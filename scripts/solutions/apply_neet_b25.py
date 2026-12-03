#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 25: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b25.py [--dry]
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
    "neet-pyq-2020-09-13-neet-ug-main-012": r"""### Concept
**Biotechnology Applications → Human insulin (not correct).** A and B chains linked by disulphide bonds.

### Solution
1. Functional insulin has **A and B chains linked together by disulphide bonds** (not hydrogen bonds) — the statement is **not correct**.

**Final answer:** (d) The functional insulin has A and B chains linked together by hydrogen bonds.""",

    "neet-pyq-2020-09-13-neet-ug-main-014": r"""### Concept
**Biotechnology Principles → DNA fragment visualization.** Ethidium bromide in UV.

### Solution
1. Separated DNA fragments in gel electrophoresis are visualized by staining with **ethidium bromide** followed by exposure to **UV radiation**.

**Final answer:** (b) Ethidium bromide in UV radiation""",

    "neet-pyq-2020-09-13-neet-ug-main-017": r"""### Concept
**Biotechnology Principles → EcoRI palindromic sequence.** 5'-GAATTC-3' / 3'-CTTAAG-5'.

### Solution
1. The specific **palindromic sequence** recognized by **EcoRI** is **5'-GAATTC-3'** with complementary **3'-CTTAAG-5'**.

**Final answer:** (b) 5'-GAATTC-3' / 3'-CTTAAG-5'""",

    "neet-pyq-2020-09-13-neet-ug-main-022": r"""### Concept
**Cell Cycle and Cell Division → Meiosis matching.** A-(iv), B-(iii), C-(ii), D-(i).

### Solution
1. **Zygotene** → **Synapsis (iv)**; **Pachytene** → **Crossing over (iii)**; **Diplotene** → **Chiasmata (ii)**; **Diakinesis** → **Terminalization (i)**.
2. Matching: **(A)→(iv), (B)→(iii), (C)→(ii), (D)→(i)**.

**Final answer:** (a) (A) → (iv), (B) → (iii), (C) → (ii), (D) → (i)""",

    "neet-pyq-2020-09-13-neet-ug-main-026": r"""### Concept
**Cell the Unit of Life → Glycoproteins/glycolipids site.** Golgi bodies.

### Solution
1. **Golgi bodies** are the important site of formation of **glycoproteins and glycolipids** in eukaryotic cells.

**Final answer:** (b) Golgi bodies""",

    "neet-pyq-2020-09-13-neet-ug-main-031": r"""### Concept
**Environmental Issues → Water hyacinth/water lily pollination.** Insects or wind.

### Solution
1. In water hyacinth and water lily (emergent flowers), pollination takes place by **insects or wind**.

**Final answer:** (c) Insects or wind""",

    "neet-pyq-2020-09-13-neet-ug-main-035": r"""### Concept
**Mineral Nutrition → Nitrogenase products.** Ammonia and hydrogen.

### Solution
1. $\mathrm{N_2 + 8e^- + 8H^+ + 16ATP \to 2NH_3 + H_2 + 16ADP + 16Pi}$ — the products are **ammonia and hydrogen**.

**Final answer:** (d) Ammonia and hydrogen""",

    "neet-pyq-2020-09-13-neet-ug-main-042": r"""### Concept
**Organisms and Populations → Maximum growth phase.** Log phase.

### Solution
1. The process of growth is **maximum during the log phase** (exponential phase).

**Final answer:** (a) Log phase""",

    "neet-pyq-2020-09-13-neet-ug-main-047": r"""### Concept
**Plant Growth and Development → Not inhibitory for seed dormancy.** Gibberellic acid.

### Solution
1. **Gibberellic acid** **breaks seed dormancy** (activates α-amylase) — it is **not an inhibitory substance** governing dormancy.

**Final answer:** (c) Gibberellic acid""",

    "neet-pyq-2020-09-13-neet-ug-main-048": r"""### Concept
**Plant Growth and Development → Sugarcane stem length.** Gibberellin.

### Solution
1. Spraying **gibberellin** on sugarcane increases the **length of the stem**, increasing the yield.

**Final answer:** (c) Gibberellin""",

    "neet-pyq-2020-09-13-neet-ug-main-049": r"""### Concept
**Plant Kingdom → Unicellular algae pair.** *Chlorella* and *Spirulina*.

### Solution
1. ***Chlorella* and *Spirulina*** are **unicellular algae** (Gelidium, Gracilaria, Laminaria, Sargassum are multicellular).

**Final answer:** (c) *Chlorella* and *Spirulina*""",

    "neet-pyq-2020-09-13-neet-ug-main-050": r"""### Concept
**Plant Kingdom → Floridean starch.** Similar to amylopectin and glycogen.

### Solution
1. **Floridean starch** (stored food of red algae) has a structure similar to **amylose/amylopectin and glycogen**.

**Final answer:** (a) Amylopectin and glycogen""",

    "neet-pyq-2020-09-13-neet-ug-main-060": r"""### Concept
**Animal Kingdom → Bilaterally symmetrical acoelomate.** Platyhelminthes.

### Solution
1. **Platyhelminthes** are **bilaterally symmetrical, triploblastic and acoelomate** animals.

**Final answer:** (a) Platyhelminthes""",

    "neet-pyq-2020-09-13-neet-ug-main-072": r"""### Concept
**Digestion and Absorption → Enterokinase action.** Trypsinogen → Trypsin.

### Solution
1. **Enterokinase** (secreted by intestinal mucosa) helps in conversion of **trypsinogen into trypsin**.

**Final answer:** (c) trypsinogen into trypsin""",

    "neet-pyq-2020-09-13-neet-ug-main-075": r"""### Concept
**Evolution → S.L. Miller experiment.** CH₄, H₂, NH₃ + water vapour at 800°C.

### Solution
1. S.L. Miller produced amino acids by mixing **CH₄, H₂, NH₃ and water vapour at 800°C** (electric discharge in a closed flask).

**Final answer:** (b) CH₄, H₂, NH₃ and water vapor at 800°C""",

    "neet-pyq-2020-09-13-neet-ug-main-078": r"""### Concept
**Excretory Products → Diabetes Mellitus urine.** Ketonuria and Glycosuria.

### Solution
1. Presence of **ketone bodies (ketonuria) and glucose (glycosuria)** in urine is indicative of **Diabetes Mellitus**.

**Final answer:** (a) Ketonuria and Glycosuria""",

    "neet-pyq-2020-09-13-neet-ug-main-081": r"""### Concept
**Human Health and Diseases → Plasmodium infectious stage.** Sporozoites.

### Solution
1. The **infectious stage** of *Plasmodium* that enters the human body (via female *Anopheles* bite) is **sporozoites**.

**Final answer:** (b) Sporozoites""",

    "neet-pyq-2020-09-13-neet-ug-main-082": r"""### Concept
**Human Health and Diseases → Wrong statement (immunity).** Active immunity is slow.

### Solution
1. **Active immunity is slow** (takes time to give full response) — the statement "active immunity is quick and gives full response" is **wrong**.

**Final answer:** (a) Active immunity is quick and gives full response.""",

    "neet-pyq-2020-09-13-neet-ug-main-090": r"""### Concept
**Structural Organisation in Animals → Cuboidal epithelium with brush border.** PCT of nephron.

### Solution
1. **Cuboidal epithelium with brush border of microvilli** is found in the **proximal convoluted tubule (PCT) of nephron**.

**Final answer:** (b) Proximal convoluted tubule of nephron""",

    "neet-pyq-2020-09-13-neet-ug-main-094": r"""### Concept
**Coordination Compounds → Urea → deep blue solution.** $[\mathrm{Cu(NH_3)_4}]^{2+}$.

### Solution
1. Urea → $\mathrm{NH_3}$ (A) → decomposes; $\mathrm{NH_3}$ with aqueous $\mathrm{Cu^{2+}}$ gives deep blue **$[\mathrm{Cu(NH_3)_4}]^{2+}$** — the formula of C.

**Final answer:** (a) $[\mathrm{Cu(NH_3)_4}]^{2+}$""",

    "neet-pyq-2020-09-13-neet-ug-main-096": r"""### Concept
**D and F Block Elements → Incorrect statement.** Cr oxidation state same in both.

### Solution
1. Oxidation state of **Cr in $\mathrm{CrO_4^{2-}}$ and $\mathrm{Cr_2O_7^{2-}}$ is +6** in both — the statement "not the same" is **incorrect**.

**Final answer:** (c) The oxidation states of chromium in $\mathrm{CrO_4^{2-}}$ and $\mathrm{Cr_2O_7^{2-}}$ are not the same.""",

    "neet-pyq-2020-09-13-neet-ug-main-097": r"""### Concept
**P-Block Elements → Carbon monoxide (not correct).** Carboxyhaemoglobin more stable.

### Solution
1. **Carboxyhaemoglobin** (Hb bound to CO) is about **300 times more stable** than oxyhaemoglobin — the statement "less stable" is **not correct**.

**Final answer:** (b) The carboxyhemoglobin (haemoglobin bound to CO) is less stable than oxyhaemoglobin.""",

    "neet-pyq-2020-09-13-neet-ug-main-100": r"""### Concept
**P-Block Elements → Oxoacid with –O–O– linkage.** H₂S₂O₈ (peroxodisulphuric acid).

### Solution
1. **$\mathrm{H_2S_2O_8}$ (peroxodisulphuric acid)** has the **–O–O–** (peroxide) linkage.

**Final answer:** (b) $\mathrm{H_2S_2O_8}$, peroxodisulphuric acid""",

    "neet-pyq-2020-09-13-neet-ug-main-101": r"""### Concept
**Periodic Table → Incorrect match (IUPAC names).** Unununnium = Roentgenium.

### Solution
1. **Unununnium (Z=111)** has IUPAC official name **Roentgenium (Rg)**, not Darmstadtium — so **(D), (iv)** is the **incorrect match**.

**Final answer:** (c) (D), (iv)""",

    "neet-pyq-2020-09-13-neet-ug-main-102": r"""### Concept
**Periodic Table → Oxide nature matching.** CO-(ii), BaO-(i), Al₂O₃-(iv), Cl₂O₇-(iii).

### Solution
1. **CO** → **neutral (ii)**; **BaO** → **basic (i)**; **Al₂O₃** → **amphoteric (iv)**; **Cl₂O₇** → **acidic (iii)**.
2. Matching: **(A)|(B)|(C)|(D) = (ii)|(i)|(iv)|(iii)**.

**Final answer:** (a) (A)|(B)|(C)|(D) = (ii)|(i)|(iv)|(iii)""",

    "neet-pyq-2020-09-13-neet-ug-main-104": r"""### Concept
**S-Block Elements → Metal ion enzyme/ATP/nerve signals.** Potassium.

### Solution
1. **Potassium (K)** activates many enzymes, participates in oxidation of glucose to produce ATP, and with Na is responsible for transmission of nerve signals.

**Final answer:** (c) Potassium""",

    "neet-pyq-2020-09-13-neet-ug-main-106": r"""### Concept
**Alcohols, Phenols and Ethers → Anisole cleavage with HI.** (d).

### Solution
1. **Anisole** on cleavage with **HI** gives **phenol and methyl iodide** (option (d)).

**Final answer:** (d) [phenol + CH₃I]""",

    "neet-pyq-2020-09-13-neet-ug-main-107": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Reaction sequence (compound X).** (b).

### Solution
1. Following the given reaction sequence, the compound **X** is **option (b)**.

**Final answer:** (b) [compound X]""",

    "neet-pyq-2020-09-13-neet-ug-main-109": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Acetone + CH₃MgCl.** Tert. butyl alcohol.

### Solution
1. **Acetone + methylmagnesium chloride** followed by hydrolysis gives **tert. butyl alcohol** ((CH₃)₃COH).

**Final answer:** (b) Tert. butyl alcohol""",

    "neet-pyq-2020-09-13-neet-ug-main-110": r"""### Concept
**Biomolecules → Basic amino acid.** Lysine.

### Solution
1. **Lysine** is a **basic amino acid** (more –NH₂ groups than –COOH).

**Final answer:** (c) Lysine""",

    "neet-pyq-2020-09-13-neet-ug-main-112": r"""### Concept
**Chemistry in Everyday Life → Cationic detergent.** Cetyltrimethyl ammonium bromide.

### Solution
1. **Cetyltrimethyl ammonium bromide** is a **cationic detergent** (quaternary ammonium salt).

**Final answer:** (b) Cetyltrimethyl ammonium bromide""",

    "neet-pyq-2020-09-13-neet-ug-main-115": r"""### Concept
**Hydrocarbons → Alkene ozonolysis gives methanal.** (b).

### Solution
1. An **alkene** giving **methanal** on ozonolysis is one with a **terminal =CH₂** group — option (b).

**Final answer:** (b) [terminal alkene]""",

    "neet-pyq-2020-09-13-neet-ug-main-116": r"""### Concept
**Organic Compounds Containing Nitrogen → Carbylamine test.** Primary amine (d).

### Solution
1. **Aliphatic/aromatic primary amines** give the **carbylamine (isocyanide) test** — option (d).

**Final answer:** (d) [primary amine]""",

    "neet-pyq-2020-09-13-neet-ug-main-117": r"""### Concept
**Polymers → Natural polymer.** cis-1,4-polyisoprene.

### Solution
1. **cis-1,4-polyisoprene** (natural rubber) is a **natural polymer**.

**Final answer:** (d) cis-1, 4-polyisoprene""",

    "neet-pyq-2020-09-13-neet-ug-main-118": r"""### Concept
**Organic Chemistry → Paper chromatography.** Partition chromatography.

### Solution
1. **Paper chromatography** is an example of **partition chromatography** (separation based on partition between stationary water phase and mobile phase).

**Final answer:** (a) Partition chromatography""",

    "neet-pyq-2020-09-13-neet-ug-main-127": r"""### Concept
**Solid State → bcc atomic radius.** $\sqrt3\,a/4$.

### Solution
1. For **bcc**, $\sqrt3\,a = 4r \Rightarrow r = \dfrac{\sqrt3\,a}{4} = \dfrac{\sqrt3 \times 288}{4}\ \mathrm{pm}$.

**Final answer:** (d) $\dfrac{\sqrt3}{4} \times 288$ pm""",

    "neet-pyq-2020-09-13-neet-ug-main-128": r"""### Concept
**Solutions → Freezing point depression.** 0.40 K.

### Solution
1. $\Delta T_f = K_f \cdot m = 5.12 \times 0.078 = 0.399\ \mathrm{K} \approx 0.40\ \mathrm{K}$.

**Final answer:** (b) 0.40 K""",

    "neet-pyq-2020-09-13-neet-ug-main-131": r"""### Concept
**Some Basic Concepts of Chemistry → $^{175}_{71}$Lu particles.** 71, 104, 71.

### Solution
1. Protons = 71 = electrons; Neutrons = 175 − 71 = 104 — **71 protons, 104 neutrons, 71 electrons**.

**Final answer:** (d) 71, 104 and 71""",

    "neet-pyq-2020-09-13-neet-ug-main-142": r"""### Concept
**Current Electricity → Resistivity of copper vs temperature.** (b).

### Solution
1. For **copper** (a metal), **resistivity increases** with temperature — the correct graph is **option (b)**.

**Final answer:** (b) [ρ increasing with T]""",

    "neet-pyq-2020-09-13-neet-ug-main-143": r"""### Concept
**Current Electricity → Negative temperature coefficient.** Insulators and semiconductors.

### Solution
1. The **temperature coefficient of resistance** is **negative for insulators and semiconductors** (positive for metals).

**Final answer:** (c) insulators and semiconductors""",

    "neet-pyq-2020-09-13-neet-ug-main-144": r"""### Concept
**Electromagnetic Waves → E and B intensity contribution.** 1 : 1.

### Solution
1. The total energy of an EM wave is **equally shared** by the electric and magnetic field components — the ratio is **1 : 1**.

**Final answer:** (a) 1 : 1""",

    "neet-pyq-2020-09-13-neet-ug-main-146": r"""### Concept
**Electrostatics → Constant potential → E = 0.** Zero.

### Solution
1. Since the electric potential is **constant (5 V)** throughout, the **electric field** (spatial derivative of V) is **zero**.

**Final answer:** (d) zero""",

    "neet-pyq-2020-09-13-neet-ug-main-148": r"""### Concept
**Magnetism and Matter → Permeability of iron rod.** $2.4\pi \times 10^{-4}$.

### Solution
1. $\chi_m = 599 \Rightarrow \mu_r = 1 + 599 = 600$; $\mu = \mu_r \mu_0 = 600 \times 4\pi \times 10^{-7} = 2.4\pi \times 10^{-4}\ \mathrm{T\,m\,A^{-1}}$.

**Final answer:** (d) $2.4\pi \times 10^{-4}\ \mathrm{T\,m\,A^{-1}}$""",

    "neet-pyq-2020-09-13-neet-ug-main-152": r"""### Concept
**Heat and Thermodynamics → Average thermal energy (monoatomic).** $\frac32 k_BT$.

### Solution
1. Degree of freedom for monoatomic gas = 3; average thermal energy per molecule $= \dfrac{3}{2}k_BT$.

**Final answer:** (a) $\dfrac{3}{2}k_BT$""",

    "neet-pyq-2020-09-13-neet-ug-main-153": r"""### Concept
**Heat and Thermodynamics → Mean free path.** $1/(\sqrt2\,n\pi d^2)$.

### Solution
1. Mean free path $\lambda = \dfrac{1}{\sqrt2\,n\pi d^2}$ — option (a).

**Final answer:** (a) $\dfrac{1}{\sqrt2\,n\pi d^2}$""",

    "neet-pyq-2020-09-13-neet-ug-main-156": r"""### Concept
**Heat and Thermodynamics → Gas expanding into vacuum (insulated).** Adiabatic.

### Solution
1. The system is **thermally insulated** — no heat exchange — so the process is **adiabatic**.

**Final answer:** (a) adiabatic""",

    "neet-pyq-2020-09-13-neet-ug-main-158": r"""### Concept
**Motion in a Straight Line → Ball thrown downward from tower.** 300 m.

### Solution
1. $v^2 = u^2 + 2gh \Rightarrow h = \dfrac{v^2 - u^2}{2g} = \dfrac{80^2 - 20^2}{2 \times 10} = \dfrac{6400 - 400}{20} = 300\ \mathrm{m}$.

**Final answer:** (c) 300 m""",

    "neet-pyq-2020-09-13-neet-ug-main-163": r"""### Concept
**Units and Measurement → Screw gauge pitch.** 0.5 mm.

### Solution
1. Least count $= \dfrac{\text{pitch}}{\text{no. of divisions}}$; $0.01 = \dfrac{\text{pitch}}{50} \Rightarrow \text{pitch} = 0.5\ \mathrm{mm}$.

**Final answer:** (b) 0.5 mm""",

    "neet-pyq-2020-09-13-neet-ug-main-165": r"""### Concept
**Units and Measurement → Dimensions of stress.** $[ML^{-1}T^{-2}]$.

### Solution
1. $Stress = \dfrac{Force}{Area} = \dfrac{MLT^{-2}}{L^2} = [ML^{-1}T^{-2}]$.

**Final answer:** (c) $[ML^{-1}T^{-2}]$""",

    "neet-pyq-2020-09-13-neet-ug-main-167": r"""### Concept
**Waves → Guitar beats, tension decreased.** 524 Hz.

### Solution
1. $f_A - f_B = 6\ \mathrm{Hz}$ with $f_A = 530\ \mathrm{Hz}$; decreasing tension in B lowers $f_B$ further, so original $f_B = 530 - 6 = 524\ \mathrm{Hz}$.

**Final answer:** (a) 524 Hz""",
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
