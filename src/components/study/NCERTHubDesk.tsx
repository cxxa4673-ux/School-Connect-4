import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import {
  NCERT_BOOKS,
  ncertPdf,
  ncertChaptersFor,
} from '../../data/ncertBooks';
import {
  ncertClassesFor,
  ncertSubjectsForClass,
  ncertProxySrc,
  ncertArchiveSrc,
} from '../../lib/ncertScope';
import { Sparkles, BookOpen, Search, X, CircleCheck as CheckCircle2, Bookmark } from 'lucide-react';
import { Button } from '../ui/Button';
import { RichText } from '../../utils/mathRenderer';

type NcertSubject =
  | 'Physics'
  | 'Chemistry'
  | 'Mathematics'
  | 'Biology'
  /** Class 6–10: NCERT ki ek hi Science book hoti hai (Physics/Chemistry/Biology alag nahi). */
  | 'Science';
const isNcertSubject = (s: string): s is NcertSubject =>
  s === 'Physics' ||
  s === 'Chemistry' ||
  s === 'Mathematics' ||
  s === 'Biology' ||
  s === 'Science';

interface NCERTChapterData {
  id: string;
  title: string;
  subject: NcertSubject;
  /** 'Class 10'…'Class 12' — curated capsules aur platform content dono. */
  classLevel: string;
  aiTrapWarning: string;
  readSnippet: string;
  highYieldPoints: string[];
  exemplarProblems: {
    question: string;
    answer: string;
    explanation: string;
  }[];
}

/** Kya ye source sach me PDF de raha hai? Timeout ke saath, taaki koi bhi
 *  latka hua source reader ko hang na kar de (Cloudflare 502 timeout page
 *  isi wajah se aata tha).
 *  'unknown' = CORS/network ne probe rok diya — iska matlab ye nahi ki source
 *  kharaab hai, kyunki iframe me CORS lagu nahi hota. */
const probePdf = async (src: string): Promise<'pdf' | 'no' | 'unknown'> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(src, { signal: ctrl.signal });
    const ct = res.headers.get('content-type') || '';
    return res.ok && ct.includes('pdf') ? 'pdf' : 'no';
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Kaam karne wala source yaad rakho (per book+chapter).
 *
 * Har chapter kholne par teen source probe karna slow hai, aur NCERT ki site
 * aksar down rehti hai — jo source pichhli baar chala tha, wahi pehle dikhao.
 * Cache purana ho jaye ya iframe error de to chain dobara chalti hai, isliye
 * kabhi dead source par atka nahi rehta.
 */
const SOURCE_CACHE_KEY = 'sc_ncert_source_v1';
const SOURCE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

type SourceCache = Record<string, { src: string; at: number }>;

const readSourceCache = (): SourceCache => {
  try {
    const raw = localStorage.getItem(SOURCE_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as SourceCache) : {};
  } catch {
    return {};
  }
};

const rememberSource = (key: string, src: string): void => {
  try {
    const cache = readSourceCache();
    cache[key] = { src, at: Date.now() };
    localStorage.setItem(SOURCE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage band — sirf cache ka fayda miss hoga */
  }
};

const forgetSource = (key: string): void => {
  try {
    const cache = readSourceCache();
    if (cache[key]) {
      delete cache[key];
      localStorage.setItem(SOURCE_CACHE_KEY, JSON.stringify(cache));
    }
  } catch {
    /* ignore */
  }
};

const cachedSourceFor = (key: string): string | null => {
  const hit = readSourceCache()[key];
  if (!hit || !hit.src) return null;
  if (Date.now() - Number(hit.at || 0) > SOURCE_CACHE_TTL_MS) return null;
  return hit.src;
};

type NCERTHubProps = {
  /** Library ka "School Library" hissa kholne ke liye (empty state se). */
  onShowSchoolLibrary?: () => void;
};

export const NCERTHub: React.FC<NCERTHubProps> = ({ onShowSchoolLibrary }) => {
  const {
    triggerAIQuickPrompt,
    launchAIFormulaSheet,
    ncertResources,
    currentUser,
    setCurrentView,
  } = useApp();

  const classes = ncertClassesFor(currentUser);
  const [selectedClass, setSelectedClass] = useState<number>(classes[0] ?? 12);
  /* Subject chips selected class se aate hain: Class 10 tak NCERT me Science +
     Mathematics hai, 11–12 me exam ka PCM/PCB set. Class badalne par galat
     subject chuna na rahe, isliye pickup bhi yahin hota hai. */
  const subjects = ncertSubjectsForClass(selectedClass, currentUser);
  const [selectedSubject, setSelectedSubject] = useState<string>(
    () => ncertSubjectsForClass(classes[0] ?? 12, currentUser)[0] ?? 'Physics',
  );
  const changeClass = (cl: number) => {
    setSelectedClass(cl);
    setBook('');
    const next = ncertSubjectsForClass(cl, currentUser);
    const current = next.find((s) => s === selectedSubject);
    if (!current) setSelectedSubject(next[0]);
  };
  /* Profile ki class/exam badalte hi (ProfileModal overlay se, ya navbar exam
     switch se) shelf aur subject usi scope me aayein — pehle dono sirf mount
     par padhe jaate the, to JEE→NEET par Mathematics selected reh jaata tha. */
  const classesKey = classes.join('|');
  useEffect(() => {
    const scopedClass = classes.includes(selectedClass) ? selectedClass : (classes[0] ?? 12);
    const scopedSubjects = ncertSubjectsForClass(scopedClass, currentUser);
    if (scopedClass !== selectedClass) {
      setSelectedClass(scopedClass);
      setBook('');
    }
    if (!(scopedSubjects as string[]).includes(selectedSubject)) setSelectedSubject(scopedSubjects[0]);
  }, [classesKey, currentUser.targetExam, currentUser.standardClass]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReadingChapter, setActiveReadingChapter] = useState<NCERTChapterData | null>(null);

  /* NCERT-style reader: class apne aap, book select karo, chapter select karo,
     PDF app ke andar khulti hai — koi extra control nahi. */
  const { rows, put } = usePreparation();
  const [book, setBook] = useState('');
  const [chapter, setChapter] = useState<number | null>(null);
  const [pdfSrc, setPdfSrc] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfFallback, setPdfFallback] = useState(false);
  const pdfTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entry = NCERT_BOOKS.find((b) => b.id === book);
  const chapterUrl =
    chapter !== null && book ? ncertPdf(book, chapter) : null;
  const saved = rows.find(
    (r) =>
      r.kind === 'reading' &&
      r.data.book === book &&
      r.data.chapter === chapter,
  );
  const isChapterRead = (id: string, n: number) =>
    rows.some(
      (r) =>
        r.kind === 'reading' &&
        r.data.book === id &&
        r.data.chapter === n &&
        r.data.completed === true,
    );
  useEffect(
    () => () => {
      if (pdfTimer.current) clearTimeout(pdfTimer.current);
    },
    [],
  );
  const openBook = (id: string) => {
    setBook(id);
    setChapter(null);
    setPdfSrc('');
    setPdfFallback(false);
  };
  const openChapter = (id: string, n: number) => {
    setBook(id);
    setChapter(n);
    put('reading', `${id}:${n}`, {
      book: id,
      chapter: n,
      completed: isChapterRead(id, n),
    });
    document
      .getElementById('ncert-reader-panel')
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    resolvePdf(id, n);
  };

  /**
   * Chapter ka PDF source chuno: pehle wahi jo pichhli baar chala tha (cache),
   * warna apna proxy → Internet Archive → seedhi NCERT file.
   *
   * Teeno hi isi iframe me khulti hain (website par jump nahi hota), har probe
   * ka timeout hai taaki koi latka hua source reader ko hang na kare, aur
   * spinner iframe load hone tak chalta hai (30s cap).
   */
  const resolvePdf = (id: string, n: number, opts: { skipCache?: boolean } = {}) => {
    const official = ncertPdf(id, n);
    if (!official) {
      setPdfSrc('');
      setPdfLoading(false);
      return;
    }
    const cacheKey = `${id}:${n}`;
    const cached = opts.skipCache ? null : cachedSourceFor(cacheKey);
    if (cached) {
      setPdfFallback(cached.includes('web.archive.org'));
      setPdfSrc(cached);
      startPdfCap();
      return;
    }

    const proxied = ncertProxySrc(official, 1);
    const archived = ncertArchiveSrc(official);
    setPdfLoading(true);
    setPdfSrc('');

    void probePdf(proxied)
      .then(async (proxyState) => {
        if (proxyState === 'pdf') {
          setPdfFallback(false);
          setPdfSrc(proxied);
          rememberSource(cacheKey, proxied);
          return;
        }
        // NCERT ki site aksar down rehti hai (Cloudflare 502), isliye
        // archive ko seedhi NCERT file par tarjeeh: sirf tabhi official
        // file use karo jab archive ne saaf mana kar diya ho.
        const archiveState = await probePdf(archived);
        const chosen =
          archiveState === 'no' ? `${official}#page=1` : archived;
        setPdfFallback(true);
        setPdfSrc(chosen);
        rememberSource(cacheKey, chosen);
      })
      .catch(() => {
        // Without this the probe's rejection was unhandled and the reader sat on
        // its spinner until the 30s cap expired with nothing said.
        setPdfFallback(true);
        setPdfSrc(archived);
      })
      .finally(startPdfCap);
  };

  /** Spinner tabhi band jab iframe load ho (onLoad) ya 30s cap. */
  const startPdfCap = () => {
    if (pdfTimer.current) clearTimeout(pdfTimer.current);
    pdfTimer.current = setTimeout(() => setPdfLoading(false), 30000);
  };

  /** Iframe ne load hi nahi kiya (ya user ne retry dabaya): cache hatao, dobara. */
  const retryPdf = () => {
    if (!book || chapter === null) return;
    forgetSource(`${book}:${chapter}`);
    resolvePdf(book, chapter, { skipCache: true });
  };
  const toggleRead = (completed: boolean) => {
    if (chapter === null) return;
    put('reading', `${book}:${chapter}`, { book, chapter, completed });
  };
  const booksInView = NCERT_BOOKS.filter(
    (b) => b.classLevel === selectedClass && b.subject === selectedSubject,
  );

  /**
   * "Padhna jaari rakho" — jahan aakhri baar padha tha wahi ek click me.
   *
   * Reading entries hi source hain (put('reading', ...) se banti hain), isliye
   * yeh har device par apne aap chalta hai. Jo chapter abhi khula hai use skip
   * karte hain, aur sirf wahi books dikhate hain jo app me hain.
   */
  const lastRead = useMemo(() => {
    const readings = rows
      .filter(
        (r) =>
          r.kind === 'reading' &&
          r.data.book !== book &&
          NCERT_BOOKS.some((b) => b.id === r.data.book),
      )
      .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
    const top = readings[0];
    if (!top) return null;
    const found = NCERT_BOOKS.find((b) => b.id === top.data.book);
    const n = Number(top.data.chapter);
    if (!found || !Number.isFinite(n) || n < 1 || n > found.chapters) return null;
    return { book: found, chapter: n, done: top.data.completed === true };
  }, [rows, book]);

  const openLastRead = () => {
    if (!lastRead) return;
    setSelectedClass(lastRead.book.classLevel);
    setSelectedSubject(lastRead.book.subject);
    openChapter(lastRead.book.id, lastRead.chapter);
  };

  const ncertChapters: NCERTChapterData[] = [
    // Class 12 Physics
    {
      id: 'ncert_12_phy_1',
      title: 'Ray Optics and Optical Instruments (Chapter 9)',
      subject: 'Physics',
      classLevel: 'Class 12',
      aiTrapWarning: 'Sign convention in Lens Maker equation & total internal reflection critical angle derivations are frequent NTA traps.',
      readSnippet: 'Light travels along a straight line in a homogeneous transparent medium. Refraction at spherical surfaces connects object distance u, image distance v, and radii of curvature R.',
      highYieldPoints: [
        'Lens Maker Formula: 1/f = (μ_lens/μ_med - 1)(1/R₁ - 1/R₂). Remember to take signs of R₁ and R₂ according to incident light direction.',
        'Total Internal Reflection condition: Light must travel from denser to rarer medium and angle of incidence i > critical angle C, where sin C = 1/μ.',
        'Magnifying power of Compound Microscope at normal adjustment: m = -(v₀/u₀) × (D/f_e). For relaxed eye: m = -(v₀/u₀) × (D/f_e).',
        'Refracting Telescope: Tube length L = f₀ + f_e, and Angular magnification m = -f₀ / f_e.',
      ],
      exemplarProblems: [
        {
          question: 'A convex lens of focal length 20 cm in air is immersed in water (μ = 4/3). Find its new focal length (μ_glass = 3/2).',
          answer: '80 cm (converging)',
          explanation: 'In air: 1/20 = (1.5 - 1)(1/R₁ - 1/R₂) = 0.5 K. In water: 1/f_w = (1.5 / 1.333 - 1) K = (1/8) K. Therefore f_w = 4 × 20 = 80 cm.',
        },
      ],
    },
    {
      id: 'ncert_12_phy_2',
      title: 'Electrostatic Potential and Capacitance (Chapter 2)',
      subject: 'Physics',
      classLevel: 'Class 12',
      aiTrapWarning: 'Dielectric insertion with battery connected vs disconnected cases change Energy and Potential differently.',
      readSnippet: 'Electric potential at any point is the work done by external agent in bringing unit positive charge from infinity to that point without acceleration.',
      highYieldPoints: [
        'Potential due to electric dipole on axial line: V = kp / r²; on equatorial line: V = 0.',
        'Capacitance with dielectric slab of thickness t: C = ε₀A / (d - t + t/K).',
        'When battery is disconnected: Charge Q remains constant, Voltage V decreases by K, Energy U decreases by K.',
        'When battery remains connected: Voltage V remains constant, Charge Q increases by K, Energy U increases by K.',
      ],
      exemplarProblems: [
        {
          question: 'A parallel plate capacitor is charged and then disconnected from battery. What happens to capacitance and stored energy when plates are pulled apart?',
          answer: 'Capacitance decreases, Stored energy increases.',
          explanation: 'Since battery is disconnected, Q is constant. C = ε₀A/d decreases as d increases. Stored Energy U = Q²/(2C) increases because work is done against attractive electrostatic forces.',
        },
      ],
    },
    {
      id: 'ncert_12_phy_3',
      title: 'Current Electricity & Kirchhoff’s Rules (Chapter 3)',
      subject: 'Physics',
      classLevel: 'Class 12',
      aiTrapWarning: 'Temperature coefficient of resistance (alpha) is positive for conductors and negative for semiconductors.',
      readSnippet: 'Electric current across an area is the net rate of flow of charge. Drift velocity v_d = -eEτ/m relates macroscopic current to microscopic carrier motion.',
      highYieldPoints: [
        'Current density equation: J = n e v_d = σ E.',
        'Wheatstone Bridge balanced condition: P/Q = R/S; no current through galvanometer.',
        'Kirchhoff’s 1st Law (Junction Law) expresses conservation of Charge. 2nd Law (Loop Law) expresses conservation of Energy.',
      ],
      exemplarProblems: [
        {
          question: 'If a wire is stretched to double its original length, by how much does its resistance change?',
          answer: 'Increases by 4 times (400%).',
          explanation: 'Volume V = A × L is constant. Doubling length halves area (A’ = A/2). R’ = ρ(2L)/(A/2) = 4 R.',
        },
      ],
    },

    // Class 12 Chemistry
    {
      id: 'ncert_12_chem_1',
      title: 'Aldehydes, Ketones and Carboxylic Acids (Chapter 12)',
      subject: 'Chemistry',
      classLevel: 'Class 12',
      aiTrapWarning: 'Nucleophilic addition-elimination mechanism with ammonia derivatives and Aldol condensation vs Cannizzaro distinction.',
      readSnippet: 'Carbonyl compounds undergo nucleophilic addition reactions due to electrophilic carbonyl carbon. Alpha-hydrogens are acidic due to resonance stabilization of enolate ion.',
      highYieldPoints: [
        'Aldehydes with α-H undergo Aldol condensation in dilute NaOH; aldehydes without α-H undergo Cannizzaro reaction in 50% conc. NaOH.',
        'Tollens reagent tests both aliphatic and aromatic aldehydes; Fehling reagent tests only aliphatic aldehydes.',
        'Clemmensen reduction (Zn-Hg / conc. HCl) and Wolff-Kishner reduction (NH₂NH₂ / KOH / ethylene glycol) convert C=O into CH₂.',
      ],
      exemplarProblems: [
        {
          question: 'Why is Benzaldehyde less reactive than Propanal towards nucleophilic addition?',
          answer: 'Resonance donation of phenyl ring reduces electrophilicity of carbonyl carbon.',
          explanation: 'The +R resonance effect of phenyl ring disperses positive charge on carbonyl carbon, making it less attractive to incoming nucleophiles compared to aliphatic propanal.',
        },
      ],
    },
    {
      id: 'ncert_12_chem_2',
      title: 'Coordination Compounds & Crystal Field Theory (Chapter 9)',
      subject: 'Chemistry',
      classLevel: 'Class 12',
      aiTrapWarning: 'Spectrochemical series order (I⁻ < Br⁻ < S²⁻ < Cl⁻ < NO₃⁻ < F⁻ < OH⁻ < C₂O₄²⁻ < H₂O < NCS⁻ < EDTA⁴⁻ < NH₃ < en < CN⁻ < CO).',
      readSnippet: 'Werner’s coordination theory distinguishes primary ionizable valency from secondary non-ionizable directional valency.',
      highYieldPoints: [
        'Crystal Field Splitting in Octahedral complexes: eg orbitals go up (+0.6 Δ₀), t₂g orbitals go down (-0.4 Δ₀).',
        'Strong field ligands (CN⁻, CO, en) cause pairing (Δ₀ > P, low spin). Weak field ligands (halides, H₂O) keep electrons unpaired (Δ₀ < P, high spin).',
        'Magnetic moment μ = √(n(n+2)) Bohr Magnetons, where n is number of unpaired electrons.',
      ],
      exemplarProblems: [
        {
          question: 'Calculate the spin-only magnetic moment of [Fe(CN)₆]³⁻.',
          answer: '1.73 BM (1 unpaired electron).',
          explanation: 'Fe³⁺ has 3d⁵ configuration. CN⁻ is strong field ligand causing pairing into t₂g⁵ eg⁰. n = 1 unpaired electron, so μ = √(1×3) = √3 = 1.73 BM.',
        },
      ],
    },

    // Class 12 Mathematics
    {
      id: 'ncert_12_math_1',
      title: 'Integrals & Definite Integral Properties (Chapter 7)',
      subject: 'Mathematics',
      classLevel: 'Class 12',
      aiTrapWarning: 'King property ∫[a,b] f(x) dx = ∫[a,b] f(a+b-x) dx and Leibniz rule for differentiation under integral sign.',
      readSnippet: 'Integration is the inverse process of differentiation. Definite integrals represent the signed area under a curve.',
      highYieldPoints: [
        'King Rule: ∫[a,b] f(x)dx = ∫[a,b] f(a+b-x)dx.',
        '∫[0, π/2] (sin^n x / (sin^n x + cos^n x)) dx = π/4 for any power n.',
        'Integration by Parts: ∫ u v dx = u ∫ v dx - ∫ (u’ ∫ v dx) dx. Remember ILATE priority.',
      ],
      exemplarProblems: [
        {
          question: 'Evaluate ∫[0 to π/2] (ln(tan x)) dx.',
          answer: '0',
          explanation: 'Apply King property: I = ∫[0 to π/2] ln(tan(π/2 - x)) dx = ∫[0 to π/2] ln(cot x) dx = -I. Thus 2I = 0 ⇒ I = 0.',
        },
      ],
    },

    // Class 12 Biology
    {
      id: 'ncert_12_bio_1',
      title: 'Principles of Inheritance and Variation (Chapter 5)',
      subject: 'Biology',
      classLevel: 'Class 12',
      aiTrapWarning: 'Exceptions to Mendelian laws: Incomplete dominance in Antirrhinum (1:2:1) and Co-dominance in ABO blood grouping.',
      readSnippet: 'Genetics deals with the inheritance, as well as the variation of characters from parents to offspring. Mendel conducted hybridisation experiments on garden peas for 7 years.',
      highYieldPoints: [
        'Dihybrid test cross ratio = 1:1:1:1. Dihybrid phenotypic ratio = 9:3:3:1.',
        'Morgan’s Drosophila experiment demonstrated linkage and recombination on X-chromosome.',
        'Pedigree analysis: Sickle-cell anemia is autosomal recessive; Hemophilia is X-linked recessive.',
      ],
      exemplarProblems: [
        {
          question: 'In human ABO blood group system, how many genotypes and phenotypes are possible?',
          answer: '6 genotypes and 4 phenotypes.',
          explanation: 'Alleles are Iᴬ, Iᴮ, and i. Genotypes: IᴬIᴬ, Iᴬi, IᴮIᴮ, Iᴮi, IᴬIᴮ, ii (total 6). Phenotypes: A, B, AB, O (total 4).',
        },
      ],
    },

    // Class 11 Physics
    {
      id: 'ncert_11_phy_1',
      title: 'Laws of Motion & Friction (Chapter 5)',
      subject: 'Physics',
      classLevel: 'Class 11',
      aiTrapWarning: 'Static friction is self-adjusting with maximum value f_s(max) = μ_s N. Kinetic friction f_k = μ_k N is constant.',
      readSnippet: 'Newton’s second law states that the rate of change of momentum of a body is directly proportional to the applied force and takes place in the direction in which the force acts.',
      highYieldPoints: [
        'Impulse J = F_avg × Δt = Δp (change in linear momentum).',
        'Banking of circular roads: tan θ = v² / (R g) for optimum frictionless speed.',
        'Apparent weight of a person in an elevator: Accelerating up: W = m(g + a); Accelerating down: W = m(g - a).',
      ],
      exemplarProblems: [
        {
          question: 'A block of mass 2 kg rests on a floor with μ_s = 0.4. If horizontal force of 5 N is applied, find the friction force (g=10 m/s²).',
          answer: '5 N (static)',
          explanation: 'Max static friction f_s(max) = 0.4 × 2 × 10 = 8 N. Applied force (5 N) < 8 N, so block does not move and friction self-adjusts to exactly 5 N.',
        },
      ],
    },
    {
      id: 'ncert_11_phy_2',
      title: 'Work, Energy and Power & Collisions (Chapter 6)',
      subject: 'Physics',
      classLevel: 'Class 11',
      aiTrapWarning: 'Work done by conservative forces along a closed loop is zero. Kinetic energy is not conserved in inelastic collisions.',
      readSnippet: 'Work-Energy theorem states that the change in kinetic energy of a particle is equal to the net work done on it by all forces.',
      highYieldPoints: [
        'Work done W = ∫ F · dr. Conservative force F = -dU/dr.',
        'Coefficient of restitution e = (v₂ - v₁) / (u₁ - u₂). For perfectly elastic e = 1, perfectly inelastic e = 0.',
        'Power P = dW/dt = F · v.',
      ],
      exemplarProblems: [
        {
          question: 'A mass m moving at velocity v collides elastically with an identical stationary mass m. What are their velocities after collision?',
          answer: 'First mass comes to rest (0), second mass moves with velocity v.',
          explanation: 'In 1D elastic collision of equal masses, velocities are completely exchanged.',
        },
      ],
    },

    // Class 11 Chemistry
    {
      id: 'ncert_11_chem_1',
      title: 'Chemical Bonding and Molecular Structure (Chapter 4)',
      subject: 'Chemistry',
      classLevel: 'Class 11',
      aiTrapWarning: 'VSEPR bond angles (e.g. NH₃ is 107°, H₂O is 104.5° due to lone pair-lone pair repulsions) and MOT bond orders.',
      readSnippet: 'Attractive forces which hold various constituents together in different chemical species are called chemical bonds.',
      highYieldPoints: [
        'VSEPR repulsion order: Lone Pair - Lone Pair > Lone Pair - Bond Pair > Bond Pair - Bond Pair.',
        'Molecular Orbital Theory: For ≤ 14 electrons (e.g., N₂), π(2px)=π(2py) is lower in energy than σ(2pz). For > 14 electrons (e.g., O₂), σ(2pz) is lower.',
        'Bond Order = 1/2 (N_b - N_a). O₂ is paramagnetic due to 2 unpaired electrons in π* antibonding orbitals.',
      ],
      exemplarProblems: [
        {
          question: 'What is the hybridization and molecular geometry of XeF₄?',
          answer: 'sp³d² hybridization, Square Planar geometry.',
          explanation: 'Xe has 8 valence electrons + 4 F bonds = 12 electrons (6 electron pairs: 4 bond pairs + 2 lone pairs). Octahedral electron geometry with axial lone pairs gives a square planar shape.',
        },
      ],
    },

    // Class 11 Mathematics
    {
      id: 'ncert_11_math_1',
      title: 'Trigonometric Functions & General Solutions (Chapter 3)',
      subject: 'Mathematics',
      classLevel: 'Class 11',
      aiTrapWarning: 'Quadrant signs: ASTC rule (All, Sin, Tan, Cos) and transformation formulas sin A + sin B = 2 sin((A+B)/2) cos((A-B)/2).',
      readSnippet: 'Trigonometric functions are periodic functions. Angles measured in radians correspond to arc length divided by radius.',
      highYieldPoints: [
        'cos(A ± B) = cos A cos B ∓ sin A sin B.',
        'sin 2A = 2 sin A cos A = 2 tan A / (1 + tan² A).',
        'cos 2A = cos² A - sin² A = 2 cos² A - 1 = 1 - 2 sin² A = (1 - tan² A)/(1 + tan² A).',
      ],
      exemplarProblems: [
        {
          question: 'Find the maximum and minimum value of 3 sin x + 4 cos x + 5.',
          answer: 'Max = 10, Min = 0',
          explanation: 'The expression a sin x + b cos x has range [-√(a²+b²), √(a²+b²)] = [-5, 5]. Adding 5 gives range [0, 10].',
        },
      ],
    },

    // Class 11 Biology
    {
      id: 'ncert_11_bio_1',
      title: 'Cell: The Unit of Life & Cell Cycle (Chapter 8 & 10)',
      subject: 'Biology',
      classLevel: 'Class 11',
      aiTrapWarning: 'Difference between Mitosis Metaphase (chromosomes align on single plate) and Meiosis I Metaphase I (homologous pairs align on double plate).',
      readSnippet: 'Cell is the fundamental structural and functional unit of all living organisms. Rudolf Virchow explained Omnis cellula-e cellula.',
      highYieldPoints: [
        'Singer & Nicolson Fluid Mosaic Model: Lipids arranged in bilayer with quasi-fluid nature.',
        'Meiosis Prophase I stages: Leptotene → Zygotene (synapsis) → Pachytene (crossing over via recombinase) → Diplotene (chiasmata) → Diakinesis.',
        'DNA replication occurs exclusively during S-phase of Interphase.',
      ],
      exemplarProblems: [
        {
          question: 'In which stage of meiosis does crossing over take place?',
          answer: 'Pachytene stage of Prophase I.',
          explanation: 'Crossing over is the exchange of genetic material between non-sister chromatids of homologous chromosomes facilitated by the enzyme recombinase during Pachytene.',
        },
      ],
    },
  ];

  /**
   * The shared NCERT library lives in AppContext (`ncertResources`, loaded from
   * the same place every other collection is). This component used to render a
   * private hardcoded list and ignore it entirely, so chapters that exist in
   * the app's data never showed up here. Merge the two: local capsules keep
   * their richer narrative fields, context rows are adapted into the same
   * shape, and a chapter already present locally is never duplicated.
   */
  const localKey = (subject: string, chapterNumber: number | null, title: string) => {
    // Match on the chapter number when the title carries one ("... (Chapter 9)"),
    // otherwise fall back to a normalised title so renames don't create dupes.
    const numInTitle = title.match(/chapter\s*(\d+)/i);
    const num = chapterNumber ?? (numInTitle ? Number(numInTitle[1]) : null);
    if (num) return `${subject.toLowerCase()}::${num}`;
    return `${subject.toLowerCase()}::${title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
  };

  const fromContext: NCERTChapterData[] = (ncertResources || [])
    .filter((r) => isNcertSubject(r.subject))
    .map((r) => {
      const numInTitle = r.chapterTitle.match(/chapter\s*(\d+)/i);
      const title = numInTitle
        ? r.chapterTitle
        : `${r.chapterTitle} (Chapter ${r.chapterNumber})`;
      return {
        id: r.id,
        title,
        subject: r.subject as NcertSubject,
        classLevel: r.standardClass,
        // The shared rows carry formulas + key points rather than an editor's
        // trap note, so surface the read time and derive an honest hint.
        aiTrapWarning: `NCERT-exam focus: ${r.importantFormulas.length} formulae and ${r.keyPoints.length} key points are directly tested. ~${r.readTimeMinutes} min read.`,
        readSnippet: r.keyPoints[0] || r.importantFormulas[0] || `${r.chapterTitle} — NCERT ${r.standardClass}.`,
        highYieldPoints: [...r.importantFormulas, ...r.keyPoints],
        exemplarProblems: r.exemplarProblems.map((e) => ({
          question: e.question,
          // The shared shape stores one worked `solution`; split the final
          // result from the reasoning only when the author separated them.
          answer: e.solution.split(/\.\s+/)[0] ? `${e.solution.split(/\.\s+/)[0]}.` : e.solution,
          explanation: e.solution,
        })),
      } satisfies NCERTChapterData;
    })
    // Never shadow a locally authored capsule for the same chapter.
    .filter((r) => {
      const numInTitle = r.title.match(/chapter\s*(\d+)/i);
      const key = localKey(r.subject, numInTitle ? Number(numInTitle[1]) : null, r.title);
      return !ncertChapters.some((c) => localKey(c.subject, null, c.title) === key);
    });

  const allChapters = [...ncertChapters, ...fromContext];

  // Poora NCERT chapter list of the selected class+subject — curated cards ke
  // alawa baaki chapters compact rows me dikhte hain, PDF ek click me open.
  const curatedForScope = allChapters.filter(
    (c) =>
      c.classLevel === `Class ${selectedClass}` && c.subject === selectedSubject,
  );
  const subjectChapters = ncertChaptersFor(selectedClass, selectedSubject);
  const q = searchQuery.trim().toLowerCase();
  const otherChapters = subjectChapters.filter((ref) => {
    if (q && !ref.title.toLowerCase().includes(q)) return false;
    const t = ref.title.toLowerCase();
    return !curatedForScope.some((c) =>
      c.title.toLowerCase().replace(/\s*\(chapter[^)]*\)\s*/i, '').includes(t),
    );
  });

  const filteredChapters = allChapters.filter((c) => {
    if (c.classLevel !== `Class ${selectedClass}`) return false;
    if (c.subject !== selectedSubject) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        c.aiTrapWarning.toLowerCase().includes(q) ||
        c.readSnippet.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="page-head">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--ok-soft)] text-[var(--brand-ink)] border border-[var(--line-2)]">
              NCERT Textbook & Exemplar Hub
            </span>
            <span className="text-xs text-[var(--muted)] font-mono">{allChapters.length} curated chapter capsules (growing)</span>
          </div>
          <h1 className="page-title">
            Line-by-Line NCERT Highlights & Exemplars
          </h1>
          <p className="text-xs text-[var(--ink-2)]">
            Crucial NCERT textbook lines, boxed diagrams, solved examples, and direct exam-trap diagnostics.
          </p>
        </div>

        <Button variant="ghost"
          onClick={() => launchAIFormulaSheet('NCERT')}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--brand-fill)] hover:bg-[var(--brand)] text-[var(--on-brand)] font-bold text-xs shadow-md transition"
        >
          <Sparkles className="w-4 h-4 text-[var(--on-brand)]" />
          <span>Ask AI for NCERT Line Summary</span>
        </Button>
      </div>

      {/* One scope selector for books + highlights: syllabus classes, subjects, search */}
      <div className="card-desk">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-[var(--surface-2)] p-1 rounded-lg border border-[var(--line)] text-xs overflow-x-auto custom-scrollbar">
            {classes.map((cl) => (
              <Button variant="ghost"
                key={cl}
                onClick={() => changeClass(cl)}
                className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                  selectedClass === cl
                    ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] font-bold'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`} stateful>
                Class {cl} NCERT
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 bg-[var(--surface-2)] p-1 rounded-lg border border-[var(--line)] text-xs overflow-x-auto custom-scrollbar">
            {subjects.map((sub) => (
              <Button variant="ghost"
                key={sub}
                onClick={() => {
                  setSelectedSubject(sub);
                  setBook('');
                }}
                className={`px-3 py-1 rounded-md transition whitespace-nowrap ${
                  selectedSubject === sub
                    ? 'bg-[var(--surface-3)] text-[var(--brand-ink)] font-bold'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`} stateful>
                {sub}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64 sm:ml-auto">
            <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search NCERT chapters"
              placeholder="Search NCERT chapters & traps..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>
      </div>

      {/* Jahan chhoda tha wahin se — ek click me. */}
      {lastRead && (
        <Button variant="ghost"
          type="button"
          onClick={openLastRead}
          aria-label={`${lastRead.done ? 'Yaad kar lo' : 'Padhna jaari rakho'} — Chapter ${lastRead.chapter}`}
          className="w-full flex items-center gap-3 p-3 rounded-xl border border-[var(--line-2)] bg-[var(--ok-soft)] hover:bg-[var(--ok-soft)] transition text-left"
        >
          <span
            className={`w-9 h-9 shrink-0 grid place-items-center rounded-lg ${
              lastRead.done ? 'bg-[var(--ok-soft)] text-[var(--brand-ink)]' : 'bg-[var(--warn-soft)] text-[var(--warn-ink)]'
            }`}
            aria-hidden="true"
          >
            {lastRead.done ? <CheckCircle2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
              {lastRead.done ? 'Yaad kar lo — yahi chapter padha tha' : 'Padhna jaari rakho'}
            </span>
            <span className="block text-sm font-bold text-[var(--ink)] truncate">
              {lastRead.book.name} · Chapter {lastRead.chapter}
            </span>
          </span>
          <span className="ml-auto text-xs font-semibold text-[var(--brand-ink)] whitespace-nowrap">
            Kholo →
          </span>
        </Button>
      )}

      {/* Textbook library + in-app reader (merged with the highlights below) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {booksInView.map((b) => {
            const done = rows.filter(
              (r) =>
                r.kind === 'reading' &&
                r.data.book === b.id &&
                r.data.completed === true,
            ).length;
            return (
              <Button variant="ghost"
                key={b.id}
                fullWidth
                wrap
                onClick={() => openBook(b.id)}
                // flex-col: the shared Button lays children out in a ROW; the
                // three lines below must stack or they spill over the card.
                className={`flex-col items-stretch p-3 text-left rounded-xl border transition ${
                  book === b.id
                    ? 'border-[var(--brand)] bg-[var(--ok-soft)]'
                    : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-2)]'
                }`} stateful>
                <p className="text-xs text-[var(--brand-ink)] font-bold uppercase tracking-wider">
                  NCERT · Class {b.classLevel}
                </p>
                <h3 className="text-sm font-bold text-[var(--ink)] my-1">{b.name}</h3>
                <p className="text-xs text-[var(--muted)]">
                  {done}/{b.chapters} chapters read · Open →
                </p>
              </Button>
            );
          })}
          {booksInView.length === 0 && (
            <div className="p-5 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-center text-sm text-[var(--muted)] sm:col-span-2 lg:col-span-3 space-y-3">
              <div className="space-y-1">
                <p className="text-[var(--ink)] font-semibold">
                  Class {selectedClass} · {selectedSubject} ki NCERT book file abhi app me nahi hai.
                </p>
                <p className="text-xs">
                  Filhal Class 10–12 ki books app me hain (Class 10: Science + Mathematics; Class
                  11–12: Physics, Chemistry, Mathematics, Biology). Class 6–9 ki nayi NCERT books
                  (Ganita Prakash / Curiosity / Exploration) ke official file codes verify hone ke
                  baad unke liye bhi yahi in-app reader khulega; tab tak official catalog se padho.
                  Baaki chapters ka material School Library me school teachers upload karte hain.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="ghost"
                  type="button"
                  onClick={onShowSchoolLibrary}
                  className="px-3 py-1.5 rounded-lg bg-[var(--brand-fill)] hover:bg-[var(--brand)] text-[var(--on-brand)] text-xs font-bold transition"
                >
                  School Library kholo
                </Button>
                <Button variant="ghost"
                  type="button"
                  onClick={() => setCurrentView('book-store' as never)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--warn-ink)] text-xs font-semibold transition"
                >
                  Book Store ↗
                </Button>
                <a
                  className="px-3 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-2)] text-[var(--brand-ink)] text-xs font-semibold underline transition"
                  href="https://ncert.nic.in/textbook.php"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Official NCERT catalog ↗
                </a>
              </div>
            </div>
          )}
        </div>

        {entry && (
          <div
            id="ncert-reader-panel"
            className="p-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] space-y-2.5"
          >
            <h3 className="text-sm font-bold text-[var(--ink)]">{entry.name}</h3>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: entry.chapters }, (_, i) => (
                <Button variant="ghost"
                  key={i}
                  onClick={() => openChapter(book, i + 1)}
                  className={`px-3 py-1.5 rounded-lg border text-xs transition ${
                    chapter === i + 1
                      ? 'border-[var(--brand)] bg-[var(--brand-fill)] text-[var(--on-brand)] font-bold'
                      : isChapterRead(book, i + 1)
                        ? 'border-[var(--brand)] bg-[var(--ok-soft)] text-[var(--brand-ink)]'
                        : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:border-[var(--line-2)]'
                  }`} stateful>
                  {isChapterRead(book, i + 1) ? '✓ ' : ''}
                  Chapter {i + 1}
                </Button>
              ))}
            </div>
            {chapter !== null && chapterUrl && (
              <>
                <label className="flex gap-2 items-center text-xs text-[var(--ink-2)]">
                  <input
                    type="checkbox"
                    aria-label={`Chapter ${chapter} read`}
                    checked={saved?.data.completed === true}
                    onChange={(e) => toggleRead(e.target.checked)}
                  />
                  Chapter {chapter} padh liya
                </label>
                {pdfLoading && (
                  <p className="text-xs text-[var(--muted)] animate-pulse">
                    PDF load ho raha hai…
                  </p>
                )}
                {pdfSrc && (
                  <Button variant="ghost"
                    type="button"
                    onClick={retryPdf}
                    className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] underline"
                  >
                    Load nahi hua? Dobara try karo
                  </Button>
                )}
                {pdfFallback && (
                  <p className="text-xs text-[var(--muted)]">
                    {pdfSrc.includes('web.archive.org')
                      ? 'NCERT ki archived copy (Internet Archive) load ho rahi hai.'
                      : 'Official NCERT file direct load ho rahi hai.'}{' '}
                    <a
                      className="text-[var(--brand-ink)] underline"
                      href={pdfSrc}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      PDF naye tab me kholo ↗
                    </a>
                  </p>
                )}
                {pdfSrc && (
                  <iframe
                    key={`${book}:${chapter}:${pdfSrc}`}
                    title={`${entry.name} Chapter ${chapter}`}
                    src={pdfSrc}
                    referrerPolicy="no-referrer"
                    onLoad={() => {
                      if (pdfTimer.current) clearTimeout(pdfTimer.current);
                      setPdfLoading(false);
                    }}
                    // Source dead: cache se hata do aur chain dobara chalao.
                    onError={retryPdf}
                    className="w-full h-[70vh] rounded-xl bg-white border border-[var(--line)]"
                  />
                )}
              </>
            )}
          </div>
        )}
      </div>

      <p className="text-xs font-bold uppercase tracking-wider text-[var(--brand-ink)]">
        Line-by-Line Highlights & Exemplars
      </p>

      {/* Chapters Cards */}
      {filteredChapters.length === 0 && otherChapters.length === 0 ? (
        <div className="p-8 text-center bg-[var(--surface)] border border-[var(--line)] rounded-xl space-y-2">
          <BookOpen className="w-8 h-8 text-[var(--muted)] mx-auto" />
          <p className="text-[var(--ink-2)] text-sm font-semibold">No chapters found for this filter.</p>
          <p className="text-[var(--muted)] text-xs">Try selecting a different subject, class level, or clearing your search.</p>
        </div>
      ) : (
        <>
        {filteredChapters.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredChapters.map((ch) => (
            <div
              key={ch.id}
              className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--line-2)] transition flex flex-col justify-between space-y-4 shadow-sm"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--brand-ink)] uppercase tracking-wider">
                    {ch.subject} • {ch.classLevel}
                  </span>
                  <span className="text-xs font-mono text-[var(--muted)]">
                    {ch.highYieldPoints.length} High-Yield Points
                  </span>
                </div>

                <h3 className="text-sm font-bold text-[var(--ink)] leading-snug">{ch.title}</h3>

                <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink-2)] italic">
                  <RichText text={`\"${ch.readSnippet}\"`} />
                </div>

                <div className="form-warn text-xs">
                  <strong>NCERT Exam Trap: </strong>
                  <RichText text={ch.aiTrapWarning} />
                </div>
              </div>

              {/* Footer: the count on its own line, then the three actions on
                  a grid. As one `justify-between` row the actions had no wrap,
                  so in a half-width card the last one pushed past the edge and
                  printed straight through the "1 Exemplar Problem" label. */}
              <div className="space-y-2.5 border-t border-[var(--line)] pt-3">
                <span className="block text-xs font-mono text-[var(--muted)]">
                  {ch.exemplarProblems.length} Exemplar Problem{ch.exemplarProblems.length === 1 ? "" : "s"}
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Button variant="ghost"
                    onClick={() => setActiveReadingChapter(ch)}
                    className="w-full px-3 py-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink)] font-medium transition flex items-center justify-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--brand-ink)]" aria-hidden="true" />
                    <span>Read Theory</span>
                  </Button>
                  <Button variant="ghost"
                    onClick={() => launchAIFormulaSheet(`NCERT ${ch.title}`)}
                    className="w-full px-3 py-1.5 rounded-[10px] border border-[var(--brand-fill)] bg-[var(--brand-soft)] hover:bg-[var(--brand-fill)]/30 text-[var(--brand-ink)] font-semibold transition"
                    title="Generate an AI formula sheet for this chapter"
                  >
                    Formula Sheet
                  </Button>
                  <Button variant="ghost"
                    onClick={() => triggerAIQuickPrompt(`Generate 5 NCERT Exemplar type questions with detailed solutions for ${ch.title}`)}
                    className="w-full px-3 py-1.5 rounded-[10px] border border-[var(--brand-fill)] bg-[var(--brand-soft)] hover:bg-[var(--brand-fill)]/30 text-[var(--brand-ink)] font-semibold transition"
                  >
                    Solve Exemplar with AI
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
        )}
        {otherChapters.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {otherChapters.map((ref) => (
              <div
                key={`${ref.bookId}-${ref.fileNo}`}
                className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--line-2)] transition flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[var(--muted)]">
                    Chapter {ref.globalNo} · {ref.bookName}
                  </p>
                  <h4 className="text-sm font-bold text-[var(--ink)]">
                    {isChapterRead(ref.bookId, ref.fileNo) ? '✓ ' : ''}
                    {ref.title}
                  </h4>
                </div>
                <Button variant="ghost"
                  onClick={() => openChapter(ref.bookId, ref.fileNo)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--line-2)] text-[var(--brand-ink)] text-xs font-bold hover:bg-[var(--brand-fill)] hover:text-[var(--on-brand)] transition whitespace-nowrap"
                >
                  Open PDF →
                </Button>
              </div>
            ))}
          </div>
        )}
        </>
      )}

      {/* Reader Modal */}
      {activeReadingChapter && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[var(--surface)] border border-[var(--line)] rounded-2xl p-6 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <span className="text-xs font-bold text-[var(--brand-ink)] uppercase tracking-wider">
                  {activeReadingChapter.subject} • {activeReadingChapter.classLevel}
                </span>
                <h2 className="text-base sm:text-lg font-bold text-[var(--ink)] mt-0.5">
                  {activeReadingChapter.title}
                </h2>
              </div>
              <Button variant="ghost"
                aria-label="Close chapter reader"
                onClick={() => setActiveReadingChapter(null)}
                className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)] transition"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* High Yield Key Concepts */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-[var(--ink-2)] uppercase tracking-wide flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--brand-ink)]" />
                <span>Line-by-Line Key Highlights & Formulae</span>
              </h4>
              <div className="space-y-2">
                {activeReadingChapter.highYieldPoints.map((pt, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] leading-relaxed flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[var(--ok-soft)] text-[var(--brand-ink)] font-bold flex items-center justify-center shrink-0 text-xs">
                      {idx + 1}
                    </span>
                    <div className="min-w-0"><RichText text={pt} /></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Exemplar Section */}
            {activeReadingChapter.exemplarProblems.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[var(--line)]">
                <h4 className="text-xs font-bold text-[var(--ink-2)] uppercase tracking-wide flex items-center gap-2">
                  <Bookmark className="w-4 h-4 text-[var(--warn-ink)]" />
                  <span>Curated NCERT Exemplar Problem</span>
                </h4>
                {activeReadingChapter.exemplarProblems.map((prob, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--line)] space-y-2 text-xs">
                    <div className="font-semibold text-[var(--ink)]"><RichText text={prob.question} /></div>
                    <div className="p-2.5 rounded-lg bg-[var(--ok-soft)] border border-[var(--line-2)] text-[var(--brand-ink)]">
                      <strong>Answer: </strong><RichText text={prob.answer} />
                    </div>
                    <div className="text-[var(--ink-2)] leading-relaxed text-xs"><strong className="text-[var(--ink)]">Explanation: </strong><RichText text={prob.explanation} /></div>
                  </div>
                ))}
              </div>
            )}

            {/* Modal Footer Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
              <Button variant="ghost"
                onClick={() => {
                  triggerAIQuickPrompt(`Give me a detailed 10-minute revision note for ${activeReadingChapter.title} with 3 practice problems.`);
                  setActiveReadingChapter(null);
                }}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[var(--brand-fill)] hover:bg-[var(--brand)] text-[var(--on-brand)] font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Ask Connect AI for Full Chapter Notes</span>
              </Button>
              <Button variant="ghost"
                onClick={() => setActiveReadingChapter(null)}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--ink-2)] text-xs font-medium"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
