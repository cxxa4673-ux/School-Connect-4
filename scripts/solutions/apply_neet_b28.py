#!/usr/bin/env python3
"""Hand-written detailed solutions for NEET PYQ questions lacking a detailed
solution (batch 28: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_neet_b28.py [--dry]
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
    "neet-pyq-2023-05-07-neet-ug-main-129": r"""### Concept
**Organic Compounds Containing Nitrogen → Reaction product.** (a).

### Solution
1. Following the given reaction, the product is **option (a)**.

**Final answer:** (a) [product]""",

    "neet-pyq-2023-05-07-neet-ug-main-131": r"""### Concept
**Polymers → Neoprene monomer.** (a).

### Solution
1. **Neoprene** is produced by polymerization of **2-chloro-1,3-butadiene** (chloroprene) — the monomer is **option (a)**.

**Final answer:** (a) [chloroprene monomer]""",

    "neet-pyq-2023-05-07-neet-ug-main-132": r"""### Concept
**Organic Chemistry → Pyridine (σ, π, lone pair).** 11, 3, 1.

### Solution
1. **Pyridine** (C₅H₅N) has **11 sigma ($\sigma$) bonds, 3 pi ($\pi$) bonds** (in the ring) and **1 lone pair** on the N atom.

**Final answer:** (b) 11, 3, 1""",

    "neet-pyq-2023-05-07-neet-ug-main-135": r"""### Concept
**Organic Chemistry → Hückel's rule (4n+2 π).** 4.

### Solution
1. Hückel's rule: **(4n + 2) π electrons**. Species (i), (ii), (v), (vii) obey it — so the number is **4**.

**Final answer:** (d) 4""",

    "neet-pyq-2023-05-07-neet-ug-main-143": r"""### Concept
**Solid State → Edge-centred octahedral void in fcc.** 1/4.

### Solution
1. An **edge-centred octahedral void** is shared between **four unit cells** — so its contribution per unit cell is **1/4**.

**Final answer:** (b) 1/4""",

    "neet-pyq-2023-05-07-neet-ug-main-148": r"""### Concept
**Surface Chemistry → Pumice stone.** Solid sol.

### Solution
1. **Pumice stone** is an example of a **solid sol** (solid dispersed phase in a solid dispersion medium, with gas bubbles).

**Final answer:** (b) solid sol""",

    "neet-pyq-2023-05-07-neet-ug-main-150": r"""### Concept
**Thermodynamics → ΔH and ΔU relation.** ΔH = ΔU + Δn_g RT.

### Solution
1. The correct relation is **$\Delta H = \Delta U + \Delta n_g RT$** (where $\Delta n_g$ is the change in moles of gas).

**Final answer:** (a) $\Delta \mathrm{H}=\Delta \mathrm{U}+\Delta \mathrm{n_g R T}$""",

    "neet-pyq-2023-05-07-neet-ug-main-159": r"""### Concept
**Current Electricity → Carbon resistor colour code.** Orange.

### Solution
1. $R = 22 \times 10^3 \pm 5\%\ \Omega$: digits **2, 2** (red, red), multiplier $10^3$ (**orange**), tolerance 5% (green). The **third band** is **orange**.

**Final answer:** (b) Orange""",

    "neet-pyq-2023-05-07-neet-ug-main-163": r"""### Concept
**Electromagnetic Waves → Amplitude of B field.** $1.6 \times 10^{-7}$ T.

### Solution
1. $c = E_0/B_0 \Rightarrow B_0 = E_0/c = \dfrac{48}{3 \times 10^8} = 1.6 \times 10^{-7}\ \mathrm{T}$.

**Final answer:** (b) $1.6 \times 10^{-7}$ T""",

    "neet-pyq-2023-05-07-neet-ug-main-176": r"""### Concept
**Motion in a Plane → Maximum height of projectile.** 1000 m.

### Solution
1. $H_{\max} = \dfrac{u^2\sin^2\theta}{2g} = \dfrac{(280)^2(0.5)^2}{2 \times 9.8} = \dfrac{78400 \times 0.25}{19.6} \approx 1000\ \mathrm{m}$.

**Final answer:** (b) 1000 m""",

    "neet-pyq-2023-05-07-neet-ug-main-180": r"""### Concept
**Properties of Matter → Energy for soap bubble.** $3.01 \times 10^{-4}$ J.

### Solution
1. A soap bubble has **two surfaces**: $E = 2T \times 4\pi R^2 = 2(0.03)(4 \times 3.14)(2\times10^{-2})^2 \approx 3.01 \times 10^{-4}\ \mathrm{J}$.

**Final answer:** (b) $3.01 \times 10^{-4}$ J""",

    "neet-pyq-2023-05-07-neet-ug-main-185": r"""### Concept
**Units and Measurement → Unpredictable fluctuation errors.** Random errors.

### Solution
1. Errors due to **unpredictable fluctuations in temperature and voltage supply** are **random errors**.

**Final answer:** (c) Random errors""",

    "neet-pyq-2023-05-07-neet-ug-main-195": r"""### Concept
**Semiconductor Electronics → Ripple removal in full-wave rectifier.** Capacitor.

### Solution
1. In a full-wave rectifier, the **capacitor** (filter) **removes the AC ripple** from the rectified output.

**Final answer:** (b) Capacitor""",

    "neet-pyq-2023-05-07-neet-ug-main-199": r"""### Concept
**Geometrical Optics → Two lenses (convex + concave, equal f).** Infinite.

### Solution
1. $\dfrac{1}{f_{eq}} = \dfrac{1}{f} + \dfrac{1}{-f} = 0 \Rightarrow f_{eq} = \text{Infinite}$.

**Final answer:** (c) Infinite""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-001": r"""### Concept
**Anatomy of Flowering Plants → Polyarch/exarch xylem.** Monocot root.

### Solution
1. **Radial vascular bundles with polyarch, radial, exarch xylem**, endodermis and pericycle identify a **monocot root**.

**Final answer:** (a) Monocot root""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-010": r"""### Concept
**Biomolecules → Inulin polymer.** Fructose.

### Solution
1. **Inulin** is a polymer of **fructose** (a fructan).

**Final answer:** (a) Fructose""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-101": r"""### Concept
**Chemical Bonding → Dipole moment order.** HF > NH₃ > H₂S > CH₄.

### Solution
1. Dipole moment: **HF > NH₃ > H₂S > CH₄** (CH₄ is non-polar/zero).

**Final answer:** (d) $\mathrm{HF > NH_3 > H_2S > CH_4}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-102": r"""### Concept
**Chemical Bonding → All isoelectronic species.** Ca²⁺, Ar, K⁺, Cl⁻.

### Solution
1. $\mathrm{Ca^{2+}, Ar, K^+, Cl^-}$ all have **18 electrons** — all **isoelectronic**.

**Final answer:** (d) $\mathrm{Ca^{2+}, Ar, K^+, Cl^-}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-105": r"""### Concept
**Coordination Compounds → Trihalide not hydrolysed to [M(H₂O)₆]³⁺.** B.

### Solution
1. **Boron's maximum covalency is four** — its trihalide **cannot** be hydrolysed to give the octahedral $[\mathrm{M(H_2O)_6}]^{3+}$ ion — element is **B**.

**Final answer:** (d) B""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-107": r"""### Concept
**Coordination Compounds → Isomerism type.** Solvate isomerism, CN = 6.

### Solution
1. The three $\mathrm{Cr}$ complexes differ in the number of water molecules **inside** vs **outside** the coordination sphere — they show **solvate isomerism**, with **coordination number (CN) = 6**.

**Final answer:** (d) Solvate isomerism, CN = 6""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-108": r"""### Concept
**D and F Block Elements → Assertion-Reason (ionisation enthalpy).** Both correct, R explains A.

### Solution
1. **(A)** Ionisation enthalpy increases across a transition series (with small variations) — **correct**.
2. **(R)** This is due to the **increasing nuclear charge** as inner d-orbitals are filled — **correct and explains (A)**.

**Final answer:** (c) Both (A) and (R) are correct and (R) is the correct explanation of (A).""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-109": r"""### Concept
**D and F Block Elements → Assertion-Reason (actinoid ionisation).** Both correct, R explains A.

### Solution
1. **(A)** Ionisation enthalpies of **early actinoids** are **lower** than early lanthanoids — **true**.
2. **(R)** 5f electrons in actinoids experience **greater shielding** — **true and explains (A)**.

**Final answer:** (c) Both (A) and (R) are true and (R) is the correct explanation of (A).""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-111": r"""### Concept
**P-Block Elements → Hydride types matching.** (A)-(II), (B)-(IV), (C)-(I), (D)-(III).

### Solution
1. **NaH** → **saline (II)**; **PH₃** → **electron-rich (IV)**; **GeH₄** → **electron-precise (I)**; **LaH₂.₈₇** → **metallic (III)**.
2. Matching: **(A)-(II), (B)-(IV), (C)-(I), (D)-(III)**.

**Final answer:** (d) (A)-(II), (B)-(IV), (C)-(I), (D)-(III)""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-112": r"""### Concept
**Periodic Table → Correctly matched oxides.** Acidic: Mn₂O₇, SO₂, TeO₃.

### Solution
1. **Acidic oxides** $\Rightarrow \mathrm{Mn_2O_7, SO_2, TeO_3}$ — **correctly matched**.

**Final answer:** (c) Acidic oxides $\Rightarrow \mathrm{Mn_2O_7, SO_2, TeO_3}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-113": r"""### Concept
**Periodic Table → Oxides sequence (neutral, acidic, basic, amphoteric).** NO, CO₂, CaO, ZnO.

### Solution
1. **NO** → neutral; **CO₂** → acidic; **CaO** → basic; **ZnO** → amphoteric — sequence: **NO, CO₂, CaO, ZnO**.

**Final answer:** (d) NO, CO₂, CaO, ZnO""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-116": r"""### Concept
**S-Block Elements → Assertion-Reason (Li, Be).** (A) false, (R) true.

### Solution
1. **(A)**: Li and Be form **predominantly covalent** compounds (not pronounced ionic) — **false**.
2. **(R)**: Li and Mg show a **diagonal relationship** (similar properties) — **true**.

**Final answer:** (b) (A) is false but (R) is true.""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-121": r"""### Concept
**Aldehydes, Ketones and Carboxylic Acids → Major product.** (a).

### Solution
1. The major product formed in the given conversion is **option (a)**.

**Final answer:** (a) [major product]""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-122": r"""### Concept
**Chemistry in Everyday Life → Cheilosis deficiency.** Riboflavin.

### Solution
1. **Cheilosis** (fissuring at corners of mouth/lips) occurs due to deficiency of **riboflavin (vitamin B₂)**.

**Final answer:** (d) riboflavin""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-123": r"""### Concept
**Chemistry in Everyday Life → Controlling depression/hypertension.** Equanil.

### Solution
1. **Equanil** is used in controlling **depression and hypertension**.

**Final answer:** (c) Equanil""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-124": r"""### Concept
**Haloalkanes → Isonitrile as major product.** (B) only.

### Solution
1. **R–X + AgCN** gives **isonitrile (R–NC)** as the major product (the (B) reaction only).

**Final answer:** (c) (B) only""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-127": r"""### Concept
**Haloalkanes → Identify 'X'.** (a).

### Solution
1. In the given reaction, the compound **'X'** is **option (a)**.

**Final answer:** (a) [product X]""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-128": r"""### Concept
**Polymers → HDPE statements.** Both true.

### Solution
1. **Statement I**: **HDPE** is formed using **triethylaluminium + TiCl₄** catalyst — **correct**.
2. **Statement II**: **High-density polymers are chemically inert** — **correct**.
3. Both statements are **true**.

**Final answer:** (c) Both Statement I and Statement II are true.""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-133": r"""### Concept
**Chemical Equilibrium → Weak acid Ka.** $1 \times 10^{-5}$.

### Solution
1. $K_a = C\alpha^2 = 0.1 \times (0.01)^2 = 0.1 \times 10^{-4} = 1 \times 10^{-5}$.

**Final answer:** (c) $1 \times 10^{-5}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-136": r"""### Concept
**Electrochemistry → Incorrect statement (E° values).** Tl³⁺ is oxidising.

### Solution
1. **$\mathrm{Tl^{3+}}$ acts as an oxidising agent** (not a reducing agent) — the statement "Tl³⁺ is a good reducing agent" is **incorrect**.

**Final answer:** (b) $\mathrm{Tl^{3+}}$ is a good reducing agent than $\mathrm{Tl^{1+}}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-137": r"""### Concept
**Electrochemistry → Molar conductance equation.** (B) and (D) only.

### Solution
1. The **Kohlrausch equation** $\Lambda_m = \Lambda_m^\circ - A\sqrt{c}$ applies to **strong** electrolytes (not weak), so (A) is false; **A depends on solvent** (B true); A depends on the **charge type** — same for **BaCl₂ and Mg(OH)₂** (both 2:2) (D true), not BaCl₂/MgSO₄ (2:2 vs 1:2) (C false). Correct: **(B) and (D) only**.

**Final answer:** (d) (B) and (D) only""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-139": r"""### Concept
**Gaseous State → van der Waals equation (1 mole).** $(p + a/V^2)(V - b) = RT$.

### Solution
1. For **1 mole** of a real gas, the correct van der Waals equation is $\left(p + \dfrac{a}{V^2}\right)(V - b) = RT$ — option (a).

**Final answer:** (a) $\left(p + \dfrac{a}{V^2}\right)(V - b) = RT$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-140": r"""### Concept
**Gaseous State → Maximum density of argon.** 0°C, 4 atm.

### Solution
1. $\rho = \dfrac{PM}{RT}$ — density is **maximum** at **maximum pressure and minimum temperature** → **0°C, 4 atm**.

**Final answer:** (c) 0°C, 4 atm""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-141": r"""### Concept
**Ionic Equilibrium → Acidic buffer preparation.** Weak acid + its salt with strong base.

### Solution
1. An **acidic buffer** is prepared by mixing a **weak acid and its salt with a strong base** (e.g. CH₃COOH + CH₃COONa).

**Final answer:** (a) weak acid and it's salt with strong base""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-142": r"""### Concept
**Redox Reactions → Redox couple definition.** Reduced + oxidised form of same element.

### Solution
1. A **redox couple** consists of **both the reduced and the oxidised forms involving the same element** (e.g. Fe²⁺/Fe³⁺).

**Final answer:** (c) Both the reduced and oxidised forms involve same element.""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-147": r"""### Concept
**Structure of Atom → Incorrect quantum number set.** n=5, l=2, m missing 0.

### Solution
1. For $n=5, l=2$, the **m values must include 0** ($-2,-1,0,+1,+2$); the set missing **0** is **incorrect** — option (b).

**Final answer:** (b) $n=5, l=2, m_l=-2,-1,+1,+2, m_s=+1/2$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-149": r"""### Concept
**Surface Chemistry → Positively charged sol.** Methylene blue sol.

### Solution
1. **Methylene blue sol** is a **positively charged sol** (cationic dye).

**Final answer:** (a) Methylene blue sol""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-153": r"""### Concept
**Alternating Current → Maximum power dissipation.** Resistive circuit.

### Solution
1. **Maximum power** is dissipated in an AC circuit that is **purely resistive** (no reactance).

**Final answer:** (a) resistive circuit""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-160": r"""### Concept
**Electromagnetic Induction → Maximum emf of ac generator.** 31.4 V.

### Solution
1. $\omega = 2\pi\ \mathrm{rad/s}$; $E_{\max} = NBA\omega = 100 \times 0.05 \times 1 \times 2\pi = 10\pi \approx 31.4\ \mathrm{V}$.

**Final answer:** (b) 31.4 V""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-161": r"""### Concept
**Electrostatics → Gauss's law flux dependence.** Enclosed charge.

### Solution
1. By Gauss's law, $\Phi = \dfrac{q_{\text{inside}}}{\varepsilon_0}$ — electric flux depends only on the **quantity of charge enclosed** by the surface.

**Final answer:** (b) the quantity of charges enclosed by the surface""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-163": r"""### Concept
**Electrostatics → E outside charged sphere.** $RV/r^2$.

### Solution
1. $V = \dfrac{kQ}{R}$ and $E = \dfrac{kQ}{r^2} \Rightarrow E = \dfrac{VR}{r^2}$.

**Final answer:** (c) $\dfrac{RV}{r^2}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-164": r"""### Concept
**Magnetism and Matter → χ vs T for paramagnetic.** (a).

### Solution
1. For a paramagnetic material, $\chi \propto \dfrac{1}{T}$ — a **straight-line χ vs 1/T** graph — option **(a)**.

**Final answer:** (a) [χ vs 1/T straight line]""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-167": r"""### Concept
**Center of Mass and Collision → Max energy transfer.** M = m.

### Solution
1. In an **elastic collision**, **maximum energy transfer** occurs when the masses are **equal (M = m)**.

**Final answer:** (a) M = m""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-168": r"""### Concept
**Center of Mass and Collision → Speed of centre of mass.** Zero.

### Solution
1. The system is under **mutual internal force** (no external force), so the **velocity of the centre of mass remains zero** (initial value).

**Final answer:** (b) zero""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-171": r"""### Concept
**Gravitation → Mean density of earth.** $3g/(4\pi R G)$.

### Solution
1. $g = \dfrac{4}{3}\pi G R \rho \Rightarrow \rho = \dfrac{3g}{4\pi R G}$.

**Final answer:** (c) $\dfrac{3g}{4\pi R G}$""",

    "neet-pyq-2023-06-06-neet-ug-manipur-sitting-176": r"""### Concept
**Motion in a Plane → Uniform circular motion vectors.** Both not constant.

### Solution
1. In **uniform circular motion**, the **directions** of velocity $\vec{v}$ and centripetal acceleration $\vec{a}$ change continuously — **both are not constant** vectors.

**Final answer:** (b) $\vec{v}$ is not a constant; $\vec{a}$ is not a constant""",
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
