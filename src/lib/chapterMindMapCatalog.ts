/**
 * Chapter mind-map catalog for the 110 standalone chapter files served
 * from `/mindmaps/` (see `public/mindmaps/index.html`).
 *
 * GENERATED from that index file — if chapter files are ever added,
 * removed or renamed there, regenerate this list from the index so the
 * in-app listing and the files on disk can never drift apart.
 */
export interface ChapterMindMapEntry {
  /** Display name as listed in the chapter index, e.g. "C01. Mole Concept". */
  label: string;
  /** Public URL of the standalone chapter page. */
  href: string;
}

export interface ChapterMindMapGroup {
  classLevel: string;
  subject: string;
  chapters: ChapterMindMapEntry[];
}

export const CHAPTER_MINDMAP_GROUPS: ChapterMindMapGroup[] = [
  {
    "classLevel": "Class XI",
    "subject": "Chemistry",
    "chapters": [
      {
        "label": "C01. Mole Concept",
        "href": "/mindmaps/c1__mole-concept.html"
      },
      {
        "label": "C02. Atomic Structure",
        "href": "/mindmaps/c2__atomic-structure.html"
      },
      {
        "label": "C03. Ideal Gases",
        "href": "/mindmaps/c3__ideal-gases.html"
      },
      {
        "label": "C04. Chemical Equilibrium",
        "href": "/mindmaps/c4__chemical-equilibrium.html"
      },
      {
        "label": "C05. Ionic Equilibrium (Elementary)",
        "href": "/mindmaps/c5__ionic-equilibrium-elementary.html"
      },
      {
        "label": "C06. Ionic Equilibrium (Advanced)",
        "href": "/mindmaps/c6__ionic-equilibrium-advanced.html"
      },
      {
        "label": "C07. Thermodynamics & Thermochemistry",
        "href": "/mindmaps/c7__thermodynamics-thermochemistry.html"
      },
      {
        "label": "C08. Real Gases",
        "href": "/mindmaps/c8__real-gases.html"
      },
      {
        "label": "C09. Redox & Equivalent Concept",
        "href": "/mindmaps/c9__redox-equivalent-concept.html"
      },
      {
        "label": "C10. Chemical Classification & Periodicity",
        "href": "/mindmaps/c10__chemical-classification-periodicity.html"
      },
      {
        "label": "C11. Chemical Bonding",
        "href": "/mindmaps/c11__chemical-bonding.html"
      },
      {
        "label": "C12. s-Block Elements",
        "href": "/mindmaps/c12__s-block-elements.html"
      },
      {
        "label": "C13. p-Block Elements (B & C Family)",
        "href": "/mindmaps/c13__p-block-elements-b-c-family.html"
      },
      {
        "label": "C14. IUPAC Nomenclature & Structural Isomerism",
        "href": "/mindmaps/c14__iupac-nomenclature-structural-isomerism.html"
      },
      {
        "label": "C15. Structure Identification & POC",
        "href": "/mindmaps/c15__structure-identification-poc.html"
      },
      {
        "label": "C16. General Organic Chemistry - I",
        "href": "/mindmaps/c16__general-organic-chemistry-i.html"
      },
      {
        "label": "C17. General Organic Chemistry - II",
        "href": "/mindmaps/c17__general-organic-chemistry-ii.html"
      },
      {
        "label": "C18. Environmental Chemistry",
        "href": "/mindmaps/c18__environmental-chemistry.html"
      }
    ]
  },
  {
    "classLevel": "Class XI",
    "subject": "Physics",
    "chapters": [
      {
        "label": "P01. Mathematical Tools",
        "href": "/mindmaps/p1__mathematical-tools.html"
      },
      {
        "label": "P02. Units and Dimensions",
        "href": "/mindmaps/p2__units-and-dimensions.html"
      },
      {
        "label": "P03. Rectilinear Motion",
        "href": "/mindmaps/p3__rectilinear-motion.html"
      },
      {
        "label": "P04. Projectile Motion",
        "href": "/mindmaps/p4__projectile-motion.html"
      },
      {
        "label": "P05. Relative Motion",
        "href": "/mindmaps/p5__relative-motion.html"
      },
      {
        "label": "P06. Newton's Laws of Motion",
        "href": "/mindmaps/p6__newton-s-laws-of-motion.html"
      },
      {
        "label": "P07. Friction",
        "href": "/mindmaps/p7__friction.html"
      },
      {
        "label": "P08. Circular Motion",
        "href": "/mindmaps/p8__circular-motion.html"
      },
      {
        "label": "P09. Work, Power and Energy",
        "href": "/mindmaps/p9__work-power-and-energy.html"
      },
      {
        "label": "P10. Center of Mass",
        "href": "/mindmaps/p10__center-of-mass.html"
      },
      {
        "label": "P11. Rigid Body Dynamics",
        "href": "/mindmaps/p11__rigid-body-dynamics.html"
      },
      {
        "label": "P12. Gravitation",
        "href": "/mindmaps/p12__gravitation.html"
      },
      {
        "label": "P13. Simple Harmonic Motion (SHM)",
        "href": "/mindmaps/p13__simple-harmonic-motion-shm.html"
      },
      {
        "label": "P14. Waves on a String",
        "href": "/mindmaps/p14__waves-on-a-string.html"
      },
      {
        "label": "P15. Sound Wave",
        "href": "/mindmaps/p15__sound-wave.html"
      },
      {
        "label": "P16. Fluid Mechanics",
        "href": "/mindmaps/p16__fluid-mechanics.html"
      },
      {
        "label": "P17. Surface Tension",
        "href": "/mindmaps/p17__surface-tension.html"
      },
      {
        "label": "P18. Elasticity & Viscosity",
        "href": "/mindmaps/p18__elasticity-viscosity.html"
      },
      {
        "label": "P19. Calorimetry & Thermal Expansion",
        "href": "/mindmaps/p19__calorimetry-thermal-expansion.html"
      },
      {
        "label": "P20. Heat Transfer",
        "href": "/mindmaps/p20__heat-transfer.html"
      },
      {
        "label": "P21. KTG & Thermodynamics",
        "href": "/mindmaps/p21__ktg-thermodynamics.html"
      },
      {
        "label": "P22. Measurement Errors & Experiments",
        "href": "/mindmaps/p22__measurement-errors-experiments.html"
      }
    ]
  },
  {
    "classLevel": "Class XI",
    "subject": "Mathematics",
    "chapters": [
      {
        "label": "M01. Fundamental of Mathematics 1",
        "href": "/mindmaps/m1__fundamental-of-mathematics-1.html"
      },
      {
        "label": "M02. Fundamental of Mathematics 2",
        "href": "/mindmaps/m2__fundamental-of-mathematics-2.html"
      },
      {
        "label": "M03. Trigonometry",
        "href": "/mindmaps/m3__trigonometry.html"
      },
      {
        "label": "M04. Solution of Triangle",
        "href": "/mindmaps/m4__solution-of-triangle.html"
      },
      {
        "label": "M05. Straight Line",
        "href": "/mindmaps/m5__straight-line.html"
      },
      {
        "label": "M06. Circle",
        "href": "/mindmaps/m6__circle.html"
      },
      {
        "label": "M07. Elementary Concept of Conics",
        "href": "/mindmaps/m7__elementary-concept-of-conics.html"
      },
      {
        "label": "M08. Conic Section (Advanced Properties)",
        "href": "/mindmaps/m8__conic-section-advanced-properties.html"
      },
      {
        "label": "M09. Sets, Relations and Functions",
        "href": "/mindmaps/m9__sets-relations-and-functions.html"
      },
      {
        "label": "M10. Mathematical Reasoning",
        "href": "/mindmaps/m10__mathematical-reasoning.html"
      },
      {
        "label": "M11. Statistics",
        "href": "/mindmaps/m11__statistics.html"
      },
      {
        "label": "M12. Sequence and Series",
        "href": "/mindmaps/m12__sequence-and-series.html"
      },
      {
        "label": "M13. Quadratic Equation",
        "href": "/mindmaps/m13__quadratic-equation.html"
      },
      {
        "label": "M14. Binomial Theorem",
        "href": "/mindmaps/m14__binomial-theorem.html"
      },
      {
        "label": "M15. Permutation and Combination",
        "href": "/mindmaps/m15__permutation-and-combination.html"
      }
    ]
  },
  {
    "classLevel": "Class XII",
    "subject": "Chemistry",
    "chapters": [
      {
        "label": "C01. Coordination Compounds",
        "href": "/mindmaps/xii_c1_1__coordination-compounds.html"
      },
      {
        "label": "C02. p-Block: N & O Family (Gr 15 & 16)",
        "href": "/mindmaps/xii_c1_2__p-block-n-o-family-gr-15-16.html"
      },
      {
        "label": "C03. p-Block: Halogen & Noble Gas (Gr 17 & 18)",
        "href": "/mindmaps/xii_c1_3__p-block-halogen-noble-gas-gr-17-18.html"
      },
      {
        "label": "C04. d & f Block Elements",
        "href": "/mindmaps/xii_c1_4__d-f-block-elements.html"
      },
      {
        "label": "C05. Metallurgy (Adv / Legacy)",
        "href": "/mindmaps/xii_c1_5__metallurgy-adv-legacy.html"
      },
      {
        "label": "C06. Qualitative Analysis: Anion",
        "href": "/mindmaps/xii_c1_6__qualitative-analysis-anion.html"
      },
      {
        "label": "C07. Qualitative Analysis: Cation",
        "href": "/mindmaps/xii_c1_7__qualitative-analysis-cation.html"
      },
      {
        "label": "C08. Solution & Colligative Properties",
        "href": "/mindmaps/xii_c1_8__solution-colligative-properties.html"
      },
      {
        "label": "C09. Electrochemistry",
        "href": "/mindmaps/xii_c1_9__electrochemistry.html"
      },
      {
        "label": "C10. Solid State (Adv / Legacy)",
        "href": "/mindmaps/xii_c1_10__solid-state-adv-legacy.html"
      },
      {
        "label": "C11. Chemical Kinetics",
        "href": "/mindmaps/xii_c1_11__chemical-kinetics.html"
      },
      {
        "label": "C12. Surface Chemistry (Adv / Legacy)",
        "href": "/mindmaps/xii_c1_12__surface-chemistry-adv-legacy.html"
      },
      {
        "label": "O01. Stereoisomerism",
        "href": "/mindmaps/xii_c2_1__stereoisomerism.html"
      },
      {
        "label": "O02. Organic Reaction Mechanism 1",
        "href": "/mindmaps/xii_c2_2__organic-reaction-mechanism-1.html"
      },
      {
        "label": "O03. Organic Reaction Mechanism 2",
        "href": "/mindmaps/xii_c2_3__organic-reaction-mechanism-2.html"
      },
      {
        "label": "O04. Organic Reaction Mechanism 3 (SN1/SN2/SNi/Ethers)",
        "href": "/mindmaps/xii_c2_4__organic-reaction-mechanism-3-sn1-sn2-sni-ethers.html"
      },
      {
        "label": "O05. Organic Reaction Mechanism 4 (Elimination)",
        "href": "/mindmaps/xii_c2_5__organic-reaction-mechanism-4-elimination.html"
      },
      {
        "label": "O06. Reduction, Oxidation & Hydrolysis",
        "href": "/mindmaps/xii_c2_6__reduction-oxidation-hydrolysis.html"
      },
      {
        "label": "O07. Carbonyl Compounds & Carboxylic Acids",
        "href": "/mindmaps/xii_c2_7__carbonyl-compounds-carboxylic-acids.html"
      },
      {
        "label": "O08. Hydrocarbon (Alkanes, Alkenes, Alkynes & Arenes)",
        "href": "/mindmaps/xii_c2_8__hydrocarbon-alkanes-alkenes-alkynes-arenes.html"
      },
      {
        "label": "O09. Aromatic Compounds, Phenol, Aniline & Diazonium",
        "href": "/mindmaps/xii_c2_9__aromatic-compounds-phenol-aniline-diazonium.html"
      },
      {
        "label": "O10. Biomolecules (Carbohydrates, Amino Acids & Proteins)",
        "href": "/mindmaps/xii_c2_10__biomolecules-carbohydrates-amino-acids-proteins.html"
      },
      {
        "label": "O11. Vitamins, Nucleic Acids, POC & Everyday Life",
        "href": "/mindmaps/xii_c2_11__vitamins-nucleic-acids-poc-everyday-life.html"
      },
      {
        "label": "W05. Haloalkanes & Haloarenes (Standalone Guide)",
        "href": "/mindmaps/xii_ext_5__haloalkanes-haloarenes-standalone-guide.html"
      },
      {
        "label": "W06. Alcohols, Phenols & Ethers (Standalone Guide)",
        "href": "/mindmaps/xii_ext_6__alcohols-phenols-ethers-standalone-guide.html"
      },
      {
        "label": "W07. Amines (Standalone Guide)",
        "href": "/mindmaps/xii_ext_7__amines-standalone-guide.html"
      }
    ]
  },
  {
    "classLevel": "Class XII",
    "subject": "Physics",
    "chapters": [
      {
        "label": "P01. Electrostatics",
        "href": "/mindmaps/xii_phy_1__electrostatics.html"
      },
      {
        "label": "P02. Current Electricity",
        "href": "/mindmaps/xii_phy_2__current-electricity.html"
      },
      {
        "label": "P03. Capacitance",
        "href": "/mindmaps/xii_phy_3__capacitance.html"
      },
      {
        "label": "P04. Magnetic Effects of Current",
        "href": "/mindmaps/xii_phy_4__magnetic-effects-of-current.html"
      },
      {
        "label": "P05. Electromagnetic Induction",
        "href": "/mindmaps/xii_phy_5__electromagnetic-induction.html"
      },
      {
        "label": "P06. Alternating Current",
        "href": "/mindmaps/xii_phy_6__alternating-current.html"
      },
      {
        "label": "P07. Geometrical Optics",
        "href": "/mindmaps/xii_phy_7__geometrical-optics.html"
      },
      {
        "label": "P08. Wave Optics",
        "href": "/mindmaps/xii_phy_8__wave-optics.html"
      },
      {
        "label": "P09. Modern Physics",
        "href": "/mindmaps/xii_phy_9__modern-physics.html"
      },
      {
        "label": "P10. Nuclear Physics",
        "href": "/mindmaps/xii_phy_10__nuclear-physics.html"
      },
      {
        "label": "W01. Electromagnetic Waves",
        "href": "/mindmaps/xii_ext_1__electromagnetic-waves.html"
      },
      {
        "label": "W02. Semiconductors & Logic Gates",
        "href": "/mindmaps/xii_ext_2__semiconductors-logic-gates.html"
      },
      {
        "label": "W03. Diffraction, Polarization & Optical Instruments",
        "href": "/mindmaps/xii_ext_3__diffraction-polarization-optical-instruments.html"
      },
      {
        "label": "W04. Magnetism & Matter (Magnetic Materials)",
        "href": "/mindmaps/xii_ext_4__magnetism-matter-magnetic-materials.html"
      },
      {
        "label": "W09. Experimental / Practical Skills (JEE Main Unit 20)",
        "href": "/mindmaps/xii_ext_9__experimental-practical-skills-jee-main-unit-20.html"
      }
    ]
  },
  {
    "classLevel": "Class XII",
    "subject": "Mathematics",
    "chapters": [
      {
        "label": "M01. Graphs & Transformations",
        "href": "/mindmaps/xii_m_1__graphs-transformations.html"
      },
      {
        "label": "M02. Functions and ITF",
        "href": "/mindmaps/xii_m_2__functions-and-itf.html"
      },
      {
        "label": "M03. Limit, Continuity & Derivability",
        "href": "/mindmaps/xii_m_3__limit-continuity-derivability.html"
      },
      {
        "label": "M04. Method of Differentiation",
        "href": "/mindmaps/xii_m_4__method-of-differentiation.html"
      },
      {
        "label": "M05. Application of Derivatives",
        "href": "/mindmaps/xii_m_5__application-of-derivatives.html"
      },
      {
        "label": "M06. Tangent, Normal & Conics Application",
        "href": "/mindmaps/xii_m_6__tangent-normal-conics-application.html"
      },
      {
        "label": "M07. Indefinite Integration",
        "href": "/mindmaps/xii_m_7__indefinite-integration.html"
      },
      {
        "label": "M08. Definite Integration & Area",
        "href": "/mindmaps/xii_m_8__definite-integration-area.html"
      },
      {
        "label": "M09. Differential Equations",
        "href": "/mindmaps/xii_m_9__differential-equations.html"
      },
      {
        "label": "M10. Complex Numbers",
        "href": "/mindmaps/xii_m_10__complex-numbers.html"
      },
      {
        "label": "M11. Probability",
        "href": "/mindmaps/xii_m_11__probability.html"
      },
      {
        "label": "M12. Matrices & Determinants",
        "href": "/mindmaps/xii_m_12__matrices-determinants.html"
      },
      {
        "label": "M13. Vector Algebra & 3D Geometry",
        "href": "/mindmaps/xii_m_13__vector-algebra-3d-geometry.html"
      },
      {
        "label": "W08. Class 12 Relations & Equivalence (Maths Gap)",
        "href": "/mindmaps/xii_ext_8__class-12-relations-equivalence-maths-gap.html"
      }
    ]
  }
];

export const CHAPTER_MINDMAP_COUNT: number = CHAPTER_MINDMAP_GROUPS.reduce(
  (sum, group) => sum + group.chapters.length,
  0,
);

/**
 * Link targeting for the standalone chapter pages. Inside a framed
 * preview (sandboxed iframe) `target="_blank"` navigations are silently
 * dropped by the browser — the click looks completely dead — so framed
 * contexts navigate the current tab instead; top-level visits keep the
 * new-tab behaviour.
 */
export const CHAPTER_LINK_TARGET: '_blank' | undefined =
  typeof window !== 'undefined' && window.self === window.top ? '_blank' : undefined;
export const CHAPTER_LINK_REL: 'noopener noreferrer' | undefined =
  CHAPTER_LINK_TARGET ? 'noopener noreferrer' : undefined;
