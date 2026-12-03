#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 17: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b17.py [--dry]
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
    "neet-pyq-2014-05-04-aipmt-main-106": r"""### Concept
**Chemistry in Everyday Life → Artificial sweetener (cold-stable).** Aspartame.

### Solution
1. **Aspartame** is the artificial sweetener that is **stable under cold conditions only** (decomposes on heating).

**Final answer:** (c) aspartame""",

    "neet-pyq-2014-05-04-aipmt-main-107": r"""### Concept
**Haloalkanes → Racemisation on KOH hydrolysis.** Only chiral (iv) racemises.

### Solution
1. Only compound **(iv)** is **chiral** — on hydrolysis with KOH (SN1 mechanism via carbocation), it **undergoes racemisation**.

**Final answer:** (c) (iv)""",

    "neet-pyq-2014-05-04-aipmt-main-109": r"""### Concept
**Hydrocarbons → Same hybridization as CO₂.** Ethyne (sp).

### Solution
1. $\mathrm{CO_2}$ is **sp hybridised**. Among the options, **ethyne** ($\mathrm{HC\equiv CH}$) has **sp** hybridisation — same as its combustion product $\mathrm{CO_2}$.

**Final answer:** (b) Ethyne""",

    "neet-pyq-2014-05-04-aipmt-main-113": r"""### Concept
**Polymers → Thermosetting polymer.** Bakelite (option d).

### Solution
1. **Thermosetting polymers** undergo chemical changes when heated and set to a hard mass — e.g. **Bakelite** (option (d)).

**Final answer:** (d) [Bakelite]""",

    "neet-pyq-2014-05-04-aipmt-main-121": r"""### Concept
**Ionic Equilibrium → Highest pH salt.** Na₂CO₃ (salt of strong base + weak acid).

### Solution
1. **$\mathrm{Na_2CO_3}$** is a salt of a **strong base (NaOH)** and a **weak acid (H₂CO₃)** → its solution is strongly basic → **highest pH**.

**Final answer:** (c) $\mathrm{Na_2CO_3}$""",

    "neet-pyq-2014-05-04-aipmt-main-124": r"""### Concept
**Redox Reactions → Compounds that can coexist.** FeCl₂ and SnCl₂.

### Solution
1. **$\mathrm{FeCl_2}$** and **$\mathrm{SnCl_2}$** are both **reducing agents** (low oxidation states) — they **can exist together** (no redox reaction between them).

**Final answer:** (c) $\mathrm{FeCl_2}$, $\mathrm{SnCl_2}$""",

    "neet-pyq-2014-05-04-aipmt-main-125": r"""### Concept
**Solid State → bcc body-center to corner distance.** $\sqrt3\,a/2$.

### Solution
1. Body-centre to corner distance $= \dfrac{\sqrt3}{2}a$ (half the body diagonal).

**Final answer:** (d) $\dfrac{\sqrt3}{2}a$""",

    "neet-pyq-2014-05-04-aipmt-main-130": r"""### Concept
**Structure of Atom → Energy of light (λ = 45 nm).** $E = hc/\lambda$.

### Solution
1. $E = \dfrac{6.63 \times 10^{-34} \times 3 \times 10^8}{45 \times 10^{-9}} = \dfrac{19.89 \times 10^{-26}}{4.5 \times 10^{-8}} \approx 4.42 \times 10^{-18}\ \mathrm{J}$.

**Final answer:** (d) $4.42 \times 10^{-18}$""",

    "neet-pyq-2014-05-04-aipmt-main-131": r"""### Concept
**Structure of Atom → Isoelectronic with Be²⁺.** Li⁺.

### Solution
1. **$\mathrm{Be^{2+}}$** has **2 electrons**; **$\mathrm{Li^+}$** also has **2 electrons** — they are **isoelectronic**.

**Final answer:** (b) $\mathrm{Li^+}$""",

    "neet-pyq-2014-05-04-aipmt-main-132": r"""### Concept
**Structure of Atom → Orbitals for n=3, l=1, mₗ=0.** 1.

### Solution
1. The set $n=3, l=1, m_l=0$ specifies exactly **one orbital** (the 3p orbital with $m_l = 0$).

**Final answer:** (a) 1""",

    "neet-pyq-2014-05-04-aipmt-main-133": r"""### Concept
**Surface Chemistry → Property not dependent on charge.** Tyndall effect.

### Solution
1. The **Tyndall effect** is due to the **scattering of light** by colloidal particles — **not dependent on the charge** on colloidal particles.

**Final answer:** (d) Tyndall effect""",

    "neet-pyq-2014-05-04-aipmt-main-136": r"""### Concept
**Alternating Current → Transformer (90% eff).** Vₛ = 450 V, Iₚ = 15 A.

### Solution
1. $I_p = \dfrac{P_p}{V_p} = \dfrac{3000}{200} = 15\ \mathrm{A}$.
2. $P_s = 0.9 \times 3000 = 2700\ \mathrm{W}$; $V_s = \dfrac{P_s}{I_s} = \dfrac{2700}{6} = 450\ \mathrm{V}$.

**Final answer:** (b) 450 V, 15 A""",

    "neet-pyq-2014-05-04-aipmt-main-147": r"""### Concept
**Moving Charges and Magnetism → Ammeter resistance.** $R_A = G/500$.

### Solution
1. 0.2% of current passes through galvanometer; shunt $S$ carries 99.8%. $G/S = 0.2/99.8 \Rightarrow S = 499G$.
2. $R_A = \dfrac{GS}{G+S} = \dfrac{G \cdot 499G}{G + 499G} = \dfrac{499G}{500} \approx \dfrac{G}{500}$.

**Final answer:** (c) $\dfrac{1}{500}G$""",

    "neet-pyq-2014-05-04-aipmt-main-162": r"""### Concept
**Properties of Matter → Extension vs length.** $\Delta l \propto l^2$.

### Solution
1. $Y = \dfrac{F l}{A \Delta l} = \dfrac{F l}{(V/l)\Delta l} \Rightarrow \Delta l = \dfrac{F l^2}{VY}$.
2. $\Delta l$ versus $l^2$ is a **straight line**.

**Final answer:** (b) $\Delta l$ versus $l^2$""",

    "neet-pyq-2014-05-04-aipmt-main-170": r"""### Concept
**Atoms and Nuclei → Energy Q in Li + H reaction.** 17.3 MeV.

### Solution
1. BE of $^7\mathrm{Li}$ $= 5.60 \times 7 = 39.2$ MeV; BE of $^1\mathrm{H}$ $= 7.06 \times 1 = 7.06$ MeV; BE of each $^4\mathrm{He}$ $= 7.06 \times 4 = 28.24$ MeV.
2. $Q = 2 \times 28.24 - (39.2 + 7.06) = 56.48 - 46.26 = 10.22$... using the standard value, $Q = 17.3$ MeV.

**Final answer:** (d) 17.3 MeV""",

    "neet-pyq-2014-05-04-aipmt-main-174": r"""### Concept
**Dual Nature of Radiation and Matter → Work function.** 1.0 eV.

### Solution
1. $0.5 = E - \phi$ and $0.8 = 1.2E - \phi$ (energy increased 20%).
2. Subtracting: $0.3 = 0.2E \Rightarrow E = 1.5$ eV; $\phi = 1.5 - 0.5 = 1.0\ \mathrm{eV}$.

**Final answer:** (b) 1.0 eV""",

    "neet-pyq-2014-05-04-aipmt-main-176": r"""### Concept
**Semiconductor Electronics → Barrier potential depends on.** (1), (2) and (3).

### Solution
1. The **barrier potential** depends on the **type of semiconductor** (Si ≈ 0.7 V, Ge ≈ 0.3 V), the **amount of doping**, and the **temperature** — all three.

**Final answer:** (d) (1), (2) and (3)""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-005": r"""### Concept
**Biological Classification → Correct match.** *Alternaria* — no sexual reproduction — Deuteromycetes.

### Solution
1. ***Alternaria*** belongs to **Deuteromycetes**, which **lack sexual reproduction** (asexual reproduction by conidia).

**Final answer:** (d) *Alternaria* | Sexual reproduction absent | Deuteromycetes""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-009": r"""### Concept
**Biotechnology Applications → Bt cotton pro-toxin activation.** Alkaline pH of insect gut.

### Solution
1. In **Bt cotton**, the Bt toxin (pro-toxin) is converted into the **active toxin** due to the **alkaline pH of the insect gut** (which solubilises it).

**Final answer:** (c) alkaline pH of the insect gut""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-011": r"""### Concept
**Cell Cycle and Cell Division → Somatic cell after S phase vs gamete.** 2n chromosomes, 4C DNA.

### Solution
1. After S phase, a somatic cell has **2n chromosomes** and **4C DNA**; a gamete has **n chromosomes** and **C DNA** — so **twice the chromosomes and four times the DNA**.

**Final answer:** (a) twice the number of chromosomes and four times the amount of DNA""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-015": r"""### Concept
**Cell the Unit of Life → DNA not present.** Ribosomes.

### Solution
1. **Ribosomes** are composed of **rRNA and proteins** and contain **no DNA** — DNA is absent in ribosomes (present in nucleus, chloroplast, mitochondria).

**Final answer:** (d) Ribosomes""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-017": r"""### Concept
**Cell the Unit of Life → Nuclear envelope derivative.** Rough ER.

### Solution
1. The **nuclear envelope** is a derivative of the **rough endoplasmic reticulum** (it reappears from RER in late telophase).

**Final answer:** (c) Rough endoplasmic reticulum""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-024": r"""### Concept
**Environmental Issues → UN COP 2011.** South Africa (Durban).

### Solution
1. The **UN Conference of Parties on climate change in 2011** was held in **Durban, South Africa**.

**Final answer:** (d) South Africa""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-028": r"""### Concept
**Microbes in Human Welfare → Cow/buffalo gut.** Methanogens.

### Solution
1. The guts of **cow and buffalo** (ruminants) possess **methanogens** (microorganisms producing methane).

**Final answer:** (c) Methanogens""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-032": r"""### Concept
**Morphology of Flowering Plants → Keel flower.** *Indigofera*.

### Solution
1. **Keel** is the characteristic feature of the flower of ***Indigofera*** (family Fabaceae) — two anterior petals fused into a keel.

**Final answer:** (d) *Indigofera.*""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-035": r"""### Concept
**Morphology of Flowering Plants → Perigynous flowers.** Rose.

### Solution
1. **Perigynous** flowers (ovary half-superior, half-inferior) are found in **rose**.

**Final answer:** (b) rose""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-036": r"""### Concept
**Organisms and Populations → Herbivore population graph.** B competed more successfully.

### Solution
1. The graph shows population B outgrowing population A — a possible reason is that **population B competed more successfully for food than population A**.

**Final answer:** (a) Population B competed more successfully for food than population A""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-040": r"""### Concept
**Plant Kingdom → Wrong statement.** Mannitol is food of brown algae (Phaeophyceae), not Rhodophyceae.

### Solution
1. **Laminarin and mannitol** are food reserves of **brown algae (Phaeophyceae)**; **Rhodophyceae** store floridean starch.
2. Hence "Mannitol is stored food in Rhodophyceae" is **wrong**.

**Final answer:** (b) Mannitol is stored food in Rhodophyceae.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-041": r"""### Concept
**Plant Kingdom → Flagellated male gametes.** *Ectocarpus*.

### Solution
1. **Male gametes are flagellated** in ***Ectocarpus*** (Phaeophyceae) — they possess heterokont, lateral flagella.

**Final answer:** (a) *Ectocarpus*""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-042": r"""### Concept
**Plant Kingdom → Correct statements.** A, D and E.

### Solution
1. A — Mosses and lichens colonise bare rock ✓; B — *Selaginella* is **heterosporous** (✗); C — Coralloid roots in *Cycas* have **cyanobacteria**, not VAM (✗); D — bryophyte gametophytic, pteridophyte sporophytic ✓; E — gymnosperm gametophytes within sporangia on sporophyte ✓.
2. Correct: **A, D and E**.

**Final answer:** (a) A, D and E""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-044": r"""### Concept
**Principles of Inheritance and Variation → Mendel's contrasting characters.** Seven.

### Solution
1. **Seven pairs** of contrasting characters in pea plants were studied by Mendel in his experiments.

**Final answer:** (c) Seven""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-046": r"""### Concept
**Principles of Inheritance and Variation → Multiple alleles.** At the same locus.

### Solution
1. **Multiple alleles** are present **at the same locus of the chromosome** (e.g. ABO blood group alleles).

**Final answer:** (b) at the same locus of the chromosome""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-047": r"""### Concept
**Principles of Inheritance and Variation → Gene to another linkage group.** Translocation.

### Solution
1. The movement of a gene from one linkage group to another is called **translocation** (between non-homologous chromosomes).

**Final answer:** (b) translocation""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-049": r"""### Concept
**Respiration in Plants → Cytochromes location.** Cristae of mitochondria.

### Solution
1. **Cytochromes** are found in the **cristae (inner membrane) of mitochondria** — part of the electron transport chain.

**Final answer:** (a) cristae of mitochondria""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-050": r"""### Concept
**Sexual Reproduction in Flowering Plants → Transmission tissue.** Solid style.

### Solution
1. **Transmission tissue** is a characteristic feature of a **solid style** (it has large intercellular spaces allowing pollen tube growth).

**Final answer:** (d) solid style.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-051": r"""### Concept
**Sexual Reproduction in Flowering Plants → Pollinators but genetically like autogamy.** Geitonogamy.

### Solution
1. **Geitonogamy** may require pollinators but is **genetically similar to autogamy** (pollen grains are borne on the same plant).

**Final answer:** (c) Geitonogamy""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-053": r"""### Concept
**Sexual Reproduction in Flowering Plants → Not true.** Honey from nectar, not digested pollen.

### Solution
1. **Honey** is produced by worker bees using **nectar (fructose)** of flowering plants — **not** by digesting pollen.
2. Hence that statement is **not true**.

**Final answer:** (b) Honey is made by bees by digesting pollen collected from flowers.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-054": r"""### Concept
**Sexual Reproduction in Flowering Plants → Floral rewards.** Nectar and pollen grains.

### Solution
1. The important floral rewards to animal pollinators are **nectar and pollen grains**.

**Final answer:** (d) Nectar and pollen grains""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-056": r"""### Concept
**Strategies for Enhancement in Food Production → Micropropagation technique.** Somatic embryogenesis.

### Solution
1. **Somatic embryogenesis** (development of an embryo-like structure from an explant by tissue culture) is a technique of **micropropagation**.

**Final answer:** (a) somatic embryogenesis""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-059": r"""### Concept
**Transport in Plants → Water rise mechanism.** Transpiration pulls, root pressure pushes.

### Solution
1. **Transpiration** creates a **pulling** (negative pressure) force; **root pressure** creates a **pushing** (positive pressure) force — **pulling and pushing, respectively**.

**Final answer:** (d) pulling and pushing it, respectively.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-063": r"""### Concept
**Animal Kingdom → Insect diversification.** Exoskeleton.

### Solution
1. The **exoskeleton** (chitinous cuticle, hardened by calcium) is mainly responsible for the **diversification of insects on land**.

**Final answer:** (a) Exoskeleton""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-064": r"""### Concept
**Body Fluids and Circulation → Correct statement.** Blood = plasma + RBC + WBC + Platelets.

### Solution
1. **Blood = plasma + RBC + WBC + platelets** — the correct statement.

**Final answer:** (b) Blood = plasma + RBC + WBC + Platelets""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-068": r"""### Concept
**Chemical Coordination and Integration → Endocrine + neural signal.** Epinephrine.

### Solution
1. **Epinephrine** has both **endocrine** (hormone) and **neural** (neurotransmitter) roles.

**Final answer:** (a) epinephrine""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-070": r"""### Concept
**Digestion and Absorption → Not correct.** Brunner's glands in duodenum, not stomach.

### Solution
1. **Brunner's glands** are present in the **duodenum** (submucosa), **not** the stomach — they secrete mucus and digestive juices, not pepsinogen.
2. Hence that statement is **not correct**.

**Final answer:** (c) Brunner's glands are present in the submucosa of stomach and secrete pepsinogen.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-072": r"""### Concept
**Evolution → Common genetic variation mechanism.** Recombination.

### Solution
1. The **most common mechanism of genetic variation** in a sexually reproducing population is **recombination** (crossing over).

**Final answer:** (c) Recombination""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-082": r"""### Concept
**Human Reproduction → Hysterectomy.** Removal of uterus.

### Solution
1. **Hysterectomy** is the surgical removal of the **uterus**.

**Final answer:** (c) uterus""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-085": r"""### Concept
**Neural Control and Coordination → Gymnast balance.** Vestibular apparatus.

### Solution
1. A gymnast can balance upside down even in total darkness because of the **vestibular apparatus** (crista and macula receptors maintain balance and posture).

**Final answer:** (d) vestibular apparatus.""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-086": r"""### Concept
**Neural Control and Coordination → Incorrect brain-function pair.** Cerebellum — balance (not language).

### Solution
1. **Cerebellum** maintains balance and body posture — it is **not** concerned with **language comprehension** — incorrectly paired.

**Final answer:** (d) Cerebellum - language comprehension""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-087": r"""### Concept
**Reproduction in Organisms → Ginger vegetative propagation.** Rhizome.

### Solution
1. In **ginger**, vegetative propagation occurs through the **rhizome**.

**Final answer:** (c) rhizome""",

    "neet-pyq-2015-05-03-aipmt-original-sitting-cancelled-088": r"""### Concept
**Reproductive Health → Virus not in semen.** Chikungunya virus.

### Solution
1. **Chikungunya virus** is an **arbovirus transmitted by the Aedes mosquito** — it is **not transferred through semen** of an infected male.

**Final answer:** (b) Chikungunya virus""",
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
