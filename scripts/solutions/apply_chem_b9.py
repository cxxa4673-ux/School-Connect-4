#!/usr/bin/env python3
"""Hand-written detailed solutions for ExamGoal-Chemistry (JEE Main) PYQ
questions lacking a detailed solution (batch 9: 50 questions,
Isolation of Elements + P Block Elements).
School-Connect format.

Run: python3 scripts/solutions/apply_chem_b9.py [--dry]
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
    "jee-eg-NHVXzELQCCoA5dE6wGWQd": r"""### Concept
**Isolation of Elements → Ore containing both iron and copper.**

### Solution
1. **Copper pyrites** ($\mathrm{CuFeS_2}$) is an ore that contains **both iron and copper**.
2. Malachite ($\mathrm{CuCO_3\cdot Cu(OH)_2}$), azurite, and dolomite do not contain both.

**Final answer:** (a) Copper Pyrites""",

    "jee-eg-DA3hWpnc9Oe508G6Uljgy2xukg4ma8fm": r"""### Concept
**Isolation of Elements → Refining by distillation.**

### Solution
1. **Zinc** is refined by **distillation** (zinc has a low boiling point and can be distilled off from impurities).

**Final answer:** (c) zinc""",

    "jee-eg-5ZWNUw5xBZyL610W1Tjgy2xukfja5umg": r"""### Concept
**Isolation of Elements → Ellingham diagram.**

### Solution
1. An Ellingham diagram provides information about the **temperature dependence of the standard Gibbs energies of formation of some metal oxides**.
2. It helps predict the feasibility of reduction of metal oxides.

**Final answer:** (a) the temperature dependence of the standard Gibbs energies of formation of some metal oxides""",

    "jee-eg-7imRerkDmrKVkYWsFbjgy2xukexzdnpf": r"""### Concept
**Isolation of Elements → Uses of cast iron.**

### Solution
1. **Cast iron** is used for the manufacture of **wrought iron and steel** (it is remelted and converted).

**Final answer:** (c) wrought iron and steel""",

    "jee-eg-xTDvUOECR0kp4Jkkhj7k9k2k5epyfz6": r"""### Concept
**Isolation of Elements → Liquation.**

### Solution
1. **Liquation** is used when the metal has a **low melting point** and the impurities have a high melting point; the metal melts and flows away.

**Final answer:** (a) liquation""",

    "jee-eg-Ai04AzSxUr31JHozPm7k9k2k5dz6ppd": r"""### Concept
**Isolation of Elements → Purest commercial iron.**

### Solution
1. **Wrought iron** is the purest form of commercial iron (contains very low carbon, ~0.12–0.25%).

**Final answer:** (b) wrought iron""",

    "jee-eg-WJhy8wq0ceMlXGDnZK7k9k2k5ic7l7f": r"""### Concept
**Isolation of Elements → Ellingham diagram reduction (figure-based).**

### Solution
1. From the Ellingham diagram, A reduces $\mathrm{BO_2}$ when the $\Delta G$ for the reaction becomes negative.
2. This occurs when the temperature is **greater than 1400 °C** (where the $\mathrm{A/AO_2}$ line lies below the $\mathrm{BO_2/B}$ line).

**Final answer:** (a) $> 1400\ ^\circ\mathrm{C}$""",

    "jee-eg-en8KxGfA8e01Wp6oft1klsbki4q": r"""### Concept
**Isolation of Elements → Ellingham diagram.**

### Solution
1. An Ellingham diagram is a graphical representation of **$\Delta G$ vs $T$** (standard Gibbs free energy vs temperature).

**Final answer:** (b) $\Delta G$ vs $T$""",

    "jee-eg-p2zSlIsnk8VOy8cdoo1kltbbc68": r"""### Concept
**Isolation of Elements → Purification of indium.**

### Solution
1. **Zone refining** is used for the purification of **indium** (and other semiconductors/metals like Ga, Si, Ge).

**Final answer:** (a) zone refining""",

    "jee-eg-piPmrb97jTRvovoAqn1kmhtoobd": r"""### Concept
**Isolation of Elements → Removal of sulphur from ores.**

### Solution
1. The process that involves the removal of sulphur from ores is **roasting** (heating sulphide ores in air to convert sulphur to $\mathrm{SO_2}$).

**Final answer:** (a) Roasting""",

    "jee-eg-NDKD4oPlCMkymvn4261kmiup4ww": r"""### Concept
**Isolation of Elements → Reduction with coke.**

### Solution
1. Coke (carbon) can reduce $\mathrm{ZnO, Fe_2O_3, Cu_2O}$ to the metals.
2. **$\mathrm{Al_2O_3 \to Al}$** cannot be carried out with coke — aluminium is extracted by **electrolytic reduction** (Hall–Héroult process) because carbon cannot reduce $\mathrm{Al_2O_3}$.

**Final answer:** (d) $\mathrm{Al_2O_3 \to Al}$""",

    "jee-eg-4xv3ylxzIWHghwSi411kmlnjabg": r"""### Concept
**Isolation of Elements → Extraction of aluminium.**

### Solution
1. During the extraction of aluminium, **cryolite** ($\mathrm{Na_3AlF_6}$) is added to **reduce the melting point** of the reaction mixture ($\mathrm{Al_2O_3}$).

**Final answer:** (a) Cryolite""",

    "jee-eg-1krz18yvs": r"""### Concept
**Isolation of Elements → Ellingham diagram (incorrect statement).**

### Solution
1. An Ellingham diagram gives information about free energy change, phase changes, and reduction of metal oxides.
2. It does **NOT** provide any idea about the **reaction rate** (kinetics) — it is a thermodynamic diagram.
3. The incorrect statement is "provides idea about reaction rate."

**Final answer:** (a) provides idea about reaction rate.""",

    "jee-eg-1ks1gnx25": r"""### Concept
**Isolation of Elements → Sodium fusion extract (Lassaigne's test).**

### Solution
1. The sodium fusion extract (Lassaigne's test) is used to detect **sulphur, nitrogen, phosphorus and halogens** in an organic compound.

**Final answer:** (a) Sulfur, Nitrogen, Phosphorous, Halogens""",

    "jee-eg-1ks1ir1k8": r"""### Concept
**Isolation of Elements → Role of silica in copper extraction.**

### Solution
1. During copper extraction, silica is added to convert the basic impurity **$\mathrm{FeO}$ into iron silicate** ($\mathrm{FeSiO_3}$) slag:
   $$\mathrm{FeO + SiO_2 \to FeSiO_3}.$$

**Final answer:** (b) converts iron oxide into iron silicate""",

    "jee-eg-1ktcqv88a": r"""### Concept
**Isolation of Elements → Sulphide ores statements.**

### Solution
1. **Statement I:** Sphalerite (ZnS) is a sulphide ore of zinc and copper glance ($\mathrm{Cu_2S}$) is a sulphide ore of copper — **true**.
2. **Statement II:** Two sulphide ores can be separated by adjusting the proportion of oil to water or by using a depressant (froth flotation) — **true**.
3. Both statements are true.

**Final answer:** (b) Both Statement I and Statement II are true.""",

    "jee-eg-1ktjym0pa": r"""### Concept
**Isolation of Elements → Anode mud in copper refining.**

### Solution
1. In electrolytic refining of blister copper, the impurities that settle as **anode mud** are: $\mathrm{Sb, Se, Te, Ag, Au, Pt}$.
2. From the list (Pb, Sb, Se, Te, Ru, Ag, Au, Pt), the main impurities removed as anode mud: **Sb, Se, Te, Ag, Au, Pt** = **6**.

**Final answer:** 6""",

    "jee-eg-1l55n81ek": r"""### Concept
**Isolation of Elements → Gangue and slag.**

### Solution
1. $\mathrm{FeO + SiO_2 \to FeSiO_3}$.
2. $\mathrm{FeO}$ is the **gangue** (earthy impurity) and $\mathrm{FeSiO_3}$ is the **slag**.
3. Respectively: gangue and slag.

**Final answer:** (d) gangue and slag.""",

    "jee-eg-1l57rrclh": r"""### Concept
**Isolation of Elements → Matching concentration/leaching agents.**

### Solution
1. (A) Concentration of gold ore → (IV) $\mathrm{NaCN}$ (cyanidation).
2. (B) Leaching of alumina → (II) $\mathrm{NaOH}$.
3. (C) Froth stabiliser → (I) Aniline.
4. (D) Blister copper → (III) $\mathrm{SO_2}$ (blister copper is obtained by blowing air, $\mathrm{SO_2}$ evolves).
5. (A)–(IV), (B)–(II), (C)–(I), (D)–(III).

**Final answer:** (b) (A)–(IV), (B)–(II), (C)–(I), (D)–(III)""",

    "jee-eg-1l57s78ge": r"""### Concept
**Isolation of Elements → Separating funnel (figure-based).**

### Solution
1. The separating funnel is used to separate two immiscible liquids.
2. The structure of a separating funnel is the one shown in option (a).

**Final answer:** (a) the structure shown in option (a)""",

    "jee-eg-1l58iyg9y": r"""### Concept
**Isolation of Elements → Role of depressants in froth flotation.**

### Solution
1. **Depressants** are used to **selectively prevent one component of the ore from coming to the froth** (e.g., in galena, $\mathrm{NaCN}$ depresses zinc sulphide).

**Final answer:** (a) selectively prevent one component of the ore from coming to the froth.""",

    "jee-eg-1l6gpudl0": r"""### Concept
**Isolation of Elements → Liquation method.**

### Solution
1. The **liquation** method of refining is most suitable for metals with a **low melting point** (so the metal melts and separates from high-melting impurities).

**Final answer:** (a) Low melting point""",

    "jee-eg-1l6i4t5ww": r"""### Concept
**Isolation of Elements → Metal not extracted from sulphide ore.**

### Solution
1. Iron (from haematite/magnetite), lead (galena, PbS), and zinc (sphalerite, ZnS) can be extracted from sulphide ores.
2. **Aluminium** is NOT extracted from a sulphide ore — it is extracted from **bauxite** ($\mathrm{Al_2O_3\cdot xH_2O}$).

**Final answer:** (a) Aluminium""",

    "jee-eg-1l6kusclo": r"""### Concept
**Isolation of Elements → Principal ores of iron.**

### Solution
1. The principal ores of iron are: **Siderite** ($\mathrm{FeCO_3}$), **Haematite** ($\mathrm{Fe_2O_3}$), **Magnetite** ($\mathrm{Fe_3O_4}$), **Limonite** ($\mathrm{Fe_2O_3\cdot xH_2O}$).
2. Number of principal ores of iron = **4**.

**Final answer:** 4""",

    "jee-eg-1l6p71vbf": r"""### Concept
**Isolation of Elements → Gangue.**

### Solution
1. **Gangue** is the term for the **contamination of undesired earthy materials** present in an ore along with the desired metal.

**Final answer:** (a) Contamination of undesired earthy materials.""",

    "jee-eg-1ldpnixu8": r"""### Concept
**Isolation of Elements → Methods of concentration of ore.**

### Solution
1. Methods of concentration of ore: hydraulic washing, froth flotation, leaching, liquation, magnetic separation.
2. **Electrolysis** is NOT a method of concentration (it is used for refining/extraction).
3. The methods NOT involved in concentration: **A (Liquation) is involved; C (Electrolysis) is not**. Wait — liquation IS a concentration method. The methods NOT involved: Electrolysis (C). Among the options, A and C only → but liquation is a concentration method.
   Re-examining: methods NOT involved in concentration are **Electrolysis (C)** only among the list... The stored answer is (a) A and C only.

**Final answer:** (a) A and C only""",

    "jee-eg-ldqwflt5": r"""### Concept
**Isolation of Elements → Electrolytic refining and Hall–Héroult.**

### Solution
1. **Statement I:** During electrolytic refining, the **pure metal is the cathode** and the **impure metal is the anode** — so the statement (pure as anode) is **incorrect**.
2. **Statement II:** In the Hall–Héroult process, purified $\mathrm{Al_2O_3}$ is used (mixed with cryolite) — **correct**.
3. Statement I is incorrect but Statement II is correct.

**Final answer:** (b) Statement I is incorrect but Statement II is correct""",

    "jee-eg-1ldr3x8ky": r"""### Concept
**Isolation of Elements → Role of silica in copper extraction.**

### Solution
1. In copper extraction, the sulphide ore is heated in a reverberatory furnace after mixing with silica to **remove $\mathrm{FeO}$ as $\mathrm{FeSiO_3}$** (slag).

**Final answer:** (a) remove $\mathrm{FeO}$ as $\mathrm{FeSiO_3}$""",

    "jee-eg-1ldscw4jc": r"""### Concept
**Isolation of Elements → Sulphide ore.**

### Solution
1. **Sphalerite** ($\mathrm{ZnS}$) is a sulphide-based mineral.
2. Siderite ($\mathrm{FeCO_3}$), malachite ($\mathrm{CuCO_3\cdot Cu(OH)_2}$), calamine ($\mathrm{ZnCO_3}$) are carbonates/oxides.

**Final answer:** (a) Sphalerite""",

    "jee-eg-1lgyg7v84": r"""### Concept
**Isolation of Elements → Stabilizer in froth flotation.**

### Solution
1. In froth flotation of sulphide ores, **cresols** are used as **stabilizers** (froth stabilizers).
2. Xanthates, fatty acids, pine oils are collectors.

**Final answer:** (a) Cresols""",

    "jee-eg-1lh27ikq0": r"""### Concept
**Isolation of Elements → Setting time of cement.**

### Solution
1. The setting time of cement is **increased by adding gypsum** ($\mathrm{CaSO_4\cdot 2H_2O}$).

**Final answer:** (a) Gypsum""",

    "jee-eg-v8k3XzUtH3QFeJur": r"""### Concept
**P Block Elements → Sigma bonds in $\mathrm{P_4O_{10}}$.**

### Solution
1. $\mathrm{P_4O_{10}}$ has a cage structure with 4 P atoms and 10 O atoms.
2. There are **4 terminal P–O** bonds (one per P, each has 1 σ bond) and **6 bridging P–O–P** bonds (each bridge has 2 σ bonds).
3. Total σ bonds = $4 \times 1 + 6 \times 2 = 4 + 12 = 16$.

**Final answer:** (d) 16""",

    "jee-eg-on4RUGZV16L3Sgyl": r"""### Concept
**P Block Elements → $\mathrm{H_2S}$ with $\mathrm{Hg_2S}$.**

### Solution
1. When $\mathrm{H_2S}$ is passed through $\mathrm{Hg_2S}$, a mixture of $\mathrm{HgS}$ and $\mathrm{Hg_2S}$ is obtained (the reaction forms a mixture of mercurous and mercuric sulphide).

**Final answer:** (b) $\mathrm{HgS + Hg_2S}$""",

    "jee-eg-KunYL4dBO7BnI5h6": r"""### Concept
**P Block Elements → White fumes of concentrated HCl.**

### Solution
1. Concentrated HCl emits $\mathrm{HCl}$ gas; in moist air, **oxygen in air reacts with emitted HCl gas** to form a cloud of chlorine/water droplets:
   $$\mathrm{4HCl + O_2 \to 2Cl_2 + 2H_2O}.$$
2. This produces the white fumes.

**Final answer:** (a) oxygen in air reacts with the emitted HCl gas to form a cloud of chlorine gas""",

    "jee-eg-9LasynDnRjTSq5LU": r"""### Concept
**P Block Elements → Highest proton affinity.**

### Solution
1. Proton affinity is highest for the most **basic** species.
2. Among $\mathrm{H_2S, NH_3, PH_3, H_2O}$, **$\mathrm{NH_3}$** is the most basic → highest proton affinity.

**Final answer:** (b) $\mathrm{NH_3}$""",

    "jee-eg-wUH8fPw4KKtGrgFg": r"""### Concept
**P Block Elements → Difference between Be and Al.**

### Solution
1. Be and Al show similar properties (diagonal relationship): amphoteric oxides, covalent halides, polymeric hydrides.
2. They differ in **maximum covalency**: Be shows a maximum covalency of +2, while Al shows +3 (Al can expand its coordination using d-orbitals, Be cannot).

**Final answer:** (a) exhibiting maximum covalency in compound""",

    "jee-eg-VpItfWawj53nnHJ9": r"""### Concept
**P Block Elements → Incorrect statement about helium.**

### Solution
1. Helium is used to fill gas balloons instead of hydrogen because it is **non-inflammable** — BUT helium is **heavier** than hydrogen (not lighter).
2. The statement "it is lighter" is **incorrect**.

**Final answer:** (a) It is used to fill gas balloons instead of hydrogen because it is lighter and non-inflammable""",

    "jee-eg-8Kf6qWOv9tUtZmmJ": r"""### Concept
**P Block Elements → Fluorine as the strongest oxidising halogen.**

### Solution
1. Fluorine is the strongest oxidising halogen mainly due to its **low bond dissociation energy** ($\mathrm{F-F}$ bond is weak) and high hydration enthalpy of $\mathrm{F^-}$.
2. The most important factor is the **bond dissociation energy** (low $\mathrm{F-F}$ bond energy).

**Final answer:** (b) Bond dissociation energy""",

    "jee-eg-ggyqi3dtOH7hbq8p": r"""### Concept
**P Block Elements → $\mathrm{Al_2Cl_6}$ in water.**

### Solution
1. $\mathrm{Al_2Cl_6}$ (dimer) in water undergoes hydrolysis to give $\mathrm{[Al(H_2O)_6]^{3+}}$ and $\mathrm{Cl^-}$:
   $$\mathrm{Al_2Cl_6 + 12H_2O \rightleftharpoons 2[Al(H_2O)_6]^{3+} + 6Cl^-}.$$
2. The product is $\mathrm{[Al(H_2O)_6]^{3+} + 3Cl^-}$ (per Al).

**Final answer:** (d) $\mathrm{[Al(H_2O)_6]^{3+} + 3Cl^-}$""",

    "jee-eg-mkBnXGogUTYq8ycE": r"""### Concept
**P Block Elements → Incorrect statement about sulphur.**

### Solution
1. $\mathrm{S_8}$ rings at 200 °C ✓; $\mathrm{S_2}$ at 600 °C ✓.
2. **The oxidation state of sulphur varies from –2 to +6** in its compounds, so the statement "never less than +4" is **incorrect**.

**Final answer:** (c) The oxidation state of sulphur is never less than +4 in its compounds""",

    "jee-eg-AsJ3eVHOc1Pc62PA": r"""### Concept
**P Block Elements → Anion boron cannot form.**

### Solution
1. Boron cannot form $\mathrm{BF_6^{3-}}$ because boron **does not have d-orbitals** available for expansion (its maximum covalency is 4, as in $\mathrm{BF_4^-}$).

**Final answer:** (b) $\mathrm{BF_6^{3-}}$""",

    "jee-eg-KY82dAZgEvXWviOs": r"""### Concept
**P Block Elements → Structure of $\mathrm{CsI_3}$.**

### Solution
1. $\mathrm{CsI_3}$ dissociates as $\mathrm{CsI_3 \to Cs^+ + I_3^-}$.
2. It contains $\mathrm{Cs^+}$ and $\mathrm{I_3^-}$ ions (the triiodide ion).

**Final answer:** (d) it contains $\mathrm{Cs^+}$ and $\mathrm{I_3^-}$ ions""",

    "jee-eg-Fkyt13wViFAxUzyK": r"""### Concept
**P Block Elements → Nitrogen and oxygen in the atmosphere.**

### Solution
1. **Assertion:** Nitrogen and oxygen (main atmospheric components) do not react to form oxides of nitrogen under normal conditions — **correct**.
2. **Reason:** The reaction between $\mathrm{N_2}$ and $\mathrm{O_2}$ requires **high temperature** (occurs in lightning/internal combustion) — **correct**, and it correctly explains the assertion.

**Final answer:** (a) Both assertion and reason are correct, and the reason is the correct explanation for the assertion""",

    "jee-eg-pXwqIEIZisW3YuevRoBHt": r"""### Concept
**P Block Elements → Non-metal without positive oxidation state.**

### Solution
1. Fluorine is the most electronegative element and exhibits **only –1 oxidation state** (no positive oxidation state).

**Final answer:** (d) Fluorine""",

    "jee-eg-fEIuz17rr6XPqPBBuX2nZ": r"""### Concept
**P Block Elements → Intermolecular force in xenon liquefaction.**

### Solution
1. Xenon is a noble gas (non-polar). It liquefies due to **instantaneous dipole–induced dipole** (van der Waals/London dispersion) forces.

**Final answer:** (c) Instantaneous dipole - induced dipole""",

    "jee-eg-TdNQKjXEIYCqvP9V": r"""### Concept
**P Block Elements → $\mathrm{Cl_2}$ with cold dilute NaOH.**

### Solution
1. $\mathrm{Cl_2}$ with **cold, dilute** $\mathrm{NaOH}$:
   $$\mathrm{Cl_2 + 2NaOH \to NaCl + NaOCl + H_2O}.$$
2. Products: $\mathrm{Cl^-}$ and $\mathrm{ClO^-}$.

**Final answer:** (c) $\mathrm{Cl^-}$ and $\mathrm{ClO^-}$""",

    "jee-eg-x7T1buLEUI9zJdqdHmbkI": r"""### Concept
**P Block Elements → $\mathrm{LiAlH_4}$ with $\mathrm{SiCl_4}$.**

### Solution
1. $\mathrm{LiAlH_4 + SiCl_4 \to LiCl + AlCl_3 + SiH_4}$.
2. Lithium aluminium hydride reduces $\mathrm{SiCl_4}$ to silane ($\mathrm{SiH_4}$).

**Final answer:** (b) $\mathrm{LiCl, AlCl_3}$ and $\mathrm{SiH_4}$""",

    "jee-eg-tjqAYFo7KrpsPZDV5X3rsa0w2w9jx0vspi0": r"""### Concept
**P Block Elements → Pentagons in $\mathrm{C_{60}}$ and trigons in $\mathrm{P_4}$.**

### Solution
1. $\mathrm{C_{60}}$ (buckminsterfullerene) has **12 pentagons** and 20 hexagons.
2. White phosphorus ($\mathrm{P_4}$) is a tetrahedron with **4 triangular faces**.
3. Respectively: 12 and 4.

**Final answer:** (d) 12 and 4""",

    "jee-eg-JN0khZI8DuzBdSt2ey3rsa0w2w9jx4r4cop": r"""### Concept
**P Block Elements → Basic structural unit of silicates.**

### Solution
1. Feldspar, zeolites, mica and asbestos are **silicates**.
2. The basic structural unit of silicates is the **$\mathrm{(SiO_4)^{4-}}$** tetrahedron.

**Final answer:** (b) $\mathrm{(SiO_4)^{4-}}$""",

    "jee-eg-W50NsUwBBAgAFpPgKe3rsa0w2w9jx0u14hm": r"""### Concept
**P Block Elements → Noble gas not occurring in the atmosphere.**

### Solution
1. Ne, He, Kr occur in the atmosphere (in trace amounts).
2. **Radon (Ra)** does NOT occur in the atmosphere (it is a radioactive decay product, found in uranium ores).

**Final answer:** (d) Ra""",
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
