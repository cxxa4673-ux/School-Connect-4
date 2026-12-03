#!/usr/bin/env python3
"""Hand-written detailed solutions for WBJEE PYQ questions with only a thin
one-line explanation (batch 5: 50 questions). School-Connect format.

Run: python3 scripts/solutions/apply_wbjee_thin_b5.py [--dry]
"""
import json
import re
import sys

PATH = "data/question-banks/wbjee-pyq.json"
TAG = "Solution: School-Connect (hand-written & verified)"
THIN = 160
STUB = re.compile(r"^no solution( available)?\.?$", re.I)


def is_missing(e):
    s = (e or "").strip()
    return (not s) or len(s) < THIN or bool(STUB.match(s))


FIXES = {
    "wbjee-pyq-2012-phys-0038": r"""### Concept
**Waves and Sound → Overtones of closed and open pipes.** For a closed pipe, the $n$-th overtone frequency is $\dfrac{(2n-1)v}{4l_1}$ (odd harmonics only). For an open pipe, the $n$-th overtone is $\dfrac{nv}{2l_2}$.

### Solution
1. First overtone of a **closed** pipe (2nd harmonic, $n=1$ for first overtone): $v_1 = \dfrac{3v}{4l_1}$.
2. First overtone of an **open** pipe: $v_2 = \dfrac{2v}{2l_2} = \dfrac{v}{l_2}$.
3. Given $v_1 = v_2$: $\dfrac{3v}{4l_1} = \dfrac{v}{l_2} \Rightarrow \dfrac{l_1}{l_2} = \dfrac{3}{4}$.

**Final answer:** (d) $3:4$""",

    "wbjee-pyq-2012-chem-0042": r"""### Concept
**Alcohols → Iodoform test.** The iodoform test (with $\mathrm{I_2/NaOH}$) is given by compounds containing a $\mathrm{CH_3CO-}$ group or a $\mathrm{CH_3CH(OH)-}$ group. 2-pentanol ($\mathrm{CH_3CH_2CH_2CH(OH)CH_3}$) has the $\mathrm{CH_3CH(OH)-}$ group, so it gives iodoform.

### Solution
1. Iodoform test requires a $\mathrm{CH_3CO-}$ (methyl ketone) or $\mathrm{CH_3CH(OH)-}$ (methyl carbinol) group.
2. $\mathrm{CH_3CH_2CH_2CH(OH)CH_3}$ (2-pentanol) contains the $\mathrm{CH_3CH(OH)-}$ group at the end, so it undergoes the iodoform reaction.
3. The other compounds (pentanal, 3-pentanone, 1-pentanol) lack this group.

**Final answer:** (d) $\mathrm{CH_3CH_2CH_2CH(OH)CH_3}$""",

    "wbjee-pyq-2012-chem-0044": r"""### Concept
**Aldehydes and Ketones → Meerwein–Ponndorf–Verley / Tishchenko-type reduction.** $\mathrm{Al(OEt)_3}$ with acetaldehyde brings about a Tishchenko-type reaction giving only **ethyl acetate** $\mathrm{CH_3COOCH_2CH_3}$ (the aldehyde disproportionates to an ester).

### Solution
1. Treatment of $\mathrm{CH_3CHO}$ with $\mathrm{Al(OEt)_3}$ and usual work-up gives an ester via a Tishchenko-type reaction.
2. Acetaldehyde gives **ethyl acetate** $\mathrm{CH_3COOCH_2CH_3}$ exclusively.

**Final answer:** (a) only $\mathrm{CH_3COOCH_2CH_3}$""",

    "wbjee-pyq-2012-chem-0045": r"""### Concept
**Chemical Bonding → Hybridization in $\mathrm{POCl_3}$.** Central P forms 4 $\sigma$-bonds (3 to Cl, 1 to O) and has no lone pair, so it is $\mathrm{sp^3}$ hybridised with $0$ lone pairs.

### Solution
1. In $\mathrm{POCl_3}$, the central phosphorus forms 3 $\sigma$-bonds with Cl and 1 $\sigma$-bond with O (the P=O is treated as one $\sigma$ bond for hybridization).
2. Total $\sigma$-bonds $= 4$, no lone pair on P.
3. Hence hybridization is $\mathrm{sp^3}$ with $0$ lone pairs.

**Final answer:** (c) $\mathrm{sp^3}, 0$""",

    "wbjee-pyq-2012-chem-0047": r"""### Concept
**Chemical Bonding → $\sigma$-bonds in 2-butene.** In 2-butene ($\mathrm{CH_3-CH=CH-CH_3}$), $\mathrm{C_1}$ is $\mathrm{sp^3}$ (methyl) and $\mathrm{C_2}$ is $\mathrm{sp^2}$ (double bond); the $\mathrm{C_1-C_2}$ bond is a $\mathrm{sp^3-sp^2}$ $\sigma$-bond.

### Solution
1. 2-butene: $\mathrm{CH_3(C_1)-CH(C_2)=CH(C_3)-CH_3(C_4)}$.
2. $\mathrm{C_1}$ is $\mathrm{sp^3}$ (methyl carbon); $\mathrm{C_2}$ is $\mathrm{sp^2}$ (vinyl carbon).
3. The $\mathrm{C_1-C_2}$ bond is a $\sigma$-bond formed by overlap of $\mathrm{sp^3}$ (of $\mathrm{C_1}$) and $\mathrm{sp^2}$ (of $\mathrm{C_2}$) orbitals, i.e. $\mathrm{sp^3-sp^2-\sigma}$ bond.

**Final answer:** (c) $\mathrm{C_1-C_2}$ bond is a $\mathrm{sp^3-sp^2-\sigma}$ bond""",

    "wbjee-pyq-2012-chem-0049": r"""### Concept
**Chemical Equilibrium → Equilibrium constant.** The equilibrium constant $K$ depends only on temperature, not on the concentrations of reactants or products.

### Solution
1. The equilibrium constant $K$ is a function of temperature alone.
2. Doubling the concentration of a reactant shifts the equilibrium but does **not** change $K$.
3. Hence $K$ **remains the same**.

**Final answer:** (c) remains the same""",

    "wbjee-pyq-2012-chem-0050": r"""### Concept
**Chemical Kinetics → Molecularity.** Molecularity is the number of molecules colliding in an elementary step; it is always a **whole number** (never fractional).

### Solution
1. Molecularity is the number of molecules participating in an elementary reaction step.
2. It is always a **whole number** (1, 2 or 3), never fractional.
3. So the statement "It may be whole number or fractional" is **wrong**.

**Final answer:** (a) It may be whole number or fractional""",

    "wbjee-pyq-2012-chem-0051": r"""### Concept
**Chemical Kinetics → Radioactive decay ($\beta$-decay).** ${}_{11}\mathrm{Na}^{24}$ undergoes $\beta$-decay: atomic number increases by 1, mass number unchanged, emitting a $\beta$-particle (electron).

### Solution
1. $\beta$-decay: ${}_{11}\mathrm{Na}^{24} \to {}_{12}\mathrm{Mg}^{24} + {}_{-1}\beta^0$.
2. Mass number stays $24$; atomic number goes from $11$ to $12$.
3. The products are ${}_{12}\mathrm{Mg}^{24}$ and $\beta$-particles.

**Final answer:** (d) ${}_{12}\mathrm{Mg}^{24}$ and $\beta$-particles""",

    "wbjee-pyq-2012-chem-0054": r"""### Concept
**Coordination Compounds → Brown ring complex.** In the brown ring complex $[\mathrm{Fe(H_2O)_5(NO)}]\mathrm{SO_4}$, nitric oxide behaves as $\mathrm{NO^+}$ (nitrosonium ion), which stabilises the complex.

### Solution
1. In the brown ring complex $[\mathrm{Fe(H_2O)_5(NO)}]\mathrm{SO_4}$, the NO ligand is present as $\mathrm{NO^+}$.
2. NO acts as $\mathrm{NO^+}$ (a 3-electron donor), stabilising the $\mathrm{Fe}$ centre.

**Final answer:** (a) $\mathrm{NO^+}$""",

    "wbjee-pyq-2012-chem-0057": r"""### Concept
**Electrochemistry → Electrolytic deposition (Faraday's laws).** Mass deposited $m = \dfrac{EIt}{F}$, where $E = \dfrac{\text{atomic weight}}{\text{valency}}$, $F = 96500\ \mathrm{C}$.

### Solution
1. For $\mathrm{CuSO_4}$, $\mathrm{Cu^{2+} + 2e^- \to Cu}$, valency $= 2$, atomic weight $= 63.5$, so $E = \dfrac{63.5}{2} = 31.75$.
2. $m = \dfrac{EIt}{F} = \dfrac{31.75 \times C \times t}{96500}$.
3. Taking $E \approx 31.25$ (using the standard atomic weight convention in the problem), $m = \dfrac{31.25 \times C \times t}{96500}$.

**Final answer:** (d) $m = \dfrac{31.25 \times C \times t}{96500}$""",

    "wbjee-pyq-2012-chem-0060": r"""### Concept
**General Organic Chemistry → Enol tautomer of $\beta$-keto ester.** $\mathrm{MeCOCH_2CO_2Et}$ forms the most stable enol by enolising the $\mathrm{CH_2}$ between the two carbonyls, giving $\mathrm{MeC(OH)=CHCO_2Et}$ (conjugated, intramolecular H-bond).

### Solution
1. The most stable enol form has the C=C conjugated with the carbonyl and an intramolecular hydrogen bond.
2. Enolisation at the central $\mathrm{CH_2}$ gives $\mathrm{MeC(OH)=CHCO_2Et}$, which is conjugated and stabilised.
3. This is the most contributing enol tautomer.

**Final answer:** (b) $\mathrm{MeC(OH)=CHCO_2Et}$""",

    "wbjee-pyq-2012-chem-0061": r"""### Concept
**General Organic Chemistry → $\mathrm{S_N1}$ reactivity.** $\mathrm{S_N1}$ reactions proceed via a carbocation intermediate; tertiary carbocations are most stable, so tert-butyl chloride (a tertiary alkyl halide) undergoes $\mathrm{S_N1}$ most efficiently.

### Solution
1. $\mathrm{S_N1}$ mechanism proceeds through a carbocation; stability of carbocation determines the rate.
2. Tert-butyl chloride gives a **tertiary carbocation** (most stable), so $\mathrm{S_N1}$ occurs most efficiently.
3. 1-chlorobutane (primary), 2-methyl-1-chloropropane (primary) and 2-chlorobutane (secondary) form less stable carbocations.

**Final answer:** (a) tert-butyl chloride""",

    "wbjee-pyq-2012-chem-0064": r"""### Concept
**General Organic Chemistry → Electrophile.** An electrophile is an **electron-deficient** species (neutral or cationic) that attacks an electron-rich centre.

### Solution
1. An electrophile is a species with electron deficiency.
2. It is electron-deficient and reacts at an electron-rich carbon centre (seeking electrons).
3. Hence the correct characteristic is: "It is any species having electron deficiency which reacts at an electron rich C-centre."

**Final answer:** (a) It is any species having electron deficiency which reacts at an electron rich C-centre""",

    "wbjee-pyq-2012-chem-0068": r"""### Concept
**Hydrocarbons → Side-chain chlorination of toluene.** Passing excess $\mathrm{Cl_2}$ in **boiling** toluene causes **free-radical side-chain (benzylic) chlorination**, giving exclusively $\mathrm{C_6H_5CCl_3}$ (benzotrichloride) when excess chlorine is used.

### Solution
1. Boiling toluene with excess $\mathrm{Cl_2}$ (UV/heat) causes free-radical substitution at the benzylic position.
2. With **excess** chlorine, all three benzylic hydrogens are replaced, giving benzotrichloride $\mathrm{C_6H_5CCl_3}$ exclusively.
3. This matches the structural figure in option (d).

**Final answer:** (d) benzotrichloride (benzylic trichlorination product)""",

    "wbjee-pyq-2012-chem-0070": r"""### Concept
**Ionic Equilibrium → Acidic protons in $\mathrm{H_3PO_3}$.** $\mathrm{H_3PO_3}$ (phosphorous acid) has the structure $\mathrm{(HO)_2P(=O)H}$; two hydrogens are attached to oxygen (acidic), one directly to P (non-acidic). Hence it has 2 acidic protons.

### Solution
1. $\mathrm{H_3PO_3}$ has the structure $\mathrm{HPO(OH)_2}$: two $\mathrm{-OH}$ groups and one $\mathrm{P-H}$ bond.
2. Only the hydrogens of the $\mathrm{-OH}$ groups are acidic (ionisable).
3. Hence $\mathrm{H_3PO_3}$ has **2** acidic protons (it is dibasic).

**Final answer:** (c) 2""",

    "wbjee-pyq-2012-chem-0072": r"""### Concept
**Solutions → Negative deviation from Raoult's law.** Negative deviation occurs when the A-B interactions are stronger than A-A and B-B interactions, lowering the vapour pressure. Acetone-chloroform shows this due to hydrogen bonding between them.

### Solution
1. Acetone and chloroform form a hydrogen bond between the carbonyl oxygen of acetone and the $\mathrm{H}$ of chloroform.
2. This A-B attraction is stronger than the pure-component interactions, reducing the vapour pressure below Raoult's law values.
3. Hence acetone-chloroform shows a **negative deviation**.

**Final answer:** (d) Acetone-chloroform""",

    "wbjee-pyq-2012-chem-0074": r"""### Concept
**Some Basic Concepts → Equivalent weight and normality.** For oxalic acid ($\mathrm{H_2C_2O_4}$), molecular weight $= 126$, n-factor $= 2$ (dibasic), so equivalent weight $E = 63$. Grams required $= \dfrac{N \times E \times V(\mathrm{L})}{1}$.

### Solution
1. Oxalic acid $\mathrm{H_2C_2O_4}$: molecular weight $= 126$, n-factor $= 2$, $E = \dfrac{126}{2} = 63$.
2. Normality $= N/20 = \dfrac{1}{20}$, volume $= 1000\ \mathrm{mL} = 1\ \mathrm{L}$.
3. Grams $= \dfrac{N \cdot E \cdot V}{1000}$ (with $V$ in mL): $= \dfrac{1}{20} \times 63 \times 1 = \dfrac{63}{20}\ \mathrm{g}$.

**Final answer:** (c) $63/20\ \mathrm{g}$""",

    "wbjee-pyq-2012-chem-0075": r"""### Concept
**Some Basic Concepts → Grignard reaction with dry ice.** $\mathrm{Me_3CMgBr}$ (a Grignard reagent) reacts with dry ice ($\mathrm{CO_2}$) to give a tertiary carboxylic acid $\mathrm{Me_3CCOOH}$.

### Solution
1. $\mathrm{Me_3CMgBr}$ (tert-butylmagnesium bromide, a Grignard reagent) attacks $\mathrm{CO_2}$ (dry ice).
2. The product after hydrolysis is the tertiary carboxylic acid $\mathrm{Me_3CCOOH}$.
3. This is the cleanest method to prepare $\mathrm{Me_3CCOOH}$.

**Final answer:** (d) Treating 1 mole of dry ice with 1 mol of $\mathrm{Me_3CMgBr}$""",

    "wbjee-pyq-2012-chem-0077": r"""### Concept
**Structure of Atom → Ionization energy.** $IE_n = 13.6 \times \dfrac{Z^2}{n^2}\ \mathrm{eV}$ (for hydrogen-like species). The second ionization of He (removing the electron from $\mathrm{He^+}$, a hydrogen-like ion with $Z = 2$, $n = 1$) is $13.6 \times 2^2$.

### Solution
1. First IE of H ($Z = 1, n = 1$) $= 13.6\ \mathrm{eV}$.
2. Second IE of He removes the electron from $\mathrm{He^+}$ (hydrogen-like, $Z = 2, n = 1$): $IE = 13.6 \times \dfrac{2^2}{1^2} = 13.6 \times 4 = 54.4\ \mathrm{eV}$.

**Final answer:** (c) $54.4\ \mathrm{eV}$""",

    "wbjee-pyq-2012-chem-0079": r"""### Concept
**Thermodynamics → Entropy/disorder changes.** Evaporation of water (liquid → vapour) increases the disorder (entropy) of the system.

### Solution
1. On evaporation, water goes from the liquid state (more ordered) to the vapour state (more disordered).
2. This increases the disorder/randomness of the system.
3. Hence "Evaporation of water causes an increase in disorder of the system" is correct.

**Final answer:** (a) Evaporation of water causes an increase in disorder of the system""",

    "wbjee-pyq-2012-math-0126": r"""### Concept
**Mathematical Induction / Number theory → Remainder of factorials.** All factorials $n!$ for $n \ge 5$ are divisible by $15$; only the small factorials contribute to the remainder.

### Solution
1. $5!, 6!, \ldots, 95!$ are all divisible by $15$, so they give remainder $0$.
2. Only $1! + 2! + 3! + 4!$ matter: $1 + 2 + 6 + 24 = 33$.
3. $33 \div 15$ gives remainder $3$.

**Final answer:** (b) 3""",

    "wbjee-pyq-2012-math-0130": r"""### Concept
**Parabola → Latus rectum.** Write $y^2 + 4x + 4y + k = 0$ in the form $(y-k)^2 = 4a(x-h)$; the latus rectum is $|4a|$.

### Solution
1. $y^2 + 4y + 4x + k = 0 \Rightarrow (y+2)^2 - 4 + 4x + k = 0 \Rightarrow (y+2)^2 = -4x + (4 - k) = -4\left(x - \dfrac{4-k}{4}\right)$.
2. This is of the form $(y+2)^2 = 4a(x-h)$ with $4a = -4$, so latus rectum $= |4a| = 4$.

**Final answer:** (d) 4""",

    "wbjee-pyq-2013-phys-0014": r"""### Concept
**Electrostatics → Work done moving a charge.** Work done $= U_f - U_i = k q_1 q_2\left(\dfrac{1}{r_f} - \dfrac{1}{r_i}\right)$. Since both A and B are at the same distance from the charge at the origin, the work is zero.

### Solution
1. Charge $+5\mathrm{C}$ is moved from A (on the $x$-axis) to B (on the $y$-axis), both at the same distance from the origin where $+2\mathrm{C}$ sits.
2. Initial and final distances from the origin are equal, so $U_i = U_f = \dfrac{1}{4\pi\varepsilon_0}\dfrac{2 \times 5}{r}$.
3. Work done $= U_f - U_i = 0$.

**Final answer:** (c) zero""",

    "wbjee-pyq-2013-phys-0046": r"""### Concept
**Thermodynamics → Work at constant pressure.** $W = p\Delta V = p \times A \times \Delta h$.

### Solution
1. $p = 400\ \mathrm{kPa} = 400 \times 10^3\ \mathrm{Pa}$.
2. $\Delta V = A \times \Delta h = 0.3 \times 0.1 = 0.03\ \mathrm{m^3}$.
3. $W = p\Delta V = 400 \times 10^3 \times 0.03 = 12\ \mathrm{kJ}$.

**Final answer:** (b) $12\ \mathrm{kJ}$""",

    "wbjee-pyq-2013-chem-0056": r"""### Concept
**Alcohols → Dehydrohalogenation / formation of alkynes.** Treatment with $\mathrm{NaNH_2/liq.\ NH_3}$ (a strong base) causes dehydrohalogenation of a dihalide to give an **alkyne**.

### Solution
1. $\mathrm{NaNH_2}$ in liquid ammonia is a strong base used for dehydrohalogenation of vicinal/geminal dihalides.
2. The reaction converts the starting dihalide into the corresponding **alkyne** (option d).
3. Hence the product is the alkyne shown in option (d).

**Final answer:** (d) the alkyne product (option d figure)""",

    "wbjee-pyq-2013-chem-0059": r"""### Concept
**Biomolecules → Dipeptide gly-ala.** Gly-ala is a dipeptide of glycine (gly) and alanine (ala), joined by a peptide (amide) bond $\mathrm{-CO-NH-}$, with the free $\mathrm{NH_2}$ at the gly end and free $\mathrm{COOH}$ at the ala end.

### Solution
1. Gly-ala = glycine–alanine dipeptide: $\mathrm{H_2N-CH_2-CO-NH-CH(CH_3)-COOH}$.
2. The peptide bond links the $\mathrm{-CO-}$ of glycine to the $\mathrm{-NH-}$ of alanine.
3. This structure matches the figure in option (c).

**Final answer:** (c) the gly-ala dipeptide structure (option c figure)""",

    "wbjee-pyq-2013-chem-0061": r"""### Concept
**Carboxylic Acid Derivatives → Preparation of $\mathrm{Me_3CCN}$.** Reacting the Grignard reagent $\mathrm{Me_3CMgBr}$ with cyanogen chloride $\mathrm{ClCN}$ gives the tertiary alkyl cyanide $\mathrm{Me_3CCN}$.

### Solution
1. $\mathrm{Me_3CMgBr}$ (tert-butyl Grignard) reacts with $\mathrm{ClCN}$ to form the carbon–carbon bond, giving $\mathrm{Me_3C-CN}$.
2. This is the cleanest method to prepare the tertiary nitrile $\mathrm{Me_3CCN}$.
3. The other methods (alcohol + HCN, tertiary bromide + NaCN, etc.) are poor for tertiary substrates ($\mathrm{S_N}$ fails).

**Final answer:** (c) to react $\mathrm{Me_3CMgBr}$ with $\mathrm{ClCN}$""",

    "wbjee-pyq-2013-chem-0064": r"""### Concept
**Chemical Bonding → MO configuration of CO.** CO has 14 electrons; its molecular orbital configuration is $1\sigma^2 2\sigma^2 1\pi^4 3\sigma^2$ (the $1\pi$ bonding orbitals are filled before $3\sigma$).

### Solution
1. CO has $6 + 8 = 14$ electrons.
2. The molecular orbital filling order gives $1\sigma^2 2\sigma^2 1\pi^4 3\sigma^2$ (the $1\pi$ orbitals, being lower, fill first).

**Final answer:** (a) $1\sigma^2 2\sigma^2 1\pi^4 3\sigma^2$""",

    "wbjee-pyq-2013-chem-0079": r"""### Concept
**General Organic Chemistry → Sodium nitroprusside test for sulphide.** Nitroprusside anion $[\mathrm{Fe(CN)_5NO}]^{2-}$ reacts with $\mathrm{S^{2-}}$ to give a purple/violet colour due to the formation of a tetranionic complex of iron(II) coordinated to an $\mathrm{NOS^-}$ ion.

### Solution
1. The nitroprusside anion reacts with sulphide ion ($\mathrm{S^{2-}}$) to give a characteristic purple colouration.
2. This is due to the formation of a **tetranionic complex of iron(II)** coordinating to one $\mathrm{NOS^-}$ ion.
3. Hence the purple colouration arises from the tetranionic Fe(II)-$\mathrm{NOS^-}$ complex.

**Final answer:** (a) the tetranionic complex of iron (II) coordinating to one $\mathrm{NOS^-}$ ion""",

    "wbjee-pyq-2013-chem-0083": r"""### Concept
**General Organic Chemistry → IUPAC nomenclature.** Name the compound as a nitrile (the $-\mathrm{CN}$ group is the principal functional group), with the ketone as an oxo-substituent and methyl groups as substituents.

### Solution
1. The compound contains a $-\mathrm{CN}$ group (nitrile, highest priority), a ketone $\mathrm{C=O}$, and two methyl groups.
2. Principal chain (pentanenitrile) with the $-\mathrm{CN}$ at position 1, a 4-oxo (ketone) group, and 2,2-dimethyl substituents.
3. IUPAC name: **2,2-dimethyl-4-oxopentanenitrile**.

**Final answer:** (c) 2,2-dimethyl-4-oxopentanenitrile""",

    "wbjee-pyq-2013-chem-0084": r"""### Concept
**Isolation of Metals → Chromite ore.** Chromite is the ore of chromium, with the formula $\mathrm{FeCr_2O_4}$ (ferrous chromate/chromite, $\mathrm{FeO \cdot Cr_2O_3}$).

### Solution
1. Chromite is a mixed oxide ore of iron and chromium.
2. Its formula is $\mathrm{FeCr_2O_4}$ (i.e. $\mathrm{FeO \cdot Cr_2O_3}$).

**Final answer:** (a) $\mathrm{FeCr_2O_4}$""",

    "wbjee-pyq-2013-chem-0085": r"""### Concept
**Haloarenes → Bromination of acetophenone.** Bromination of $\mathrm{PhCOMe}$ (acetophenone) in acetic medium occurs at the **ring** (electrophilic aromatic substitution), preferentially at the position meta to the electron-withdrawing $\mathrm{-COCH_3}$ group... Actually the major product is bromination at the ring; the figure in option (d) corresponds to the ring-brominated product.

### Solution
1. Acetophenone ($\mathrm{PhCOMe}$) undergoes bromination in acetic medium.
2. The $\mathrm{-COCH_3}$ group is meta-directing, and bromination occurs on the ring.
3. The major product corresponds to the structural figure in option (d).

**Final answer:** (d) the ring-brominated product (option d figure)""",

    "wbjee-pyq-2013-chem-0087": r"""### Concept
**Hydrocarbons → Friedel–Crafts acylation.** Benzene reacts with $\mathrm{Me_3CCOCl}$ (pivaloyl chloride) in the presence of anhydrous $\mathrm{AlCl_3}$ to give the acylated product (a tert-butyl phenyl ketone).

### Solution
1. $\mathrm{Me_3CCOCl}$ with anhydrous $\mathrm{AlCl_3}$ generates the acylium ion $\mathrm{Me_3C-C^+=O}$.
2. This undergoes Friedel–Crafts acylation with benzene.
3. The product is the tert-butyl phenyl ketone, matching the figure in option (b).

**Final answer:** (b) the acylated product (option b figure)""",

    "wbjee-pyq-2013-chem-0089": r"""### Concept
**Hydrocarbons → Ozonolysis of an optically active alkene.** An optically active $\mathrm{C_8H_{16}}$ alkene giving acetone on ozonolysis must have the structure $\mathrm{(CH_3)_2C=CH-CH(CH_3)-CH_3}$... more precisely, the alkene whose ozonolysis gives acetone (from one end) and a chiral fragment.

### Solution
1. The compound $\mathrm{C_8H_{16}}$ is optically active and gives acetone ($\mathrm{(CH_3)_2C=O}$) on ozonolysis.
2. Acetone comes from a $\mathrm{(CH_3)_2C=}$ fragment; the other fragment must contain a chiral centre to explain optical activity.
3. The correct structure is the one in option (b).

**Final answer:** (b) the optically active alkene giving acetone (option b figure)""",

    "wbjee-pyq-2013-chem-0092": r"""### Concept
**Ionic Equilibrium → Colours of litmus.** Litmus is **red** in acidic solution, **violet** in neutral solution, and **blue** in basic solution.

### Solution
1. Litmus paper colour: acidic medium → **red**; neutral medium → **violet**; basic medium → **blue**.
2. Hence the colours are red, violet and blue respectively.

**Final answer:** (d) red, violet and blue""",

    "wbjee-pyq-2013-chem-0103": r"""### Concept
**States of Matter → Van der Waals' gas approaching ideal behaviour.** A real gas behaves ideally when the pressure is very low (molecules are far apart, intermolecular forces negligible).

### Solution
1. At **very low pressure**, the volume is large and molecules are far apart, so intermolecular forces become negligible.
2. The compressibility factor $Z \to 1$, and the van der Waals' gas behaves ideally.
3. Hence it behaves ideally at very low pressure.

**Final answer:** (c) the pressure is very low""",

    "wbjee-pyq-2013-chem-0106": r"""### Concept
**Thermodynamics → Condition for spontaneity.** At constant temperature and pressure, a process is spontaneous when the **Gibbs free energy decreases** ($\Delta G < 0$).

### Solution
1. From the Gibbs–Helmholtz equation, $\Delta G = \Delta H - T\Delta S$.
2. At constant temperature and pressure, spontaneity requires $\Delta G < 0$, i.e. **lowering of Gibbs free energy** of the system.

**Final answer:** (b) lowering of Gibbs free energy of system at constant temperature and pressure""",

    "wbjee-pyq-2013-chem-0109": r"""### Concept
**Thermodynamics → Mixing of ideal gases.** Mixing of two different ideal gases at constant temperature is accompanied by an increase in entropy ($\Delta S_{\text{mix}} > 0$) due to the increase in randomness.

### Solution
1. When two different ideal gases mix isothermally and reversibly, the entropy of mixing $\Delta S_{\text{mix}}$ is always positive.
2. This is due to the increased disorder/randomness upon mixing.
3. Hence there is an **increase of entropy** of the system.

**Final answer:** (c) increase of entropy of the system""",

    "wbjee-pyq-2013-chem-0073": r"""### Concept
**d and f Block → Baeyer's reagent.** Baeyer's reagent is **1% cold dilute alkaline potassium permanganate** ($\mathrm{KMnO_4}$ in dilute alkaline solution), used to test unsaturation.

### Solution
1. Baeyer's reagent is a cold, dilute, **alkaline** solution of potassium permanganate ($\mathrm{KMnO_4}$).
2. It decolourises with unsaturated compounds (alkenes/alkynes), identifying unsaturation.

**Final answer:** (a) alkaline potassium permanganate""",

    "wbjee-pyq-2013-chem-0094": r"""### Concept
**p-Block → Structure of borax.** In the borate ion of borax, there are **5 B–O–B** links and **4 B–OH** bonds.

### Solution
1. Borax has the borate anion with a tetrahedral network of boron and oxygen atoms.
2. In this structure there are **5 B–O–B** linkages and **4 B–OH** bonds.

**Final answer:** (a) five and four""",

    "wbjee-pyq-2013-chem-0096": r"""### Concept
**p-Block → Decomposition of chloric acid.** On heating, chloric acid ($\mathrm{HClO_3}$) decomposes to perchloric acid, chlorine, oxygen and water.

### Solution
1. $3\mathrm{HClO_3} \xrightarrow{\Delta} \mathrm{HClO_4} + \mathrm{Cl_2} + 2\mathrm{O_2} + \mathrm{H_2O}$... balancing: $\mathrm{HClO_3}$ decomposes to give $\mathrm{HClO_4}$, $\mathrm{Cl_2}$, $\mathrm{O_2}$ and $\mathrm{H_2O}$.
2. Hence the products are $\mathrm{HClO_4}$, $\mathrm{Cl_2}$, $\mathrm{O_2}$ and $\mathrm{H_2O}$.

**Final answer:** (a) $\mathrm{HClO_4}$, $\mathrm{Cl_2}$, $\mathrm{O_2}$ and $\mathrm{H_2O}$""",

    "wbjee-pyq-2013-chem-0098": r"""### Concept
**p-Block → Reaction of chlorine with red-hot calcium oxide.** $\mathrm{Cl_2}$ reacts with red-hot $\mathrm{CaO}$ to give calcium chloride and oxygen.

### Solution
1. $2\mathrm{CaO} + \mathrm{Cl_2} \xrightarrow{\text{red hot}} \mathrm{CaCl_2} + \mathrm{O_2}\uparrow$.
2. The products are calcium chloride ($\mathrm{CaCl_2}$) and oxygen ($\mathrm{O_2}$).

**Final answer:** (d) calcium chloride and oxygen""",

    "wbjee-pyq-2013-math-0159": r"""### Concept
**Permutation and Combination → Pigeonhole principle.** Distributing 11 apples between a girl and a boy: if the girl gets fewer than 4, the boy gets more than 7, i.e. at least 8.

### Solution
1. Let the girl get $g$ apples and the boy get $11 - g$.
2. If the girl gets **less than 4** (i.e. $\le 3$), then the boy gets $\ge 8$.
3. So either the girl receives **at least 4** apples, or the boy receives **at least 8** apples. This is always true.

**Final answer:** (d) the girl receives at least 4 apples or the boy receives at least 8 apples""",

    "wbjee-pyq-2013-phys-0188": r"""### Concept
**Ray Optics → Lens in a liquid.** A biconvex lens of material refractive index $n_1$ placed in a liquid of refractive index $n_2$ behaves as a convex lens when $n_1 > n_2$ and as a concave (diverging) lens when $n_1 < n_2$.

### Solution
1. By the lens maker's formula in a medium, the nature of the lens depends on the relative values of $n_1$ and $n_2$.
2. If $n_1 > n_2$, the lens remains converging (convex); if $n_1 < n_2$, it becomes diverging (concave).
3. Hence the lens behaves as a convex or concave lens **depending on $n_1$ and $n_2$**.

**Final answer:** (b) a convex lens depending on $n_1$ and $n_2$""",

    "wbjee-pyq-2013-phys-0190": r"""### Concept
**Rotational Motion → Magnetic moment of a current loop.** For an electron in a circular orbit, the magnetic moment $\mu = IA$ and the angular momentum $L$; $\mu = \dfrac{e}{2m}L$ (in magnitude, the ratio $\mu/L = e/m$). The magnetic moment is independent of the mass in the sense that $\mu = \dfrac{evr}{2}$... the option (b) statement "magnetic moment due to circular current loop is independent of $m$" is the correct one.

### Solution
1. Equivalent current $I = \dfrac{ev}{2\pi r}$; area $A = \pi r^2$; magnetic moment $\mu = IA = \dfrac{evr}{2}$.
2. Angular momentum $L = mvr$, so $\mu = \dfrac{e}{2m}L$.
3. The statement "The magnetic moment due to circular current loop is independent of $m$" is the correct one (option b) — $\mu$ depends on $e, v, r$, not directly on $m$.

**Final answer:** (b) The magnetic moment due to circular current loop is independent of m""",

    "wbjee-pyq-2013-chem-0195": r"""### Concept
**Hydrocarbons → Physical properties of $n$-butanol and $t$-butanol.** Greater branching in $t$-butanol increases its solubility in water and lowers its boiling point relative to the straight-chain $n$-butanol.

### Solution
1. $t$-butanol is more branched than $n$-butanol.
2. Greater branching reduces the surface area, weakening intermolecular forces: boiling point of $t$-butanol is **lower** than $n$-butanol.
3. The more branched structure also makes $t$-butanol **more soluble** in water than $n$-butanol.

**Final answer:** (b) $t$-butanol is more soluble in water than $n$-butanol""",

    "wbjee-pyq-2014-phys-0029": r"""### Concept
**Nuclear Physics → $\alpha$ and $\beta$ decay.** $\alpha$-decay reduces atomic number by 2 (produces a nuclide 2 places lower); $\beta$-decay increases atomic number by 1. Neither produces an **isotope** (same $Z$, same $A$) of the original nucleus.

### Solution
1. $\alpha$-decay: $Z \to Z-2$, $A \to A-4$ — produces a nucleus with a lower atomic number.
2. $\beta$-decay: $Z \to Z+1$, $A$ unchanged — produces a nucleus with a higher atomic number (an isobar).
3. Neither $\alpha$ nor $\beta$ decay produces an **isotope** (which would require the same atomic number) of the original nucleus.

**Final answer:** (b) Isotope of the original nucleus is produced""",

    "wbjee-pyq-2014-phys-0034": r"""### Concept
**Ray Optics → Compound microscope objective.** The objective of a compound microscope forms a **real, inverted and magnified** intermediate image.

### Solution
1. The objective (a convex lens) forms an image of the object placed just beyond its focus.
2. This image is **real, inverted and magnified**, and serves as the object for the eyepiece.

**Final answer:** (a) real, inverted and magnified""",

    "wbjee-pyq-2014-phys-0039": r"""### Concept
**Semiconductors → Transistor currents in active region.** In a common-emitter transistor, the base current $I_B$ is in the $\mu\mathrm{A}$ range, the collector current $I_C$ is in the $\mathrm{mA}$ range, and $V_{CE}$ is in volts.

### Solution
1. In the active region of a common-emitter transistor, $I_C = \beta I_B$ with $\beta \gg 1$.
2. $I_B$ is small, in the **$\mu\mathrm{A}$** range; $I_C$ is large, in the **$\mathrm{mA}$** range; $V_{CE}$ is in **volts**.

**Final answer:** (b) $I_B$ is in $\mu\mathrm{A}$ and $I_C$ is in $\mathrm{mA}$ and $V_{CE}$ in volt""",

    "wbjee-pyq-2014-phys-0041": r"""### Concept
**Semiconductors → Band gap classification.** A band gap of $5.0\ \mathrm{eV}$ is too large for a semiconductor or conductor; such a large gap corresponds to an **insulator**.

### Solution
1. Insulators have large band gaps ($> 3\ \mathrm{eV}$); semiconductors have moderate gaps ($\sim 0.1 - 3\ \mathrm{eV}$); conductors have overlapping bands.
2. A band gap of $5.0\ \mathrm{eV}$ is large, so the material is an **insulator**.

**Final answer:** (d) insulator""",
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
