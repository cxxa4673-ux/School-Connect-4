import type { ResourceItem } from '../types';

/**
 * Shared editorial study material.
 *
 * These records are curriculum reference content (like NCERT chapters), not a
 * demo student's purchases or progress. They are therefore merged into the
 * student repository at render time rather than written into any user's
 * marketplace bucket or uploaded to Supabase.
 */
export const STUDY_REPOSITORY_ITEMS: ResourceItem[] = [
  {
    id: 'repo_guide_ray_optics',
    classLevel: 'Class 12',
    chapter: 'Ray Optics and Optical Instruments',
    chapterNumber: 9,
    audience: 'global',
    title: 'Ray Optics: NCERT-to-JEE Study Guide',
    tag: 'JEE Main • Class 12',
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-01T00:00:00.000Z',
    contentType: 'Guide',
    subject: 'Physics',
    isBundled: true,
    description: 'A structured revision path through reflection, refraction, mirrors, lenses, total internal reflection and optical instruments.',
    topics: ['ray optics', 'reflection', 'refraction', 'lens formula', 'mirrors', 'total internal reflection', 'optical instruments'],
    sections: [
      {
        heading: 'Start with the sign convention',
        body: 'Fix the Cartesian sign convention before substituting values. Mark the pole or optical centre, the positive axis and every known distance on a small ray diagram.',
        points: ['Mirror formula: 1/f = 1/v + 1/u', 'Thin-lens formula: 1/f = 1/v − 1/u', 'Magnification must be interpreted with its sign'],
      },
      {
        heading: 'High-yield links',
        points: ['Snell’s law connects refractive index and ray bending', 'Critical angle is defined only from denser to rarer medium', 'Lens power in dioptres uses focal length in metres'],
      },
      {
        heading: 'Practice route',
        body: 'Solve one diagram question, one sign-convention numerical, one lens-combination problem and one optical-instrument question. Record the first step you missed rather than only the final answer.',
      },
      /* Pehle Study page par isi chapter ka alag card tha — ek hi chapter ke do
       * notes dikhte the. Ab yahin merge hai (dedupe, content poora). */
      {
        heading: 'Complete derivations & sign convention (15 min read)',
        body: 'Pehle Cartesian sign convention fix karo, phir Lens Maker derivation, chromatic aberration aur compound microscope ka magnification.',
        points: [
          'Lens Maker Formula: 1/f = (μ₂/μ₁ − 1)(1/R₁ − 1/R₂)',
          'Prism Refraction: μ = sin((A + δm)/2) / sin(A/2)',
          'Compound Microscope: M = −(v₀/u₀) × (1 + D/fe)',
          'Astronomical Telescope: M = −f₀/fe, tube length L = f₀ + fe',
        ],
      },
      {
        heading: 'High-yield exam takeaways',
        points: [
          'Distances hamesha optical centre / pole se, incident direction me positive.',
          'Critical angle sirf denser → rarer medium me: sin C = 1/μ.',
          'Do thin lenses in contact: P_eq = P₁ + P₂.',
        ],
      },
    ],
  },
  {
    id: 'repo_notes_electrostatics',
    classLevel: 'Class 12',
    chapter: 'Electric Charges and Fields',
    chapterNumber: 1,
    audience: 'global',
    title: 'Electrostatics Core Notes and Formula Links',
    tag: 'JEE Main • NEET',
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-02T00:00:00.000Z',
    contentType: 'Notes',
    subject: 'Physics',
    isBundled: true,
    description: 'Compact notes connecting Coulomb’s law, electric field, flux, potential, capacitance and energy.',
    topics: ['electrostatics', 'electric field', 'gauss law', 'potential', 'capacitance'],
    sections: [
      { heading: 'Field and force', points: ['Use superposition vector-by-vector', 'Field belongs to the source; force also depends on the test charge', 'Check symmetry before integrating'] },
      { heading: 'Potential and energy', points: ['Potential is scalar', 'E points in the direction of decreasing potential', 'Keep the reference level explicit'] },
      /* Study page ka 45-min "Gauss law masterclass" card yahin merge. */
      {
        heading: 'Visual vector fields & flux integrals (lecture notes)',
        body: 'Solid angle, non-symmetrical surfaces se flux, aur conducting sphere par charge distribution — sab ek jagah.',
        points: [
          'Gauss Law: ∮ E · dA = Q_enclosed / ε₀',
          'Infinite line charge: E = λ / (2πε₀r)',
          'Infinite non-conducting sheet: E = σ / (2ε₀)',
          'Conductor surface par electrostatic pressure: P = σ² / (2ε₀)',
        ],
      },
    ],
  },
  {
    id: 'repo_formula_physics_12',
    classLevel: 'Class 12',
    audience: 'global',
    title: 'Class 12 Physics Formula Sheet with Unit Checks',
    tag: 'Boards • JEE • NEET',
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-03T00:00:00.000Z',
    contentType: 'Formula Sheet',
    subject: 'Physics',
    isBundled: true,
    description: 'A chapter-indexed formula checklist with dimensions and common unit conversions.',
    topics: ['units', 'formula sheet', 'current electricity', 'magnetism', 'optics', 'modern physics'],
    sections: [
      { heading: 'How to use it', body: 'Cover the right-hand side, recall the relation and its SI unit, then uncover it. A formula is revision-ready only when you can also state its assumptions.' },
      { heading: 'Final numerical check', points: ['Convert to SI before substitution', 'Test dimensions', 'Estimate sign and order of magnitude'] },
    ],
  },
  {
    id: 'repo_guide_organic',
    classLevel: 'Class 12',
    chapter: 'Haloalkanes and Haloarenes',
    chapterNumber: 6,
    audience: 'global',
    title: 'Organic Chemistry Reaction-Mechanism Guide',
    tag: 'JEE • NEET • Class 12',
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-04T00:00:00.000Z',
    contentType: 'Guide',
    subject: 'Chemistry',
    isBundled: true,
    description: 'A mechanism-first guide for recognising reagents, intermediates, directing effects and conversion chains.',
    topics: ['organic chemistry', 'reaction mechanisms', 'nucleophile', 'electrophile', 'named reactions'],
    sections: [
      { heading: 'Read a reaction in four passes', points: ['Identify the functional group', 'Classify the reagent', 'Predict the reactive site', 'Check rearrangement and stereochemistry'] },
      { heading: 'Build a conversion map', body: 'Put functional groups at the nodes and write reagents on arrows. Add conditions above the arrow and exceptions as branch notes.' },
    ],
  },
  {
    id: 'repo_guide_integration',
    classLevel: 'Class 12',
    chapter: 'Integrals',
    chapterNumber: 7,
    audience: 'global',
    title: 'Definite Integration Strategy Guide',
    tag: 'JEE Main & Advanced',
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-06T00:00:00.000Z',
    contentType: 'Guide',
    subject: 'Mathematics',
    isBundled: true,
    description: 'A decision tree for symmetry, substitutions, standard properties and area interpretation.',
    topics: ['definite integration', 'calculus', 'symmetry', 'king property', 'area under curve'],
    sections: [
      { heading: 'Choose a method', points: ['Inspect limits before expanding', 'Try x ↦ a − x or x ↦ a + b − x', 'Separate even and odd parts on symmetric limits'] },
      { heading: 'Verify', body: 'Differentiate an antiderivative when one is used, and compare the sign of the answer with the graph or integrand.' },
      /* Study page ka "25 PYQ archetypes" concept map yahin merge. */
      {
        heading: 'King property & 25 high-frequency archetypes',
        points: [
          'King Property: ∫[a,b] f(x) dx = ∫[a,b] f(a + b − x) dx',
          'Periodic: ∫[0,nT] f(x) dx = n ∫[0,T] f(x) dx jab f(x+T) = f(x)',
          'Leibniz Rule: d/dx ∫[u(x),v(x)] f(t) dt = f(v(x))·v′(x) − f(u(x))·u′(x)',
          'Even/odd on symmetric limits: ∫[−a,a] = 2∫[0,a] (even) ya 0 (odd)',
        ],
      },
      {
        heading: 'Ismein phansna nahi hai',
        points: [
          'Denominator me sin x + cos x ya symmetric limits ho to pehle King property try karo.',
          'Modulus integrals (jaise ∫ |x − 2| dx) me sign change alag se likho.',
          'Fractional part {x} ko integer intervals [k, k+1] par todo.',
        ],
      },
    ],
  },
  {
    id: 'repo_notes_genetics',
    classLevel: 'Class 12',
    chapter: 'Molecular Basis of Inheritance',
    chapterNumber: 5,
    audience: 'global',
    title: 'Molecular Basis of Inheritance — NCERT Notes',
    tag: 'NEET • Class 12',
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-07T00:00:00.000Z',
    contentType: 'Notes',
    subject: 'Biology',
    isBundled: true,
    description: 'Line-by-line revision cues for DNA, replication, transcription, translation, regulation and the Human Genome Project.',
    topics: ['genetics', 'inheritance', 'DNA', 'replication', 'transcription', 'translation'],
    sections: [
      { heading: 'Information flow', points: ['DNA replication', 'Transcription to RNA', 'Translation at the ribosome'] },
      { heading: 'NCERT recall check', body: 'After each subsection, close the text and redraw the named structure or sequence in under two minutes. Reopen it to correct labels, not merely to reread.' },
      /* Study page ke flowcharts + notes yahin merge. */
      {
        heading: 'Flowcharts & formulas (full NCERT flow)',
        points: [
          'Dihybrid phenotypic ratio: 9 : 3 : 3 : 1',
          'Nucleosome: 200 bp DNA + histone octamer (H2A, H2B, H3, H4 × 2) + H1 linker',
          'Lac Operon: inducer allolactose/lactose repressor protein ko inactivate karta hai',
        ],
      },
      {
        heading: 'Exam takeaways',
        points: [
          'Genetic code: degenerate, universal, unambiguous, comma-less.',
          'Meselson & Stahl ne ¹⁵NH₄Cl se semi-conservative replication prove kiya.',
          'Human Genome Project: ~30,000 genes; sabse bada gene Dystrophin (2.4 million bases).',
        ],
      },
    ],
  },
  /* ---- Study page se shift ki gayi cheezein (jo pehle kisi chapter par nahi
   * thi) — ab Library / Study / PYQ strip sab ek hi list se padhte hain. ---- */
  {
    id: 'repo_formula_name_reactions',
    classLevel: 'Class 12',
    chapter: 'Aldehydes, Ketones and Carboxylic Acids',
    chapterNumber: 12,
    audience: 'global',
    title: 'Aldehydes & Ketones: Name-Reactions Cheat Sheet',
    tag: 'NEET • Class 12',
    price: 'Free',
    downloads: 1760,
    rating: 4.8,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-03T00:00:00.000Z',
    contentType: 'Formula Sheet',
    subject: 'Chemistry',
    isBundled: true,
    description: 'NCERT ke saare naam-reactions (aldol, Cannizzaro, Clemmensen, Wolff-Kishner, HVZ) step-by-step intermediates ke saath.',
    topics: ['aldehyde', 'ketone', 'carboxylic acid', 'name reactions', 'aldol', 'cannizzaro', 'clemmensen', 'wolff-kishner', 'hvz'],
    sections: [
      {
        heading: 'Reactions (10 min read)',
        points: [
          'Aldol: 2 CH₃CHO + dil. NaOH → CH₃−CH(OH)−CH₂−CHO → (heat) CH₃−CH=CH−CHO',
          'Cannizzaro: 2 HCHO + 50% NaOH → HCOONa + CH₃OH',
          'Clemmensen: R−CO−R + Zn-Hg/conc. HCl → R−CH₂−R',
          'Wolff-Kishner: R−CO−R + NH₂NH₂/KOH/glycol + Δ → R−CH₂−R',
        ],
      },
      {
        heading: 'Distinguish karne wale tests',
        points: [
          'Tollens test: saare aldehydes silver mirror dete hain, ketones nahi.',
          'Iodoform test: CH₃−C=O ya CH₃−CH(OH) group par yellow CHI₃ precipitate.',
          'Carboxylic acids ka boiling point alcohols se zyada — stable cyclic dimer banata hai.',
        ],
      },
    ],
  },
  {
    id: 'repo_formula_chemical_kinetics',
    classLevel: 'Class 12',
    chapter: 'Chemical Kinetics',
    chapterNumber: 3,
    audience: 'global',
    title: 'Chemical Kinetics & Arrhenius Formula Pack',
    tag: 'JEE Main • NEET',
    price: 'Free',
    downloads: 1495,
    rating: 4.8,
    authorName: 'School Connect Editorial',
    createdAt: '2026-09-04T00:00:00.000Z',
    contentType: 'Formula Sheet',
    subject: 'Chemistry',
    isBundled: true,
    description: 'Zero aur first order integrated rate laws, pseudo-first order, half-life graphs aur do-temperature Arrhenius calculations.',
    topics: ['chemical kinetics', 'rate law', 'half life', 'arrhenius', 'activation energy', 'order of reaction'],
    sections: [
      {
        heading: 'Formulas (12 min read)',
        points: [
          'First order: k = (2.303 / t) log₁₀( [A]₀ / [A]t )',
          'First order half-life: t₁/₂ = 0.693 / k (initial concentration par depend nahi)',
          'Arrhenius: ln(k₂ / k₁) = (Ea / R) [ 1/T₁ − 1/T₂ ]',
          'Zero order half-life: t₁/₂ = [A]₀ / (2k)',
        ],
      },
      {
        heading: 'Yaad rakhne wali baatein',
        points: [
          'Order experiment se nikalta hai (zero/fractional ho sakta hai); molecularity kabhi zero nahi.',
          'First order me 99.9% completion ka time ≈ 10 × t₁/₂.',
          'Catalyst Ea ghatata hai, par ΔH ya equilibrium constant K_eq nahi badalta.',
        ],
      },
    ],
  },
];
