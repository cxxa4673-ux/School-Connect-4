# Detailed, step-by-step solutions for the NEET Physics bank (School-Connect original).
S = {
"neet-sc-phy-001": """### Concept
A dimensional formula is found by writing the quantity in terms of quantities whose dimensions you know. Planck's constant appears in $E = h\\nu$ (energy of a photon).

### Solution
1. Rearrange: $h = E/\\nu$.
2. Dimensions of energy: $[E] = [\\text{force} \\times \\text{distance}] = MLT^{-2} \\cdot L = ML^2T^{-2}$.
3. Dimensions of frequency: $[\\nu] = T^{-1}$ (cycles per second).
4. Divide: $[h] = ML^2T^{-2} / T^{-1} = ML^2T^{-1}$.

**Final answer:** (a) $[ML^2T^{-1}]$

### Check & why others fail
- $ML^2T^{-1}$ is also the dimension of angular momentum ($mvr$) — that is why $L = nh/2\\pi$ in Bohr's model is dimensionally consistent.
- (b) $MLT^{-1}$ is linear momentum, (c) $ML^2T^{-2}$ is energy/torque, (d) $ML^{-1}T^{-1}$ is coefficient of viscosity.""",

"neet-sc-phy-002": """### Concept
For a body thrown straight up and caught at the same level, the total displacement is zero. Use $s = ut + \\tfrac{1}{2}at^2$ with $a = -g$ (upward positive).

### Solution
1. Take upward as positive: $u = +20$ m/s, $a = -10$ m/s², $s = 0$ (back to the thrower).
2. $0 = 20t - \\tfrac{1}{2}(10)t^2 = 20t - 5t^2 = 5t(4 - t)$.
3. Solutions: $t = 0$ (start) or $t = 4$ s (return).
4. Cross-check with the standard result: time of flight $T = 2u/g = 2 \\times 20/10 = 4$ s — 2 s going up (until $v = 0$) and 2 s coming down.

**Final answer:** (b) 4 s

### Why the other options are wrong
- (a) 2 s is only the time to reach the highest point ($t = u/g$).
- (c) and (d) do not follow from any of the equations of motion here.""",

"neet-sc-phy-003": """### Concept
A weighing machine reads the **normal force** it exerts, not the true weight. In an accelerating lift, apply Newton's second law to the person: $N - mg = ma$ (taking the direction of acceleration, upward, as positive).

### Solution
1. Forces on the person: weight $mg$ downward, normal force $N$ from the machine upward.
2. Lift (and person) accelerate upward at $a = 2$ m/s²: $N - mg = ma$.
3. $N = m(g + a) = 50 \\times (10 + 2) = 50 \\times 12 = 600$ N.

**Final answer:** (b) 600 N

### Remember
- Accelerating **up** → apparent weight $m(g + a)$ (feels heavier).
- Accelerating **down** → $m(g - a)$; free fall → 0 (weightlessness).
- (a) 500 N would be the reading in a stationary or uniformly moving lift; (c) 400 N is for downward acceleration of 2 m/s².""",

"neet-sc-phy-004": """### Concept
With air resistance neglected, only gravity (a conservative force) does work, so mechanical energy is conserved: loss in potential energy = gain in kinetic energy.

### Solution
1. At release: $KE_1 = 0$ (from rest), $PE_1 = mgh = 2 \\times 10 \\times 10 = 200$ J (taking ground as reference).
2. Just before hitting the ground: $PE_2 = 0$, so $KE_2 = PE_1 - PE_2 = 200$ J.
3. Alternatively, by the work–energy theorem: $W_{gravity} = mgh = 200$ J $= \\Delta KE$.

**Final answer:** (a) 200 J

### Why the other options are wrong
- (b) 100 J would need $h = 5$ m or $m = 1$ kg — a factor-of-2 slip.
- (d) 400 J double-counts (e.g. using $mgh$ and then $\\tfrac{1}{2}mv^2$ with $v = 20$ m/s, which is wrong: $v = \\sqrt{2gh} = \\sqrt{200} \\approx 14.1$ m/s, and $\\tfrac{1}{2}(2)(200) = 200$ J).""",

"neet-sc-phy-005": """### Concept
Moment of inertia depends on how mass is distributed about the axis. Standard results for uniform bodies about their symmetry axis must be memorised: ring $MR^2$, disc $\\tfrac{1}{2}MR^2$, hollow sphere $\\tfrac{2}{3}MR^2$, solid sphere $\\tfrac{2}{5}MR^2$.

### Solution
1. The axis is a diameter of a **solid** sphere (passes through the centre of mass).
2. For a solid sphere, $I_{diameter} = \\tfrac{2}{5}MR^2$ (obtained by integrating thin discs: $I = \\int \\tfrac{1}{2} r^2\\, dm$ over the sphere).
3. Note the mass is spread inside the sphere, so $I$ is less than $\\tfrac{2}{3}MR^2$ (hollow sphere, mass all at radius $R$).

**Final answer:** (c) $\\tfrac{2}{5}MR^2$

### Why the other options are wrong
- (a) $\\tfrac{2}{3}MR^2$ — thin hollow sphere about a diameter.
- (b) $\\tfrac{1}{2}MR^2$ — disc or solid cylinder about its axis.
- (d) $\\tfrac{7}{5}MR^2$ — solid sphere about a **tangent** (parallel-axis theorem: $\\tfrac{2}{5}MR^2 + MR^2$).""",

"neet-sc-phy-006": """### Concept
Escape speed is the minimum speed needed to reach infinity with zero speed: $\\tfrac{1}{2}mv_e^2 = \\dfrac{GMm}{R}$, giving $v_e = \\sqrt{2GM/R}$. It depends on the planet's mass and radius only — not on the projectile.

### Solution
1. $v_e \\propto \\sqrt{M/R}$.
2. New planet: $M' = 4M$, $R' = R$.
3. $\\dfrac{v_e'}{v_e} = \\sqrt{\\dfrac{4M}{M}} = 2$.
4. $v_e' = 2 \\times 11.2 = 22.4$ km/s.

**Final answer:** (b) 22.4 km/s

### Why the other options are wrong
- (c) 44.8 km/s would need $M' = 16M$ (forgetting the square root).
- (d) 5.6 km/s would correspond to mass one-quarter of Earth's.
- (a) unchanged is wrong because $v_e$ does depend on $M$.""",

"neet-sc-phy-007": """### Concept
Young's modulus $Y = \\dfrac{\\text{longitudinal stress}}{\\text{longitudinal strain}}$. Strain is a ratio of lengths (dimensionless), so $Y$ carries the unit of stress.

### Solution
1. Stress = force/area → unit N/m² = pascal (Pa).
2. Strain = $\\Delta L / L$ → no unit.
3. Therefore unit of $Y$ = N/m² = Pa, which is also the unit of pressure (force per unit area).
4. Typical value: steel $Y \\approx 2 \\times 10^{11}$ N/m².

**Final answer:** (b) pressure

### Why the other options are wrong
- (a) force is in newton; (c) energy is in joule; (d) strain has no unit at all.
- Dimensionally $[Y] = [P] = ML^{-1}T^{-2}$ — the same for bulk modulus and shear modulus too.""",

"neet-sc-phy-008": """### Concept
A Carnot engine has the maximum possible efficiency between two temperatures: $\\eta = 1 - \\dfrac{T_2}{T_1}$, with $T_1$ = source and $T_2$ = sink temperatures **in kelvin**.

### Solution
1. $T_1 = 500$ K, $T_2 = 300$ K.
2. $\\eta = 1 - \\dfrac{300}{500} = 1 - 0.6 = 0.4$.
3. As a percentage: $0.4 \\times 100 = 40\\%$.

**Final answer:** (b) 40 %

### Why the other options are wrong
- (a) 60 % is $T_2/T_1$ — the fraction of heat **rejected**, not converted.
- (c)/(d) do not correspond to these temperatures.
- Real engines between the same reservoirs are always **less** efficient than 40 %.""",

"neet-sc-phy-009": """### Concept
Law of equipartition of energy: in thermal equilibrium every quadratic degree of freedom has average energy $\\tfrac{1}{2}kT$. Translational motion has 3 degrees of freedom ($v_x, v_y, v_z$) for **every** gas, mono- or polyatomic.

### Solution
1. Average translational KE per molecule $= 3 \\times \\tfrac{1}{2}kT = \\tfrac{3}{2}kT$.
2. Equivalently from kinetic theory: $PV = \\tfrac{1}{3}Nm\\bar{v^2}$ and $PV = NkT$ give $\\tfrac{1}{2}m\\bar{v^2} = \\tfrac{3}{2}kT$.
3. Per mole this is $\\tfrac{3}{2}RT$.

**Final answer:** (a) $\\tfrac{3}{2}kT$

### Why the other options are wrong
- (b) $\\tfrac{1}{2}kT$ is the energy of **one** degree of freedom.
- (c) $kT$ would be two degrees of freedom (e.g. a 2-D gas).
- (d) $3kT$ is the total energy per molecule of a solid (3 KE + 3 PE terms), not a gas.""",

"neet-sc-phy-010": """### Concept
In SHM the total energy $E = \\tfrac{1}{2}kA^2$ is constant. At displacement $x$: $PE = \\tfrac{1}{2}kx^2$ and $KE = E - PE = \\tfrac{1}{2}k(A^2 - x^2)$.

### Solution
1. Set $KE = PE$: $\\tfrac{1}{2}k(A^2 - x^2) = \\tfrac{1}{2}kx^2$.
2. $A^2 - x^2 = x^2 \\Rightarrow 2x^2 = A^2$.
3. $x = \\dfrac{A}{\\sqrt{2}} \\approx 0.707A$.
4. At this point each form of energy is half the total, $E/2$.

**Final answer:** (b) $A/\\sqrt{2}$

### Why the other options are wrong
- (a) $A/2$: there $PE = E/4$ and $KE = 3E/4$ (a common trap — energy goes as $x^2$, not $x$).
- (c) $A/4$: $PE = E/16$.
- (d) $A$: all energy is potential, $KE = 0$.""",

"neet-sc-phy-011": """### Concept
Speed of sound in a gas (Laplace): $v = \\sqrt{\\gamma RT/M}$, so at fixed composition $v \\propto \\sqrt{T}$ with $T$ in **kelvin**.

### Solution
1. Convert temperatures: $T_1 = 0 + 273 = 273$ K; $T_2 = 273 + 273 = 546$ K.
2. Ratio: $\\dfrac{v_2}{v_1} = \\sqrt{\\dfrac{T_2}{T_1}} = \\sqrt{\\dfrac{546}{273}} = \\sqrt{2}$.
3. $v_2 = 332 \\times 1.414 \\approx 469$ m/s.

**Final answer:** (b) 469 m/s

### Why the other options are wrong
- (a) 664 m/s assumes $v \\propto T$ (doubling), forgetting the square root.
- (c) 332 m/s ignores the temperature change.
- Handy rule: near room temperature $v$ rises by about 0.61 m/s per °C — but for large changes use the square-root law.""",

"neet-sc-phy-012": """### Concept
For capacitors in **series** the same charge sits on each, and the reciprocals of capacitance add: $\\dfrac{1}{C_{eq}} = \\dfrac{1}{C_1} + \\dfrac{1}{C_2} + \\dfrac{1}{C_3}$. The result is smaller than the smallest capacitor.

### Solution
1. $\\dfrac{1}{C_{eq}} = \\dfrac{1}{2} + \\dfrac{1}{2} + \\dfrac{1}{2} = \\dfrac{3}{2}\\ \\mu F^{-1}$.
2. $C_{eq} = \\dfrac{2}{3}\\ \\mu F \\approx 0.67\\ \\mu F$.
3. Shortcut for $n$ identical capacitors $C$ in series: $C_{eq} = C/n = 2/3\\ \\mu F$.

**Final answer:** (b) $2/3\\ \\mu F$

### Why the other options are wrong
- (a) 6 μF is the **parallel** combination ($C_1 + C_2 + C_3$).
- (d) 3/2 μF is the reciprocal of the correct answer — a sign that the final inversion was skipped.
- (c) 2 μF would mean the combination changed nothing.""",

"neet-sc-phy-013": """### Concept
$R = \\rho\\dfrac{l}{A}$. When a wire is stretched, its **volume** $V = Al$ stays constant, so increasing $l$ decreases $A$ at the same time — resistance changes by the square of the length ratio.

### Solution
1. Constant volume: $A_1 l_1 = A_2 l_2$. With $l_2 = 2l_1$: $A_2 = A_1/2$.
2. $R_2 = \\rho\\dfrac{l_2}{A_2} = \\rho\\dfrac{2l_1}{A_1/2} = 4\\rho\\dfrac{l_1}{A_1} = 4R$.
3. General rule: $R \\propto l^2$ (or $R \\propto 1/A^2$, or $R \\propto 1/r^4$) for a stretched wire.

**Final answer:** (b) 4R

### Why the other options are wrong
- (a) 2R forgets that the cross-section shrinks.
- (c), (d) go the wrong way — stretching always **increases** resistance.
- Contrast: if the wire were simply *cut* to double... impossible; but two identical wires in series give 2R — a different situation.""",

"neet-sc-phy-014": """### Concept
Magnetic (Lorentz) force on a moving charge: $\\vec F = q\\,\\vec v \\times \\vec B$, magnitude $F = qvB\\sin\\theta$ where $\\theta$ is the angle between $\\vec v$ and $\\vec B$.

### Solution
1. Velocity parallel to the field ⇒ $\\theta = 0^\\circ$ (or $180^\\circ$ if antiparallel).
2. $\\sin 0^\\circ = 0$ ⇒ $F = 0$.
3. Physically, the cross product of parallel vectors vanishes; the particle continues in a straight line at constant speed.

**Final answer:** (b) zero

### Why the other options are wrong
- (a) $qvB$ is the **maximum** force, obtained when $\\vec v \\perp \\vec B$ ($\\theta = 90^\\circ$) — then the path is a circle of radius $r = mv/qB$.
- For any other angle the path is a helix; the force is never $2qvB$ or $qvB/2$ for these special cases.""",

"neet-sc-phy-015": """### Concept
Self-inductance $L$ is defined by the induced emf $\\varepsilon = -L\\dfrac{dI}{dt}$ (or by flux linkage $N\\Phi = LI$). Its unit follows from either definition.

### Solution
1. From $\\varepsilon = L\\,dI/dt$: $L = \\varepsilon / (dI/dt)$ → unit $= \\dfrac{\\text{volt}}{\\text{ampere/second}} = V\\,s\\,A^{-1}$.
2. This unit is named the **henry** (H): 1 H means 1 V is induced when the current changes at 1 A/s.
3. Equivalently, from $N\\Phi = LI$: 1 H = 1 Wb/A.

**Final answer:** (b) henry

### Why the other options are wrong
- (a) weber is the unit of magnetic flux $\\Phi$.
- (c) tesla is magnetic field $B$ (1 T = 1 Wb/m²).
- (d) farad is capacitance.""",

"neet-sc-phy-016": """### Concept
In a pure inductor the emf opposes the *change* in current: $V = L\\dfrac{dI}{dt}$. Because the voltage depends on the rate of change of current, the two are $90^\\circ$ out of phase.

### Solution
1. Let $I = I_0\\sin\\omega t$.
2. Then $V = L\\dfrac{dI}{dt} = \\omega L I_0\\cos\\omega t = \\omega L I_0 \\sin(\\omega t + \\tfrac{\\pi}{2})$.
3. The voltage reaches its peak a quarter cycle **before** the current — i.e. the current **lags** the voltage by $\\pi/2$ (90°).
4. Mnemonic: "ELI the ICE man" — in an inductor (L) E(mf) leads I; in a capacitor (C) I leads E.

**Final answer:** (b) lags behind the voltage by π/2

### Why the other options are wrong
- (a) current leading by π/2 is the pure **capacitor** case.
- (c) in phase is a pure **resistor**.
- (d) a phase difference of π never occurs for a single ideal element.""",

"neet-sc-phy-017": """### Concept
Power of a lens $P = \\dfrac{1}{f}$ with $f$ in **metres**; the unit is the dioptre (D). Converging (convex) lenses have positive $f$ and positive power.

### Solution
1. Convert: $f = 20$ cm $= 0.20$ m.
2. $P = \\dfrac{1}{0.20} = 5$ D.
3. Sign: convex lens ⇒ $f > 0$ ⇒ $P = +5$ D.

**Final answer:** (a) +5 D

### Why the other options are wrong
- (b) −5 D would be a **concave** lens of the same focal length.
- (c) +0.05 D comes from using $f = 20$ (in cm) directly in $1/f$ — the classic unit error.
- (d) +2 D corresponds to $f = 50$ cm.""",

"neet-sc-phy-018": """### Concept
Threshold wavelength $\\lambda_0$ is the longest wavelength that can just eject electrons: photon energy equals the work function, $\\dfrac{hc}{\\lambda_0} = \\phi$. The shortcut $hc = 1240$ eV·nm avoids SI conversions.

### Solution
1. $\\lambda_0 = \\dfrac{hc}{\\phi} = \\dfrac{1240\\ \\text{eV·nm}}{2\\ \\text{eV}} = 620$ nm.
2. Light with $\\lambda > 620$ nm (deep red / infrared) cannot cause emission from this metal, whatever its intensity.
3. Light with $\\lambda < 620$ nm ejects electrons with $KE_{max} = \\dfrac{1240}{\\lambda(\\text{nm})} - 2$ eV.

**Final answer:** (a) 620 nm

### Why the other options are wrong
- (b) 310 nm would be the threshold for $\\phi = 4$ eV.
- (c) 1240 nm is for $\\phi = 1$ eV.
- (d) 248 nm is for $\\phi = 5$ eV.""",

"neet-sc-phy-019": """### Concept
After each half-life $T_{1/2}$ the number of undecayed nuclei halves: $N = N_0\\left(\\tfrac{1}{2}\\right)^{n}$, where $n = t/T_{1/2}$ is the number of half-lives elapsed.

### Solution
1. $t = 1$ hour $= 60$ min; $T_{1/2} = 20$ min ⇒ $n = 60/20 = 3$ half-lives.
2. Fraction remaining $= \\left(\\tfrac{1}{2}\\right)^3 = \\tfrac{1}{8}$.
3. Step by step: $1 \\to \\tfrac{1}{2}$ (20 min) $\\to \\tfrac{1}{4}$ (40 min) $\\to \\tfrac{1}{8}$ (60 min).

**Final answer:** (c) 1/8

### Why the other options are wrong
- (a) 1/2 after one half-life (20 min); (b) 1/4 after 40 min; (d) 1/16 after 80 min.
- Note the fraction **decayed** is $1 - \\tfrac{1}{8} = \\tfrac{7}{8}$ — read the question carefully.""",

"neet-sc-phy-020": """### Concept
Doping silicon (group 14, four valence electrons) with a **trivalent** (group 13) atom leaves one covalent bond incomplete — a hole — making the crystal p-type (holes are majority carriers). A **pentavalent** (group 15) atom donates an extra electron → n-type.

### Solution
1. Classify the options: phosphorus (P), arsenic (As) and antimony (Sb) are group 15 (pentavalent) — donors → n-type.
2. Boron (B) is group 13 (trivalent) — acceptor → creates holes → p-type.
3. Other acceptors: aluminium, gallium, indium.

**Final answer:** (c) Boron

### Why the other options are wrong
- (a), (b), (d) all have five valence electrons and produce n-type silicon.
- Remember: p-type → trivalent (B, Al, Ga, In); n-type → pentavalent (P, As, Sb, Bi).""",

"neet-cbt-phy-001": """### Concept
The SI unit of a derived quantity follows from its defining equation. Force is defined by Newton's second law $F = ma$.

### Solution
1. Unit of mass = kg; unit of acceleration = m/s².
2. Unit of force = kg·m/s², which is given the special name **newton** (N).
3. 1 N is the force that gives a 1 kg mass an acceleration of 1 m/s².

**Final answer:** (b) Newton

### Why the other options are wrong
- (a) watt = J/s is the unit of power.
- (c) joule = N·m is the unit of work/energy.
- (d) pascal = N/m² is the unit of pressure/stress.""",

"neet-cbt-phy-002": """### Concept
The speed of light in vacuum $c$ is a fundamental constant; its exact value is $299{,}792{,}458$ m/s, rounded to $3 \\times 10^8$ m/s in calculations.

### Solution
1. $c = 3.00 \\times 10^8$ m/s $= 3 \\times 10^5$ km/s.
2. Sense check: light covers the 3.8 × 10⁸ m Earth–Moon distance in about 1.3 s, and reaches us from the Sun (1.5 × 10¹¹ m) in about 8 minutes: $1.5 \\times 10^{11} / 3 \\times 10^8 = 500$ s.
3. Since 1983 the metre is *defined* from this value.

**Final answer:** (b) 3 × 10⁸ m/s

### Why the other options are wrong
- (a) 3 × 10⁶ m/s and (d) 3 × 10⁴ m/s are far too slow (sound in air is only 3.3 × 10² m/s).
- (c) 3 × 10¹⁰ is the value in **cm/s**, not m/s.""",

"neet-cbt-phy-003": """### Concept
Electric charge is measured in the **coulomb** (C). In SI the ampere is the base unit and the coulomb is derived from it: $q = It$, so 1 C = 1 A·s (the charge passing a point in 1 s when the current is 1 A).

### Solution
1. Identify each option: ampere → current; volt → potential difference; ohm → resistance; coulomb → charge.
2. 1 C is a large charge: it equals the charge of $6.25 \\times 10^{18}$ electrons (since $e = 1.6 \\times 10^{-19}$ C).

**Final answer:** (c) Coulomb

### Why the other options are wrong
- (a) ampere measures the *rate of flow* of charge, not charge itself.
- (b) volt = joule/coulomb; (d) ohm = volt/ampere.""",

"neet-cbt-phy-004": """### Concept
Newton's second law: the rate of change of momentum of a body equals the net external force, $\\vec F = \\dfrac{d\\vec p}{dt}$. For constant mass this becomes $\\vec F = m\\vec a$.

### Solution
1. $\\vec p = m\\vec v \\Rightarrow \\dfrac{d\\vec p}{dt} = m\\dfrac{d\\vec v}{dt} = m\\vec a$ (mass constant).
2. So the second law is written $F = ma$; it is a vector equation, applied along each axis separately.

**Final answer:** (a) F = ma

### Why the other options are wrong
- (b) $E = mc^2$ is Einstein's mass–energy relation.
- (c) $V = IR$ is Ohm's law (current electricity).
- (d) $P = F/A$ defines pressure.""",

"neet-cbt-phy-005": """### Concept
Work done by a force is $W = \\vec F \\cdot \\vec s = Fs\\cos\\theta$. In uniform circular motion the centripetal force always points toward the centre while the displacement at every instant is along the tangent.

### Solution
1. Angle between centripetal force (radial, inward) and instantaneous displacement (tangential) is $90^\\circ$.
2. $W = Fs\\cos 90^\\circ = 0$ at every instant, so the total work over any part of the circle is zero.
3. Consistent with the work–energy theorem: speed (and hence KE) is constant, so net work must be zero.

**Final answer:** (c) Zero

### Why the other options are wrong
- Positive/negative work would change the kinetic energy, which does not happen in *uniform* circular motion.
- (d) the radius changes the force's magnitude but not the 90° angle, so the work stays zero.""",

"neet-cbt-phy-006": """### Concept
Ohm's law: at constant temperature (and other physical conditions) the current through a conductor is directly proportional to the potential difference across it, $V \\propto I$, i.e. $V = IR$ with $R$ constant.

### Solution
1. The proportionality constant $R$ is the resistance (unit ohm, Ω = V/A).
2. A $V$–$I$ graph for an ohmic conductor is a straight line through the origin; its slope is $R$.
3. Devices like diodes and filament bulbs at varying temperature are *non-ohmic*.

**Final answer:** (a) V = IR

### Why the other options are wrong
- (b) $F = ma$ is Newton's second law; (c) $KE = \\tfrac{1}{2}mv^2$ defines kinetic energy; (d) $W = Fd$ is work by a constant force.""",

"neet-cbt-phy-007": """### Concept
Near Earth's surface every freely falling body accelerates at $g = \\dfrac{GM_E}{R_E^2}$.

### Solution
1. $g = \\dfrac{6.67 \\times 10^{-11} \\times 6 \\times 10^{24}}{(6.4 \\times 10^6)^2} \\approx \\dfrac{4.0 \\times 10^{14}}{4.1 \\times 10^{13}} \\approx 9.8$ m/s².
2. It varies slightly with latitude (9.78 at the equator, 9.83 at the poles) and altitude; 10 m/s² is used for quick estimates.

**Final answer:** (a) 9.8 m/s²

### Why the other options are wrong
- (c) 11.2 is the escape **speed** in km/s, a different quantity.
- (d) 3 × 10⁸ is the speed of light in m/s.
- (b) 8.9 m/s² is simply the digits of 9.8 reversed — a distractor.""",

"neet-cbt-phy-008": """### Concept
Planck's quantum hypothesis: light of frequency $\\nu$ is emitted and absorbed in packets (photons) of energy $E = h\\nu = \\dfrac{hc}{\\lambda}$, where $h = 6.63 \\times 10^{-34}$ J·s.

### Solution
1. A photon has zero rest mass; its energy is set only by its frequency.
2. Useful form: $E(\\text{eV}) = \\dfrac{1240}{\\lambda(\\text{nm})}$ — e.g. a 620 nm photon carries 2 eV.
3. Photon momentum is $p = h/\\lambda = E/c$.

**Final answer:** (a) E = hν

### Why the other options are wrong
- (b) $E = mc$ is dimensionally wrong (should be $mc^2$).
- (c) $E = qV$ is the energy gained by a charge crossing a potential difference.
- (d) $\\tfrac{1}{2}mv^2$ is kinetic energy of a massive particle.""",

"neet-cbt-phy-009": """### Concept
Linear momentum $\\vec p = m\\vec v$; its unit comes from multiplying the units of mass and velocity.

### Solution
1. Unit of $p$ = kg × m/s = kg·m/s.
2. Because $F = \\Delta p/\\Delta t$, the same unit can be written N·s (impulse has the unit of momentum).
3. Dimensional formula: $MLT^{-1}$.

**Final answer:** (c) kg·m/s

### Why the other options are wrong
- (a) N is force (kg·m/s²); (b) J is energy (kg·m²/s²); (d) W is power (J/s).""",

"neet-cbt-phy-010": """### Concept
A **vector** has magnitude and direction and follows the triangle/parallelogram law of addition; a **scalar** has magnitude only.

### Solution
1. Speed = distance/time — magnitude only → scalar.
2. Distance = total path length → scalar.
3. Mass → scalar.
4. Velocity = displacement/time — has direction (e.g. 5 m/s due east) → vector.

**Final answer:** (c) Velocity

### Remember
- Scalars: speed, distance, mass, time, energy, temperature, work.
- Vectors: displacement, velocity, acceleration, force, momentum, torque.
- A body moving in a circle at constant speed has changing velocity because its direction changes.""",

"neet-cbt-phy-011": """### Concept
Kinetic energy is the energy a body has because of its motion. From the work–energy theorem, the work needed to accelerate a mass $m$ from rest to speed $v$ is $\\tfrac{1}{2}mv^2$.

### Solution
1. Derivation: $W = \\int F\\,dx = \\int m\\dfrac{dv}{dt}dx = \\int mv\\,dv = \\tfrac{1}{2}mv^2$.
2. So $KE = \\tfrac{1}{2}mv^2$, always positive, unit joule.
3. In terms of momentum: $KE = \\dfrac{p^2}{2m}$.

**Final answer:** (b) ½mv²

### Why the other options are wrong
- (a) $mgh$ is gravitational potential energy near Earth's surface.
- (c) $mv$ is momentum, not energy.
- (d) $mg$ is weight (a force).""",

"neet-cbt-phy-012": """### Concept
Power is the rate of doing work (or transferring energy): $P = \\dfrac{W}{t}$, and for a force moving a body $P = \\vec F\\cdot\\vec v$.

### Solution
1. Unit of $P$ = joule/second, named the **watt** (W).
2. 1 W = 1 J/s = 1 kg·m²/s³; 1 horsepower ≈ 746 W.
3. The kilowatt-hour (kWh) is a unit of **energy**: 1 kWh = 3.6 × 10⁶ J.

**Final answer:** (b) Watt

### Why the other options are wrong
- (a) joule is energy/work; (c) newton is force; (d) hertz is frequency.""",

"neet-cbt-phy-013": """### Concept
Frequency is the number of oscillations (cycles) per unit time, $\\nu = 1/T$.

### Solution
1. Unit = 1/second = s⁻¹, named the **hertz** (Hz): 1 Hz = one cycle per second.
2. Audible sound: 20 Hz – 20 kHz; mains AC in India: 50 Hz.
3. Angular frequency $\\omega = 2\\pi\\nu$ has unit rad/s.

**Final answer:** (a) Hertz

### Why the other options are wrong
- (b) watt is power; (c) tesla is magnetic field; (d) farad is capacitance.""",

"neet-cbt-phy-014": """### Concept
A lens thicker at the centre (convex) converges parallel rays to a real focus; a lens thinner at the centre (concave) makes parallel rays **diverge**, appearing to come from a virtual focus.

### Solution
1. Rays parallel to the axis hitting a concave lens bend away from the axis; extending them backward they meet at the virtual focus on the incident side.
2. Focal length of a concave lens is negative; power negative.
3. Uses: correcting myopia (short-sightedness), Galilean telescope eyepiece.

**Final answer:** (b) Concave

### Why the other options are wrong
- (a) convex, (c) plano-convex and (d) biconvex are all **converging** lenses (thicker in the middle).""",

"neet-cbt-phy-015": """### Concept
Absolute zero is the lowest possible temperature — the zero of the Kelvin (thermodynamic) scale, where the pressure of an ideal gas would extrapolate to zero.

### Solution
1. Relation between scales: $T(\\text{K}) = t(^\\circ\\text{C}) + 273.15$.
2. Put $T = 0$ K: $t = -273.15\\ ^\\circ$C.
3. Equivalent to −459.67 °F. In most NEET numericals 273 is used.

**Final answer:** (a) −273.15 °C

### Why the other options are wrong
- (c) 0 °C = 273.15 K is the ice point.
- (d) +273.15 °C = 546.3 K.
- (b) −100 °C = 173.15 K, still far above absolute zero.""",

"neet-cbt-phy-016": """### Concept
Galileo Galilei (early 1600s) showed by rolling balls down inclined planes (and by reasoning about the Leaning Tower experiment) that, ignoring air resistance, all bodies fall with the **same acceleration** regardless of mass — overturning Aristotle's view that heavier bodies fall faster.

### Solution
1. Galileo used inclines to "dilute" gravity so he could time the motion; the distance covered grew as the square of time ($s \\propto t^2$), meaning constant acceleration.
2. Newton later explained *why*: $F = mg$ and $a = F/m = g$, independent of $m$.
3. Modern confirmation: a feather and a hammer dropped on the Moon (Apollo 15) hit the ground together.

**Final answer:** (b) Galileo

### Why the other options are wrong
- (a) Newton formulated the laws of motion and gravitation, building on Galileo's result.
- (c) Einstein (relativity) and (d) Archimedes (buoyancy, levers) worked on different problems.""",
}
