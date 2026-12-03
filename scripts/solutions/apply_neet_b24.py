#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 24: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b24.py [--dry]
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
    "neet-pyq-2019-05-05-neet-ug-main-032": r"""### Concept
**Molecular Basis of Inheritance → Chromosome arms.** p-arm and q-arm.

### Solution
1. The **shorter arm** of a submetacentric chromosome is the **p-arm** and the **longer arm** is the **q-arm**.

**Final answer:** (d) p-arm and q-arm respectively""",

    "neet-pyq-2019-05-05-neet-ug-main-033": r"""### Concept
**Molecular Basis of Inheritance → Bacteria produce human insulin.** Genetic code nearly universal.

### Solution
1. Bacteria can produce **human insulin** because the **genetic code is nearly universal** (same codons specify same amino acids across organisms).

**Final answer:** (a) Genetic code is nearly universal""",

    "neet-pyq-2019-05-05-neet-ug-main-034": r"""### Concept
**Molecular Basis of Inheritance → Expressed Sequence Tags (ESTs).** Genes expressed as RNA.

### Solution
1. **Expressed Sequence Tags (ESTs)** refer to **genes expressed as RNA** (short cDNA sequences representing expressed genes).

**Final answer:** (c) Genes expressed as RNA""",

    "neet-pyq-2019-05-05-neet-ug-main-037": r"""### Concept
**Molecular Basis of Inheritance → Purines in DNA and RNA.** Adenine and guanine.

### Solution
1. The **purines** common to both DNA and RNA are **adenine and guanine**.

**Final answer:** (d) Adenine and guanine""",

    "neet-pyq-2019-05-05-neet-ug-main-038": r"""### Concept
**Morphology of Flowering Plants → Grass leaves curl in dry weather.** Flaccidity of bulliform cells.

### Solution
1. Grass leaves curl inward during dry weather due to **flaccidity (loss of water) of bulliform cells**.

**Final answer:** (d) Flaccidity of bulliform cells""",

    "neet-pyq-2019-05-05-neet-ug-main-039": r"""### Concept
**Organisms and Populations → Earth Summit 1992 (Rio).** Biodiversity conservation.

### Solution
1. The **Earth Summit** held in **Rio de Janeiro in 1992** was called **for conservation of biodiversity and sustainable utilization of its benefits**.

**Final answer:** (d) for conservation of biodiversity and sustainable utilization of its benefits""",

    "neet-pyq-2019-05-05-neet-ug-main-049": r"""### Concept
**Respiration in Plants → First irreversible glycolysis step.** Hexokinase.

### Solution
1. Conversion of **glucose to glucose-6-phosphate** (first irreversible step of glycolysis) is catalyzed by **hexokinase**.

**Final answer:** (d) Hexokinase""",

    "neet-pyq-2019-05-05-neet-ug-main-052": r"""### Concept
**Sexual Reproduction in Flowering Plants → Placentation type.** Parietal.

### Solution
1. In **parietal placentation**, ovules develop on the **inner wall of the ovary or in the peripheral part**.

**Final answer:** (a) Parietal""",

    "neet-pyq-2019-05-05-neet-ug-main-053": r"""### Concept
**Sexual Reproduction in Flowering Plants → Female gamete without fertilization.** Parthenogenesis.

### Solution
1. The development of the **female gamete into an embryo without fertilization** is called **parthenogenesis**.

**Final answer:** (c) Parthenogenesis""",

    "neet-pyq-2019-05-05-neet-ug-main-054": r"""### Concept
**Sexual Reproduction in Flowering Plants → Persistent nucellus.** Perisperm.

### Solution
1. The **persistent nucellus** in the seed is known as the **perisperm** (e.g. castor, black pepper, beetroot).

**Final answer:** (d) Perisperm""",

    "neet-pyq-2019-05-05-neet-ug-main-057": r"""### Concept
**Strategies for Enhancement in Food Production → Incorrect statement (inbreeding).**

### Solution
1. Inbreeding **selects superior traits** leading to higher fertility and productivity, but prolonged inbreeding **depresses** fertility/productivity — so the statement "inbreeding selects harmful recessive genes that reduce fertility" is **incorrect**.

**Final answer:** (a) Inbreeding selects harmful recessive genes that reduce fertility and productivity.""",

    "neet-pyq-2019-05-05-neet-ug-main-058": r"""### Concept
**Strategies for Enhancement in Food Production → Golden rice.** Vitamin A enriched (gene from daffodil).

### Solution
1. **Golden rice** is **Vitamin A enriched**, with a **gene introduced from daffodil** (β-carotene pathway genes).

**Final answer:** (c) It is Vitamin A enriched, with a gene from daffodil.""",

    "neet-pyq-2019-05-05-neet-ug-main-068": r"""### Concept
**Digestion and Absorption → Pineapple flowering hormone.** Auxin and Ethylene.

### Solution
1. **Auxin and ethylene** can be applied to **artificially induce flowering in pineapple** plants throughout the year.

**Final answer:** (c) Auxin and Ethylene""",

    "neet-pyq-2019-05-05-neet-ug-main-069": r"""### Concept
**Digestion and Absorption → Protects GI lining.** Goblet cells.

### Solution
1. **Goblet cells** secrete **mucus**, which **protects the lining of the gastro-intestinal tract** from various enzymes.

**Final answer:** (d) Goblet Cells""",

    "neet-pyq-2019-05-05-neet-ug-main-071": r"""### Concept
**Evolution → De Vries mutations.** Random and directionless.

### Solution
1. According to **Hugo de Vries**, variations caused by mutations are **random and directionless**.

**Final answer:** (d) random and directionless""",

    "neet-pyq-2019-05-05-neet-ug-main-075": r"""### Concept
**Excretory Products → Concentrated urine.** Hyperosmolarity of inner medullary interstitium.

### Solution
1. **Concentrated urine** formation is due to **maintaining hyperosmolarity towards the inner medullary interstitium** in the kidneys.

**Final answer:** (d) Maintaining hyperosmolarity towards inner medullary interstitum in the kidneys""",

    "neet-pyq-2019-05-05-neet-ug-main-076": r"""### Concept
**Human Health and Diseases → STD not completely curable.** Genital herpes.

### Solution
1. **Genital herpes** (and HIV) is **not completely curable** — among the options.

**Final answer:** (a) Genital herpes""",

    "neet-pyq-2019-05-05-neet-ug-main-077": r"""### Concept
**Human Health and Diseases → Heroin synthesis.** Acetylation of morphine.

### Solution
1. The drug **'Heroin'** is synthesized by **acetylation of morphine**.

**Final answer:** (d) acetylation of morphine""",

    "neet-pyq-2019-05-05-neet-ug-main-078": r"""### Concept
**Human Health and Diseases → Typhoid causative + test.** Salmonella typhi / Widal test.

### Solution
1. **Typhoid fever** is caused by ***Salmonella typhi*** and diagnosed by the **Widal test**.

**Final answer:** (b) Salmonella typhi / Widal test""",

    "neet-pyq-2019-05-05-neet-ug-main-085": r"""### Concept
**Neural Control and Coordination → Thermoregulation.** Hypothalamus.

### Solution
1. **Thermoregulation** is controlled by the **hypothalamus**.

**Final answer:** (d) Hypothalamus""",

    "neet-pyq-2019-05-05-neet-ug-main-087": r"""### Concept
**Reproductive Health → Hormone-role contraceptives.** Lactational amenorrhea, pills, emergency contraceptives.

### Solution
1. The contraceptive methods involving a **hormone role** are **lactational amenorrhea, pills and emergency contraceptives**.

**Final answer:** (c) Lactational amenorrhea, Pills, Emergency contraceptives""",

    "neet-pyq-2019-05-05-neet-ug-main-088": r"""### Concept
**Reproductive Health → Hormone-releasing IUDs.** Progestasert, LNG-20.

### Solution
1. The **hormone-releasing IUDs** are **Progestasert and LNG-20**.

**Final answer:** (a) Progestasert, LNG-20""",

    "neet-pyq-2019-05-05-neet-ug-main-089": r"""### Concept
**Structural Organisation in Animals → Ciliated epithelial cells.** Bronchioles and Fallopian tubes.

### Solution
1. **Ciliated epithelial cells** (moving particles/mucus in a direction) are mainly present in **bronchioles and fallopian tubes**.

**Final answer:** (b) Bronchioles and Fallopian tubes""",

    "neet-pyq-2019-05-05-neet-ug-main-093": r"""### Concept
**Chemical Bonding → σ and π bonds in pent-2-en-4-yne.** 10 σ, 3 π.

### Solution
1. Structure: $\mathrm{H-C\equiv C-CH=CH-CH_3}$ — it has **10 sigma ($\sigma$) bonds and 3 pi ($\pi$) bonds**.

**Final answer:** (c) 10 $\sigma$ bonds and 3 $\pi$ bonds""",

    "neet-pyq-2019-05-05-neet-ug-main-096": r"""### Concept
**Environmental Chemistry → Not a greenhouse gas.** Sulphur dioxide.

### Solution
1. **Sulphur dioxide ($\mathrm{SO_2}$)** is **not a greenhouse gas** (ozone, nitrous oxide, methane are).

**Final answer:** (b) sulphur dioxide""",

    "neet-pyq-2019-05-05-neet-ug-main-097": r"""### Concept
**Hydrogen → Temporary hardness removal.** Clark's method.

### Solution
1. **Clark's method** (addition of lime, $\mathrm{Ca(OH)_2}$) is used to remove **temporary hardness** of water.

**Final answer:** (d) Clark's method""",

    "neet-pyq-2019-05-05-neet-ug-main-098": r"""### Concept
**P-Block Elements → Not stable species.** $[\mathrm{SiCl_6}]^{2-}$.

### Solution
1. **$[\mathrm{SiCl_6}]^{2-}$** is **not stable** — six large chloride ions **cannot be accommodated** around the small Si⁴⁺.

**Final answer:** (b) $[\mathrm{SiCl_6}]^{2-}$""",

    "neet-pyq-2019-05-05-neet-ug-main-102": r"""### Concept
**P-Block Elements → Incorrect statement.** PbF₄ ionic.

### Solution
1. **PbF₄** is **ionic** in nature — the statement "PbF₄ is covalent in nature" is **incorrect**.

**Final answer:** (c) PbF₄ is covalent in nature.""",

    "neet-pyq-2019-05-05-neet-ug-main-105": r"""### Concept
**Processes of Isolation of Elements → Malachite.** CuCO₃·Cu(OH)₂.

### Solution
1. **Malachite** is **$\mathrm{CuCO_3 \cdot Cu(OH)_2}$** (a copper carbonate hydroxide ore).

**Final answer:** (b) $\mathrm{CuCO_3.Cu(OH)_2}$""",

    "neet-pyq-2019-05-05-neet-ug-main-107": r"""### Concept
**S-Block Elements → ATP phosphate-transfer cofactor.** Mg.

### Solution
1. Enzymes utilizing ATP phosphate transfer require **Mg** (magnesium) as the **cofactor**.

**Final answer:** (d) Mg""",

    "neet-pyq-2019-05-05-neet-ug-main-109": r"""### Concept
**Biomolecules → Non-essential amino acid.** Alanine.

### Solution
1. **Alanine** is the **non-essential amino acid** (lysine, valine, leucine are essential).

**Final answer:** (a) alanine""",

    "neet-pyq-2019-05-05-neet-ug-main-110": r"""### Concept
**Chemistry in Everyday Life → Narrow spectrum antibiotic.** Penicillin G.

### Solution
1. **Penicillin G** is a **narrow spectrum antibiotic**.

**Final answer:** (c) penicillin G""",

    "neet-pyq-2019-05-05-neet-ug-main-116": r"""### Concept
**Polymers → Biodegradable polymer.** Nylon-2-nylon 6.

### Solution
1. The **biodegradable polymer** is **nylon-2-nylon-6**.

**Final answer:** (d) nylon-2-nylon 6""",

    "neet-pyq-2019-05-05-neet-ug-main-117": r"""### Concept
**Organic Chemistry → Most difficult to protonate.** Ph–OH (option d).

### Solution
1. In **Ph–OH**, the **lone pair on the O atom is delocalized** into the ring, making it **most difficult to protonate** — option (d).

**Final answer:** (d) [Ph-OH]""",

    "neet-pyq-2019-05-05-neet-ug-main-121": r"""### Concept
**Electrochemistry → ΔG° of cell reaction.** −46.32 kJ/mol.

### Solution
1. $n = 2$; $\Delta G^\circ = -nFE^\circ = -2 \times 96500 \times 0.24 = -46320\ \mathrm{J\,mol^{-1}} = -46.32\ \mathrm{kJ\,mol^{-1}}$.

**Final answer:** (c) –46.32 kJ mol⁻¹""",

    "neet-pyq-2019-05-05-neet-ug-main-123": r"""### Concept
**Ionic Equilibrium → Conjugate bases of H₂O and HF.** OH⁻ and F⁻.

### Solution
1. Conjugate base of **H₂O** is **OH⁻**; conjugate base of **HF** is **F⁻** — **OH⁻ and F⁻, respectively**.

**Final answer:** (a) OH⁻ and F⁻, respectively""",

    "neet-pyq-2019-05-05-neet-ug-main-135": r"""### Concept
**Thermodynamics → Negative entropy change.** 2H(g) → H₂(g).

### Solution
1. **$2\mathrm{H(g)} \to \mathrm{H_2(g)}$** — due to **bond formation**, the **entropy decreases** (negative ΔS).

**Final answer:** (b) 2H(g) → H₂(g)""",

    "neet-pyq-2019-05-05-neet-ug-main-139": r"""### Concept
**Current Electricity → Circuit protection device.** Fuse.

### Solution
1. A **fuse** (low-melting-point wire) acts as a **circuit protection device** (saves other devices on overheating).

**Final answer:** (d) fuse""",

    "neet-pyq-2019-05-05-neet-ug-main-141": r"""### Concept
**Electromagnetic Induction → Eddy current not used.** Electric heater.

### Solution
1. **Eddy current effect is not used** in an **electric heater** — it works on the **Joule's heating effect**.

**Final answer:** (c) electric heater""",

    "neet-pyq-2019-05-05-neet-ug-main-142": r"""### Concept
**Electromagnetic Waves → Longest wavelength colour.** Red.

### Solution
1. **Red** has the **least frequency**, so it has the **longest wavelength** among the given colours.

**Final answer:** (c) red""",

    "neet-pyq-2019-05-05-neet-ug-main-146": r"""### Concept
**Magnetism and Matter → Angle of dip sign.** A northern, B southern.

### Solution
1. In the **northern hemisphere** the dip is **positive**, in the **southern hemisphere** it is **negative** — **A (+25°) is in the northern hemisphere, B (−25°) is in the southern hemisphere**.

**Final answer:** (b) A is located in the northern hemisphere and B is located in the southern hemisphere.""",

    "neet-pyq-2019-05-05-neet-ug-main-152": r"""### Concept
**Heat and Thermodynamics → No heat exchange.** Adiabatic.

### Solution
1. In an **adiabatic process**, **heat is neither absorbed nor released** by the system.

**Final answer:** (a) adiabatic""",

    "neet-pyq-2019-05-05-neet-ug-main-153": r"""### Concept
**Heat and Thermodynamics → Temperature increase of gas in container.** Kinetic energy increases.

### Solution
1. Increase in temperature of a gas in a container leads to **increase in its kinetic energy**.

**Final answer:** (a) increase in its kinetic energy""",

    "neet-pyq-2019-05-05-neet-ug-main-172": r"""### Concept
**Atoms and Nuclei → α-particle composition.** 2 protons and 2 neutrons.

### Solution
1. An **α-particle** is equivalent to a **He nucleus** — it consists of **2 protons and 2 neutrons only**.

**Final answer:** (d) 2 protons and 2 neutrons only""",

    "neet-pyq-2019-05-05-neet-ug-main-173": r"""### Concept
**Atoms and Nuclei → Electron energies (T.E. = −3.4 eV).** 3.4 eV, −6.8 eV.

### Solution
1. By Bohr model: **KE = –T.E.** and **PE = 2·T.E.** Given T.E. = –3.4 eV → **KE = +3.4 eV**, **PE = –6.8 eV**.

**Final answer:** (a) 3.4 eV, –6.8 eV""",

    "neet-pyq-2019-05-05-neet-ug-main-177": r"""### Concept
**Geometrical Optics → Rainbow (wrong statement).** Observer faces away from sun.

### Solution
1. An observer sees a rainbow when his **back is towards the sun** (not front) — the statement "front is towards the sun" is **wrong**.

**Final answer:** (a) An observer can see a rainbow when his front is towards the sun.""",

    "neet-pyq-2019-05-05-neet-ug-main-178": r"""### Concept
**Geometrical Optics → TIR at critical angle.** Angle of refraction = 90°.

### Solution
1. At the **critical angle**, the refracted ray grazes the surface — the **angle of refraction = 90°**.

**Final answer:** (b) 90°""",

    "neet-pyq-2020-09-13-neet-ug-main-004": r"""### Concept
**Biodiversity and Conservation → Robert May species diversity.** 7 million.

### Solution
1. According to **Robert May**, the global species diversity is about **7 million**.

**Final answer:** (a) 7 million""",

    "neet-pyq-2020-09-13-neet-ug-main-005": r"""### Concept
**Biodiversity and Conservation → Highest species diversity region.** Amazon forests.

### Solution
1. The largely tropical **Amazon forests** (South America) exhibit the **highest species diversity** on earth.

**Final answer:** (a) Amazon forests""",

    "neet-pyq-2020-09-13-neet-ug-main-011": r"""### Concept
**Biomolecules → Basic amino acid.** Lysine.

### Solution
1. **Lysine** is a **basic amino acid** (glutamic acid is acidic; valine is aliphatic).

**Final answer:** (b) Lysine""",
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
