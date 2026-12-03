#!/usr/bin/env python3
"""Hand-written detailed solutions for the WBJEE PYQ questions that previously
had the stub "No Solution Available".

Each explanation follows the School-Connect solution format:
### Concept / ### Solution (numbered steps) / **Final answer:** (letter) text
KaTeX $...$ is allowed (rendered by src/components/study/SolutionPanel.tsx).

Run: python3 scripts/solutions/apply_wbjee_no_solution.py [--dry]
Idempotent: only replaces explanations that are still the "No Solution Available" stub.
"""
import json
import sys

PATH = "data/question-banks/wbjee-pyq.json"
STUB = "No Solution Available"
TAG = "Solution: School-Connect (hand-written & verified)"

FIXES = {
    "wbjee-pyq-2009-phys-0032": r"""### Concept
**Semiconductors → Electrical conductivity.** Electrical conductivity is $\sigma = n e \mu$, i.e. it depends on the number density $n$ of free charge carriers and their mobility $\mu$. Metals have a very large density of free electrons and conduct well; a semiconductor such as silicon has far fewer free carriers and hence a much lower conductivity.

### Solution
1. Silicon is a semiconductor, so its conductivity is orders of magnitude lower than that of a metal — eliminate (c).
2. Platinum and gold are good conductors, but their electrical conductivity is lower than that of copper.
3. Copper has the highest electrical conductivity among the four (about $5.96 \times 10^{7}\ \mathrm{S\,m^{-1}}$), which is why it is the standard metal used for electrical wiring.
4. Hence the best conductor of electricity here is copper.

**Final answer:** (d) Copper""",

    "wbjee-pyq-2009-chem-0045": r"""### Concept
**Amines → Carbylamines (isocyanides).** A carbylamine (isocyanide) has the general formula $R-N\equiv C$, written as $R\,NC$. Carbylamines are formed by the carbylamine reaction, in which a primary amine is heated with chloroform and alcoholic $\mathrm{KOH}$.

### Solution
1. A carbylamine is an isocyanide with the general formula $R-N\equiv C$, i.e. $R\,NC$.
2. $RCN$ is a nitrile (alkyl cyanide), not a carbylamine.
3. $RCONH_2$ is an amide, and $R-CH=NH$ is an imine — neither is a carbylamine.
4. Only $R\,NC$ (option d) is the carbylamine.

**Final answer:** (d) R NC""",

    "wbjee-pyq-2009-chem-0046": r"""### Concept
**Biomolecules → DNA structure.** The two strands of the DNA double helix are held together by **hydrogen bonds** between complementary base pairs on opposite strands: A pairs with T through two hydrogen bonds, and G pairs with C through three hydrogen bonds. The sugar-phosphate backbone of each strand is held by covalent bonds, but the two strands are joined by hydrogen bonds.

### Solution
1. DNA is a double helix made of two antiparallel polynucleotide chains.
2. The two chains are linked by hydrogen bonds between complementary bases on opposite strands.
3. Covalent bonds form the sugar-phosphate backbone of each individual strand, but they are not what joins the two strands together.
4. Therefore the double helical structure of DNA is contributed by hydrogen bonding.

**Final answer:** (a) hydrogen bond""",

    "wbjee-pyq-2009-chem-0061": r"""### Concept
**Isolation of metals → Bayer process.** In the Bayer process, bauxite is digested with concentrated $\mathrm{NaOH}$ at high temperature and pressure to form soluble sodium aluminate; insoluble impurities such as $\mathrm{Fe_2O_3}$ and $\mathrm{SiO_2}$ are filtered off. The clear sodium aluminate solution is then cooled and depressurised so it becomes supersaturated, and it is seeded with pure alumina/$\mathrm{Al(OH)_3}$, which makes alumina ($\mathrm{Al_2O_3\cdot 3H_2O}$) precipitate out.

### Solution
1. Bauxite is treated with $\mathrm{NaOH}$ under high temperature and pressure to form soluble sodium aluminate; solid impurities ($\mathrm{Fe_2O_3}$, $\mathrm{SiO_2}$) are removed.
2. To recover pure alumina, the sodium aluminate solution is cooled and the pressure is reduced, making it supersaturated with respect to alumina.
3. The supersaturated solution is then seeded with pure $\mathrm{Al(OH)_3}$, which triggers precipitation of $\mathrm{Al_2O_3\cdot 3H_2O}$.
4. This is exactly the step described in option (2): "temperature and pressure are dropped and the supersaturated solution seeded." Carbon dioxide is not used in the Bayer process.

**Final answer:** (b) Temperature and pressure are dropped and the supersaturated solution seeded""",

    "wbjee-pyq-2009-chem-0056": r"""### Concept
**d- and f-Block Elements → Oxidising agents.** $\mathrm{KMnO_4}$ (potassium permanganate) is a powerful oxidising agent that is also used as an antiseptic in dilute aqueous solution (e.g. for washing wounds). $\mathrm{KBrO_3}$ and $\mathrm{CrO_3}$ are oxidants but are not used as antiseptics; a Merrifield resin is a solid-phase support used in peptide synthesis, not an oxidant.

### Solution
1. Among the given choices, $\mathrm{KMnO_4}$ is a strong oxidant with a well-known use as an antiseptic/disinfectant in dilute solution.
2. $\mathrm{KBrO_3}$ is an oxidant (bromate) but is not used as an antiseptic.
3. $\mathrm{CrO_3}$ is a strongly oxidising but corrosive solid, not used as an antiseptic.
4. A Merrifield resin is a polymer used for solid-phase synthesis, not an oxidising antiseptic.

**Final answer:** (b) $\mathrm{KMnO}_4$""",

    "wbjee-pyq-2009-math-0107": r"""### Concept
**Differential Equations → Order and degree.** The **order** of a differential equation is the order of the highest derivative (the highest power of differentiation) that appears in it. It is independent of the degree or of whether the equation can be solved.

### Solution
1. The given equation is $\dfrac{d^{2}y}{dx^{2}} = \sqrt{1 - \left(\dfrac{dy}{dx}\right)^{2}}$.
2. The derivatives present are $\dfrac{dy}{dx}$ (first order) and $\dfrac{d^{2}y}{dx^{2}}$ (second order).
3. The highest-order derivative is $\dfrac{d^{2}y}{dx^{2}}$, so the order of the differential equation is $2$.

**Final answer:** (b) 2""",

    "wbjee-pyq-2010-phys-0007": r"""### Concept
**Electrostatics → Gauss's law.** Gauss's law states that the total electric flux through any closed surface equals the net charge enclosed divided by $\varepsilon_0$: $\Phi = \dfrac{q_{\text{enclosed}}}{\varepsilon_0}$. The total flux depends only on the enclosed charge, not on the shape or size of the closed surface.

### Solution
1. By Gauss's law, the total electric flux through a closed surface is $\Phi = \dfrac{q_{\text{enclosed}}}{\varepsilon_0}$.
2. The point charge $+q$ is placed at the centre of the cube, so it lies entirely inside the closed surface of the cube.
3. The enclosed charge is $+q$, independent of the side length $L$ of the cube.
4. Hence the total flux emerging from the cube is $\dfrac{q}{\varepsilon_0}$.

**Final answer:** (a) $\frac{q}{\varepsilon_0}$""",

    "wbjee-pyq-2010-phys-0008": r"""### Concept
**Experimental Physics → Bessel's lens-displacement method.** In Bessel's method the object and screen are fixed at a distance $D$ (greater than $4f$) and the convex lens is moved to two positions: one giving a magnified image of size $x_1$ and the other a diminished image of size $x_2$. The size of the object is $h = \sqrt{x_1 x_2}$.

### Solution
1. Let the object size be $h$. For the magnified-image position the linear magnification is $m_1 = \dfrac{x_1}{h}$.
2. For the diminished-image position the linear magnification is $m_2 = \dfrac{x_2}{h}$.
3. In Bessel's method the two magnifications are reciprocals: $m_1 \cdot m_2 = 1$.
4. Therefore $\dfrac{x_1}{h}\cdot \dfrac{x_2}{h} = 1 \Rightarrow h^{2} = x_1 x_2 \Rightarrow h = \sqrt{x_1 x_2}$.

**Final answer:** (a) $\sqrt{x_1 x_2}$""",

    "wbjee-pyq-2010-phys-0037": r"""### Concept
**Wave Optics → Young's double-slit experiment.** The fringe width in Young's double-slit experiment is $\beta = \dfrac{\lambda D}{d}$, where $\lambda$ is the wavelength of light **in the medium**. When the whole arrangement is immersed in a liquid of refractive index $n$, the wavelength of light in the liquid becomes $\lambda' = \dfrac{\lambda}{n}$, so the fringe width decreases.

### Solution
1. In air (or vacuum) the fringe width is $\beta = \dfrac{\lambda D}{d}$.
2. In a liquid of refractive index $n$, the wavelength of the light reduces to $\lambda' = \dfrac{\lambda}{n}$ ($\lambda$ being the wavelength in air/vacuum).
3. The new fringe width is $\beta' = \dfrac{\lambda' D}{d} = \dfrac{(\lambda/n)D}{d} = \dfrac{1}{n}\cdot \dfrac{\lambda D}{d}$.
4. Hence $\beta' = \dfrac{\beta}{n}$.

**Final answer:** (d) $\frac{\beta}{n}$""",

    "wbjee-pyq-2010-chem-0044": r"""### Concept
**Biomolecules → Vitamins.** Vitamin C is chemically **ascorbic acid** ($C_6H_8O_6$), a water-soluble vitamin. Citric acid and lactic acid are simple carboxylic/hydroxy acids and are not vitamins; paracetamol is an analgesic drug, not a vitamin.

### Solution
1. Vitamin C is chemically ascorbic acid ($C_6H_8O_6$), a water-soluble vitamin.
2. Citric acid is a tricarboxylic acid found in citrus fruits; lactic acid is a hydroxy acid — neither is vitamin C.
3. Paracetamol is an analgesic/antipyretic drug, not a vitamin.
4. Hence vitamin C is ascorbic acid.

**Final answer:** (d) Ascorbic acid""",

    "wbjee-pyq-2010-chem-0047": r"""### Concept
**Chemical Bonding → Hybridisation.** The hybridisation of the central atom is obtained from its steric number (number of bond pairs + number of lone pairs). In $\mathrm{PCl_5}$, phosphorus has 5 bond pairs and 0 lone pairs, so the steric number is 5, which corresponds to $\mathrm{sp^3d}$ hybridisation and a trigonal-bipyramidal geometry.

### Solution
1. In $\mathrm{PCl_5}$ the central P atom forms 5 bond pairs and has no lone pair.
2. Steric number $= 5 + 0 = 5$.
3. Steric number 5 corresponds to $\mathrm{sp^3d}$ hybridisation (trigonal bipyramidal geometry).
4. $\mathrm{dsp^3}$ corresponds to square-pyramidal/see-saw-type arrangements, and $\mathrm{sp^3d^2}$ / $\mathrm{d^2sp^3}$ to octahedral — not the geometry of $\mathrm{PCl_5}$.

**Final answer:** (a) $\mathrm{sp}^3 \mathrm{~d}$""",

    "wbjee-pyq-2010-chem-0056": r"""### Concept
**Periodicity → Nature of oxides.** Moving across a period from left to right, the metallic character decreases and the acidic character increases, so the **basic character of oxides decreases from left to right**. Moving down a group, the metallic character increases, so the **basic character of oxides increases from top to bottom**.

### Solution
1. On the left of the periodic table, elements are metallic and form basic oxides; on the right, non-metallic elements form acidic oxides.
2. Hence, moving from left to right across a period, the basic character of oxides decreases (acidity increases).
3. Moving down a group, metallic character increases, so the basic character of the oxides increases.
4. Therefore the basic character of oxides decreases from left to right and increases from top to bottom.

**Final answer:** (c) decreases from left to right and increases from top to bottom""",

    "wbjee-pyq-2010-chem-0058": r"""### Concept
**Coordination Compounds → Haem in hemoglobin.** Hemoglobin is the oxygen-carrying protein of red blood cells. Each haem group in hemoglobin contains a central iron ion in the **ferrous** (+2) state, $\mathrm{Fe^{2+}}$, which is the site that binds molecular oxygen.

### Solution
1. Hemoglobin contains haem prosthetic groups, each with a central iron ion.
2. The iron in the haem of hemoglobin is in the +2 (ferrous, $\mathrm{Fe^{2+}}$) state.
3. This $\mathrm{Fe^{2+}}$ binds $O_2$; oxidation to $\mathrm{Fe^{3+}}$ (methemoglobin) impairs oxygen transport.
4. $\mathrm{Zn^{2+}}$, $\mathrm{Co^{2+}}$ and $\mathrm{Cu^{2+}}$ are not the metal ion present in hemoglobin.

**Final answer:** (a) $\mathrm{Fe}^{2+}$""",

    "wbjee-pyq-2010-chem-0062": r"""### Concept
**Isolation of metals → Abundance in the earth's crust.** Aluminium is the most abundant metal in the earth's crust (about $8\%$ by mass), occurring mainly as bauxite ($\mathrm{Al_2O_3}$). Among the metals listed, aluminium has the largest crustal abundance.

### Solution
1. The most abundant metal in the earth's crust is aluminium (about $8\%$ by mass), found mainly as bauxite.
2. Calcium, magnesium and sodium are all less abundant in the earth's crust than aluminium.
3. Therefore, among the given choices, aluminium has the largest abundance in the earth's crust.

**Final answer:** (a) Aluminium""",

    "wbjee-pyq-2010-chem-0065": r"""### Concept
**Hydrogen → Ortho- and para-hydrogen.** Ortho-hydrogen and para-hydrogen are nuclear-spin isomers of the $\mathrm{H_2}$ molecule. They differ only in the relative orientation of the nuclear spins of the two protons. Because their electronic structure is identical, their **chemical properties are identical**, but their rotational energy levels differ, so their **physical properties** (thermal conductivity, specific heat, boiling point, etc.) differ.

### Solution
1. Ortho- and para-hydrogen are nuclear-spin isomers of $\mathrm{H_2}$; they differ only in the relative spin orientation of the two protons.
2. Since the electronic structure is the same in both, their chemical properties are identical.
3. Their rotational energy levels differ, so their physical properties (e.g. thermal conductivity, specific heat) are different.
4. Hence they have identical chemical properties but different physical properties.

**Final answer:** (a) Identical chemical properties but different physical properties""",

    "wbjee-pyq-2010-chem-0079": r"""### Concept
**Structure of Atom → Sommerfeld's modification.** Sommerfeld (1916) generalised Bohr's circular orbits to **elliptical orbits**. The electron revolves in an ellipse with the nucleus at one focus; the trajectory is a closed ellipse-like curve that is **narrower at the perihelion** (point of closest approach to the nucleus) and **flatter at the aphelion** (point of farthest distance). Bohr's orbits were circular; Sommerfeld introduced ellipses along with relativistic corrections.

### Solution
1. Bohr assumed the electron to move in circular orbits; Sommerfeld generalised these to elliptical orbits.
2. The electron trajectory is an ellipse with the nucleus at one of its foci.
3. The ellipse is narrower at the perihelion (nearest point to the nucleus) and flatter at the aphelion (farthest point) — i.e. a closed ellipse-like curve.
4. This matches option (b). (A loop on a spherical surface and a rosette do not describe Sommerfeld's elliptical trajectory.)

**Final answer:** (b) a closed ellipse - like curve, narrower at the perihelion position and flatter at the aphelion position

> **Key-note (School-Connect):** The stored key for this question points to option (c), but the standard/WBJEE-accepted answer is (b). This solution is written for the correct option (b); please correct the stored `correctOptionIndex` from 2 to 1.""",

    "wbjee-pyq-2011-chem-0057": r"""### Concept
**Environmental Chemistry → Formation of the ozone layer.** The ozone layer forms naturally in the stratosphere when ultraviolet (UV) radiation from the sun dissociates oxygen molecules into oxygen atoms, which then combine with other $\mathrm{O_2}$ molecules to form ozone, $\mathrm{O_3}$.

### Solution
1. In the stratosphere, ultraviolet (UV) radiation from the sun splits oxygen molecules: $\mathrm{O_2} \xrightarrow{h\nu} 2\mathrm{O}$.
2. The free oxygen atoms combine with other oxygen molecules: $\mathrm{O} + \mathrm{O_2} \rightarrow \mathrm{O_3}$, forming ozone.
3. Thus the ozone layer forms naturally by the interaction of UV radiation with oxygen.
4. CFCs actually **destroy** ozone in the stratosphere; IR radiation and water vapour do not form the ozone layer.

**Final answer:** (b) the interaction of UV radiation with oxygen""",
}


def main():
    qs = json.load(open(PATH, encoding="utf8"))
    by_id = {q["id"]: q for q in qs}
    dry = "--dry" in sys.argv
    applied = 0
    skipped_not_stub = 0
    missing = []
    for qid, expl in FIXES.items():
        q = by_id.get(qid)
        if q is None:
            missing.append(qid)
            continue
        if (q.get("explanation") or "").strip() != STUB:
            skipped_not_stub += 1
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
        with open(PATH, "w", encoding="utf8") as f:
            json.dump(qs, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print(f"applied={applied} skipped_not_stub={skipped_not_stub} missing_ids={missing}")
    if dry:
        print("(dry-run: file not written)")


if __name__ == "__main__":
    main()
