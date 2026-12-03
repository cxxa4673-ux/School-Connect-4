#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 21: 50 questions, Chemistry + Physics + Biology).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b21.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/mht-cet-pyq/mht-cet-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "mht-cet-2021-20th-september-morning-shift-058": r"""### Concept
**Carbohydrates → Milk sugar.**

### Solution
1. The sugar found in milk is **lactose**.
2. Hence option (c).

**Final answer:** (c) Lactose""",

    "mht-cet-2023-13th-may-morning-shift-091": r"""### Concept
**Solid state → hcp metal.**

### Solution
1. **Zinc (Zn)** has a **hcp** crystal structure.
2. Hence option (b).

**Final answer:** (b) Zn""",

    "mht-cet-2025-22nd-april-evening-shift-080": r"""### Concept
**IUPAC nomenclature → Catechol.**

### Solution
1. Catechol is **benzene-1,2-diol**.
2. Hence option (a).

**Final answer:** (a) Benzene-1,2-diol""",

    "mht-cet-2025-25th-april-morning-shift-057": r"""### Concept
**Biomolecules → Source of eugenol.**

### Solution
1. **Eugenol** is obtained from **clove**.
2. Hence option (a).

**Final answer:** (a) Clove""",

    "mht-cet-pcb-2025-9th-april-evening-shift-005": r"""### Concept
**Capacitor → Capacitive reactance to d.c.**

### Solution
1. For a capacitor, $X_C = \dfrac{1}{2\pi f C}$.
2. For d.c., $f = 0 \Rightarrow X_C = \infty$ (infinite) → option (d).

**Final answer:** (d) infinity""",

    "mht-cet-pcb-2025-9th-april-evening-shift-037": r"""### Concept
**Logic gates → Output of circuit (figure-based).**

### Solution
1. Reading the logic circuit, the output is $Y = (\overline{A \cdot B}) + (\overline{B \cdot C})$.
2. Hence option (b).

**Final answer:** (b) $Y = (\overline{A \cdot B}) + (\overline{B \cdot C})$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-045": r"""### Concept
**Waves → Loudness and pitch.**

### Solution
1. **Loudness** depends on **intensity** of sound; **pitch** depends on **frequency**.
2. Hence option (d).

**Final answer:** (d) intensity and frequency.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-051": r"""### Concept
**Alcohols → Tertiary benzylic alcohol (figure-based).**

### Solution
1. A tertiary benzylic alcohol has $-OH$ on a benzylic carbon that is bonded to three carbons.
2. The correct structure is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-pcb-2025-9th-april-evening-shift-053": r"""### Concept
**Aldehydes → Reduction with $LiAlH_4$.**

### Solution
1. $LiAlH_4$ reduces the aldehyde group ($-CHO$) to $-CH_2OH$ while leaving the $C=C$ intact.
2. Product $=$ **$CH_3-CH=CH-CH_2-CH_2-OH$** → option (c).

**Final answer:** (c) $CH_3-CH=CH-CH_2-CH_2-OH$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-055": r"""### Concept
**Biomolecules → Chlorophyll central metal.**

### Solution
1. The central metal ion in the chlorophyll molecule is **$Mg^{2+}$**.
2. Hence option (c).

**Final answer:** (c) $Mg^{2+}$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-058": r"""### Concept
**Acid derivatives → Hydrolysis of ethanoyl chloride.**

### Solution
1. Ethanoyl chloride ($CH_3COCl$) on hydrolysis with water gives **ethanoic acid** ($CH_3COOH$).
2. Hence option (b).

**Final answer:** (b) Ethanoic acid""",

    "mht-cet-pcb-2025-9th-april-evening-shift-059": r"""### Concept
**Acid derivatives → Ester synthesis with silver acetate.**

### Solution
1. $CH_3CH_2Br + CH_3COOAg \to CH_3COOCH_2CH_3 + AgBr$ (ethyl acetate).
2. Hence option (b).

**Final answer:** (b) $CH_3COOCH_2CH_3$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-060": r"""### Concept
**Acid derivatives → Hydrolysis of ethyl benzoate.**

### Solution
1. Ethyl benzoate ($C_6H_5COOC_2H_5$) with dilute $H_2SO_4$ (hydrolysis) gives **benzoic acid** and **ethanol**.
2. Hence option (c).

**Final answer:** (c) $C_6H_5COOH + C_2H_5OH$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-061": r"""### Concept
**Benzoic acid → Oxidation of cumene.**

### Solution
1. Cumene (isopropylbenzene) oxidised with $KMnO_4/KOH$ gives benzoic acid (as potassium benzoate, A); acidification gives **benzoic acid**.
2. Hence option (d).

**Final answer:** (d) Benzoic acid""",

    "mht-cet-pcb-2025-9th-april-evening-shift-063": r"""### Concept
**Chemical bonding → Highest bond angle.**

### Solution
1. Bond angles: $H_2O$ (~104.5°), $OF_2$ (~103°), $H_2S$ (~92°), **$BeCl_2$ (180°, linear)**.
2. Hence **$BeCl_2$** has the highest bond angle → option (d).

**Final answer:** (d) $BeCl_2$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-067": r"""### Concept
**Chemistry in everyday life → Gammexane.**

### Solution
1. **Gammexane** is the common name of **benzene hexachloride** ($BHC$, $C_6H_6Cl_6$).
2. Hence option (c).

**Final answer:** (c) Benzene hexachloride""",

    "mht-cet-pcb-2025-9th-april-evening-shift-078": r"""### Concept
**Haloarenes → Chlorination of chlorobenzene.**

### Solution
1. Chlorobenzene with $Cl_2$/anhydrous $FeCl_3$ gives predominantly the **para** product: **1,4-dichlorobenzene**.
2. Hence option (c).

**Final answer:** (c) 1,4-Dichlorobenzene""",

    "mht-cet-pcb-2025-9th-april-evening-shift-088": r"""### Concept
**Polymers → Thermoplastic polymer.**

### Solution
1. **Polystyrene** is a **thermoplastic** polymer (softens on heating, hardens on cooling).
2. Hence option (b).

**Final answer:** (b) Polystyrene""",

    "mht-cet-pcb-2025-9th-april-evening-shift-092": r"""### Concept
**Solid state → Void volume in hcp.**

### Solution
1. Packing efficiency of hcp $= 74\%$, so void volume $= 100 - 74 = 26\%$.
2. Hence option (c).

**Final answer:** (c) 26.00%""",

    "mht-cet-pcb-2025-9th-april-evening-shift-106": r"""### Concept
**Biomolecules → Secondary metabolites in wine.**

### Solution
1. **Tannins** are the secondary metabolites added to wines to improve **astringency**.
2. Hence option (d).

**Final answer:** (d) Tannins""",

    "mht-cet-pcb-2025-9th-april-evening-shift-107": r"""### Concept
**Biotechnology → Gene therapy.**

### Solution
1. Elimination of a defective gene and insertion of a healthy gene is achieved by **rDNA technology**.
2. Hence option (c).

**Final answer:** (c) rDNA technology""",

    "mht-cet-pcb-2025-9th-april-evening-shift-109": r"""### Concept
**Biotechnology → Direct DNA transfer techniques.**

### Solution
1. **Electroporation**, **ultrasonication** and **lipofection** are direct DNA-transfer techniques.
2. **Gel electrophoresis** is NOT such a technique (it is used to separate DNA fragments) → option (b).

**Final answer:** (b) Gel electrophoresis""",

    "mht-cet-pcb-2025-9th-april-evening-shift-111": r"""### Concept
**Biotechnology → Restriction enzymes matching (figure-based).**

### Solution
1. Matching the restriction enzymes (Column I) with their recognition sequences (Column II) gives **i-a, ii-d, iii-c, iv-b**.
2. Hence option (a).

**Final answer:** (a) i-a, ii-d, iii-c, iv-b.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-112": r"""### Concept
**Biotechnology → rDNA into bacterial cell.**

### Solution
1. Transfer of rDNA into a bacterial cell (for cloning) is assisted by **$Ca^{++}$ ions** (makes cells competent).
2. Hence option (b).

**Final answer:** (b) $Ca^{++}$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-114": r"""### Concept
**Body fluids → Methylene blue staining.**

### Solution
1. Using methylene blue, **cyanophils** (basophils) can be stained and identified.
2. Hence option (c).

**Final answer:** (c) Cyanophils""",

    "mht-cet-pcb-2025-9th-april-evening-shift-115": r"""### Concept
**Body fluids → Korotkoff sounds.**

### Solution
1. The **first appearance** of Korotkoff sounds indicates **systolic** pressure; the **disappearance** indicates **diastolic** pressure.
2. Both statements I and II are **incorrect** → option (b).

**Final answer:** (b) Both statement I and statement II are incorrect.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-119": r"""### Concept
**Breathing → Lobes of lungs.**

### Solution
1. The **right lung** is larger and divided into **three** lobes; the **left lung** is smaller and divided into **two** lobes.
2. Both statements I and II are **incorrect** → option (b).

**Final answer:** (b) Both statement I and statement II are incorrect.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-121": r"""### Concept
**Chemical coordination → Grave's disease.**

### Solution
1. **Tremor of fingers, irritability, tachycardia and weight loss** are symptoms of **Grave's disease** (hyperthyroidism).
2. Hence option (a).

**Final answer:** (a) Grave's disease""",

    "mht-cet-pcb-2025-9th-april-evening-shift-126": r"""### Concept
**Digestion → Physiology of digestion.**

### Solution
1. **Glycerol and fatty acids** are absorbed by **lacteals** (lymph), not by capillaries — so the statement about capillaries is **incorrect**.
2. Hence option (d).

**Final answer:** (d) The absorption of glycerol, fatty acid and monosaccharides takes place by capillaries in villi""",

    "mht-cet-pcb-2025-9th-april-evening-shift-127": r"""### Concept
**Digestion → Enterokinase.**

### Solution
1. **Enterokinase** helps convert **trypsinogen into trypsin**.
2. Hence option (b).

**Final answer:** (b) Trypsinogen into trypsin""",

    "mht-cet-pcb-2025-9th-april-evening-shift-129": r"""### Concept
**Digestion → Glisson's capsule.**

### Solution
1. **Glisson's capsule** is the **connective tissue covering of the hepatic lobe** (liver).
2. Hence option (b).

**Final answer:** (b) connective tissue covering of hepatic lobe""",

    "mht-cet-pcb-2025-9th-april-evening-shift-130": r"""### Concept
**Ecosystem → Ecosystem unit.**

### Solution
1. Productivity, decomposition and energy flow are all functional ecosystem units.
2. **Stratification** is a structural feature, not an ecosystem unit → option (c).

**Final answer:** (c) stratification""",

    "mht-cet-pcb-2025-9th-april-evening-shift-131": r"""### Concept
**Ecosystem → Ecosystem services.**

### Solution
1. **Pollination** is the ecosystem service necessary for **crop production and fruit formation**.
2. Hence option (d).

**Final answer:** (d) Pollination""",

    "mht-cet-pcb-2025-9th-april-evening-shift-134": r"""### Concept
**Environmental issues → Sewage treatment.**

### Solution
1. Biological treatment of sewage is done to **reduce its BOD** (biochemical oxygen demand).
2. Hence option (a).

**Final answer:** (a) reduce its BOD""",

    "mht-cet-pcb-2025-9th-april-evening-shift-136": r"""### Concept
**Environmental issues → Algal bloom.**

### Solution
1. **Algal bloom** mainly includes **blue-green algae** (cyanobacteria).
2. Hence option (d).

**Final answer:** (d) blue-green algae""",

    "mht-cet-pcb-2025-9th-april-evening-shift-140": r"""### Concept
**Evolution → Geographical isolation.**

### Solution
1. **Darwin's finches** are a classic example of **geographical isolation** leading to speciation.
2. Hence option (a).

**Final answer:** (a) Darwin's finches""",

    "mht-cet-pcb-2025-9th-april-evening-shift-141": r"""### Concept
**Excretion → Urea cycle.**

### Solution
1. The **Krebs-Henseleit (urea) cycle** takes place in the **liver**.
2. Hence option (b).

**Final answer:** (b) liver""",

    "mht-cet-pcb-2025-9th-april-evening-shift-143": r"""### Concept
**Excretion → Renal medulla.**

### Solution
1. The **renal medulla** contains the **loop of Henle** and **collecting ducts**.
2. Hence option (c).

**Final answer:** (c) iii and iv""",

    "mht-cet-pcb-2025-9th-april-evening-shift-146": r"""### Concept
**Human health → Vaccines.**

### Solution
1. A vaccine is introduced to **stimulate the formation of antibodies** (active immunity).
2. Hence option (a).

**Final answer:** (a) to stimulate the formation of antibody.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-147": r"""### Concept
**Human health → Malaria transmission.**

### Solution
1. Malaria is transmitted through a **vector** (the female *Anopheles* mosquito).
2. Hence option (b).

**Final answer:** (b) vector""",

    "mht-cet-pcb-2025-9th-april-evening-shift-148": r"""### Concept
**Human health → Modern pandemic.**

### Solution
1. **AIDS** is called the **modern pandemic**.
2. Hence option (d).

**Final answer:** (d) AIDS""",

    "mht-cet-pcb-2025-9th-april-evening-shift-152": r"""### Concept
**Human reproduction → Duct system.**

### Solution
1. **Statement I**: Vasa efferentia connect the rete testis with the head of the epididymis — **correct**.
2. **Statement II**: The vas deferens arises from the corpus (body) of the epididymis — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-153": r"""### Concept
**Microbes → *Eremothecium ashbyi*.**

### Solution
1. ***Eremothecium ashbyi*** is used to obtain **vitamin $B_2$** (riboflavin).
2. Hence option (c).

**Final answer:** (c) Vitamin $B_2$""",

    "mht-cet-pcb-2025-9th-april-evening-shift-164": r"""### Concept
**Neural control → Spinal cord.**

### Solution
1. Watering of the mouth on sight of food is a **conditioned reflex** (cranial/brain reflex), **not** a spinal reflex — **incorrect** statement.
2. Hence option (d).

**Final answer:** (d) Watering of mouth on sight of food is a spinal reflex.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-165": r"""### Concept
**Neural control → Spinal nerve branches.**

### Solution
1. The **smallest branch of a mixed spinal nerve** is the **ramus communicans** (connects to the sympathetic chain).
2. Hence option (c).

**Final answer:** (c) Ramus communicans""",

    "mht-cet-pcb-2025-9th-april-evening-shift-166": r"""### Concept
**Neural control → Unconditioned reflex.**

### Solution
1. Hiccuping, sneezing, yawning, coughing, swimming are unconditioned reflexes; **cycling and dancing** are learned (conditioned) — **NOT** unconditioned.
2. Hence option (c).

**Final answer:** (c) Cycling and dancing""",

    "mht-cet-pcb-2025-9th-april-evening-shift-167": r"""### Concept
**Organisms and populations → Ecological hierarchy.**

### Solution
1. Decreasing complexity: **Biome → community → population → organism**.
2. Hence option (b).

**Final answer:** (b) Biome, community, population, organism""",

    "mht-cet-pcb-2025-9th-april-evening-shift-168": r"""### Concept
**Organisms and populations → Suspend type adaptation.**

### Solution
1. Hibernation, aestivation and migration are suspend-type adaptations; **dormancy of seeds** is not → option (a).
2. Hence option (a).

**Final answer:** (a) Dormancy of seeds.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-170": r"""### Concept
**Organisms and populations → Osmoconformers.**

### Solution
1. **Statement I**: Osmoconformers are iso-osmotic to the surroundings — **correct**.
2. **Statement II**: Marine organisms are mostly osmoconformers (body fluids iso-osmotic with sea water) — **correct**.
3. Hence both statements are correct → option (a).

**Final answer:** (a) Both statement I and statement II are correct.""",

    "mht-cet-pcb-2025-9th-april-evening-shift-171": r"""### Concept
**Organisms and populations → Logistic growth curve (figure-based).**

### Solution
1. The **logistic growth curve** is the S-shaped (sigmoid) curve that levels off at the carrying capacity.
2. The correct figure is **option (a)**.

**Final answer:** (a)""",
}


def main():
    data = json.load(open(PATH, encoding="utf8"))
    qs = data["questions"] if isinstance(data, dict) else data
    dry = "--dry" in sys.argv
    applied = 0
    skipped = 0
    missing = []
    for qid, expl in FIXES.items():
        filled = 0
        for q in qs:
            if q["id"] != qid:
                continue
            if not is_missing(q.get("explanation")):
                skipped += 1
                continue
            q["explanation"] = expl
            if TAG not in q.setdefault("tags", []):
                q["tags"].append(TAG)
            filled += 1
        if filled == 0:
            missing.append(qid)
        applied += filled
        if dry and filled:
            print("=" * 70)
            print(qid)
            print(expl)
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
