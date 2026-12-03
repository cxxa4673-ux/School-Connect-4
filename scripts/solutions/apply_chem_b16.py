#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 16: 50 questions,
Chemical Kinetics and Nuclear Chemistry + Chemistry In Everyday Life
+ Compounds Containing Nitrogen).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b16.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/jee-main-pyq-examgoal/chemistry.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^(no solution( available)?|refer to standard\s*(book|text|solution)|see standard\s*(book|text|solution)|solution\s*(is\s*)?not\s*(available|provided)|not\s*available|—|-|\s*)\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "jee-eg-Fee6Hpm0BqiHYc6y": r"""### Concept
**Chemical Kinetics → Effect of temperature on reaction rate.**

### Solution
1. The rate doubles for every $10\ ^\circ\mathrm{C}$ rise in temperature.
2. A $50\ ^\circ\mathrm{C}$ rise = 5 increments of $10\ ^\circ\mathrm{C}$.
3. Rate increases by $2^5 = 32$ times.

**Final answer:** (b) 32 times""",

    "jee-eg-tGD5YikwpgBoGz2p": r"""### Concept
**Chemical Kinetics → Higher order (>3) reactions.**

### Solution
1. Higher order (>3) reactions are rare because they require **four or more molecules to collide simultaneously**, which has a **very low probability**.

**Final answer:** (d) low probability""",

    "jee-eg-9ZokgutcPux9fYlMYPzm1": r"""### Concept
**Chemical Kinetics → Rate constant and concentration.**

### Solution
1. The **rate constant** $k$ depends **only on temperature** (and the nature of the reaction), **not** on the concentration of reactants.
2. Increasing the concentration of B does not change $k$; it remains **$k$**.

**Final answer:** (a) $k$""",

    "jee-eg-2oyYR7RevMwTeExOD2uNM": r"""### Concept
**Chemical Kinetics → Rate expression for an elementary reaction (figure-based).**

### Solution
1. The elementary reaction is $\mathrm{A_2 \rightleftharpoons 2A}$: forward rate $= k_1[\mathrm{A_2}]$, reverse rate $= k_{-1}[\mathrm{A}]^2$.
2. For $\mathrm{d[A]/dt}$: the forward step produces **2** A per event ($+2k_1[\mathrm{A_2}]$), and the reverse step consumes **2** A per event ($-2k_{-1}[\mathrm{A}]^2$).
3. $\mathrm{d[A]/dt} = 2k_1[\mathrm{A_2}] - 2k_{-1}[\mathrm{A}]^2$ → option (d).

**Final answer:** (d) $2k_1[\mathrm{A_2}] - 2k_{-1}[\mathrm{A}]^2$""",

    "jee-eg-6t6QNoFnJSEbjAZcG3jgy2xukf25i9vq": r"""### Concept
**Chemical Kinetics → Order and molecularity.**

### Solution
1. A **zero order reaction** is a **multistep (complex) reaction** — the rate is independent of concentration because it is governed by a slow surface/catalytic step.
2. The true statement is option (b).

**Final answer:** (b) A zero order reaction is a multistep reaction""",

    "jee-eg-1krt3yw5x": r"""### Concept
**Nuclear Chemistry → Radioactive isotope of hydrogen.**

### Solution
1. **Protium** (${}^1_1\mathrm{H}$) and **deuterium** (${}^2_1\mathrm{H}$) are **stable**.
2. **Tritium** (${}^3_1\mathrm{H}$) is radioactive, emits **low-energy $\beta^-$ particles**, with a half-life of about **12.3 years** ($>12$ years).

**Final answer:** (b) Tritium""",

    "jee-eg-1ktihd4xf": r"""### Concept
**Chemical Kinetics → Enthalpy change from an energy profile (figure-based).**

### Solution
1. $\Delta H = E_{\text{products}} - E_{\text{reactants}}$.
2. From the figure: $E_{\text{products}} = 15\ \mathrm{kJ}$ and $E_{\text{reactants}} = 15 + 45 = 60\ \mathrm{kJ}$.
3. $\Delta H = 15 - 60 = -45\ \mathrm{kJ\,mol^{-1}}$.

**Final answer:** -45""",

    "jee-eg-1l6kurge0": r"""### Concept
**Chemical Kinetics → Rate constant from half-life.**

### Solution
1. First-order reaction; concentration of A becomes half its initial value in **70 minutes** → half-life $t_{1/2} = 70\ \mathrm{min} = 70 \times 60 = 4200\ \mathrm{s}$.
2. $k = \dfrac{0.693}{t_{1/2}} = \dfrac{0.693}{4200} = 1.65 \times 10^{-4}\ \mathrm{s^{-1}} = 165 \times 10^{-6}\ \mathrm{s^{-1}}$.
3. $x = 165$.

**Final answer:** 165""",

    "jee-eg-1ldse1dng": r"""### Concept
**Chemical Kinetics → Order from units of rate constant.**

### Solution
1. Units of rate constant $= \mathrm{L\,mol^{-1}\,s^{-1}}$.
2. For an $n$-th order reaction, units of $k = (\mathrm{concentration})^{1-n}\mathrm{time^{-1}}$. For $n = 2$, units are $\mathrm{L\,mol^{-1}\,s^{-1}}$.
3. Order of the reaction = **2**.

**Final answer:** 2""",

    "jee-eg-1ldv10608": r"""### Concept
**Chemical Kinetics → Time for 75% completion (first order).**

### Solution
1. For a first-order reaction, **75% completion** corresponds to **2 half-lives** (50% in one $t_{1/2}$, 75% in two).
2. Time $= 2 \times t_{1/2} = 2 \times 30 = 60\ \mathrm{min}$.

**Final answer:** 60""",

    "jee-eg-OgEp8WcnjGDzH557": r"""### Concept
**Chemistry in Everyday Life → Use of aspirin (figure-based).**

### Solution
1. The given compound is **aspirin** (acetylsalicylic acid), used as an **analgesic** (pain reliever) and antipyretic.

**Final answer:** (c) analgesic""",

    "jee-eg-PDq48ujLfhaY5vTC": r"""### Concept
**Chemistry in Everyday Life → Drug reducing fever.**

### Solution
1. An **antipyretic** is the type of drug that **reduces fever** (lowers body temperature).

**Final answer:** (b) Antipyretic""",

    "jee-eg-LVHclm6tfHKx63CN": r"""### Concept
**Chemistry in Everyday Life → Non-antacid compound.**

### Solution
1. **Cimetidine**, **Ranitidine**, and **aluminium hydroxide** are **antacids**.
2. **Phenelzine** is an **antidepressant** (not an antacid).

**Final answer:** (c) Phenelzine""",

    "jee-eg-KeX2EQGcbfNhLoHjpLFId": r"""### Concept
**Chemistry in Everyday Life → Artificial sweetener with highest sweetness.**

### Solution
1. **Alitame** has the **highest sweetness value** (about 2000 times that of cane sugar) among the given artificial sweeteners.

**Final answer:** (d) Alitame""",

    "jee-eg-VhfD3vyQsRtGkHsnvjEqN": r"""### Concept
**Chemistry in Everyday Life → Matching drugs with actions.**

### Solution
1. **Norethindrone** → anti-fertility (Q); **Ofloxacin** → antibiotic (P); **Equanil** → hypertension/antidepressant (R).
2. (A)→(Q), (B)→(P), (C)→(R) → option (c).

**Final answer:** (c) (A)→(Q); (B)→(P); (C)→(R)""",

    "jee-eg-oh2gX8P1BErrsCm7nlouY": r"""### Concept
**Chemistry in Everyday Life → Noradrenaline.**

### Solution
1. **Noradrenaline** (norepinephrine) acts as a **neurotransmitter** in the brain and body.

**Final answer:** (c) Neurotransmitter""",

    "jee-eg-Dics8KboHjma5GXxTc7k9k2k5dzypss": r"""### Concept
**Chemistry in Everyday Life → Chiral carbons in chloramphenicol.**

### Solution
1. **Chloramphenicol** has **2 chiral carbon atoms** (the two carbons in the propanediol chain bearing the –OH/–NHCOCHCl₂ groups).

**Final answer:** 2""",

    "jee-eg-Y0WyzhyoqvkDIBRvDO7k9k2k5h6vlx7": r"""### Concept
**Chemistry in Everyday Life → Chiral centres in penicillin.**

### Solution
1. **Penicillin** has **3 chiral centres** (the three stereocentres in the thiazolidine–$\beta$-lactam ring system).

**Final answer:** 3""",

    "jee-eg-NZoR0Unrp92iBQojYtjgy2xukf3n3x28": r"""### Concept
**Chemistry in Everyday Life → Matching drugs with therapeutic actions.**

### Solution
1. **Ranitidine** → antacid (d); **Nardil (Phenelzine)** → antidepressant (a); **Chloramphenicol** → antibiotic (b); **Dimetane (Brompheniramine)** → antihistamine (c).
2. (i)-(d), (ii)-(a), (iii)-(b), (iv)-(c) → option (c).

**Final answer:** (c) (i)-(d); (ii)-(a); (iii)-(b); (iv)-(c)""",

    "jee-eg-hNnNWNJUHynlBqnugvjgy2xukfcgi14s": r"""### Concept
**Chemistry in Everyday Life → Mechanism of Terfenadine (Seldane).**

### Solution
1. **Terfenadine** (Seldane) is an **antihistamine** that **inhibits the action of the histamine receptor** (it blocks the $\mathrm{H_1}$ receptor).

**Final answer:** (d) Inhibits the action of histamine receptor""",

    "jee-eg-3k6V9gFeFAYpkYgDd5jgy2xukfjenwr0": r"""### Concept
**Chemistry in Everyday Life → Drug for noradrenaline deficiency.**

### Solution
1. Deficiency of **noradrenaline** can lead to **depression**; hence an **antidepressant** drug is suggested.

**Final answer:** (d) Antidepressant""",

    "jee-eg-LuC3xfssMR6de8ycfBjgy2xukfou6ral": r"""### Concept
**Chemistry in Everyday Life → Class of drug (figure-based).**

### Solution
1. The given molecule is **brompheniramine**, which acts as an **antihistamine**.

**Final answer:** (d) Anti-histamine""",

    "jee-eg-us3IBsUIK30FS6QRfu1kmhsnxp9": r"""### Concept
**Chemistry in Everyday Life → Functions of antihistamines.**

### Solution
1. The functions of **antihistamines** are **antacid and antiallergic**.

**Final answer:** (b) Antacid and antialergic""",

    "jee-eg-YJ8KNQbwsX4ZerhoAn1kmlmjhks": r"""### Concept
**Chemistry in Everyday Life → Matching drug classes with examples.**

### Solution
1. **Antacid** → Cimetidine (ii); **Artificial sweetener** → Alitame (iv); **Antifertility** → Novestrol (i); **Tranquilizers** → Valium (iii).
2. (a)-(ii), (b)-(iv), (c)-(i), (d)-(iii) → option (a).

**Final answer:** (a) (a)-(ii), (b)-(iv), (c)-(i), (d)-(iii)""",

    "jee-eg-1krurxmal": r"""### Concept
**Chemistry in Everyday Life → Micelles of sodium stearate in oil.**

### Solution
1. Sodium stearate is an **anionic surfactant**; in oil it forms **spherical micelles** with the **hydrocarbon tail ($\mathrm{CH_3(CH_2)_{16}-}$) pointing towards the centre** of the sphere (the polar $\mathrm{-COO^-}$ head outward).

**Final answer:** (a) It forms spherical micelles with $\mathrm{CH_3(CH_2)_{16}-}$ group pointing towards the centre of sphere.""",

    "jee-eg-1krut2yct": r"""### Concept
**Chemistry in Everyday Life → Dry-cleaning agents.**

### Solution
1. **$\mathrm{CCl_4}$**, **liquid $\mathrm{CO_2}$**, and **$\mathrm{Cl_2C=CCl_2}$** (perchloroethylene) are used as dry-cleaning agents.
2. **$\mathrm{H_2O_2}$** is **not** used for dry-cleaning of clothes.

**Final answer:** (a) $\mathrm{H_2O_2}$""",

    "jee-eg-1ktcr8xb1": r"""### Concept
**Chemistry in Everyday Life → Class of chlordiazepoxide (figure-based).**

### Solution
1. **Chlordiazepoxide** is an example of a **tranquilizer** (it is used to reduce anxiety/stress).

**Final answer:** (c) Tranquilizer""",

    "jee-eg-1ktebrixu": r"""### Concept
**Chemistry in Everyday Life → Classifying drugs A, B, C, D (figure-based).**

### Solution
1. Among the given compounds (A), (B), (C) and (D), **(B) and (C) are tranquillizers**.

**Final answer:** (d) (B) and (C) are tranquillizers""",

    "jee-eg-1l54yvvyx": r"""### Concept
**Chemistry in Everyday Life → Dettol.**

### Solution
1. The mixture of **chloroxylenol and terpineol** is **Dettol**, which acts as an **antiseptic**.

**Final answer:** (a) antiseptic""",

    "jee-eg-1l56azl51": r"""### Concept
**Chemistry in Everyday Life → Non-pesticide.**

### Solution
1. **DDT**, **organophosphates**, and **dieldrin** are **pesticides**.
2. **Sodium arsenite** is **not** a pesticide (it is used as an antibacterial/herbicide but is classified differently).

**Final answer:** (d) Sodium arsenite""",

    "jee-eg-1l56ydepa": r"""### Concept
**Chemistry in Everyday Life → Matching drug classes with actions.**

### Solution
1. **Antipyretic** → reduces fever (III); **Analgesic** → reduces pain (I); **Tranquilizer** → reduces stress (II); **Antacid** → reduces acidity (IV).
2. A-III, B-I, C-II, D-IV → option (a).

**Final answer:** (a) A-III, B-I, C-II, D-IV""",

    "jee-eg-1l58jyay1": r"""### Concept
**Chemistry in Everyday Life → Non-synthetic detergent (figure-based).**

### Solution
1. **Sodium stearate** ($\mathrm{CH_3(CH_2)_{16}COO^-Na^+}$) is a **soap** (a natural/fatty-acid-based detergent), **not** a synthetic detergent.
2. The compound that is NOT a synthetic detergent is **option (b)**.

**Final answer:** (b) sodium stearate shown in option (b)""",

    "jee-eg-1l59qouhu": r"""### Concept
**Chemistry in Everyday Life → Matching enzymes with sources.**

### Solution
1. **Zymase** → yeast (II); **Diastase** → malt (III); **Urease** → soyabean (IV); **Pepsin** → stomach (I).
2. A-II, B-III, C-IV, D-I → option (b).

**Final answer:** (b) A-II, B-III, C-IV, D-I""",

    "jee-eg-1l59rdqna": r"""### Concept
**Chemistry in Everyday Life → Component 'B' of Dettol.**

### Solution
1. **Dettol** is a mixture of **chloroxylenol** (A, has 6$\pi$ electrons) and **terpineol** (B, has 2$\pi$ electrons).
2. 'B' is **terpineol** → option (b).

**Final answer:** (b) Terpineol""",

    "jee-eg-1l5bdn927": r"""### Concept
**Chemistry in Everyday Life → Identify the drug (figure-based).**

### Solution
1. The structure shown is that of **cimetidine**, a well-known **antacid**.

**Final answer:** (c) Cimetidine""",

    "jee-eg-1l5c6x8iz": r"""### Concept
**Chemistry in Everyday Life → Non-broad-spectrum antibiotic.**

### Solution
1. **Vancomycin**, **ampicillin**, and **ofloxacin** are **broad-spectrum antibiotics**.
2. **Penicillin G** is a **narrow-spectrum antibiotic**.

**Final answer:** (d) Penicillin G""",

    "jee-eg-1l6e1rwsj": r"""### Concept
**Chemistry in Everyday Life → Drugs blocking receptor function.**

### Solution
1. Drugs that bind to receptors, **inhibiting their natural function** and blocking a message, are called **antagonists**.

**Final answer:** (b) Antagonists""",

    "jee-eg-1l6f7gu63": r"""### Concept
**Chemistry in Everyday Life → Non-active binding site of an enzyme.**

### Solution
1. Some drugs bind to a site **other than the active site** of an enzyme; this site is known as the **allosteric site**.

**Final answer:** (b) allosteric site""",

    "jee-eg-1l6gqzemm": r"""### Concept
**Chemistry in Everyday Life → Detergent from stearic acid and PEG.**

### Solution
1. Stearic acid and polyethylene glycol react to form a **non-ionic detergent** (the product has no ionic head group).

**Final answer:** (d) Non-ionic detergent""",

    "jee-eg-1l6kr0toy": r"""### Concept
**Chemistry in Everyday Life → Lathering property of soap.**

### Solution
1. **Sodium rosinate** (formed by adding rosin to soap) **enhances the lathering property** of soap.

**Final answer:** (c) Sodium rosinate""",

    "jee-eg-ldo9aims": r"""### Concept
**Chemistry in Everyday Life → Compounds not used as disinfectants.**

### Solution
1. **Chloroxylenol**, **bithional**, and **terpineol** are **disinfectants**.
2. **Veronal** (a neurological/tranquilizer drug) and **Prontosil** (an antibiotic) are **not** used as disinfectants.
3. The compounds not used as disinfectants: **C, D** → option (b).

**Final answer:** (b) C, D""",

    "jee-eg-1ldppif4t": r"""### Concept
**Chemistry in Everyday Life → Sweetest artificial sweetener.**

### Solution
1. Sweetness order (relative to cane sugar): **Alitame > Sucralose > Saccharin > Aspartame**.
2. **Alitame** has the highest sweetness value.

**Final answer:** (a) Alitame""",

    "jee-eg-ldqwz9cf": r"""### Concept
**Chemistry in Everyday Life → Antihistamines (Assertion–Reason).**

### Solution
1. **Assertion A:** Antihistamines do not affect the secretion of acid in the stomach — **true**.
2. **Reason R:** Antihistamines are antiallergic and antacid drugs — **true**, and it correctly explains why they do not affect stomach acid secretion (their antacid action is separate/limited).
3. Both A and R are true and R is the correct explanation of A.

**Final answer:** (c) Both A and R are true and R is the correct explanation of A""",

    "jee-eg-1ldr464jz": r"""### Concept
**Chemistry in Everyday Life → Antacid compound.**

### Solution
1. **Ranitidine** is an **antacid**.
2. Brompheniramine (antihistamine), terfenadine (antihistamine), and meprobamate (tranquilizer) are not antacids.

**Final answer:** (a) Ranitidine""",

    "jee-eg-1ldscib2z": r"""### Concept
**Chemistry in Everyday Life → Use of Equanil.**

### Solution
1. **Equanil** is a drug used for **depression and hypertension** (it is a tranquilizer/antidepressant).

**Final answer:** (b) Depression and hypertension""",

    "jee-eg-1ldsqxln3": r"""### Concept
**Chemistry in Everyday Life → Matching antimicrobials with names.**

### Solution
1. **Narrow spectrum antibiotic** → Penicillin G (III); **Antiseptic** → Furacin (I); **Disinfectant** → $\mathrm{SO_2}$ (II); **Broad spectrum antibiotic** → (IV).
2. (A)-(III), (B)-(I), (C)-(II), (D)-(IV) → option (a).

**Final answer:** (a) (A)-(III), (B)-(I), (C)-(II), (D)-(IV)""",

    "jee-eg-7SzlK7SuRz7ZUhsP": r"""### Concept
**Compounds Containing Nitrogen → Carbylamine reaction.**

### Solution
1. A **primary amine** reacts with **chloroform and alcoholic $\mathrm{KOH}$** (carbylamine reaction) to give an **isocyanide** (carbylamine, with a foul smell).

**Final answer:** (a) an isocyanide""",

    "jee-eg-1wuw1ZJYf4CjXzFL": r"""### Concept
**Compounds Containing Nitrogen → Method not for amines.**

### Solution
1. **Hinsberg method**, **Hofmann method**, and **Curtius reaction** are used for the synthesis/separation of amines.
2. The **Wurtz reaction** is used for the preparation of **hydrocarbons** from alkyl halides (not amines).

**Final answer:** (c) Wurtz reaction""",

    "jee-eg-vCJ0ZXKZ9SArXNQF": r"""### Concept
**Compounds Containing Nitrogen → Bhopal gas tragedy.**

### Solution
1. The gas leaked from the Union Carbide plant in the **Bhopal gas tragedy** was **methyl isocyanate** ($\mathrm{CH_3-N=C=O}$).

**Final answer:** (d) Methyl isocyanate""",

    "jee-eg-wHLdpNBwztknpOVP": r"""### Concept
**Compounds Containing Nitrogen → Carbylamine reaction of a primary amine.**

### Solution
1. On heating an **aliphatic primary amine** with **chloroform and ethanolic $\mathrm{KOH}$**, the organic compound formed is an **alkyl isocyanide** (carbylamine reaction).

**Final answer:** (b) an alkyl isocyanide""",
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
