/** Links point to NCERT's official English textbook PDFs, never republished files.
 * Editions/rationalisation may change; the official catalog is always available as fallback.
 * chapterTitles follow the rationalised NCERT editions and must stay in file order —
 * title[i] is downloaded from ncert.nic.in as `${bookId}${String(i + 1).padStart(2, '0')}.pdf`. */
export const NCERT_BOOKS = [
  {
    id: "keph1",
    name: "Physics XI · Part I",
    subject: "Physics",
    classLevel: 11,
    chapters: 7,
    chapterTitles: [
      "Units and Measurements",
      "Motion in a Straight Line",
      "Motion in a Plane",
      "Laws of Motion",
      "Work, Energy and Power",
      "System of Particles and Rotational Motion",
      "Gravitation",
    ],
  },
  {
    id: "keph2",
    name: "Physics XI · Part II",
    subject: "Physics",
    classLevel: 11,
    chapters: 7,
    chapterTitles: [
      "Mechanical Properties of Solids",
      "Mechanical Properties of Fluids",
      "Thermal Properties of Matter",
      "Thermodynamics",
      "Kinetic Theory",
      "Oscillations",
      "Waves",
    ],
  },
  {
    id: "kech1",
    name: "Chemistry XI · Part I",
    subject: "Chemistry",
    classLevel: 11,
    chapters: 6,
    chapterTitles: [
      "Some Basic Concepts of Chemistry",
      "Structure of Atom",
      "Classification of Elements and Periodicity in Properties",
      "Chemical Bonding and Molecular Structure",
      "Thermodynamics",
      "Equilibrium",
    ],
  },
  {
    id: "kech2",
    name: "Chemistry XI · Part II",
    subject: "Chemistry",
    classLevel: 11,
    chapters: 3,
    chapterTitles: [
      "Redox Reactions",
      "Organic Chemistry — Some Basic Principles and Techniques",
      "Hydrocarbons",
    ],
  },
  {
    id: "kemh1",
    name: "Mathematics XI",
    subject: "Mathematics",
    classLevel: 11,
    chapters: 14,
    chapterTitles: [
      "Sets",
      "Relations and Functions",
      "Trigonometric Functions",
      "Principle of Mathematical Induction",
      "Complex Numbers and Quadratic Equations",
      "Linear Inequalities",
      "Permutations and Combinations",
      "Binomial Theorem",
      "Sequences and Series",
      "Straight Lines",
      "Conic Sections",
      "Introduction to Three-dimensional Geometry",
      "Limits and Derivatives",
      "Statistics",
    ],
  },
  {
    id: "kebo1",
    name: "Biology XI",
    subject: "Biology",
    classLevel: 11,
    chapters: 19,
    chapterTitles: [
      "The Living World",
      "Biological Classification",
      "Plant Kingdom",
      "Animal Kingdom",
      "Morphology of Flowering Plants",
      "Anatomy of Flowering Plants",
      "Structural Organisation in Animals",
      "Cell: The Unit of Life",
      "Biomolecules",
      "Cell Cycle and Cell Division",
      "Transport in Plants",
      "Mineral Nutrition",
      "Photosynthesis in Higher Plants",
      "Respiration in Plants",
      "Plant Growth and Development",
      "Digestion and Absorption",
      "Breathing and Exchange of Gases",
      "Body Fluids and Circulation",
      "Excretory Products and their Elimination",
    ],
  },
  {
    id: "leph1",
    name: "Physics XII · Part I",
    subject: "Physics",
    classLevel: 12,
    chapters: 8,
    chapterTitles: [
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
      "Moving Charges and Magnetism",
      "Magnetism and Matter",
      "Electromagnetic Induction",
      "Alternating Current",
      "Electromagnetic Waves",
    ],
  },
  {
    id: "leph2",
    name: "Physics XII · Part II",
    subject: "Physics",
    classLevel: 12,
    chapters: 6,
    chapterTitles: [
      "Ray Optics and Optical Instruments",
      "Wave Optics",
      "Dual Nature of Radiation and Matter",
      "Atoms",
      "Nuclei",
      "Semiconductor Electronics: Materials, Devices and Simple Circuits",
    ],
  },
  {
    id: "lech1",
    name: "Chemistry XII · Part I",
    subject: "Chemistry",
    classLevel: 12,
    chapters: 5,
    chapterTitles: [
      "Solutions",
      "Electrochemistry",
      "Chemical Kinetics",
      "The d- and f-Block Elements",
      "Coordination Compounds",
    ],
  },
  {
    id: "lech2",
    name: "Chemistry XII · Part II",
    subject: "Chemistry",
    classLevel: 12,
    chapters: 5,
    chapterTitles: [
      "Haloalkanes and Haloarenes",
      "Alcohols, Phenols and Ethers",
      "Aldehydes, Ketones and Carboxylic Acids",
      "Amines",
      "Biomolecules",
    ],
  },
  {
    id: "lemh1",
    name: "Mathematics XII · Part I",
    subject: "Mathematics",
    classLevel: 12,
    chapters: 6,
    chapterTitles: [
      "Relations and Functions",
      "Inverse Trigonometric Functions",
      "Matrices",
      "Determinants",
      "Continuity and Differentiability",
      "Application of Derivatives",
    ],
  },
  {
    id: "lemh2",
    name: "Mathematics XII · Part II",
    subject: "Mathematics",
    classLevel: 12,
    chapters: 7,
    chapterTitles: [
      "Integrals",
      "Application of Integrals",
      "Differential Equations",
      "Vector Algebra",
      "Three Dimensional Geometry",
      "Linear Programming",
      "Probability",
    ],
  },
  {
    id: "lebo1",
    name: "Biology XII",
    subject: "Biology",
    classLevel: 12,
    chapters: 13,
    chapterTitles: [
      "Reproduction in Organisms",
      "Sexual Reproduction in Flowering Plants",
      "Human Reproduction",
      "Reproductive Health",
      "Principles of Inheritance and Variation",
      "Molecular Basis of Inheritance",
      "Evolution",
      "Human Health and Disease",
      "Microbes in Human Welfare",
      "Biotechnology: Principles and Processes",
      "Biotechnology and its Applications",
      "Organisms and Populations",
      "Biodiversity and Conservation",
    ],
  },
  /* ── Class 10 (board year) ────────────────────────────────────────────────
   * NCERT ki rationalised Class X editions. Chapter order = official PDF
   * numbering: Science `jesc101…jesc113` (13 chapters) aur Mathematics
   * `jemh101…jemh114` (14 chapters, Constructions retire hone ke baad ka
   * renumbered order). Class 6–9 ki nayi NCF books (Ganita Prakash / Curiosity
   * / Exploration) ke official file codes alag hain — wo yahan tabhi aayenge
   * jab unke codes verify ho jayein, warna hum jhoothi list nahi banate. */
  {
    id: "jesc1",
    name: "Science X",
    subject: "Science",
    classLevel: 10,
    chapters: 13,
    chapterTitles: [
      "Chemical Reactions and Equations",
      "Acids, Bases and Salts",
      "Metals and Non-metals",
      "Carbon and its Compounds",
      "Life Processes",
      "Control and Coordination",
      "How do Organisms Reproduce?",
      "Heredity",
      "Light – Reflection and Refraction",
      "The Human Eye and the Colourful World",
      "Electricity",
      "Magnetic Effects of Electric Current",
      "Our Environment",
    ],
  },
  {
    id: "jemh1",
    name: "Mathematics X",
    subject: "Mathematics",
    classLevel: 10,
    chapters: 14,
    chapterTitles: [
      "Real Numbers",
      "Polynomials",
      "Pair of Linear Equations in Two Variables",
      "Quadratic Equations",
      "Arithmetic Progressions",
      "Triangles",
      "Coordinate Geometry",
      "Introduction to Trigonometry",
      "Some Applications of Trigonometry",
      "Circles",
      "Areas Related to Circles",
      "Surface Areas and Volumes",
      "Statistics",
      "Probability",
    ],
  },
] as const;

export function ncertPdf(book: string, chapter: number) {
  const entry = NCERT_BOOKS.find((b) => b.id === book);
  if (
    !entry ||
    !Number.isInteger(chapter) ||
    chapter < 1 ||
    chapter > entry.chapters
  )
    return null;
  return `https://ncert.nic.in/textbook/pdf/${book}${String(chapter).padStart(2, "0")}.pdf`;
}

/** One row per real NCERT chapter of a class+subject, in syllabus order.
 * globalNo continues across parts (Physics XII Part II starts at 9),
 * fileNo is the chapter's number inside its own book file set. */
export type NcertChapterRef = {
  bookId: string;
  bookName: string;
  fileNo: number;
  globalNo: number;
  title: string;
};

export function ncertChaptersFor(
  classLevel: number,
  subject: string,
): NcertChapterRef[] {
  const out: NcertChapterRef[] = [];
  let global = 0;
  for (const b of NCERT_BOOKS) {
    if (b.classLevel !== classLevel || b.subject !== subject) continue;
    b.chapterTitles.forEach((title, i) => {
      global += 1;
      out.push({
        bookId: b.id,
        bookName: b.name,
        fileNo: i + 1,
        globalNo: global,
        title,
      });
    });
  }
  return out;
}
