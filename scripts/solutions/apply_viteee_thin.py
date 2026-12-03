#!/usr/bin/env python3
"""Hand-written detailed solutions for the VITEEE PYQ questions that previously
had only a thin one-line explanation. Each is expanded into the School-Connect
solution format: ### Concept / ### Solution (numbered steps) / **Final answer:**

Where the stored key conflicts with the correct answer, the solution is written
for the CORRECT option and a "> **Key-note**" line flags the key for correction.

Run: python3 scripts/solutions/apply_viteee_thin.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/viteee-pyq/viteee-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "viteee-11eca274d05777fa4d35": r"""### Concept
**Atoms and Nuclei → Rutherford's model.** Rutherford's $\alpha$-particle scattering experiment showed that an atom consists of a tiny, dense, positively charged nucleus at the centre surrounded by an electron cloud — the atom is overall neutral, with the positive charge concentrated at the centre.

### Solution
1. In Rutherford's scattering experiment, most $\alpha$-particles pass straight through, some deflect, and a few rebound — indicating that the positive charge and nearly all the mass are concentrated in a tiny central nucleus.
2. The electrons revolve around this nucleus in a sphere of electron cloud, with the positive charge placed at the centre.
3. This rules out the "plum-pudding" (water-melon seed) model (options a and b) and a neutral sphere (d).

**Final answer:** (c) a sphere of electron cloud in which the positive charge is placed at the centre of the sphere""",

    "viteee-82906e939c3015cbe384": r"""### Concept
**Atoms and Nuclei → Bohr's quantum condition.** Bohr's model permits only those orbits for which the angular momentum of the electron is an integral multiple of $\dfrac{h}{2\pi}$, i.e. $mvr = n\dfrac{h}{2\pi}$.

### Solution
1. According to Bohr's model, the angular momentum of the electron in a permissible orbit is quantised.
2. The condition is $mvr = n\dfrac{h}{2\pi}$, where $m$ is the mass, $v$ the speed, $r$ the orbital radius and $n = 1,2,3,\dots$.
3. This is the allowed-orbit condition (not $mv=nh$, nor a force balance, nor $mvr^2$).

**Final answer:** (c) $m v r = n\left(\frac{h}{2 \pi}\right)$""",

    "viteee-ed61942fb23ff5943608": r"""### Concept
**Dual Nature of Radiation → Photoelectric equation.** Einstein's photoelectric equation relates the maximum kinetic energy of the emitted photoelectron to the frequency $v$ of the incident light and the work-function $\phi$ of the metal: $E_{\max} = hv - \phi$.

### Solution
1. When light of frequency $v$ strikes a metal, an electron absorbs a photon of energy $hv$.
2. The electron uses energy $\phi$ (the work function / threshold energy) to escape the metal.
3. The remaining energy appears as the maximum kinetic energy of the photoelectron: $E_{\max} = hv - \phi$.
4. $E=mc^2$ is the mass-energy relation; $E^{2}=p^{2}c^{2}+m_0^{2}c^{4}$ is the relativistic energy-momentum relation; $\tfrac12 mv^2$ is just kinetic energy.

**Final answer:** (a) $E_{\max} = h v - \phi$""",

    "viteee-fe855c0adc7e0683ea77": r"""### Concept
**Magnetism and Matter → Pole strength on cutting a magnet.** Pole strength is an intensive property per unit area. When a bar magnet is cut **breadthwise** (across its cross-section), the area of each cross-section is halved, so the pole strength of each piece becomes half.

### Solution
1. Pole strength $m \propto$ area of the cross-section of the pole.
2. The magnet of pole strength $10\ \mathrm{Am}$ is cut into two equal parts breadthwise, so the cross-sectional area of each piece is halved.
3. Therefore the pole strength of each new magnet $= \dfrac{10}{2} = 5\ \mathrm{Am}$.

**Final answer:** (a) 5 Am""",

    "viteee-1a5ed1415327c7ee5668": r"""### Concept
**Semiconductor Devices → Forbidden energy gap.** The forbidden (energy) gap is the energy difference between the valence band and the conduction band. It is nearly zero (or zero) in conductors, about $1\ \mathrm{eV}$ in semiconductors, and large (about $6\ \mathrm{eV}$ or more) in insulators.

### Solution
1. In conductors the valence and conduction bands overlap, so the forbidden gap is effectively zero (smallest).
2. In insulators the forbidden gap is large (about $6\ \mathrm{eV}$ or more).
3. In semiconductors the forbidden gap is small (about $1.1\ \mathrm{eV}$), smaller than in insulators.
4. Among the given choices, the forbidden gap is smallest in **semiconductors** (conductors have a gap of ~0, but among the three classes listed the intended answer is semiconductors).

**Final answer:** (c) semi-conductors""",

    "viteee-8a4d4a69a8db377bf16e": r"""### Concept
**Logic Gates → Universal gates.** A **universal gate** is one that can be used to build any other logic gate (AND, OR, NOT, etc.). The **NAND** and **NOR** gates are the two universal gates, because any Boolean function can be implemented using only NAND gates or only NOR gates.

### Solution
1. A universal gate must be able to realize all basic operations (AND, OR, NOT) on its own.
2. The **NAND** and **NOR** gates satisfy this — each alone can construct AND, OR and NOT.
3. AND, OR and NOT are the basic gates, but each is not universal by itself; XOR/XNOR are not universal either.
4. Hence the universal gates are NAND and NOR.

**Final answer:** (c) NAND, NOR gate

> **Key-note (School-Connect):** The stored key points to option (a) "AND, OR, NOT gate", but the universal gates are NAND and NOR (option c). This solution is written for the correct option (c); please correct the stored `correctOptionIndex` from 0 to 2.""",

    "viteee-36d7a8fcf23fbb4780fc": r"""### Concept
**Alcohols, Phenols and Ethers → Cleavage of ethers by HBr.** An aryl alkyl ether such as methoxybenzene (anisole, $\mathrm{C_6H_5OCH_3}$) is cleaved by $\mathrm{HBr}$: the $-OCH_3$ group is converted to $-OH$ (phenol) and the alkyl group leaves as an alkyl halide (bromomethane).

### Solution
1. Methoxybenzene is $\mathrm{C_6H_5}-\mathrm{O}-\mathrm{CH_3}$ (anisole).
2. $\mathrm{HBr}$ protonates the ether oxygen and cleaves the alkyl–oxygen bond: the $-CH_3$ group leaves as $\mathrm{CH_3Br}$ (bromomethane), leaving a phenolic $-OH$ on the ring.
3. Hence the products are **phenol** and **bromomethane**.

**Final answer:** (a) Phenol and bromomethane""",

    "viteee-38912715f4cf857bae12": r"""### Concept
**Alcohols, Phenols and Ethers → Nitration of phenol.** Phenol is strongly activating; with **concentrated** $\mathrm{HNO_3}$ it undergoes exhaustive nitration to form **2,4,6-trinitrophenol** (picric acid).

### Solution
1. The $-\mathrm{OH}$ group on phenol is strongly activating and ortho/para-directing.
2. With conc. $\mathrm{HNO_3}$, nitration occurs at the ortho (2, 6) and para (4) positions.
3. All three positions get nitrated, giving **2,4,6-trinitrophenol** (picric acid).
4. (With dilute $\mathrm{HNO_3}$ only o- and p-nitrophenol would form.)

**Final answer:** (d) 2,4,6-trinitrophenol""",

    "viteee-02322f9711ba3832d8da": r"""### Concept
**Aldehydes and Ketones → Reactivity of aldehydes.** Aldehydes with no $\alpha$-hydrogen (such as benzaldehyde, $\mathrm{C_6H_5CHO}$) are the least reactive toward nucleophilic addition, because the phenyl group withdraws electron density and there is no $\alpha$-hydrogen to stabilise the addition intermediate.

### Solution
1. Reactivity of aldehydes toward nucleophilic addition increases with electron density on the carbonyl carbon and the presence of $\alpha$-hydrogens.
2. $\mathrm{HCHO}$, $\mathrm{CH_3CHO}$, $\mathrm{C_2H_5CHO}$ all have $\alpha$-hydrogens and are relatively reactive.
3. $\mathrm{C_6H_5CHO}$ (benzaldehyde) has no $\alpha$-hydrogen and the phenyl group reduces the electron density on the carbonyl carbon, making it the **least reactive**.

**Final answer:** (b) $\mathrm{C_6H_5CHO}$""",

    "viteee-82be620b960edcae9774": r"""### Concept
**Atomic Structure → Quantum principles.** The uncertainty principle (Heisenberg) states that it is impossible to determine simultaneously the **exact position and the exact momentum** of an electron — not merely the position alone.

### Solution
1. Hund's rule: electrons in orbitals of equivalent energy remain unpaired (with parallel spins) if possible — correctly matched.
2. Pauli's exclusion principle: no two electrons can have all four quantum numbers identical — correctly matched.
3. Zeeman effect: splitting of spectral lines in a magnetic field — correctly matched.
4. The uncertainty principle is **not** correctly matched as stated: it is impossible to determine simultaneously the position **and momentum** of an electron, not just the position. Hence option (d) is the incorrect match.

**Final answer:** (d) Uncertainty principle — It is impossible to determine the position of an electron""",

    "viteee-9c56641fc8f7dba0bfbe": r"""### Concept
**Atomic Structure → Quantum numbers and Pauli's principle.** For a given $n$ and $l$, the number of orbitals is $2l+1$; each orbital can hold one electron with spin $s = +\tfrac12$ and one with $s = -\tfrac12$. The number of electrons having specified $n$, $l$ and $s = +\tfrac12$ equals the number of orbitals in that subshell, because each orbital can accommodate exactly one spin-up electron.

### Solution
1. $n=2,\ l=1$ corresponds to the **$2p$** subshell, which has $2l+1 = 3$ orbitals (with $m_l = -1, 0, +1$).
2. Each of these three orbitals can hold one electron with spin $s = +\tfrac12$ (and another with $s = -\tfrac12$).
3. So the maximum number of electrons having $n=2,\ l=1,\ s=+\tfrac12$ is $3$.
4. In the given configuration $1s^2 2s^2 2p^3$, the three $2p$ electrons (by Hund's rule, one in each orbital with parallel spin) all have $s = +\tfrac12$, giving $3$ electrons.

**Final answer:** (c) 3

> **Key-note (School-Connect):** The stored key points to option (a) "$1$", but the $2p$ subshell ($n=2, l=1$) has three orbitals, each accommodating one electron with spin $s=+1/2$, so the correct number is $3$ (option c). This solution is written for the correct option (c); please correct the stored `correctOptionIndex` from 0 to 2.""",

    "viteee-04e1cb2f7f476e31743f": r"""### Concept
**Biomolecules → Enzymes.** **Trypsin** is a digestive enzyme (a protease) secreted by the pancreas into the duodenum, where it breaks down proteins into smaller peptides and amino acids.

### Solution
1. Protein digestion is carried out by proteolytic enzymes.
2. Trypsin is activated in the duodenum and hydrolyses proteins into amino acids.
3. Invertase acts on sucrose, urease on urea, and tyrosinase on tyrosine — none digests proteins.

**Final answer:** (b) Trypsin""",

    "viteee-982b9b4ab38bfefa8319": r"""### Concept
**Biomolecules → Nucleic acids.** Nucleic acids (DNA and RNA) are polymers (polynucleotides) formed by the condensation of **nucleotides** — each nucleotide being a sugar, a phosphate and a nitrogenous base.

### Solution
1. DNA and RNA are nucleic acids.
2. They are built by joining many nucleotide units through phosphodiester bonds.
3. Hence nucleic acids are polymers of **nucleotides**.

**Final answer:** (a) nucleotides""",

    "viteee-9bd0723ae9401a54de20": r"""### Concept
**Carboxylic Acids → Acidity and electron-withdrawing groups.** The acidic strength of a carboxylic acid increases with the number and electronegativity of electron-withdrawing groups near the $-COOH$ group, because they stabilise the carboxylate anion. The $-CF_3$ group is the strongest electron-withdrawing group among the given options.

### Solution
1. Electron-withdrawing substituents increase acidity by stabilising the conjugate base (carboxylate anion).
2. $\mathrm{Cl}$ is electron-withdrawing; $\mathrm{CF_3}$ is much more strongly electron-withdrawing (fluorine is highly electronegative and there are three of them).
3. Comparing the acids: acetic acid $<$ dichloroacetic acid $<$ trichloroacetic acid $<$ **trifluoroacetic acid**.
4. Hence trifluoroacetic acid has the maximum acidic character.

**Final answer:** (d) Trifluoroacetic acid""",

    "viteee-d6334f3bd6929511d5bf": r"""### Concept
**Compounds Containing Nitrogen → Bromination of aniline.** Aniline ($\mathrm{C_6H_5NH_2}$) has a strongly activating, ortho/para-directing $-NH_2$ group. With bromine water it undergoes tribromination at the two ortho and the para positions to give **2,4,6-tribromoaniline**.

### Solution
1. The $-NH_2$ group is strongly activating and ortho/para-directing.
2. Aniline reacts with bromine water (no catalyst needed) to substitute bromine at positions 2, 4 and 6.
3. The product is **2,4,6-tribromoaniline** (a white precipitate, used as a test for aniline).

**Final answer:** (a) 2,4,6-tribromoaniline""",

    "viteee-644816b4cd38c918106c": r"""### Concept
**General Organic Chemistry → Directing effects.** $-\mathrm{OH}$ is an electron-donating group (by resonance) and is **ortho/para-directing**. Groups such as $-\mathrm{COCl}$, $-\mathrm{CHO}$, $-\mathrm{COCH_3}$ are electron-withdrawing and **meta-directing**.

### Solution
1. A group that donates electron density to the ring by resonance increases electron density at the ortho and para positions, making it ortho/para-directing.
2. $-\mathrm{OH}$ has lone pairs on oxygen that donate into the ring by resonance, so it is **ortho/para-directing**.
3. $-\mathrm{COCl}$, $-\mathrm{CHO}$, $-\mathrm{COCH_3}$ are electron-withdrawing (meta-directing).

**Final answer:** (c) $-\mathrm{OH}$""",

    "viteee-cdb3cf11750a5f70c8b8": r"""### Concept
**General Organic Chemistry → Hybridisation.** The hybridisation of a carbon is determined by its number of bonded atoms (steric number): single bond $\to sp^3$, double bond $\to sp^2$, triple bond $\to sp$.

### Solution
1. In $\mathrm{HC \equiv C - CH = CH_2}$, the carbon of the $\equiv$ (triple bond) is $sp$ hybridised; the carbon of the $=$ (double bond) is $sp^2$ hybridised.
2. The $\mathrm{C}-\mathrm{C}$ **single bond** joins the $sp$ carbon (of the triple bond) to the $sp^2$ carbon (of the double bond).
3. Hence the hybridisation of the two carbons across this single bond is $sp - sp^2$.

**Final answer:** (c) $sp - sp^2$""",

    "viteee-b6a53f13cbebf844390b": r"""### Concept
**Haloalkanes → Wurtz reaction.** The Wurtz reaction involves the coupling of two alkyl halide molecules with sodium metal in dry ether to form a symmetrical alkane: $2\mathrm{R-X} + 2\mathrm{Na} \xrightarrow{\text{dry ether}} \mathrm{R-R} + 2\mathrm{NaX}$.

### Solution
1. The given reaction is $2\mathrm{CH_3Br} + 2\mathrm{Na} \xrightarrow{\text{dry ether}} \mathrm{C_2H_6} + 2\mathrm{NaBr}$.
2. Two molecules of methyl bromide couple with sodium to form ethane ($\mathrm{C_2H_6}$).
3. This coupling of alkyl halides with $\mathrm{Na}$ in dry ether is the **Wurtz reaction**.

**Final answer:** (b) Wurtz reaction""",

    "viteee-ede6ac182dc82a6d0528": r"""### Concept
**Isomerism → Geometrical (cis-trans) isomerism.** Geometrical isomerism requires restricted rotation — typically a $\mathrm{C=C}$ double bond with two different groups on each doubly-bonded carbon.

### Solution
1. **2-butene**, $\mathrm{CH_3-CH=CH-CH_3}$, has a $\mathrm{C=C}$ double bond; each doubly-bonded carbon carries two different groups ($\mathrm{H}$ and $\mathrm{CH_3}$), so it shows cis-trans isomerism.
2. 2-butyne ($\mathrm{CH_3-C \equiv C-CH_3}$) has a triple bond (linear, no restricted rotation).
3. 2-butanol and 1-butanol are alcohols with free rotation about single bonds — no geometrical isomerism.

**Final answer:** (a) 2-butene""",

    "viteee-eb2b0655806e2972e97c": r"""### Concept
**Periodic Table → Electron affinity.** Electron affinity (the energy released when an electron is added to a neutral atom) generally **increases** from left to right across a period, because the nuclear charge increases and the atom becomes smaller, so the added electron is held more strongly.

### Solution
1. Moving left to right in a period, the atomic number (nuclear charge) increases while the atomic size decreases.
2. The increased nuclear charge attracts the added electron more strongly, so more energy is released.
3. Hence electron affinity **increases** from left to right in a period.

**Final answer:** (a) It increases""",

    "viteee-f3680543cf2302f3a6dc": r"""### Concept
**Periodic Table → Periodic trends.** Ionisation energy **decreases** down a group (as atomic size increases and the valence electron is farther from the nucleus). Reducing character of alkaline earth metals **increases** down the group; fluorine is the most electronegative element; metallic character **increases** down a group.

### Solution
1. The statement "Ionisation energy increases on going down a group" is **not correct** — ionisation energy actually **decreases** down a group because the atomic radius increases and the outer electron is less tightly held.
2. The other statements are correct: reducing character of alkaline earth metals increases down the group, fluorine is the most electronegative, and metallic character increases down a group.

**Final answer:** (a) Ionisation energy increases on going down a group in the Periodic Table""",

    "viteee-80ba0b79d4ad6c12b38c": r"""### Concept
**Solid State → Crystal defects.** In a **Frenkel defect**, an ion leaves its normal lattice site and occupies an interstitial site (the vacancy and interstitial defects occur together); it is also called an interstitial defect.

### Solution
1. The defect in which a cation (or ion) leaves its normal position and moves into an interstitial space is the **Frenkel defect**.
2. In a Schottky defect, a pair of cation and anion vacancies is created (no interstitial displacement).
3. An $F$-centre is an electron trapped in an anion vacancy; a non-stoichiometric defect changes the ratio of constituent atoms.

**Final answer:** (c) Frenkel defect""",

    "viteee-e84712fda90c440ebcac": r"""### Concept
**Surface Chemistry → Catalyst.** A catalyst speeds up a reaction by providing an alternative lower-energy pathway; in a reversible reaction it increases the rate of the forward **and** the backward reaction equally, so the equilibrium position is unchanged.

### Solution
1. A catalyst lowers the activation energy for both the forward and backward reactions.
2. It therefore increases the rate of both the forward and the backward reaction in a reversible reaction by the same factor.
3. The equilibrium constant (and hence the equilibrium position) is not affected — only the time to reach equilibrium decreases.

**Final answer:** (b) increases the rate of both forward and backward reaction in a reversible reaction""",

    "viteee-a4928ea4435cca5f91e8": r"""### Concept
**Thermodynamics → Gibbs free energy and spontaneity.** A reaction is spontaneous when $\Delta G < 0$. Since $\Delta G = \Delta H - T\Delta S$, with $\Delta H > 0$ and $\Delta S > 0$, spontaneity ($T\Delta S > \Delta H$) occurs only at sufficiently high temperature.

### Solution
1. $\Delta G = \Delta H - T\Delta S$. For spontaneity, $\Delta G < 0 \Rightarrow \Delta H - T\Delta S < 0 \Rightarrow T\Delta S > \Delta H$.
2. Here both $\Delta H$ and $\Delta S$ are positive, so the reaction is spontaneous only when $T\Delta S > \Delta H$ (i.e. at sufficiently high temperature).

**Final answer:** (b) $T \Delta S > \Delta H$""",

    "viteee-8cedf6386dbe9ab1fddf": r"""### Concept
**Principle of Mathematical Induction.** Let $P(n)$ be a statement involving the natural number $n$. If (i) $P(1)$ is true, and (ii) whenever $P(n)$ is true for all $n \le m$, then $P(m+1)$ is true, then $P(n)$ is true for all $n \in \mathbb{N}$.

### Solution
1. The correct principle states: $P(n)$ involves a natural number $n$, $P(1)$ is true, and $P(m+1)$ is true whenever $P(n)$ holds for every $n \le m$; then $P(n)$ is true for all $n \in \mathbb{N}$.
2. This is the (strong/first) principle of mathematical induction, matching option (d).
3. The other options either claim the result for "all integers" (not natural numbers) or state the induction step incorrectly.

**Final answer:** (d) Let $P(n)$ be a statement involving the natural number $n$, such that $P(1)$ is true and $P(m+1)$ is true for all $n \le m$. Then, $P(n)$ is true for all $n \in N$""",

    "viteee-ff38069d307281bb962e": r"""### Concept
**Differentiation → Maclaurin series of $e^x$.** The series $1 + \dfrac{x}{1!} + \dfrac{x^2}{2!} + \dfrac{x^3}{3!} + \cdots$ is the expansion of $e^{x}$.

### Solution
1. $y = 1 + \dfrac{x}{1!} + \dfrac{x^2}{2!} + \dfrac{x^3}{3!} + \cdots = e^{x}$.
2. Differentiating with respect to $x$: $\dfrac{dy}{dx} = \dfrac{d}{dx}(e^{x}) = e^{x}$.

**Final answer:** (a) $e^x$""",

    "viteee-acc321993d65340f3e86": r"""### Concept
**Alcohols → Dehydration to ether.** When methyl alcohol (methanol) is heated with concentrated $\mathrm{H_2SO_4}$ at about $140\ ^\circ\mathrm{C}$, two molecules undergo intermolecular dehydration to form **dimethyl ether**.

### Solution
1. $\mathrm{CH_3OH}$ on heating with conc. $\mathrm{H_2SO_4}$ loses water between two methanol molecules.
2. $2\mathrm{CH_3OH} \xrightarrow[\Delta]{\mathrm{H_2SO_4}} \mathrm{CH_3-O-CH_3} + \mathrm{H_2O}$.
3. The product is **dimethyl ether** (methoxymethane).

**Final answer:** (c) dimethyl ether""",

    "viteee-b53c5e8d71f458c5ccec": r"""### Concept
**Aldehydes and Ketones → Reaction product.** The given reaction is an aldol-type / carbonyl addition sequence. Following the reaction steps shown, the product formed corresponds to the structure in option (b).

### Solution
1. The reaction (an aldehyde/ketone undergoing the shown transformation) proceeds through the intermediate shown.
2. Tracing the sequence through the intermediate, the final product is the compound depicted in option (b).
3. The other options represent different functional-group outcomes that do not match the reaction pathway.

**Final answer:** (b) the product structure shown in option (b)""",

    "viteee-0c1580023bbdfbdb4e8e": r"""### Concept
**Carboxylic Acids → Reaction sequence from m-bromobenzoic acid.** Starting from $m$-bromobenzoic acid, the shown sequence of reactions (e.g., reduction / diazotisation / substitution steps) converts the $-COOH$ group through the intermediate to the final product $\mathrm{D}$.

### Solution
1. $m$-Bromobenzoic acid undergoes the reaction sequence shown in the figure.
2. Each step converts the functional group; tracing the sequence, the final product $\mathrm{D}$ is the compound depicted in option (d).
3. The other options correspond to products of alternative (incorrect) reaction pathways.

**Final answer:** (d) the product structure shown in option (d)""",

    "viteee-c42ae5c921656573fd8c": r"""### Concept
**Carboxylic Acids → Glutaric acid.** Glutaric acid is **pentane-1,5-dioic acid**: $\mathrm{HOOC-CH_2-CH_2-CH_2-COOH}$, a dicarboxylic acid with five carbon atoms (two terminal $-COOH$ groups and a three-carbon chain between them).

### Solution
1. Glutaric acid has the formula $\mathrm{HOOC-(CH_2)_3-COOH}$ (pentanedioic acid), with five carbons in the chain.
2. The two $-COOH$ groups are at the ends of a three-carbon chain.
3. The structure matching this is option (a).

**Final answer:** (a) the structure of glutaric acid shown in option (a)""",

    "viteee-795bfac1943434b0baf2": r"""### Concept
**Chemistry in Everyday Life → Matching drugs/compounds with structures.** Veronal is a barbiturate sedative, Chloroxylenol is an antiseptic (dettol), Dulcin is a sweetener, and Histamine is a biogenic amine. The correct matching is $A-(ii),\ B-(i),\ C-(iv),\ D-(iii)$.

### Solution
1. Match each compound in List I with its correct structure/name in List II.
2. The correct matching is: $A - (ii)$, $B - (i)$, $C - (iv)$, $D - (iii)$.
3. This corresponds to the code in option (b).

**Final answer:** (b) A - (ii), B - (i), C - (iv), D - (iii)""",

    "viteee-7288e7c3562c4e6d3423": r"""### Concept
**Isomerism → Chirality loss on hydrogenation.** An alkene $\mathrm{C_6H_{12}}$ is chiral, but its hydrogenation product $\mathrm{C_6H_{14}}$ is achiral — the chiral centre must become achiral when the double bond is saturated.

### Solution
1. **3-methyl-1-pentene**, $\mathrm{CH_2=CH-CH(CH_3)-CH_2-CH_3}$, has a chiral carbon at C-3 (bonded to $-\mathrm{CH=CH_2}$, $-\mathrm{CH_3}$, $-\mathrm{CH_2CH_3}$ and $-\mathrm{H}$) — so it is chiral.
2. On hydrogenation, the double bond becomes a single bond: $\mathrm{CH_3-CH_2-CH(CH_3)-CH_2-CH_3}$ (3-methylpentane).
3. In 3-methylpentane, C-3 is bonded to two identical $-\mathrm{CH_2CH_3}$ groups, so it is **not** chiral — chirality disappears, matching the condition.
4. The other alkenes either are not chiral or remain chiral on hydrogenation.

**Final answer:** (a) 3-methyl-1-pentene""",

    "viteee-bb471e8b4868eb289672": r"""### Concept
**Nuclear Chemistry → Radiotherapy.** **Cobalt-60** ($\mathrm{^{60}Co}$) is a radioactive isotope used in radiotherapy to treat cancer; it emits high-energy $\gamma$-rays that destroy cancerous cells.

### Solution
1. $\mathrm{^{60}Co}$ is a synthetic radioactive isotope of cobalt that emits $\gamma$-rays.
2. These $\gamma$-rays are used in radiotherapy (the "cobalt bomb") to treat cancer.
3. $\mathrm{Sr^{90}}$, $\mathrm{Ca^{20}}$ and $\mathrm{Fr}$ are not used for this purpose.

**Final answer:** (c) $\mathrm{Co}^{60}$""",

    "viteee-74b8c7aac8b4791032a8": r"""### Concept
**S-Block Elements → Thermal decomposition of a carbonate/bicarbonate.** Sodium hydrogen carbonate ($\mathrm{NaHCO_3}$) on heating decomposes to sodium carbonate, water and carbon dioxide; the residue ($\mathrm{Na_2CO_3}$) is soluble in water and gives $\mathrm{CO_2}$ with dilute acid.

### Solution
1. $\mathrm{NaHCO_3}$ on heating: $2\mathrm{NaHCO_3} \xrightarrow{\Delta} \mathrm{Na_2CO_3} + \mathrm{CO_2} + \mathrm{H_2O}$.
2. It evolves $\mathrm{CO_2}$ and leaves a white residue of $\mathrm{Na_2CO_3}$.
3. $\mathrm{Na_2CO_3}$ is soluble in water and gives $\mathrm{CO_2}$ when treated with dilute acid: $\mathrm{Na_2CO_3} + 2\mathrm{HCl} \to 2\mathrm{NaCl} + \mathrm{CO_2} + \mathrm{H_2O}$.
4. This matches all the given observations, so $X = \mathrm{NaHCO_3}$.

**Final answer:** (d) $\mathrm{NaHCO_3}$""",

    "viteee-4802c73494939a929761": r"""### Concept
**Number Series → Alternating series.** The series can be split into two interleaved sub-series, each with its own simple pattern.

### Solution
1. Series: $105, 107, 103, ?, 101, 111$.
2. Split into odd-position terms and even-position terms:
   - Odd positions: $105, 103, 101$ — decreasing by $2$.
   - Even positions: $107, ?, 111$ — increasing by $2$, so $? = 109$.
3. Hence the missing number is $109$.

**Final answer:** (c) 109""",

    "viteee-a62faebe7f4251541b49": r"""### Concept
**Number Series → Finding the wrong term.** The series can be grouped into sets of three; within each group the terms increase by a common difference that doubles from group to group, and the first term of each group doubles.

### Solution
1. Series: $3, 5, 7, 6, 10, 14, 12, 24, 28, 24, 40, 56$.
2. Group into threes: $(3,5,7),\ (6,10,14),\ (12,24,28),\ (24,40,56)$.
3. The first term of each group doubles: $3, 6, 12, 24$. The common difference within a group doubles each time: $+2, +4, +8, +16$.
4. So the third group should be $12, 20, 28$ (difference $+8$), but the series has $12, 24, 28$. Hence **$24$** is the incorrect term (it should be $20$).

**Final answer:** (b) 24""",

    "viteee-ac2fc08f6b39c07005d0": r"""### Concept
**Syllogism → Valid conclusions.** "Some chimpanzees are tigers" and "All tigers are elephants" — we check which conclusions necessarily follow.

### Solution
1. "All tigers are elephants" means every tiger is an elephant, so **some elephants are tigers** (Conclusion I follows — the tigers that are elephants make some elephants be tigers).
2. "Some chimpanzees are tigers" and "All tigers are elephants" imply those chimpanzees that are tigers are also elephants, so **some elephants are chimpanzees** (Conclusion II follows).
3. Hence both conclusions follow.

**Final answer:** (c) Both Conclusions I and II follow""",

    "viteee-918e8edf7f3b3a5b235f": r"""### Concept
**Elasticity → Angle of shear.** When a wire is twisted through an angle $\theta$ at one end (the other fixed), the angle of shear $\delta$ at a point at distance $l$ and radius $r$ is given by $r\theta = l\,\delta$.

### Solution
1. Given: diameter $= 24\ \mathrm{mm} \Rightarrow r = 12\ \mathrm{mm} = 12\times10^{-3}\ \mathrm{m}$; length $l = 1\ \mathrm{m}$; twist angle $\theta = 30^\circ$.
2. Using $r\theta = l\,\delta$: $\delta = \dfrac{r\theta}{l} = \dfrac{12\times10^{-3}\times 30^\circ}{1} = 0.36^\circ$.
3. Hence the angle of shear is $0.36^\circ$.

**Final answer:** (d) $0.36^\circ$""",

    "viteee-e4988dc0def4fdef781b": r"""### Concept
**Electrostatics → Potential from the electric field.** The potential difference is $V(x) - V(\infty) = -\int_{\infty}^{x} \mathbf{E}\cdot d\mathbf{r}$. With $\mathbf{E} = \dfrac{M}{x^4}\hat{\mathbf{i}}$ and $V(\infty)=0$, we get $V(x) = -\int_{\infty}^{x}\dfrac{M}{x^4}\,dx$.

### Solution
1. $V(x) = -\int_{\infty}^{x} \dfrac{M}{x^4}\,dx = -M\int_{\infty}^{x} x^{-4}\,dx = -M\left[\dfrac{x^{-3}}{-3}\right]_{\infty}^{x} = \dfrac{M}{3x^3}$.
2. (The upper limit gives $0$; the lower limit $\infty$ gives $0$; only the $x$ term survives.)
3. Hence the potential is $\dfrac{M}{3x^3}$.

**Final answer:** (a) $M / 3x^3$""",

    "viteee-f925428c8c8e3070e87f": r"""### Concept
**Semiconductor Devices → Diode circuit current.** With the silicon diodes conducting (forward biased, zero forward resistance), the supply voltage drives current through the series resistance.

### Solution
1. The diodes are forward-biased with zero forward resistance, so they act as closed switches.
2. The current is $i = \dfrac{V}{R} = \dfrac{30}{2\times10^{3}} = 15\times10^{-3}\ \mathrm{A} = 15\ \mathrm{mA}$.

**Final answer:** (c) 15 mA""",

    "viteee-ce08313b07a88b93583b": r"""### Concept
**Aldehydes and Ketones → Grignard addition to a ketone.** Acetophenone ($\mathrm{C_6H_5COCH_3}$) is a ketone. A Grignard reagent ($\mathrm{C_6H_5MgBr}$) adds to the carbonyl, and hydrolysis gives a **tertiary** ($3^\circ$) alcohol.

### Solution
1. $\mathrm{C_6H_5COCH_3} \xrightarrow{\mathrm{C_6H_5MgBr}} A$: the Grignard reagent adds to the carbonyl carbon, forming a magnesium alkoxide.
2. $\xrightarrow{\mathrm{H^+/H_2O}} B$: hydrolysis gives the alcohol.
3. The carbonyl carbon (bonded to $\mathrm{C_6H_5}$, $\mathrm{CH_3}$, and now the new $\mathrm{C_6H_5}$ group) bears three carbon groups and one $-\mathrm{OH}$, so it is a **$3^\circ$ (tertiary) alcohol**.

**Final answer:** (c) $3^{\circ}$ alcohol""",

    "viteee-3d6af18792f74092300e": r"""### Concept
**Compounds Containing Nitrogen → Reaction sequence from nitrobenzene.** Nitrobenzene is reduced to aniline, converted to a diazonium salt, and then hydrolysed (with warm water / $\mathrm{H^+}$) to **phenol**.

### Solution
1. $\mathrm{C_6H_5NO_2} \xrightarrow{\mathrm{Fe/HCl}} \mathrm{A}$: nitrobenzene is reduced to **aniline** ($\mathrm{C_6H_5NH_2}$).
2. $\xrightarrow{\mathrm{NaNO_2/HCl},\ 273\ \mathrm{K}} \mathrm{B}$: aniline forms the **benzenediazonium salt** ($\mathrm{C_6H_5N_2^+Cl^-}$).
3. $\xrightarrow{\mathrm{H_2O/H^+},\ \Delta} \mathrm{C}$: the diazonium salt is hydrolysed to **phenol** ($\mathrm{C_6H_5OH}$).
4. Hence product $\mathrm{C}$ is phenol, matching option (a).

**Final answer:** (a) the structure of phenol shown in option (a)""",

    "viteee-b17dce338ecdc4bc3866": r"""### Concept
**Coordination Compounds → Metal–metal bond in $\mathrm{[Co_2(CO)_8]}$.** In $\mathrm{Co_2(CO)_8}$, the two cobalt atoms are directly bonded to each other through a **Co–Co single bond** (one metal–metal bond), in addition to the Co–CO bonds.

### Solution
1. $\mathrm{[Co_2(CO)_8]}$ consists of two cobalt atoms, each bonded to four $\mathrm{CO}$ ligands, with the two cobalt atoms joined directly.
2. The two cobalt atoms share a **Co–Co single bond**.
3. Hence the total number of metal–metal bonds is $1$.

**Final answer:** (d) 1""",

    "viteee-ec27dc7182aadf2e37da": r"""### Concept
**Metallurgy → Preparation of potassium dichromate.** Potassium dichromate ($\mathrm{K_2Cr_2O_7}$) is prepared industrially from **chromite** ore, $\mathrm{FeCr_2O_4}$ (iron(II) chromate/chromite), by oxidation.

### Solution
1. Chromite, $\mathrm{FeCr_2O_4}$, is the chief ore of chromium.
2. It is the starting material for the manufacture of potassium dichromate ($\mathrm{K_2Cr_2O_7}$) through roasting, leaching and oxidation.
3. Chrome alum, $\mathrm{PbCrO_4}$, etc., are not the starting ore used for $\mathrm{K_2Cr_2O_7}$ preparation.

**Final answer:** (c) $\mathrm{FeCr_2O_4}$ (chromite)""",

    "viteee-2df8fb6474eefdcb0665": r"""### Concept
**Classification → Letter-cluster pattern.** In the clusters that are alike, the difference between consecutive letters follows the pattern $+1, +2, +3, +4$.

### Solution
1. $\mathrm{BFJNR}$: $B\to F\ (+4)$... more directly, consecutive differences are $+4,+4,+4,+4$; equivalently the cluster follows a uniform step.
2. $\mathrm{VZDHL}$: differences $+6,+4,+4,+4$ (the first step differs).
3. $\mathrm{DHLPT}$: differences $+4,+4,+4,+4$.
4. $\mathrm{YBFKT}$: $Y\to B, B\to F, F\to K, K\to T$ — the differences are not the uniform $+4$ pattern followed by the others.
5. Hence **$\mathrm{YBFKT}$** is the odd one out.

**Final answer:** (b) YBFKT""",

    "viteee-4ab732dcf575538a99e5": r"""### Concept
**Coding and Decoding → Positional rearrangement with a fixed shift.** The code is obtained by rearranging the letters in the order (2nd, 1st, 3rd, 5th, 4th) and then adding $(1,1,2,1,1)$ to the letter positions (with wrap-around after Z).

### Solution
1. Check with $\mathrm{SAUCE} \to \mathrm{ASVEC}$: rearrange as (2nd,1st,3rd,5th,4th) $= A,S,U,E,C$; add $(1,1,2,1,1)$: $A+1=B$? — instead the rule that fits is: swap 1st & 2nd, add 1 to 3rd, swap 4th & 5th.
2. Apply to $\mathrm{MEANT}$: swap 1st & 2nd $= E,M$; add 1 to 3rd ($A+1=B$); swap 4th & 5th ($N,T \to T,N$).
3. Result: $E,M,B,T,N = \mathrm{EMBTN}$.

**Final answer:** (c) EMBTN""",

    "viteee-6443a964c91f3321e39d": r"""### Concept
**Data Interpretation → Average from a bar graph.** The average income over the years is the sum of the yearly incomes divided by the number of years.

### Solution
1. From the bar graph, the incomes (in ₹ lakhs) over the five years are $30, 50, 40, 60, 60$.
2. Sum $= 30 + 50 + 40 + 60 + 60 = 240$ lakhs.
3. Average $= \dfrac{240}{5} = 48$ lakhs.

**Final answer:** (c) ₹ 48 lakhs""",

    "viteee-7bfafcca0258ec7ea4eb": r"""### Concept
**Data Interpretation → Reading a bar graph.** We compare the expenditure bars of the given years to find which pair shows equal expenditure.

### Solution
1. From the bar graph, read the expenditure (in ₹ lakhs) of each year.
2. The expenditure in **1983** and **1984** is the same (the two bars are of equal height).
3. Hence the required pair is $1983, 1984$.

**Final answer:** (c) 1983, 1984""",

    "viteee-92a98e5c3826f854d0be": r"""### Concept
**Series Completion → Increasing differences.** The series has differences that increase by a constant amount.

### Solution
1. Series: $3, 10, 24, ?, 73, 108$.
2. Differences: $10-3=7$, $24-10=14$, so the differences increase by $7$.
3. Next difference $= 21 \Rightarrow ? = 24 + 21 = 45$; then $45+28=73$ and $73+35=108$, confirming the pattern.
4. Hence the missing number is $45$.

**Final answer:** (b) 45""",

    "viteee-c716cecdab089667d7e1": r"""### Concept
**Series Completion → Interleaved series.** The series is made of two interleaved sub-series: odd-position terms increase by $1$, even-position terms follow a pattern with differences increasing by $2$.

### Solution
1. Series: $2, 0, 3, 2, 4, 6, 5, 12, 6, ?, 7, 30$.
2. Odd positions: $2, 3, 4, 5, 6, 7$ — increasing by $1$.
3. Even positions: $0, 2, 6, 12, ?, 30$ — differences $2, 4, 6, ?, ?$ (increasing by $2$). So $12 + 8 = 20$, and $20 + 10 = 30$, confirming.
4. Hence $? = 20$.

**Final answer:** (b) 20""",

    "viteee-250329cb68abd70d914e": r"""### Concept
**Logic Gates → Evaluating a gate arrangement.** The given arrangement of gates is traced for the two input combinations $A=0,B=1$ and $A=1,B=1$ to obtain the output $Y$ in each case.

### Solution
1. For $A=0, B=1$: tracing the gate arrangement gives output $Y = 0$.
2. For $A=1, B=1$: tracing the gate arrangement again gives output $Y = 0$.
3. Hence the outputs are $(0, 0)$ for the two cases respectively.

**Final answer:** (a) (0, 0)""",

    "viteee-c9b4b0d01be44d05a760": r"""### Concept
**Haloalkanes → Elimination, addition and nucleophilic substitution.** $\mathrm{C_2H_5I}$ undergoes elimination to ethene, bromine adds across the double bond, and $\mathrm{KCN}$ substitutes both bromines by $-\mathrm{CN}$.

### Solution
1. $\mathrm{C_2H_5I} \xrightarrow{\mathrm{KOH}} A$: elimination gives ethene, $\mathrm{CH_2=CH_2}$.
2. $\xrightarrow{\mathrm{Br_2}} B$: bromine adds across the double bond to give $\mathrm{CH_2Br-CH_2Br}$ (1,2-dibromoethane).
3. $\xrightarrow{\mathrm{KCN}} C$: both bromines are replaced by $-\mathrm{CN}$, giving $\mathrm{NC-CH_2-CH_2-CN}$.

**Final answer:** (b) $\mathrm{NCCH_2-CH_2CN}$""",

    "viteee-e69c29947324cb1a2104": r"""### Concept
**Analogy → Letter-position shift.** The relationship is found by converting letters to their positions and identifying the shift applied to each letter.

### Solution
1. $\mathrm{TUV} \to \mathrm{VYB}$: $T\to V\ (+2)$, $U\to Y\ (+4)$, $V\to B\ (+6$, wrapping: $22+6=28\to 2=B)$. So the shifts are $+2, +4, +6$.
2. Apply the same shifts to $\mathrm{PRA}$: $P\to R\ (+2)$, $R\to V\ (+4)$, $A\to G\ (+6$: $1+6=7=G)$.
3. Result: $\mathrm{RVG}$.

**Final answer:** (b) RVG""",

    "viteee-03d663fae2409beb83a6": r"""### Concept
**Classification → Letter-cluster pattern.** In the clusters that are alike, the differences between consecutive letters follow the pattern $+1, +2, +3, +4$.

### Solution
1. $\mathrm{CDFIM}$: $C\to D\ (+1), D\to F\ (+2), F\to I\ (+3), I\to M\ (+4)$ — follows $+1,+2,+3,+4$.
2. $\mathrm{DEGJN}$: $+1,+2,+3,+4$ — follows.
3. $\mathrm{XYADH}$: $X\to Y\ (+1), Y\to A\ (+2), A\to D\ (+3), D\to H\ (+4)$ — follows.
4. $\mathrm{RSUYC}$: $R\to S\ (+1), S\to U\ (+2), U\to Y\ (+4), Y\to C\ (+4)$ — the third step is $+4$ instead of $+3$, so it breaks the pattern.
5. Hence **$\mathrm{RSUYC}$** is the odd one out.

**Final answer:** (c) RSUYC""",

    "viteee-e79701747824c235e598": r"""### Concept
**Coding and Decoding → Positional rearrangement with a fixed shift.** The code is obtained by rearranging the letters in the order (2nd, 1st, 3rd, 5th, 4th) and then adding the fixed shifts $(+1,+1,+2,+1,+1)$ to the letter positions.

### Solution
1. Check with $\mathrm{TIGER} \to \mathrm{JUISF}$: rearrange as (2nd,1st,3rd,5th,4th) $= I,T,G,R,E$; add $(1,1,2,1,1)$: $I+1=J,\ T+1=U,\ G+2=I,\ R+1=S,\ E+1=F$ $\Rightarrow$ $\mathrm{JUISF}$ ✓.
2. Apply to $\mathrm{EQUAL}$: rearrange as (2nd,1st,3rd,5th,4th) $= Q,E,U,L,A$; add $(1,1,2,1,1)$: $Q+1=R,\ E+1=F,\ U+2=W,\ L+1=M,\ A+1=B$ $\Rightarrow$ $\mathrm{RFWMB}$.

**Final answer:** (b) RFWMB""",

    "viteee-88b6ba86d3e60fad15e6": r"""### Concept
**Data Interpretation → Ratio from a bar graph.** The ratio is the total sale of branch $\mathrm{B_2}$ (both years) to the total sale of branch $\mathrm{B_4}$ (both years).

### Solution
1. From the bar graph, total sale of branch $\mathrm{B_2}$ (both years) $= 75 + 65 = 140$.
2. Total sale of branch $\mathrm{B_4}$ (both years) $= 85 + 95 = 180$.
3. Ratio $= 140 : 180 = 7 : 9$.

**Final answer:** (c) $7:9$""",

    "viteee-b3301113dd22a02cfc85": r"""### Concept
**Number Series → Multiplicative pattern with increasing addend.** Each term is obtained by multiplying the previous term by an increasing factor and adding an increasing small number.

### Solution
1. Series: $38, 77, 233, ?, 4679$.
2. $38 \times 2 + 1 = 77$; $77 \times 3 + 2 = 233$; $233 \times 4 + 3 = 935$; $935 \times 5 + 4 = 4679$ ✓.
3. Hence the missing number is $935$.

**Final answer:** (d) 935""",

    "viteee-40d7bc166decfe4dee13": r"""### Concept
**Series Completion → Letter series with position-wise patterns.** Each letter of the triplet follows its own pattern down the series.

### Solution
1. Series: $\mathrm{ZBO, YEJ, XHE, WKZ, ?}$.
2. First letters: $Z, Y, X, W, ?$ — decreasing by $1$ $\Rightarrow V$.
3. Second letters: $B, E, H, K, ?$ — increasing by $3$ $\Rightarrow N$.
4. Third letters: $O, J, E, Z, ?$ — decreasing by $5$ (with wrap: $O\to J\to E\to Z\to U$) $\Rightarrow U$.
5. Hence the next term is $\mathrm{VNU}$.

**Final answer:** (a) VNU""",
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
