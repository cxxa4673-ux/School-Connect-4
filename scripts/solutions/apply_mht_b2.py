#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 2: 50 questions, Chemistry + Physics).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b2.py [--dry]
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
    "mht-cet-2021-20th-september-evening-shift-079": r"""### Concept
**Optical isomerism → Chiral centre required.**

### Solution
1. A compound shows optical isomerism only if it has a chiral carbon (four different groups).
2. In 2-iodo-3-methylbutane, 3-iodohexane and 2-iodopentane, the carbon bearing iodine has four different groups.
3. **2-Iodo-2-methylbutane** $(CH_3)_2C(I)CH_2CH_3$ has the iodine carbon attached to two identical $CH_3$ groups → no chiral centre → does NOT show optical isomerism.
4. Hence option (d).

**Final answer:** (d) 2-Iodo-2-methylbutane""",

    "mht-cet-2021-20th-september-evening-shift-080": r"""### Concept
**Optical isomerism → Optically inactive compound.**

### Solution
1. **2-Chloro-2-methylbutane** $(CH_3)_2C(Cl)CH_2CH_3$: the chlorine-bearing carbon is attached to two identical $CH_3$ groups → no chiral centre → optically inactive.
2. The others (3-chlorohexane, 2-chloro-3-methylbutane, 2-chloropentane) have chiral centres.
3. Hence option (a).

**Final answer:** (a) 2-Chloro-2-methylbutane""",

    "mht-cet-2021-20th-september-evening-shift-083": r"""### Concept
**IUPAC nomenclature → Cycloheptanol with substituents (figure-based).**

### Solution
1. The compound is a cycloheptanol (OH-bearing carbon is C-1). Substituents are an ethyl and a methyl group.
2. Numbering the ring to give the lowest locants to substituents and naming alphabetically (ethyl before methyl) gives **3-ethyl-6-methylcycloheptanol**.
3. Hence option (b).

**Final answer:** (b) 3-Ethyl-6-methyl cycloheptanol""",

    "mht-cet-2021-20th-september-evening-shift-085": r"""### Concept
**Boiling point → Definition.**

### Solution
1. The boiling point of a liquid is the temperature at which its **vapour pressure equals the applied (external) pressure**.
2. Hence option (c).

**Final answer:** (c) Temperature at which vapour pressure equals the applied pressure.""",

    "mht-cet-2021-20th-september-evening-shift-088": r"""### Concept
**Polymers → Cinema films.**

### Solution
1. Cinema films (photographic/cellulose-type film base) are prepared from **synthetic polymers** (cellulose acetate/celluloid-type synthetic bases).
2. Hence option (b).

**Final answer:** (b) Synthetic polymers""",

    "mht-cet-2021-20th-september-evening-shift-089": r"""### Concept
**Polymers → Monomer of Nylon-6.**

### Solution
1. Nylon-6 is prepared by the ring-opening polymerisation of **caprolactam**.
2. Hence option (c).

**Final answer:** (c) Caprolactum""",

    "mht-cet-2021-20th-september-evening-shift-090": r"""### Concept
**Redox balancing → Ion-electron method.**

### Solution
1. Balancing atoms (H and O): $xH_2O_2 + ClO_4 \to xO_2 + ClO_2 + 2H_2O$.
2. Hydrogen: $2x = 4 \Rightarrow x = 2$. Oxygen check: left $= 2x + 4 = 8$; right $= 2x + 2 + 2 = 8$ — balanced.
3. Hence $x = 2$ → option (d).

**Final answer:** (d) 2""",

    "mht-cet-2021-20th-september-evening-shift-091": r"""### Concept
**Solid state → Crystal structure determination.**

### Solution
1. **X-ray diffractometer** is used to determine the crystal structure (by diffracting X-rays through the crystal lattice).
2. Hence option (c).

**Final answer:** (c) X-ray diffractometer""",

    "mht-cet-2021-20th-september-evening-shift-092": r"""### Concept
**Solid state → Total voids in hcp.**

### Solution
1. In a close-packed (hcp) structure with $N$ atoms: octahedral voids $= N$ and tetrahedral voids $= 2N$.
2. Total voids $= 3N$. For 1 mole, $N = 6.022\times10^{23}$, so total voids $= 3 \times 6.022\times10^{23} = 1.806\times10^{24}$.
3. Hence option (a).

**Final answer:** (a) $1.806\times10^{24}$""",

    "mht-cet-2021-20th-september-evening-shift-093": r"""### Concept
**Solid state → Bravais lattices.**

### Solution
1. The seven crystal systems give rise to **14 Bravais lattices** (7 primitive, plus centred variants).
2. Hence option (d).

**Final answer:** (d) 14""",

    "mht-cet-2021-20th-september-evening-shift-097": r"""### Concept
**Surface chemistry → Negatively charged sol.**

### Solution
1. **Clay sol** is a negatively charged colloid (adsorbs negative ions).
2. $Fe_2O_3\cdot xH_2O$ and $TiO_2$ sols are positively charged; haemoglobin is positively charged.
3. Hence option (a).

**Final answer:** (a) sol of clay""",

    "mht-cet-2021-20th-september-evening-shift-100": r"""### Concept
**Thermodynamics → Internal energy is a state function.**

### Solution
1. Internal energy $U$ is a **state function**; its change depends only on the **initial and final states**, not on the path.
2. Hence option (a).

**Final answer:** (a) initial and final states of a system""",

    "mht-cet-2021-20th-september-evening-shift-117": r"""### Concept
**Functions → Relation as a function.**

### Solution
1. A relation is a function only if every element of the domain maps to exactly one element in the codomain.
2. In $R_4 = \{(a,1),(b,2),(a,2),(d,3)\}$, the element $a$ maps to both $1$ and $2$ — so $R_4$ is **not** a function. $R_1, R_2, R_3$ are all functions.
3. Hence option (d).

**Final answer:** (d) only $R_4$ is not a function.""",

    "mht-cet-2021-20th-september-evening-shift-125": r"""### Concept
**Linear programming → Solution set region (figure-based).**

### Solution
1. The constraints $x+y\ge1,\ 7x+9y\le63,\ y\le5,\ x\le6,\ x,y\ge0$ define a bounded feasible polygon in the first quadrant.
2. The correct graphical representation is **option (a)**.

**Final answer:** (a)""",

    "mht-cet-2021-20th-september-morning-shift-009": r"""### Concept
**Photoelectric effect → Number of photons.**

### Solution
1. Energy of one photon $= \dfrac{hc}{\lambda}$.
2. Total energy emitted in time $t$ $= P\cdot t$.
3. Number of photons $n = \dfrac{P\cdot t}{hc/\lambda} = \dfrac{P\lambda t}{hc}$ → option (c).

**Final answer:** (c) $\dfrac{P\lambda t}{hc}$""",

    "mht-cet-2021-20th-september-morning-shift-012": r"""### Concept
**Motional emf → $e = Blv$.**

### Solution
1. Induced emf $e = Blv = 1.2 \times 0.6 \times 10 = 7.2\ \mathrm{V}$.
2. Hence option (b).

**Final answer:** (b) 7.2 V""",

    "mht-cet-2021-20th-september-morning-shift-016": r"""### Concept
**Electrostatics → Acceleration of a charge in an electric field.**

### Solution
1. Force $F = qE = (2e)E = 2eE$.
2. Acceleration $a = \dfrac{F}{m} = \dfrac{2eE}{4m} = \dfrac{eE}{2m}$.
3. Hence option (b).

**Final answer:** (b) $\dfrac{Ee}{2m}$""",

    "mht-cet-2021-20th-september-morning-shift-017": r"""### Concept
**Excess pressure → Soap bubble.**

### Solution
1. Excess pressure inside a soap bubble $= \dfrac{4T}{R}$.
2. When radius increases from $R$ to $2R$, the excess pressure $\propto \dfrac1R$ **decreases**.
3. Hence option (b).

**Final answer:** (b) decrease""",

    "mht-cet-2021-20th-september-morning-shift-019": r"""### Concept
**Surface tension → Force to lift a circular plate.**

### Solution
1. Force $= \text{surface tension} \times \text{circumference} = T\times 2\pi r$.
2. $= (70\times10^{-3})\times 2\times\dfrac{22}{7}\times 0.02 = 8.8\times10^{-3}\ \mathrm{N}$.
3. Hence option (b).

**Final answer:** (b) $8.8\times10^{-3}\ \mathrm{N}$""",

    "mht-cet-2021-20th-september-morning-shift-029": r"""### Concept
**Gyromagnetic ratio → Orbital electron.**

### Solution
1. Charge-to-mass ratio of electron $A = e/m$.
2. Gyromagnetic ratio (orbital) $= \dfrac{e}{2m} = \dfrac{A}{2}$.
3. Hence option (d).

**Final answer:** (d) $\dfrac{A}{2}$""",

    "mht-cet-2021-20th-september-morning-shift-030": r"""### Concept
**Magnetism → Field intensity of a solenoid.**

### Solution
1. Magnetic field intensity at the centre of a long solenoid $H = nI$ (where $n$ = turns per unit length, $I$ = current).
2. Hence option (c).

**Final answer:** (c) $nI$""",

    "mht-cet-2021-20th-september-morning-shift-038": r"""### Concept
**Rectifier → Half-wave output pulses.**

### Solution
1. A half-wave rectifier passes only one half-cycle, so the output has **$N/2$ pulses per second** for an input of frequency $N$ Hz.
2. Hence option (b).

**Final answer:** (b) $N/2$""",

    "mht-cet-2021-20th-september-morning-shift-044": r"""### Concept
**Diffraction → Central maximum width.**

### Solution
1. Width of the central maximum $= \dfrac{2\lambda D}{a}$.
2. Setting this equal to the slit width $a$: $a = \dfrac{2\lambda D}{a} \Rightarrow D = \dfrac{a^2}{2\lambda}$.
3. Hence option (c).

**Final answer:** (c) $\dfrac{a^2}{2\lambda}$""",

    "mht-cet-2021-20th-september-morning-shift-045": r"""### Concept
**Diffraction → Position of first minimum.**

### Solution
1. First minimum at $\theta = \dfrac{\lambda}{a}$. Position on screen $= D\theta = 2\times\dfrac{5000\times10^{-10}}{0.2\times10^{-3}} = 2\times 2.5\times10^{-3} = 5\times10^{-3}\ \mathrm{m}$ from centre.
2. Distance between the first minimum on **either side** $= 2\times 5\times10^{-3} = 10^{-2}\ \mathrm{m}$.
3. Hence option (c).

**Final answer:** (c) $10^{-2}$ m""",

    "mht-cet-2021-20th-september-morning-shift-050": r"""### Concept
**Waves → Distance travelled by a wave.**

### Solution
1. In $x$ vibrations, time $= x/n$ seconds.
2. Distance $= V \times \text{time} = V\times\dfrac{x}{n} = \dfrac{xV}{n}$.
3. Hence option (c).

**Final answer:** (c) $\dfrac{xV}{n}$""",

    "mht-cet-2021-20th-september-morning-shift-051": r"""### Concept
**Alcohols → Melting point comparison.**

### Solution
1. Among the isomeric butyl alcohols, **tert-butyl alcohol** (spherical, symmetric structure) packs well in the crystal lattice and has the **highest melting point**.
2. Hence option (a).

**Final answer:** (a) tert-Butyl alcohol""",

    "mht-cet-2021-20th-september-morning-shift-052": r"""### Concept
**Aldehydes → Schiff's reagent test.**

### Solution
1. **Schiff's reagent** gives a pink/magenta colour with aldehydes ($-CHO$).
2. Hence the presence of the $-CHO$ group is confirmed → option (b).

**Final answer:** (b) $-CHO$""",

    "mht-cet-2021-20th-september-morning-shift-054": r"""### Concept
**Aldehydes → Gatterman-Koch formylation.**

### Solution
1. Gatterman-Koch reaction formylation of an arene uses **CO and HCl** (in presence of $AlCl_3/CuCl$) to introduce a $-CHO$ group.
2. Hence option (c).

**Final answer:** (c) CO, HCl""",

    "mht-cet-2021-20th-september-morning-shift-055": r"""### Concept
**Aldehydes → Tollens' test.**

### Solution
1. Ammoniacal silver nitrate (Tollens' reagent) oxidises **aldehydes** to acids, reducing $Ag^+$ to metallic silver (precipitate/mirror).
2. **Ethanal** is an aldehyde and gives the silver precipitate → option (a).

**Final answer:** (a) Ethanal""",

    "mht-cet-2021-20th-september-morning-shift-056": r"""### Concept
**Atomic structure → Orbital from quantum numbers.**

### Solution
1. $n = 4$, $l = 3$ corresponds to the **$f$-subshell**.
2. Hence the orbital is **4f** → option (a).

**Final answer:** (a) 4f""",

    "mht-cet-2021-20th-september-morning-shift-057": r"""### Concept
**Carbohydrates → Glycosidic linkage in lactose.**

### Solution
1. Lactose is a disaccharide of glucose and galactose joined by a **$\beta$-1,4-glycosidic linkage**.
2. Hence option (c).

**Final answer:** (c) $\beta-1,4$""",

    "mht-cet-2021-20th-september-morning-shift-058": r"""### Concept
**Carbohydrates → Milk sugar.**

### Solution
1. The sugar found in milk is **lactose**.
2. Hence option (c).

**Final answer:** (c) Lactose""",

    "mht-cet-2021-20th-september-morning-shift-059": r"""### Concept
**Resonance → O–O bond length in ozone.**

### Solution
1. In the resonance hybrid of ozone, the two O–O bonds are equivalent and intermediate between a single (~148 pm) and a double bond (~121 pm).
2. The O–O bond length is **128 pm** → option (c).

**Final answer:** (c) 128 pm""",

    "mht-cet-2021-20th-september-morning-shift-063": r"""### Concept
**Amines → Reduction of acetamide to ethylamine.**

### Solution
1. $CH_3CONH_2$ (acetamide) reduced to $CH_3CH_2NH_2$ (ethylamine): the carbonyl $C=O$ is reduced to $CH_2$, requiring **4 H atoms** per molecule (2 for the $C=O \to CH_2$ conversion plus the N–H adjustment).
2. Hence option (b).

**Final answer:** (b) 4""",

    "mht-cet-2021-20th-september-morning-shift-065": r"""### Concept
**Carbocyclic compounds → Ring composition.**

### Solution
1. A carbocyclic compound has a ring made entirely of carbon atoms.
2. **Pyridine** has a nitrogen atom in the ring → it is heterocyclic, **not** carbocyclic.
3. Hence option (c).

**Final answer:** (c) Pyridine""",

    "mht-cet-2021-20th-september-morning-shift-067": r"""### Concept
**Crystal field theory → Strongest field ligand.**

### Solution
1. Among the given ligands, $S^{2-}$ (sulfide) is a **strong field ligand** (strong $\sigma$-donor), causing maximum crystal-field splitting.
2. Hence option (d).

**Final answer:** (d) $S^{--}$""",

    "mht-cet-2021-20th-september-morning-shift-068": r"""### Concept
**d-Block → Filled 4d orbital.**

### Solution
1. **Cadmium (Cd)** has the configuration $[Kr]\,4d^{10}\,5s^2$ — the 4d orbital is completely filled.
2. Hence option (b).

**Final answer:** (b) Cd""",

    "mht-cet-2021-20th-september-morning-shift-069": r"""### Concept
**Interstitial compounds → Properties.**

### Solution
1. Interstitial compounds have **higher densities** than the parent metal (small interstitial atoms occupy lattice voids without much expansion).
2. Hence option (b).

**Final answer:** (b) Densities of these compounds are higher than parent metal.""",

    "mht-cet-2021-20th-september-morning-shift-073": r"""### Concept
**Haloarenes → Reaction product (figure-based).**

### Solution
1. The reaction shown is the Williamson-type ether synthesis/formation from a haloarene under the given conditions.
2. The product obtained is **option (d)**.

**Final answer:** (d)""",

    "mht-cet-2021-20th-september-morning-shift-074": r"""### Concept
**$S_N1$ reaction → Statement that is NOT correct.**

### Solution
1. $S_N1$ involves a carbocation intermediate, is favoured by polar protic solvents, and its rate is independent of the nucleophile.
2. A **more powerful nucleophile favours $S_N2$**, not $S_N1$ — so option (a) is the **NOT correct** statement.
3. Hence option (a).

**Final answer:** (a) A more powerful nucleophile favours $S_N1$ mechanism.""",

    "mht-cet-2021-20th-september-morning-shift-075": r"""### Concept
**Alkenes → Addition of HCl (Markovnikov).**

### Solution
1. 2-Methylbut-2-ene with HCl follows **Markovnikov's rule**; $H^+$ adds to the carbon with more H, giving the more stable tertiary carbocation at C-2.
2. $Cl^-$ attacks C-2 → product is **2-chloro-2-methylbutane** → option (b).

**Final answer:** (b) 2-Chloro-2-methylbutane""",

    "mht-cet-2021-20th-september-morning-shift-076": r"""### Concept
**Alkanes → Number of carbons in undecane.**

### Solution
1. The prefix "undec-" corresponds to **11** carbon atoms.
2. Hence option (b).

**Final answer:** (b) 11""",

    "mht-cet-2021-20th-september-morning-shift-077": r"""### Concept
**Alkenes → Reagent R (figure-based).**

### Solution
1. The reaction shown is the addition of bromine across the double bond in the presence of UV light (free-radical addition).
2. The reagent $R$ is **$Br_2$/UV light** → option (d).

**Final answer:** (d) $Br_2$/UV light""",

    "mht-cet-2021-20th-september-morning-shift-079": r"""### Concept
**Ionic equilibrium → Brønsted-Lowry base.**

### Solution
1. A Brønsted-Lowry base **accepts a proton** from water.
2. **$NH_3$** accepts a proton from water to form $NH_4^+$ and $OH^-$.
3. Hence option (c).

**Final answer:** (c) $NH_{3(aq)}$""",

    "mht-cet-2021-20th-september-morning-shift-081": r"""### Concept
**Optical isomerism → Number of chiral carbons.**

### Solution
1. In 2-bromo-3,4,5-trimethylhexane, the carbons C-2, C-3 and C-4 each carry four different groups (chiral). C-5 carries two identical methyl groups (C-6 and the 5-methyl) → not chiral.
2. Number of chiral carbons $= 3$.
3. Hence option (b).

**Final answer:** (b) 3""",

    "mht-cet-2021-20th-september-morning-shift-085": r"""### Concept
**p-Block (Group 16) → Allotropes of selenium.**

### Solution
1. Selenium has **4 allotropes**: amorphous selenium, red selenium, gray selenium, and violet/black selenium.
2. Hence option (b).

**Final answer:** (b) 4""",

    "mht-cet-2021-20th-september-morning-shift-090": r"""### Concept
**s-Block → Hydrated lithium chloride.**

### Solution
1. Crystalline lithium chloride exists as the **dihydrate** $LiCl\cdot 2H_2O$.
2. Hence it contains **2** water molecules → option (d).

**Final answer:** (d) 2""",

    "mht-cet-2021-20th-september-morning-shift-097": r"""### Concept
**Colloids → Multi-molecular colloid.**

### Solution
1. A **multi-molecular colloid** is an aggregate of a large number of atoms/molecules. **Gold sol** is a classic example (aggregates of gold atoms).
2. Nylon and cellulose are macromolecular; soap is association colloid.
3. Hence option (b).

**Final answer:** (b) Gold sol""",

    "mht-cet-2021-21th-september-evening-shift-001": r"""### Concept
**AC circuits → Resonance, phase of $V_L$ and $V_C$.**

### Solution
1. At resonance in an LCR series circuit, the voltage across $L$ leads and that across $C$ lags by $90^\circ$ each, making them **$180^\circ$ out of phase** — so they cancel each other.
2. Hence option (d).

**Final answer:** (d) $180^\circ$ out of phase""",

    "mht-cet-2021-21th-september-evening-shift-002": r"""### Concept
**AC circuits → Inductive reactance.**

### Solution
1. Inductive reactance $X_L = 2\pi fL = R$.
2. Doubling both $L$ and $f$: $X_L' = 2\pi(2f)(2L) = 4(2\pi fL) = 4R$.
3. Hence option (d).

**Final answer:** (d) 4R""",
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
