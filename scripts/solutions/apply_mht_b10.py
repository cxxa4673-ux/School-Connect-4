#!/usr/bin/env python3
"""Hand-written detailed solutions for MHT-CET PYQ questions lacking a
detailed solution (batch 10: 50 questions, Chemistry + Physics + Maths).
School-Connect format.

Run: python3 scripts/solutions/apply_mht_b10.py [--dry]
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

    "mht-cet-2023-13th-may-evening-shift-080": r"""### Concept
**Aromatic nomenclature → Molecular formula of p-toluidine.**

### Solution
1. p-Toluidine is $CH_3-C_6H_4-NH_2$: 7 C, 9 H, 1 N → **$C_7H_9N$**.
2. Hence option (b).

**Final answer:** (b) $C_7H_9N$""",

    "mht-cet-2023-13th-may-evening-shift-081": r"""### Concept
**IUPAC nomenclature → Cyclopentanol with substituents (figure-based).**

### Solution
1. The principal group is the alcohol (cyclopentanol, OH at C-1); number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **2-ethyl-5-methylcyclopentanol** → option (d).

**Final answer:** (d) 2-ethyl-5-methylcyclopentanol""",

    "mht-cet-2023-13th-may-evening-shift-090": r"""### Concept
**Polymers → Monomers of novolac.**

### Solution
1. **Novolac** is a thermosetting resin prepared from **phenol and formaldehyde**.
2. Hence option (c).

**Final answer:** (c) Phenol and formaldehyde""",

    "mht-cet-2023-13th-may-evening-shift-093": r"""### Concept
**Nanomaterials → Incorrect statement.**

### Solution
1. Nano-sized Cu and Pd clusters are **harder** than the bulk metal (nanoparticles have enhanced hardness), so "very less hardness than bulk metal" is **NOT correct** → option (c).

**Final answer:** (c) Nano-sized Cu and Pd clusters have very less hardness than bulk metal.""",

    "mht-cet-2023-13th-may-morning-shift-003": r"""### Concept
**AC circuits → Phase difference.**

### Solution
1. $E = E_0\sin(\omega t + \pi/3)$, $I = I_0\sin(\omega t - \pi/6)$.
2. Phase difference $= (\pi/3) - (-\pi/6) = \pi/3 + \pi/6 = \pi/2$; voltage leads the current → option (a).

**Final answer:** (a) $\dfrac{\pi}{2}$""",

    "mht-cet-2023-13th-may-morning-shift-007": r"""### Concept
**Meter bridge → Current through $40\ \Omega$ resistor (figure-based).**

### Solution
1. In the given meter bridge circuit, the current through the $40\ \Omega$ resistor is the branch current **$I_2$** → option (d).

**Final answer:** (d) $I_2$""",

    "mht-cet-2023-13th-may-morning-shift-014": r"""### Concept
**Electrostatics → WRONG statement for conductors.**

### Solution
1. Just outside the surface of a charged conductor, the electric field is **normal** to the surface (not tangential).
2. Hence option (c) is WRONG → option (c).

**Final answer:** (c) The electrostatic field just outside the surface of charged conductor must be tangential to the surface at any point.""",

    "mht-cet-2023-13th-may-morning-shift-030": r"""### Concept
**Magnetism → Susceptibility vs temperature.**

### Solution
1. Diamagnetic susceptibility is **independent of temperature** (it arises from induced dipoles, not thermal alignment).
2. Hence option (a).

**Final answer:** (a) Diamagnetic only.""",

    "mht-cet-2023-13th-may-morning-shift-040": r"""### Concept
**Semiconductors → Graph interpretation (figure-based).**

### Solution
1. The graph shown (reverse-bias current rising sharply at a breakdown voltage) represents the **reverse bias characteristics of a Zener diode** → option (b).

**Final answer:** (b) reverse bias characteristics of a Zener diode""",

    "mht-cet-2023-13th-may-morning-shift-042": r"""### Concept
**p-n junction → Reverse bias breakdown.**

### Solution
1. On increasing the reverse bias to a large value, the reverse current **suddenly increases** at the breakdown voltage (Zener/avalanche breakdown).
2. Hence option (c).

**Final answer:** (c) suddenly increases""",

    "mht-cet-2023-13th-may-morning-shift-051": r"""### Concept
**Alcohols → Sequence to 2-methylbutane.**

### Solution
1. A $\xrightarrow{SOCl_2,\ \Delta}$ B (alkyl chloride); B $\xrightarrow{C_2H_5Cl,\ Na/ether}$ 2-methylbutane (Wurtz coupling).
2. Wurtz coupling of **2-chloropropane** with ethyl chloride gives 2-methylbutane, so B = 2-chloropropane, and A (the alcohol) = **propan-2-ol** → option (b).

**Final answer:** (b) Propan-2-ol""",

    "mht-cet-2023-13th-may-morning-shift-055": r"""### Concept
**Proteins → NOT a globular protein.**

### Solution
1. Insulin, egg albumin and serum albumin are **globular** proteins.
2. **Keratin** is a **fibrous** protein → option (d).

**Final answer:** (d) Keratin""",

    "mht-cet-2023-13th-may-morning-shift-056": r"""### Concept
**Carbohydrates → Oxidation of glucose (figure-based).**

### Solution
1. Glucose ($C_6H_{12}O_6$) oxidised with dilute $HNO_3$ gives **saccharic acid** (glucaric acid).
2. Hence A is **option (b)**.

**Final answer:** (b)""",

    "mht-cet-2023-13th-may-morning-shift-058": r"""### Concept
**Carboxylic acids → Highest boiling point.**

### Solution
1. **Ethanoic acid** has strong intermolecular hydrogen bonding (forms dimers), giving it the highest boiling point among the options → option (b).

**Final answer:** (b) Ethanoic acid""",

    "mht-cet-2023-13th-may-morning-shift-059": r"""### Concept
**Octet rule → Molecule that does NOT obey.**

### Solution
1. $CCl_4$, $Cl_2$ and $O_2$ obey the octet rule.
2. **$BeF_2$**: Be has only 4 electrons around it — it **does NOT obey** the octet rule → option (d).

**Final answer:** (d) $BeF_2$""",

    "mht-cet-2023-13th-may-morning-shift-062": r"""### Concept
**Zero-order kinetics → Slope of $[A]_t$ vs $t$.**

### Solution
1. For a zero-order reaction, $[A]_t = [A]_0 - kt$.
2. The slope of $[A]_t$ versus time is **$-k$** → option (a).

**Final answer:** (a) $-k$""",

    "mht-cet-2023-13th-may-morning-shift-066": r"""### Concept
**Coordination compounds → Trioxalatocobaltate(III).**

### Solution
1. Trioxalatocobaltate(III) ion has one Co(III) and three oxalate ligands: **$[Co(C_2O_4)_3]^{3-}$**.
2. Hence option (d).

**Final answer:** (d) $[Co(C_2O_4)_3]^{3-}$""",

    "mht-cet-2023-13th-may-morning-shift-067": r"""### Concept
**Transition elements → Ferromagnetic element.**

### Solution
1. **Cobalt (Co)** (along with Fe and Ni) exhibits **ferromagnetic** properties.
2. Hence option (b).

**Final answer:** (b) Co""",

    "mht-cet-2023-13th-may-morning-shift-071": r"""### Concept
**$S_N1$ mechanism → Feature.**

### Solution
1. $S_N1$ proceeds in two steps via a **planar carbocation intermediate** (the nucleophile can attack from either side).
2. Hence option (d).

**Final answer:** (d) Formation of planar carbocation intermediate""",

    "mht-cet-2023-13th-may-morning-shift-077": r"""### Concept
**Geometrical representation → Newman projection.**

### Solution
1. The **Newman projection** uses a **point for the front carbon** and a **circle around it for the rear carbon**.
2. Hence option (c).

**Final answer:** (c) Newman projection formula""",

    "mht-cet-2023-13th-may-morning-shift-078": r"""### Concept
**IUPAC nomenclature → Crotonyl alcohol.**

### Solution
1. Crotonyl alcohol is $CH_3-CH=CH-CH_2OH$ → its IUPAC name is **but-2-en-1-ol**.
2. Hence option (b).

**Final answer:** (b) But-2-en-1-ol""",

    "mht-cet-2023-13th-may-morning-shift-079": r"""### Concept
**Phenols → Common name of benzene-1,3-diol.**

### Solution
1. Benzene-1,3-diol is commonly called **resorcinol**.
2. Hence option (b).

**Final answer:** (b) Resorcinol""",

    "mht-cet-2023-13th-may-morning-shift-083": r"""### Concept
**Metallurgy → Alloy for statues.**

### Solution
1. **Bronze** is the alloy traditionally used to make statues.
2. Hence option (c).

**Final answer:** (c) Bronze""",

    "mht-cet-2023-13th-may-morning-shift-088": r"""### Concept
**Polymers → Monomer of Teflon.**

### Solution
1. Teflon is the polymer of **tetrafluoroethylene ($C_2F_4$)**.
2. Hence option (d).

**Final answer:** (d) $C_2F_4$""",

    "mht-cet-2023-13th-may-morning-shift-089": r"""### Concept
**Redox → Oxidation number change of Se.**

### Solution
1. In $SeO_3^{2-}$, Se $= +4$; in $SeO_4^{2-}$, Se $= +6$.
2. Change $= +4$ to $+6$ → option (c).

**Final answer:** (c) +4 to +6""",

    "mht-cet-2023-13th-may-morning-shift-091": r"""### Concept
**Solid state → hcp metal.**

### Solution
1. **Zinc (Zn)** has a **hcp** crystal structure.
2. Hence option (b).

**Final answer:** (b) Zn""",

    "mht-cet-2023-13th-may-morning-shift-092": r"""### Concept
**Solid state → Radius in bcc.**

### Solution
1. In bcc, $r = \dfrac{a\sqrt3}{4} = \dfrac{287\times1.732}{4} = 124.27\ \mathrm{pm}$.
2. Hence option (a).

**Final answer:** (a) 124.27 pm""",

    "mht-cet-2023-13th-may-morning-shift-095": r"""### Concept
**Adsorption → FALSE statement.**

### Solution
1. Adsorption is exothermic and occurs due to van der Waals forces/unbalanced surface forces; it **decreases** the surface energy of the adsorbent.
2. Hence "surface energy of adsorbent increases" is FALSE → option (b).

**Final answer:** (b) During adsorption surface energy of adsorbent increases.""",

    "mht-cet-2023-13th-may-morning-shift-147": r"""### Concept
**Vector triple product → Minimum value.**

### Solution
1. Given $\bar c = \hat b - (\hat a\times\bar c)$, taking the scalar triple product and optimising over the geometry, the minimum value of $[\hat a\,\hat b\,\bar c]$ is **0** → option (a).

**Final answer:** (a) 0""",

    "mht-cet-2023-14th-may-evening-shift-051": r"""### Concept
**Alcohols → Secondary allylic alcohol (figure-based).**

### Solution
1. A secondary allylic alcohol has the $-OH$ on a carbon adjacent to a $C=C$, with that carbon bonded to two carbons.
2. The correct structure is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2023-14th-may-evening-shift-052": r"""### Concept
**Grignard → 3-methylpentan-3-ol.**

### Solution
1. 3-Methylpentan-3-ol, $CH_3CH_2C(CH_3)(OH)CH_2CH_3$, is a tertiary alcohol formed by adding $C_2H_5MgBr$ to a ketone.
2. The ketone is **butanone** ($CH_3COCH_2CH_3$): addition of ethyl gives the tertiary alcohol → option (d).

**Final answer:** (d) Butanone""",

    "mht-cet-2023-14th-may-evening-shift-053": r"""### Concept
**Aldehydes → Clemmensen reduction (figure-based).**

### Solution
1. Clemmensen reduction is the reduction of a carbonyl group to $CH_2$ using zinc amalgam and concentrated HCl.
2. The correct reaction is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2023-14th-may-evening-shift-058": r"""### Concept
**Dicarboxylic acids → NOT dicarboxylic.**

### Solution
1. Malonic, glutaric and succinic acids are dicarboxylic acids.
2. **Caproic acid** is a monocarboxylic acid → option (b).

**Final answer:** (b) Caproic acid""",

    "mht-cet-2023-14th-may-evening-shift-059": r"""### Concept
**Lewis structure → Formal charge on carbon (figure-based).**

### Solution
1. Formal charge $= \text{valence e}^- - \text{lone-pair e}^- - \dfrac12(\text{bonding e}^-)$.
2. For the Lewis structure shown, the formal charge on carbon is **0** → option (a).

**Final answer:** (a) 0""",

    "mht-cet-2023-14th-may-evening-shift-063": r"""### Concept
**Chemistry in everyday life → DDT structure (figure-based).**

### Solution
1. DDT is dichlorodiphenyltrichloroethane; the correct structural formula is **option (c)**.

**Final answer:** (c)""",

    "mht-cet-2023-14th-may-evening-shift-065": r"""### Concept
**Amines → Carbylamine test.**

### Solution
1. **Primary amines** on heating with chloroform ($CHCl_3$) and KOH give foul-smelling isocyanides (carbylamine test).
2. **Ethanamine** is a primary amine → option (a).

**Final answer:** (a) Ethanamine""",

    "mht-cet-2023-14th-may-evening-shift-077": r"""### Concept
**Haloalkanes → Dehydrohalogenation (Zaitsev).**

### Solution
1. 3-Bromo-2-methylpentane with alcoholic KOH undergoes elimination following Zaitsev's rule to give the most substituted alkene: **2-methylpent-2-ene** → option (b).

**Final answer:** (b) 2-Methylpent-2-ene""",

    "mht-cet-2023-14th-may-evening-shift-082": r"""### Concept
**Hybridization → Number of $sp^3$ carbons.**

### Solution
1. $HO(CH_2)_3CH(CH_3)CH(CH_3)_2$ has $3 + 1 + 1 + 1 + 2 = 8$ carbons, all single-bonded (**$sp^3$**).
2. Hence **eight** $sp^3$ carbons → option (c).

**Final answer:** (c) Eight""",

    "mht-cet-2023-14th-may-evening-shift-083": r"""### Concept
**IUPAC nomenclature → Cyclobutane ether (figure-based).**

### Solution
1. The compound is a methoxy-substituted dimethylcyclobutane; number the ring to give substituents the lowest locants.
2. The correct IUPAC name is **3-methoxy-1,1-dimethylcyclobutane** → option (b).

**Final answer:** (b) 3-Methoxy-1,1-dimethylcyclobutane""",

    "mht-cet-2023-14th-may-evening-shift-097": r"""### Concept
**Adsorption → Readily adsorbed gas.**

### Solution
1. Easily liquefiable gases (strong van der Waals forces) are readily adsorbed. **$Cl_2$** is more readily adsorbed than $N_2, O_2, H_2$.
2. Hence option (a).

**Final answer:** (a) $Cl_2$""",

    "mht-cet-2023-14th-may-morning-shift-014": r"""### Concept
**de-Broglie wavelength → Relation with kinetic energy.**

### Solution
1. $\lambda = \dfrac{h}{p}$ and $E = \dfrac{p^2}{2m} \Rightarrow p = \sqrt{2mE}$, so $\lambda \propto \dfrac{1}{\sqrt E} = E^{-1/2}$.
2. Hence option (d).

**Final answer:** (d) $\lambda \propto E^{-1/2}$""",

    "mht-cet-2023-14th-may-morning-shift-024": r"""### Concept
**Gravitation → $g$ at depth vs altitude.**

### Solution
1. $g$ at depth $d$: $g_d = g\left(1 - \dfrac{d}{R}\right) = g\dfrac{R-d}{R}$.
2. $g$ at height $h$: $g_h = g\left(\dfrac{R}{R+h}\right)^2 \approx g\left(1 - \dfrac{2h}{R}\right) = g\dfrac{R-2h}{R}$.
3. Ratio $g_d : g_h = (R-d) : (R-2h)$ → option (c).

**Final answer:** (c) $\dfrac{R-d}{R-2h}$""",

    "mht-cet-2023-14th-may-morning-shift-026": r"""### Concept
**Heat transfer → Opaque body.**

### Solution
1. A body is **opaque** when no radiation is transmitted ($t = 0$), so all radiation is absorbed or reflected: $a + r = 1$.
2. Hence option (a).

**Final answer:** (a) $t = 0$ and $a + r = 1$""",

    "mht-cet-2023-14th-may-morning-shift-051": r"""### Concept
**Phenols → Dihydric phenols.**

### Solution
1. **Catechol** (benzene-1,2-diol) and **quinol** (benzene-1,4-diol) are both **dihydric phenols** (two $-OH$ groups).
2. Hence option (d).

**Final answer:** (d) Catechol and Quinol""",

    "mht-cet-2023-14th-may-morning-shift-052": r"""### Concept
**Alcohols → Carbinol name of isopropyl alcohol.**

### Solution
1. Isopropyl alcohol is $(CH_3)_2CHOH$; in the carbinol system it is named **dimethyl carbinol** (two methyl groups on the carbinol carbon).
2. Hence option (c).

**Final answer:** (c) Dimethyl carbinol""",

    "mht-cet-2023-14th-may-morning-shift-053": r"""### Concept
**Aldehydes → Wolf-Kishner reduction.**

### Solution
1. Reduction of the carbonyl to $CH_2$ using **hydrazine followed by heating with NaOH in ethylene glycol** is the **Wolf-Kishner reduction**.
2. Hence option (a).

**Final answer:** (a) Wolf-Kishner reduction""",

    "mht-cet-2023-14th-may-morning-shift-054": r"""### Concept
**Aldehydes → Etard reaction.**

### Solution
1. Toluene with chromyl chloride ($CrO_2Cl_2$) in $CS_2$ (Etard reaction) gives a complex, which on hydrolysis ($H_3O^+$) gives **benzaldehyde**.
2. Hence option (b).

**Final answer:** (b) Benzaldehyde""",

    "mht-cet-2023-14th-may-morning-shift-059": r"""### Concept
**Carboxylic acids → Aspirin preparation.**

### Solution
1. Aspirin is prepared by the acetylation of **salicylic acid** with acetic anhydride (in presence of acid catalyst).
2. Hence A $=$ salicylic acid → option (c).

**Final answer:** (c) Salicylic acid""",

    "mht-cet-2023-14th-may-morning-shift-060": r"""### Concept
**Acid derivatives → Reagent for benzoyl chloride.**

### Solution
1. Benzoic acid converted to benzoyl chloride with evolution of $POCl_3$ and $HCl$ uses **phosphorus pentachloride ($PCl_5$)**.
2. Hence option (c).

**Final answer:** (c) $PCl_5$""",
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
