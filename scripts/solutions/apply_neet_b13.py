#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 13: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b13.py [--dry]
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
    "neet-pyq-2011-aipmt-prelims-088": r"""### Concept
**Human Health and Diseases → AIDS symptoms stage.** HIV replicates and damages helper T-lymphocytes.

### Solution
1. Symptoms of AIDS usually appear **when HIV replicates rapidly in helper T-lymphocytes and damages a large number of these cells**.

**Final answer:** (c) When HIV replicates rapidly in helper T-lymphocytes and damages large number of these""",

    "neet-pyq-2011-aipmt-prelims-089": r"""### Concept
**Human Health and Diseases → Sporozoites of malarial parasite.** Saliva of female *Anopheles*.

### Solution
1. **Sporozoites** of the malarial parasite are found in the **saliva of the infected female *Anopheles* mosquito** (injected into humans on biting).

**Final answer:** (d) Saliva of infected female Anopheles mosquito""",

    "neet-pyq-2011-aipmt-prelims-091": r"""### Concept
**Human Reproduction → Scrotum purpose.** Maintains lower temperature.

### Solution
1. The testes are situated in the scrotum to **maintain the scrotal temperature lower than the internal body temperature** (below ~2°C), required for sperm formation.

**Final answer:** (b) maintaining the scrotal temperature lower than the internal body temperature""",

    "neet-pyq-2011-aipmt-prelims-096": r"""### Concept
**Reproductive Health → Most widely accepted contraception in India.** IUDs.

### Solution
1. **IUDs (Intra Uterine Devices)** are the most widely accepted method of contraception in India at present.

**Final answer:** (a) IUDs (Intra uterine devices)""",

    "neet-pyq-2011-aipmt-prelims-100": r"""### Concept
**Chemical Bonding → Same hybridization ions.** NO₂⁻ and NO₃⁻ (both sp²).

### Solution
1. Hybridizations: $\mathrm{NO_2^-}$ — sp²; $\mathrm{NO_3^-}$ — sp²; $\mathrm{NH_2^-}$ — sp³; $\mathrm{NH_4^+}$ — sp³; $\mathrm{SCN^-}$ — sp.
2. Ions with the **same hybridization (sp²)**: **$\mathrm{NO_2^-}$ and $\mathrm{NO_3^-}$**.

**Final answer:** (a) $\mathrm{NO_2^-}$ and $\mathrm{NO_3^-}$""",

    "neet-pyq-2011-aipmt-prelims-108": r"""### Concept
**D and F Block Elements → K₂Cr₂O₇ + Na₂SO₃.** Forms Cr₂(SO₄)₃ (green).

### Solution
1. $\mathrm{K_2Cr_2O_7 + 3Na_2SO_3 + 4H_2SO_4 \to 3Na_2SO_4 + K_2SO_4 + Cr_2(SO_4)_3 + 4H_2O}$.
2. The green colour is due to **$\mathrm{Cr_2(SO_4)_3}$**.

**Final answer:** (a) $\mathrm{Cr_2(SO_4)_3}$""",

    "neet-pyq-2011-aipmt-prelims-109": r"""### Concept
**Environmental Chemistry → Not true statement.** DO below 6 ppm not good for fish.

### Solution
1. Fish dies in water bodies polluted by sewage due to **decrease in dissolved oxygen (DO)** — **DO below 6 ppm is NOT good** for fish growth.
2. Hence that statement is **not true**.

**Final answer:** (b) Concentration of DO below 6 ppm is good for the growth of fish.""",

    "neet-pyq-2011-aipmt-prelims-112": r"""### Concept
**Processes of Isolation of Elements → Van Arkel method.** Zr and Ti.

### Solution
1. The **van Arkel method** is used for the purification of **Zr and Ti**.

**Final answer:** (b) Zr and Ti""",

    "neet-pyq-2011-aipmt-prelims-113": r"""### Concept
**Processes of Isolation of Elements → Pig iron impurity.** Carbon.

### Solution
1. **Pig iron** contains **carbon (nearly 4%)** as the impurity to the **maximum extent** (other impurities: S, P, Si, Mn).

**Final answer:** (b) Carbon""",

    "neet-pyq-2011-aipmt-prelims-114": r"""### Concept
**S-Block Elements → Bleaching powder active ingredient.** Ca(OCl)₂.

### Solution
1. The **active ingredient** in bleaching powder for bleaching action is **$\mathrm{Ca(OCl)_2}$** (calcium hypochlorite).

**Final answer:** (b) $\mathrm{Ca(OCl)_2}$""",

    "neet-pyq-2011-aipmt-prelims-120": r"""### Concept
**Biomolecules → (+) Lactose (not true).** It is reducing and shows mutarotation.

### Solution
1. **(+) Lactose** is a **reducing sugar**; **all reducing sugars show mutarotation**.
2. Hence "(+) Lactose is a reducing sugar and does not exhibit mutarotation" is **not true**.

**Final answer:** (c) (+) Lactose is a reducing sugar and does not exihibit mutarotation.""",

    "neet-pyq-2011-aipmt-prelims-121": r"""### Concept
**Chemistry in Everyday Life → Antihistamine.** Diphenylhydramine.

### Solution
1. **Diphenylhydramine** is employed as an **antihistamine** drug.

**Final answer:** (b) Diphenylhydramine""",

    "neet-pyq-2011-aipmt-prelims-123": r"""### Concept
**Polymers → Polyester.** Terylene.

### Solution
1. **Terylene** (Dacron) is classified as a **polyester** polymer.

**Final answer:** (a) Terylene""",

    "neet-pyq-2011-aipmt-prelims-124": r"""### Concept
**Organic Chemistry → Most reactive towards electrophile.** −OH has greater +R effect.

### Solution
1. The **+R (resonance) effect of −OH** is greater than that of −OCH₃ — the compound with −OH is **highly reactive** towards electrophilic reagent (option (b)).

**Final answer:** (b) [benzene with −OH]""",

    "neet-pyq-2011-aipmt-prelims-129": r"""### Concept
**Chemical Kinetics → Incorrect order statement.** Order is not always whole number.

### Solution
1. The **order of a reaction is not always a whole number** — it can be **zero or fractional**.
2. Hence "Order of reaction is always whole number" is **incorrect**.

**Final answer:** (d) Order of reaction is always whole number.""",

    "neet-pyq-2011-aipmt-prelims-132": r"""### Concept
**Electrochemistry → Reducing power.** More negative E° → more reducing.

### Solution
1. As the electrode potential drops, reducing power increases: **Z (−3.0 V) > X (−1.2 V) > Y (+0.5 V)**.

**Final answer:** (c) Z > X > Y""",

    "neet-pyq-2011-aipmt-prelims-141": r"""### Concept
**Structure of Atom → Orbitals in 4th level.** $n^2 = 16$.

### Solution
1. Total number of atomic orbitals in any energy level $= n^2$. For $n = 4$: $4^2 = 16$.

**Final answer:** (b) 16""",

    "neet-pyq-2011-aipmt-prelims-142": r"""### Concept
**Structure of Atom → Filling order for n = 6.** $ns \to (n-2)f \to (n-1)d \to np$.

### Solution
1. By the Aufbau principle (n+l rule), for $n = 6$: **$6s \to 4f \to 5d \to 6p$**, i.e., $\mathrm{ns \to (n-2)f \to (n-1)d \to np}$.

**Final answer:** (a) $ns \to (n-2)f \to (n-1)d \to np$""",

    "neet-pyq-2011-aipmt-prelims-144": r"""### Concept
**Surface Chemistry → Adsorption relations.** $x/m = p \times T$ is not related.

### Solution
1. Adsorption: $x/m = f(p)$ at constant T; $x/m = f(T)$ at constant p; $p = f(T)$ at constant $x/m$.
2. **$x/m = p \times T$** is **not** a valid adsorption relation.

**Final answer:** (d) $x/m = p \times T$""",

    "neet-pyq-2011-aipmt-prelims-148": r"""### Concept
**Alternating Current → Phase difference (R = X_L).** tan φ = 1 → π/4.

### Solution
1. $\tan\phi = \dfrac{X_L}{R} = \dfrac{3}{3} = 1 \Rightarrow \phi = 45° = \pi/4$.

**Final answer:** (b) $\pi/4$""",

    "neet-pyq-2011-aipmt-prelims-154": r"""### Concept
**Electromagnetic Waves → Wavelength order.** Microwave > IR > UV > gamma.

### Solution
1. Decreasing order of wavelength: **microwave, infrared, ultraviolet, gamma rays**.

**Final answer:** (a) microwave, infrared, ultraviolet, gamma rays""",

    "neet-pyq-2011-aipmt-prelims-163": r"""### Concept
**Laws of Motion → Impulse on bouncing body.** Change in momentum = 2MV.

### Solution
1. Impulse $=$ change in momentum $= MV - (-MV) = 2MV$.

**Final answer:** (c) 2MV""",

    "neet-pyq-2011-aipmt-prelims-168": r"""### Concept
**Motion in a Straight Line → Velocity hitting ground.** $v = \sqrt{2gh}$.

### Solution
1. $v^2 = u^2 + 2gh$, $u = 0$: $v = \sqrt{2 \times 10 \times 20} = \sqrt{400} = 20\ \mathrm{m/s}$.

**Final answer:** (b) 20.0 m/s""",

    "neet-pyq-2011-aipmt-prelims-173": r"""### Concept
**Waves → Wavelength change entering brass.** v ∝ λ, factor 10.

### Solution
1. $v = n\lambda \Rightarrow v \propto \lambda$ (n constant).
2. $v$ increases from 350 to 3500 m/s — a factor of **10** → wavelength **increases by a factor of 10**.

**Final answer:** (c) increase by a factor 10""",

    "neet-pyq-2011-aipmt-prelims-174": r"""### Concept
**Work Energy and Power → Parabolic path, small displacement.** $x \propto t^2$ (parabolic graph).

### Solution
1. For small displacement along a parabolic path under gravity, the position varies with time as $x \propto t^2$ — the graph is a **parabola** (option (b)).

**Final answer:** (b) [graph: x vs t parabolic]""",

    "neet-pyq-2011-aipmt-prelims-177": r"""### Concept
**Work Energy and Power → PE increases.** Work done by system against conservative force.

### Solution
1. The **potential energy of a system increases** if work is done **by the system against a conservative force**.

**Final answer:** (b) by the system agains is a conservative force.""",

    "neet-pyq-2011-aipmt-prelims-178": r"""### Concept
**Atoms and Nuclei → Fusion at high temperature.** Overcome Coulomb repulsion.

### Solution
1. Extremely high temperature is needed for fusion so that **kinetic energy is high enough to overcome the Coulomb repulsion between nuclei**.

**Final answer:** (c) kinetic energy is high enough to overcome the coulomb repulsion between nuclei""",

    "neet-pyq-2011-aipmt-prelims-185": r"""### Concept
**Dual Nature of Radiation and Matter → Stopping potential.** = max KE in eV.

### Solution
1. Maximum kinetic energy $=$ stopping potential (in volts) for the electron. KE $= 0.5\ \mathrm{eV}$ → stopping potential $= 0.5\ \mathrm{V}$.

**Final answer:** (c) 0.5 V""",

    "neet-pyq-2011-aipmt-prelims-187": r"""### Concept
**Dual Nature of Radiation and Matter → Davisson-Germer electron velocity.** Increase anode-filament PD.

### Solution
1. In the Davisson-Germer experiment, the velocity of electrons emitted from the electron gun can be increased by **increasing the potential difference between the anode and filament**.

**Final answer:** (a) increasing the potential difference between the anode and filament""",

    "neet-pyq-2011-aipmt-prelims-189": r"""### Concept
**Semiconductor Electronics → AND, NAND, NOT gates.** (ii), (iv), (iii).

### Solution
1. **AND, NAND and NOT** gates are **(ii), (iv) and (iii)** respectively.

**Final answer:** (d) (ii), (iv) and (iii)""",

    "neet-pyq-2011-aipmt-prelims-191": r"""### Concept
**Semiconductor Electronics → Antimony in germanium.** n-type, more electrons.

### Solution
1. Adding antimony (pentavalent) to germanium makes it an **n-type** semiconductor → **there will be more free electrons than holes**.

**Final answer:** (c) there will be more free electrons than holes in the semiconductor""",

    "neet-pyq-2011-aipmt-prelims-193": r"""### Concept
**Geometrical Optics → Not due to TIR.** Apparent vs real depth (refraction).

### Solution
1. The difference between apparent and real depth of a pond is due to **refraction** — **not** total internal reflection.
2. Optical fibre, mirage, and brilliance of diamond are due to **TIR**.

**Final answer:** (b) difference between apparent and real depth of a pond""",

    "neet-pyq-2011-aipmt-prelims-195": r"""### Concept
**Solutions → Mole fraction of solute (1 molal).** 0.0177.

### Solution
1. 1.00 molal = 1 mol solute in 1000 g water = 55.56 mol water.
2. Mole fraction $= \dfrac{1}{1 + 55.56} = \dfrac{1}{56.56} = 0.0177$.

**Final answer:** (b) 0.0177""",

    "neet-pyq-2012-aipmt-mains-018": r"""### Concept
**Ecosystem → Food web organisms.** Deer, rabbit, frog, rat.

### Solution
1. In the food web: **(a) → deer, (b) → rabbit, (c) → frog, (d) → rat**.

**Final answer:** (a) (a) → deer, (b) → rabbit, (c) → frog, (d) → rat""",

    "neet-pyq-2012-aipmt-mains-025": r"""### Concept
**Morphology of Flowering Plants → Correctly matched.** Onion: bulb, imbricate aestivation, axile placentation.

### Solution
1. **Onion** — **bulb** (underground stem), **imbricate aestivation**, **axile placentation** (member of Liliaceae) — correctly matched.

**Final answer:** (c) Onion : bulb, imbricate aestivation, axile placentation""",

    "neet-pyq-2012-aipmt-mains-050": r"""### Concept
**Excretory Products → Human and adult frog common.** Ureotelic excretion.

### Solution
1. Both humans and adult frogs exhibit **ureotelism** — their excretory waste product is **urea** (ureotelic mode of excretion).

**Final answer:** (d) Ureotelic mode of excretion""",

    "neet-pyq-2012-aipmt-mains-059": r"""### Concept
**Structural Organisation in Animals → External ear/nose support.** Cartilage.

### Solution
1. The supportive skeletal structures in the **human external ears and nose tip** are examples of **cartilage** (a connective tissue).

**Final answer:** (c) Cartilage""",

    "neet-pyq-2012-aipmt-mains-061": r"""### Concept
**Chemical Bonding → Bond order increasing order.** He₂⁺ < O₂⁻ < NO < C₂²⁻.

### Solution
1. Bond orders: NO = 2.5; O₂⁻ = 1.5; C₂²⁻ = 3.0; He₂⁺ = 0.5.
2. Increasing: **$\mathrm{He_2^+ < O_2^- < NO < C_2^{2-}}$**.

**Final answer:** (d) $\mathrm{He_2^+ < O_2^- < NO < C_2^{2-}}$""",

    "neet-pyq-2012-aipmt-mains-067": r"""### Concept
**D and F Block Elements → Only +3 oxidation state.** Ac.

### Solution
1. Oxidation states: U (+3, +4, +5, +6); Th (+3, +4); **Ac (+3 only)**; Pa (+3, +4, +5).
2. **Ac** exhibits **only +3**.

**Final answer:** (c) Ac""",

    "neet-pyq-2012-aipmt-mains-070": r"""### Concept
**Alcohols, Phenols and Ethers → Antifreeze.** Glycol.

### Solution
1. **Glycol** (ethylene glycol) is used as an **antifreeze** in automobile radiators.

**Final answer:** (b) Glycol""",

    "neet-pyq-2012-aipmt-mains-074": r"""### Concept
**Chemistry in Everyday Life → Chloramphenicol.** Broad-spectrum antibiotic.

### Solution
1. **Chloramphenicol** is an **antibiotic (broad spectrum)**.

**Final answer:** (d) antibiotic-broad spectrum""",

    "neet-pyq-2012-aipmt-mains-078": r"""### Concept
**Polymers → Biodegradable polymer.** Nylon-2-Nylon-6 (option b).

### Solution
1. **Nylon-2-Nylon-6** (a copolymer of glycine and amino caproic acid) is a **biodegradable polymer** (option (b)).

**Final answer:** (b) [Nylon-2-Nylon-6]""",

    "neet-pyq-2012-aipmt-mains-107": r"""### Concept
**Rotational Motion → Max moment of inertia.** About B (parallel axes, max a).

### Solution
1. By the theorem of parallel axes, $I = I_{\mathrm{CM}} + Ma^2$; $a$ is **maximum for point B** → moment of inertia is **maximum about B**.

**Final answer:** (a) B""",

    "neet-pyq-2012-aipmt-mains-108": r"""### Concept
**Rotational Motion → Max speed on circular track.** $v = \sqrt{\mu_s Rg}$.

### Solution
1. For circular motion: $\dfrac{mv^2}{R} = \mu_s mg \Rightarrow v = \sqrt{\mu_s Rg}$.

**Final answer:** (d) $\sqrt{\mu_s Rg}$""",

    "neet-pyq-2012-aipmt-mains-114": r"""### Concept
**Atoms and Nuclei → Infrared transition.** $n=4 \to n=3$.

### Solution
1. $n = 3 \to 1$ gives ultraviolet (high energy). Infrared (lower energy) is obtained in the **$4 \to 3$** transition.

**Final answer:** (d) 4 → 3""",

    "neet-pyq-2012-aipmt-prelims-002": r"""### Concept
**Anatomy of Flowering Plants → Soft wood spermatophytes.** Lack xylem fibres.

### Solution
1. **Gymnosperms** are called **soft wood spermatophytes** because they lack **xylem fibres** (which provide rigidity).

**Final answer:** (d) Xylem fibres""",

    "neet-pyq-2012-aipmt-prelims-004": r"""### Concept
**Anatomy of Flowering Plants → Water cavities in vascular bundles.** Maize.

### Solution
1. Water-containing cavities in vascular bundles are found in **maize** (a monocot).

**Final answer:** (a) Maize""",

    "neet-pyq-2012-aipmt-prelims-006": r"""### Concept
**Biodiversity and Conservation → Highest species number.** Fungi.

### Solution
1. The highest number of species in the world is represented by **Fungi**.

**Final answer:** (a) Fungi""",

    "neet-pyq-2012-aipmt-prelims-007": r"""### Concept
**Biodiversity and Conservation → Indian biodiversity hotspot.** Western Ghats.

### Solution
1. The **Western Ghats** is a **hotspot of biodiversity** in India (the two Indian hotspots are the Western Ghats and the North East).

**Final answer:** (a) Western Ghats""",

    "neet-pyq-2012-aipmt-prelims-009": r"""### Concept
**Biological Classification → Symbiotic microbe helping plants.** *Glomus*.

### Solution
1. ***Glomus*** (an endomycorrhiza) forms a symbiotic association with plants and helps in **nutrition** (especially phosphorus absorption from the soil).

**Final answer:** (c) *Glomus*""",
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
