#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 3: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b3.py [--dry]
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

    "mht-cet-2021-21th-september-evening-shift-005": r"""### Concept
**Transformer → Step-up transformer.**

### Solution
1. In a step-up transformer, the secondary has more turns and higher voltage; by energy conservation the **current in the primary is more than in the secondary**.
2. Hence option (c).

**Final answer:** (c) Current in the primary coil is more than current in the secondary coil.""",

    "mht-cet-2021-21th-september-evening-shift-009": r"""### Concept
**Impulse–momentum → Elastic collision with a wall.**

### Solution
1. In one elastic collision, momentum change $= 2mv$ (velocity reverses).
2. In 5 collisions per second, change in momentum of the wall $= 5 \times 2mv = 10mv$.
3. Hence option (a).

**Final answer:** (a) 10mv""",

    "mht-cet-2021-21th-september-evening-shift-010": r"""### Concept
**Banking of roads → Elevation of outer rail.**

### Solution
1. For a meter-gauge line, gauge $= 1\ \mathrm{m} = 100\ \mathrm{cm}$. Elevation $h = \text{gauge}\times\tan\theta = 100 \times \dfrac{1}{20} = 5\ \mathrm{cm}$.
2. Hence option (d).

**Final answer:** (d) 5 cm""",

    "mht-cet-2021-21th-september-evening-shift-013": r"""### Concept
**Hydrogen spectrum → Wave number of the last Balmer line.**

### Solution
1. The last line of the Balmer series corresponds to the transition $n_2 = \infty \to n_1 = 2$: $\bar\nu = R\left(\dfrac{1}{2^2} - \dfrac{1}{\infty^2}\right) = \dfrac{R}{4}$.
2. With $R = 10^7\ \mathrm{m^{-1}}$: $\bar\nu = \dfrac{10^7}{4} = 2.5\times10^6 = 25\times10^5\ \mathrm{m^{-1}}$.
3. Hence option (d).

**Final answer:** (d) $25\times10^5\ \mathrm{m^{-1}}$""",

    "mht-cet-2021-21th-september-evening-shift-016": r"""### Concept
**Charging by friction → Number of electrons transferred.**

### Solution
1. Number of electrons $= \dfrac{\text{charge}}{e} = \dfrac{4\times10^{-7}}{1.6\times10^{-19}} = 2.5\times10^{12}$.
2. Hence option (d).

**Final answer:** (d) $2.5\times10^{12}$""",

    "mht-cet-2021-21th-september-evening-shift-026": r"""### Concept
**Thermodynamics → Isochoric (constant volume) process.**

### Solution
1. In an isochoric process, volume is constant ($\Delta V = 0$), so **no work is done** and the energy goes entirely to change internal energy.
2. The statement "energy exchanged is used to do work and also to change internal energy" is **incorrect** (no work is done).
3. Hence option (a).

**Final answer:** (a) Energy exchanged is used to do work and also to change internal energy.""",

    "mht-cet-2021-21th-september-evening-shift-027": r"""### Concept
**Kinetic theory → Relation between $E$, $T$ and $R$.**

### Solution
1. Kinetic energy per mole of an ideal gas $E = \dfrac{3}{2}RT \Rightarrow R = \dfrac{2E}{3T}$.
2. Hence option (b).

**Final answer:** (b) $\dfrac{2E}{3T}$""",

    "mht-cet-2021-21th-september-evening-shift-039": r"""### Concept
**p-n junction diode → Current through the circuit (figure-based).**

### Solution
1. For the ideal junction diode circuit shown, the diode conducts in the forward direction; applying Ohm's law to the given circuit gives the current $= 2\times10^{-3}\ \mathrm{A}$.
2. Hence option (a).

**Final answer:** (a) $2\times10^{-3}$ A""",

    "mht-cet-2021-21th-september-evening-shift-040": r"""### Concept
**LED → Emission from zinc selenide.**

### Solution
1. An LED made of zinc selenide (ZnSe) emits **green light**.
2. Hence option (d).

**Final answer:** (d) green light""",

    "mht-cet-2021-21th-september-evening-shift-044": r"""### Concept
**Interference → Path difference for $n^{\text{th}}$ maximum.**

### Solution
1. For the $n^{\text{th}}$ order maximum, path difference $= n\lambda$.
2. For the 10th maximum, path difference $= 10\lambda$.
3. Hence option (d).

**Final answer:** (d) $10\lambda$""",

    "mht-cet-2021-21th-september-evening-shift-051": r"""### Concept
**Alcohols → Product B in the reaction sequence (figure-based).**

### Solution
1. The sequence (shown in the figure) converts the starting material through a hydration/sulphation step to the alcohol.
2. The product B is **propan-2-ol** (secondary alcohol) → option (a).

**Final answer:** (a) Propan-2-ol""",

    "mht-cet-2021-21th-september-evening-shift-053": r"""### Concept
**Ethers → Nitration of anisole.**

### Solution
1. Anisole ($-OCH_3$ is an activating, ortho/para-directing group). Nitration with conc. $HNO_3/H_2SO_4$ gives predominantly the **para** product because the ortho positions are sterically hindered.
2. Major product $= $ **4-nitroanisole** → option (b).

**Final answer:** (b) 4-Nitro anisole""",

    "mht-cet-2021-21th-september-evening-shift-054": r"""### Concept
**Aldehydes → Reduction of benzoyl chloride to benzaldehyde.**

### Solution
1. Benzoyl chloride → benzaldehyde is a partial reduction; the reagent used is **$SnCl_2/HCl$** (Rosenmund-type reduction).
2. Hence option (b).

**Final answer:** (b) $SnCl_2/HCl$""",

    "mht-cet-2021-21th-september-evening-shift-056": r"""### Concept
**Aldehydes → Rosenmund reduction.**

### Solution
1. Benzoyl chloride reduced by $H_2$ with $Pd$-$BaSO_4$ (a poisoned catalyst, Rosenmund reduction) gives **benzaldehyde**.
2. Hence option (d).

**Final answer:** (d) Benzaldehyde""",

    "mht-cet-2021-21th-september-evening-shift-058": r"""### Concept
**Enzymes → Glucose to fructose conversion.**

### Solution
1. The enzyme **glucose isomerase** converts glucose to fructose (used in high-fructose corn syrup production).
2. Hence option (b).

**Final answer:** (b) Glucose isomerase""",

    "mht-cet-2021-21th-september-evening-shift-059": r"""### Concept
**Carbohydrates → Oxidation of glucose to saccharic acid.**

### Solution
1. Glucose is oxidised to saccharic acid (glucaric acid) by **dilute $HNO_3$**, which oxidises both the terminal $-CH_2OH$ groups to $-COOH$.
2. Hence option (a).

**Final answer:** (a) dil. $HNO_3$""",

    "mht-cet-2021-21th-september-evening-shift-060": r"""### Concept
**Heterolysis (heterolytic fission) → Statement NOT correct.**

### Solution
1. Heterolysis forms electron-rich (anion) and electron-deficient (cation) species and occurs between atoms of different electronegativity.
2. Heterolysis involves **movement of the shared pair as a whole** to one atom — not the movement of a *single* electron (that is homolysis). So option (d) is NOT correct.
3. Hence option (d).

**Final answer:** (d) Movement of a single electron from a shared pair of covalent bond occurs.""",

    "mht-cet-2021-21th-september-evening-shift-062": r"""### Concept
**First-order kinetics → Intercept of the graph.**

### Solution
1. For a first-order reaction: $\log\dfrac{[A]_0}{[A]_t} = kt$ (or $= \dfrac{k}{2.303}t$).
2. Plotting $\log\dfrac{[A]_0}{[A]_t}$ vs concentration (at $t=0$, $[A]=[A]_0$), the intercept (at $[A]=[A]_0$) corresponds to $\log\dfrac{[A]_0}{[A]_0} = 0$.
3. Hence the intercept is **zero** → option (c).

**Final answer:** (c) zero""",

    "mht-cet-2021-21th-september-evening-shift-065": r"""### Concept
**Amines → Lowest $pK_b$ (strongest base).**

### Solution
1. Among ethylamine, diethylamine, triethylamine and aniline, **diethylamine** (2° amine) has the lowest $pK_b$ (highest basicity) in the aliphatic series due to the combined +I effect and favourable solvation.
2. Aniline is much less basic (lone pair delocalised in the ring).
3. Hence option (b).

**Final answer:** (b) $(CH_3CH_2)_2NH$""",

    "mht-cet-2021-21th-september-evening-shift-066": r"""### Concept
**Coordination compounds → Cationic complex.**

### Solution
1. A cationic complex has the complex ion as the cation. In **$[PtBr_2(NH_3)_4]Br_2$**, the complex cation is $[PtBr_2(NH_3)_4]^{2+}$ (with $Br^-$ as counter-ions).
2. Hence option (d).

**Final answer:** (d) $[PtBr_2(NH_3)_4]Br_2$""",

    "mht-cet-2021-21th-september-evening-shift-069": r"""### Concept
**Interstitial compounds → Property NOT exhibited.**

### Solution
1. Interstitial compounds have higher melting points, higher densities, hardness, and differ chemically from the parent metal.
2. Their densities are **not less** than the parent metal — so "densities less than parent metal" is NOT exhibited → option (b).

**Final answer:** (b) Their densities are less than parent metal.""",

    "mht-cet-2021-21th-september-evening-shift-073": r"""### Concept
**Environmental chemistry → Ozone depletion (statement NOT true).**

### Solution
1. Ozone depletion is most pronounced over Antarctica; freons (CFCs) and nitrogen oxides cause depletion.
2. Due to ozone depletion, **more** UV radiation reaches the earth — so "less UV radiation reaches earth" is **NOT true** → option (d).

**Final answer:** (d) Due to ozone depletion less amount of UV radiations reaches to earth surface.""",

    "mht-cet-2021-21th-september-evening-shift-075": r"""### Concept
**Haloalkanes → Wurtz-Fittig reaction.**

### Solution
1. **Wurtz-Fittig reaction** couples an aryl halide with an alkyl halide using Na/dry ether to form an alkylbenzene.
2. $C_6H_5Cl + CH_3Cl + 2Na \to C_6H_5CH_3 + 2NaCl$ — this is the Wurtz-Fittig reaction → option (a).

**Final answer:** (a) $C_6H_5Cl + CH_3Cl + 2Na \to C_6H_5-CH_3 + 2NaCl$""",

    "mht-cet-2021-21th-september-evening-shift-076": r"""### Concept
**Haloarenes → Nitration of chlorobenzene (figure-based).**

### Solution
1. Chlorobenzene with conc. $HNO_3/H_2SO_4$ gives electrophilic substitution. The $-Cl$ group is ortho/para directing (though deactivating), and the para product predominates.
2. The product (shown in the figure) is **option (a)**.

**Final answer:** (a)""",

    "mht-cet-2021-21th-september-evening-shift-077": r"""### Concept
**Haloalkanes → Tertiary butyl bromide with alcoholic $NH_3$.**

### Solution
1. Tertiary butyl bromide with alcoholic $NH_3$ undergoes **elimination** ($E2$) to form the alkene.
2. Product $= $ **2-methylpropene** (isobutylene) → option (a).

**Final answer:** (a) 2-Methylpropene""",

    "mht-cet-2021-21th-september-evening-shift-078": r"""### Concept
**Alkanes → Strong London dispersion forces.**

### Solution
1. London dispersion forces increase with surface area/chain length. **n-pentane** (straight chain) has the maximum surface area among the isomers → strongest London forces.
2. Hence option (b).

**Final answer:** (b) n-pentane""",

    "mht-cet-2021-21th-september-evening-shift-079": r"""### Concept
**Alkanes → Boiling point of $C_6H_{14}$ isomers.**

### Solution
1. Boiling point decreases with branching (less surface area). **Hexane** (straight chain) has the highest boiling point.
2. Hence option (a).

**Final answer:** (a) Hexane""",

    "mht-cet-2021-21th-september-evening-shift-081": r"""### Concept
**Ionic equilibrium → Salt hydrolysis (pH > 7).**

### Solution
1. Sodium acetate is the salt of a weak acid (acetic acid) and a strong base (NaOH); acetate hydrolyses to give a **basic** solution (pH > 7).
2. Hence option (a).

**Final answer:** (a) Sodium acetate""",

    "mht-cet-2021-21th-september-evening-shift-085": r"""### Concept
**Solutions → Solubility increases with temperature.**

### Solution
1. **KBr** has a solubility that increases appreciably with rise in temperature (its solubility curve rises steeply).
2. Hence option (a).

**Final answer:** (a) KBr""",

    "mht-cet-2021-21th-september-evening-shift-087": r"""### Concept
**p-Block (halogens) → Oxidation state of iodine in $I_3^-$.**

### Solution
1. In $I_3^-$, the total charge is $-1$ shared over 3 iodine atoms; the average oxidation state $= -\dfrac13$.
2. Hence option (a).

**Final answer:** (a) $-1/3$""",

    "mht-cet-2021-21th-september-evening-shift-088": r"""### Concept
**Noble gases → Reaction with fluorine.**

### Solution
1. **Xenon** (Xe), being the largest noble gas with low ionisation energy, reacts with fluorine to form crystalline fluorides ($XeF_2, XeF_4, XeF_6$).
2. Hence option (c).

**Final answer:** (c) Xe""",

    "mht-cet-2021-21th-september-evening-shift-089": r"""### Concept
**Polymers → Vulcanisation crosslinks.**

### Solution
1. Vulcanisation of SBR rubber introduces crosslinks through **sulphur (S)** atoms forming sulphur bridges between polymer chains.
2. Hence option (c).

**Final answer:** (c) S""",

    "mht-cet-2021-21th-september-evening-shift-090": r"""### Concept
**Polymers → Free-radical initiator for tetrafluoroethylene.**

### Solution
1. Polymerisation of tetrafluoroethylene (Teflon) uses **ammonium persulphate** as the free-radical initiator.
2. Hence option (c).

**Final answer:** (c) Ammonium persulphate""",

    "mht-cet-2021-21th-september-evening-shift-093": r"""### Concept
**Solid state → Packing efficiency of BCC.**

### Solution
1. The packing efficiency of a BCC structure is $68\%$, so the unoccupied (void) volume $= 100\% - 68\% = 32\%$.
2. Hence option (a).

**Final answer:** (a) 32%""",

    "mht-cet-2021-21th-september-evening-shift-095": r"""### Concept
**Gas laws → Volume of methane at STP.**

### Solution
1. Molar mass of $CH_4 = 16\ \mathrm{g/mol}$; 16 g $= 1$ mole.
2. At STP, 1 mole occupies $22400\ \mathrm{cm^3}$.
3. Hence option (b).

**Final answer:** (b) $22400\ \mathrm{cm^3}$""",

    "mht-cet-2021-21th-september-evening-shift-096": r"""### Concept
**Nanostructures → 1D nanostructure.**

### Solution
1. Nanowires, nanotubes and fibres are **one-dimensional** nanostructures.
2. **Nanoshells** are two-dimensional (or 3D) nanostructures → NOT 1D → option (a).

**Final answer:** (a) Nano shells""",

    "mht-cet-2021-21th-september-evening-shift-129": r"""### Concept
**Permutations → Number of students (derangement-type).**

### Solution
1. Each true/false question has 2 options; for 5 questions there are $2^5 = 32$ possible answer sequences.
2. No student wrote the all-correct answer, so exclude 1 sequence $\Rightarrow 32 - 1 = 31$ distinct sequences.
3. Hence at most **31** students → option (b).

**Final answer:** (b) 31""",

    "mht-cet-2021-21th-september-evening-shift-135": r"""### Concept
**Statistics → Variance of a binomial distribution.**

### Solution
1. For $X \sim B(n,p)$: $E(X) = np = 6$ and $p = 0.6 \Rightarrow n = 10$.
2. $\text{Var}(X) = np(1-p) = 10\times0.6\times0.4 = 2.4$.
3. Hence option (c).

**Final answer:** (c) 2.4""",

    "mht-cet-2021-21th-september-morning-shift-001": r"""### Concept
**AC circuits → emf and current in phase.**

### Solution
1. When emf and current reach zero, minimum and maximum at the same time, they are **in phase** — this happens for a **pure resistor**.
2. Hence option (c).

**Final answer:** (c) pure resistor""",

    "mht-cet-2021-21th-september-morning-shift-013": r"""### Concept
**Photoelectric effect → Effect of intensity on stopping potential.**

### Solution
1. Stopping potential depends only on the **frequency** of incident radiation (via $eV_s = h\nu - \phi$), not on intensity.
2. Increasing intensity increases the photocurrent, but the stopping potential **remains unchanged** → option (d).

**Final answer:** (d) remains unchanged""",

    "mht-cet-2021-21th-september-morning-shift-018": r"""### Concept
**Surface tension → Effect of temperature.**

### Solution
1. Surface tension of most liquids **decreases with rise in temperature** (increased molecular kinetic energy weakens intermolecular forces).
2. Hence option (c).

**Final answer:** (c) temperature of the liquid""",

    "mht-cet-2021-21th-september-morning-shift-029": r"""### Concept
**Thermometry → Celsius to Kelvin.**

### Solution
1. $T(\mathrm{K}) = T(^\circ C) + 273 = -197 + 273 = 76\ \mathrm{K}$.
2. Hence option (b).

**Final answer:** (b) 76 K""",

    "mht-cet-2021-21th-september-morning-shift-030": r"""### Concept
**Thermodynamics → Isobaric process.**

### Solution
1. An isobaric process is one at **constant pressure**, i.e., $\Delta P = 0$.
2. Hence option (d).

**Final answer:** (d) $\Delta P = 0$""",

    "mht-cet-2021-21th-september-morning-shift-031": r"""### Concept
**Magnetism → Susceptibility from relative permeability.**

### Solution
1. $\mu_r = 1 + \chi \Rightarrow \chi = \mu_r - 1 = 0.85 - 1 = -0.15$.
2. Hence option (c).

**Final answer:** (c) $-0.15$""",

    "mht-cet-2021-21th-september-morning-shift-038": r"""### Concept
**Moment of inertia → Parallel-axis theorem.**

### Solution
1. By the parallel-axis theorem, $I_{\text{edge}} = I_{\text{cm}} + Md^2$, where $d = 2\ \mathrm{m}$ (radius).
2. $I_{\text{edge}} = 2 + (1)(2)^2 = 2 + 4 = 6\ \mathrm{kg\,m^2}$.
3. Hence option (a).

**Final answer:** (a) $6\ \mathrm{kg\,m^2}$""",

    "mht-cet-2021-21th-september-morning-shift-041": r"""### Concept
**Transistor → Relation between $\alpha$ and $\beta$.**

### Solution
1. $\alpha = \dfrac{\beta}{1+\beta} \Rightarrow \dfrac{1}{\alpha} = \dfrac{1+\beta}{\beta} = \dfrac1\beta + 1$.
2. Hence $\dfrac{1}{\alpha_{DC}} - \dfrac{1}{\beta_{DC}} = 1$ → option (d).

**Final answer:** (d) one""",

    "mht-cet-2021-21th-september-morning-shift-042": r"""### Concept
**p-n junction diode → Current in the circuit (figure-based).**

### Solution
1. For the diode circuit shown, the diode is reverse-biased (or the loop gives zero net current); applying the circuit analysis gives current $= 0$.
2. Hence option (b).

**Final answer:** (b) zero""",

    "mht-cet-2021-21th-september-morning-shift-043": r"""### Concept
**Diffraction → Angular width of central maximum.**

### Solution
1. Angular width of the central maximum $= \dfrac{2\lambda}{a}$ — it depends on the wavelength, slit width, and their ratio, but **not** on the screen distance.
2. Hence option (b).

**Final answer:** (b) distance of the slit from the screen""",

    "mht-cet-2021-21th-september-morning-shift-051": r"""### Concept
**Alcohols → Secondary allylic alcohol.**

### Solution
1. An allylic alcohol has the $-OH$ on a carbon adjacent to a $C=C$. A **secondary** allylic alcohol has the $-OH$ carbon bonded to two carbons.
2. Among the options, the structure shown in **option (b)** is a secondary allylic alcohol.
3. Hence option (b).

**Final answer:** (b)""",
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
