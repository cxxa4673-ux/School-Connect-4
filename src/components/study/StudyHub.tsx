import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { buildChapterResources } from '../../lib/chapterContent';
import { consumeStudyOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { isDemoUser } from '../../lib/userScope';
import { Sparkles, BookOpen, Search, X, CircleCheck as CheckCircle2, FileText, GraduationCap, Network, Eye, ChevronRight } from 'lucide-react';
import { SubjectName } from '../../types';

interface StudyResourceItem {
  id: string;
  title: string;
  subject: SubjectName;
  type: 'notes' | 'formulas' | 'mindmaps' | 'lectures';
  readTime: string;
  badge: string;
  preview: string;
  detailedContent?: {
    summary: string;
    keyFormulas: string[];
    importantPoints: string[];
  };
  /** Chapter-library items carry full sections instead of the three fixed blocks. */
  sections?: Array<{ heading: string; body?: string; points?: string[] }>;
  /** Set for items generated from the bundled chapter knowledge base. */
  knowledgeId?: string;
  chapter?: string;
}

export const StudyHub: React.FC = () => {
  const { currentExam, triggerAIQuickPrompt, launchAIFormulaSheet, marketplaceItems, currentUser } = useApp();
  // Hardcoded sample guides are demo-only; real accounts get the bundled
  // chapter library (every chapter of their stream) plus faculty uploads.
  const isRealUser = !isDemoUser(currentUser);

  const [activeTab, setActiveTab] = useState<'all' | 'formulas' | 'mindmaps' | 'lectures'>('all');
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReadingItem, setActiveReadingItem] = useState<StudyResourceItem | null>(null);
  const { setCurrentView } = useApp();

  // ---- Chapter library: guide / formula sheet / concept map / lecture notes per chapter ----
  const { items: knowledge } = useChapterKnowledge();
  const chapterItems = useMemo<StudyResourceItem[]>(
    () =>
      knowledge.flatMap((k) => {
        const [guide, notes, formulas, map] = buildChapterResources(k);
        const branches = (k.map.children || []).length;
        const common = { subject: k.subject, knowledgeId: k.id, chapter: k.chapter };
        return [
          {
            ...common,
            id: guide.id,
            title: guide.title,
            type: 'notes' as const,
            readTime: `${8 + k.notes.length * 3} min read`,
            badge: 'Study Guide',
            preview: k.summary,
            sections: guide.sections,
          },
          {
            ...common,
            id: formulas.id,
            title: formulas.title,
            type: 'formulas' as const,
            readTime: `${k.formulas.length} formulas`,
            badge: 'Formula Sheet',
            preview: formulas.description || '',
            sections: formulas.sections,
          },
          {
            ...common,
            id: map.id,
            title: map.title,
            type: 'mindmaps' as const,
            readTime: `${branches} branches`,
            badge: 'Concept Map',
            preview: map.description || '',
            sections: map.sections,
          },
          {
            ...common,
            id: notes.id,
            title: notes.title,
            type: 'lectures' as const,
            readTime: `${10 + k.notes.length * 4} min read`,
            badge: 'Lecture Notes',
            preview: notes.description || '',
            sections: notes.sections,
          },
        ];
      }),
    [knowledge]
  );

  // Another screen asked us to open a specific chapter resource.
  const handoffDone = useRef(false);
  useEffect(() => {
    if (handoffDone.current || !chapterItems.length) return;
    const req = consumeStudyOpen();
    handoffDone.current = true;
    if (!req) return;
    const suffix = req.kind === 'formulas' ? '_formulas' : req.kind === 'map' ? '_map' : req.kind === 'notes' ? '_notes' : '_guide';
    const item = chapterItems.find((it) => it.id === `sc_${req.knowledgeId}${suffix}`);
    if (item) {
      setActiveTab(item.type === 'notes' ? 'all' : item.type);
      setSelectedSubject(item.subject);
      setActiveReadingItem(item);
    }
  }, [chapterItems]);

  const demoStudyResources: StudyResourceItem[] = [
    {
      id: 'res_1',
      title: 'Ray Optics & Optical Instruments: Complete Derivations & Sign Convention Guide',
      subject: 'Physics',
      type: 'notes',
      readTime: '15 min read',
      badge: 'High Yield',
      preview: 'Covers Cartesian sign conventions, Lens Maker formula derivation, chromatic aberration, and compound microscope magnification.',
      detailedContent: {
        summary: 'A comprehensive study guide covering light refraction, total internal reflection, prism minimum deviation, thin lenses in contact, and optical instruments with full ray diagrams.',
        keyFormulas: [
          'Lens Maker Formula: 1/f = (μ₂/μ₁ - 1)(1/R₁ - 1/R₂)',
          'Prism Refraction: μ = sin((A + δ_m)/2) / sin(A/2)',
          'Compound Microscope: M = -(v₀/u₀) × (1 + D/f_e)',
          'Astronomical Telescope: M = -f₀/f_e, Tube Length L = f₀ + f_e',
        ],
        importantPoints: [
          'Always measure all distances from optical centre / pole along incident direction as positive.',
          'Critical angle occurs when ray goes from denser to rarer medium: sin C = 1/μ.',
          'Power of combination of two thin lenses in contact: P_eq = P₁ + P₂.',
        ],
      },
    },
    {
      id: 'res_2',
      title: 'Aldehydes, Ketones & Carboxylic Acids: Name Reactions & Mechanism Cheat Sheet',
      subject: 'Chemistry',
      type: 'formulas',
      readTime: '10 min read',
      badge: 'Formula Pack',
      preview: 'Aldol condensation, Cannizzaro, Clemmensen, Wolff-Kishner, and Hell-Volhard-Zelinsky (HVZ) reactions with step-by-step intermediates.',
      detailedContent: {
        summary: 'Organic mechanism cheat sheet containing all required NCERT name reactions, electrophilic attack mechanisms, and diagnostic test distinctions.',
        keyFormulas: [
          'Aldol: 2 CH₃CHO + dil. NaOH → CH₃-CH(OH)-CH₂-CHO → CH₃-CH=CH-CHO (with heat)',
          'Cannizzaro: 2 HCHO + 50% NaOH → HCOONa + CH₃OH',
          'Clemmensen Reduction: R-CO-R + Zn-Hg/conc. HCl → R-CH₂-R',
          'Wolff-Kishner: R-CO-R + NH₂NH₂/KOH/glycol + Δ → R-CH₂-R',
        ],
        importantPoints: [
          'Tollens test produces silver mirror with all aldehydes but not ketones.',
          'Iodoform test gives yellow CHI₃ precipitate for compounds with CH₃-C=O or CH₃-CH(OH) group.',
          'Carboxylic acids have higher boiling points than alcohols due to stable cyclic dimer formation.',
        ],
      },
    },
    {
      id: 'res_3',
      title: 'Definite Integrals & King Property: 25 High-Frequency PYQ Archetypes',
      subject: 'Mathematics',
      type: 'mindmaps',
      readTime: '20 min read',
      badge: 'Concept Map',
      preview: 'Master integral properties: f(a+b-x), periodic properties, Leibniz integral rule, and estimation of definite integrals.',
      detailedContent: {
        summary: 'Visual concept mind-map organizing definite integral properties, area under curves, symmetric integration, and reduction formulas.',
        keyFormulas: [
          'King Property: ∫[a, b] f(x) dx = ∫[a, b] f(a + b - x) dx',
          'Periodic Integral: ∫[0, nT] f(x) dx = n ∫[0, T] f(x) dx if f(x+T) = f(x)',
          'Leibniz Rule: d/dx [∫[u(x), v(x)] f(t) dt] = f(v(x))·v’(x) - f(u(x))·u’(x)',
          'Odd/Even Function: ∫[-a, a] f(x) dx = 2∫[0, a] f(x) dx (even) or 0 (odd)',
        ],
        importantPoints: [
          'Always test King property first if denominator contains sin x + cos x or symmetrical bounds.',
          'Check for sign changes when evaluating modulus integrals like ∫ |x - 2| dx.',
          'For fractional part functions {x}, integrate over integer intervals [k, k+1].',
        ],
      },
    },
    {
      id: 'res_4',
      title: 'Electrostatics & Gauss Law: Visual Vector Fields & Flux Integral Masterclass',
      subject: 'Physics',
      type: 'lectures',
      readTime: '45 min read',
      badge: 'Lecture Notes',
      preview: 'Solid angle concepts, flux through non-symmetrical surfaces, and conducting sphere charge distributions.',
      detailedContent: {
        summary: 'Comprehensive lecture series breaking down electric flux calculation, spherical and cylindrical Gaussian surfaces, and conductor boundary conditions.',
        keyFormulas: [
          'Gauss Law: ∮ E · dA = Q_enclosed / ε₀',
          'Field of Infinite Line Charge: E = λ / (2πε₀r)',
          'Field of Infinite Non-conducting Sheet: E = σ / (2ε₀)',
          'Electrostatic Pressure on Conductor Surface: P = σ² / (2ε₀)',
        ],
        importantPoints: [
          'Electric field inside an isolated charged conductor is always zero in electrostatic equilibrium.',
          'All excess charge on a conductor resides on the outermost surface.',
          'Electric potential remains constant throughout the entire volume of a conducting sphere.',
        ],
      },
    },
    {
      id: 'res_5',
      title: 'Genetics & Molecular Basis of Inheritance: Full NCERT Flowcharts & Notes',
      subject: 'Biology',
      type: 'notes',
      readTime: '18 min read',
      badge: 'High Yield',
      preview: 'Lac Operon mechanism, DNA replication semi-conservative proof, transcription in prokaryotes vs eukaryotes, and genetic code.',
      detailedContent: {
        summary: 'High-yield study notes covering Mendel’s laws, chromosomal theory of inheritance, DNA packaging (nucleosome), and transcription/translation.',
        keyFormulas: [
          'Dihybrid Phenotypic Ratio: 9:3:3:1',
          'Nucleosome: 200 base pairs of DNA wrapped around histone octamer (H2A, H2B, H3, H4 × 2) with H1 linker',
          'Lac Operon: Inducer is Allolactose / Lactose which binds to repressor protein, inactivating it',
        ],
        importantPoints: [
          'Genetic code is degenerate, universal, unambiguous, and comma-less.',
          'Meselson and Stahl used ¹⁵N heavy isotope of ammonium chloride to prove semi-conservative DNA replication.',
          'Human Genome Project identified ~30,000 genes with the largest known gene being Dystrophin (2.4 million bases).',
        ],
      },
    },
    {
      id: 'res_6',
      title: 'Chemical Kinetics & Arrhenius Equation: Rate Law & Half-Life Formulas',
      subject: 'Chemistry',
      type: 'formulas',
      readTime: '12 min read',
      badge: 'Formula Pack',
      preview: 'Zero order, first order integrated rate laws, pseudo-first order reactions, activation energy, and collision theory parameters.',
      detailedContent: {
        summary: 'Quick revision formula pack with units of rate constants, half-life graphs, and two-temperature Arrhenius calculations.',
        keyFormulas: [
          'First Order Rate: k = (2.303 / t) log₁₀( [A]₀ / [A]_t )',
          'First Order Half-Life: t₁/₂ = 0.693 / k (independent of initial concentration)',
          'Arrhenius Equation: ln(k₂ / k₁) = (E_a / R) [ 1/T₁ - 1/T₂ ]',
          'Zero Order Half-Life: t₁/₂ = [A]₀ / (2k)',
        ],
        importantPoints: [
          'Order of a reaction is experimentally determined and can be fractional or zero; molecularity cannot be zero or fractional.',
          'For a first order reaction, time required for 99.9% completion is approx 10 times the half-life t₁/₂.',
          'A catalyst lowers the activation energy E_a but does not alter ΔH or equilibrium constant K_eq.',
        ],
      },
    },
  ];
  // ZERO-FAKE: real users see empty study hub until platform publishes
  const studyResources: StudyResourceItem[] = isRealUser ? [] : demoStudyResources;

  // Subjects outside the student's stream (e.g. Biology for a JEE aspirant) stay
  // reachable through the subject filter but the default list starts focused.
  const streamSubjects: SubjectName[] | null = /NEET/i.test(currentExam)
    ? ['Physics', 'Chemistry', 'Biology']
    : /JEE/i.test(currentExam)
      ? ['Physics', 'Chemistry', 'Mathematics']
      : null;
  // Material teachers / institutions uploaded (Markdown → sections) sits next to
  // the bundled chapter library so students find it in the same place.
  const facultyItems = useMemo<StudyResourceItem[]>(
    () =>
      (marketplaceItems || [])
        .filter((item) => !item.isBundled && Array.isArray(item.sections) && item.sections.length > 0)
        .map((item) => {
          const type: StudyResourceItem['type'] =
            item.contentType === 'Formula Sheet' ? 'formulas' : item.contentType === 'Concept Map' ? 'mindmaps' : item.contentType === 'Notes' ? 'lectures' : 'notes';
          const points = (item.sections || []).reduce((n, sec) => n + (sec.points?.length || 0), 0);
          return {
            id: item.id,
            title: item.title,
            subject: (item.subject || 'Physics') as SubjectName,
            type,
            readTime: `${Math.max(3, Math.round(points / 3) + (item.sections?.length || 0))} min read`,
            badge: `Faculty · ${item.authorName}`,
            preview: item.description || (item.sections?.[0]?.body ?? '') || (item.sections?.[0]?.points || []).slice(0, 2).join(' · '),
            sections: item.sections,
            chapter: item.topics?.[0],
          };
        }),
    [marketplaceItems]
  );
  const allResources = useMemo(() => [...facultyItems, ...chapterItems, ...studyResources], [facultyItems, chapterItems, studyResources]);
  const streamKnowledgeCount = streamSubjects ? knowledge.filter((k) => streamSubjects.includes(k.subject)).length : knowledge.length;
  const streamResourceCount = streamSubjects ? allResources.filter((r) => streamSubjects.includes(r.subject)).length : allResources.length;
  const ctaLabel = (type: StudyResourceItem['type']) =>
    type === 'formulas' ? 'Open Formula Sheet' : type === 'mindmaps' ? 'Open Concept Map' : type === 'lectures' ? 'Open Lecture Notes' : 'Open Study Guide';
  const filteredResources = allResources.filter((r) => {
    if (selectedSubject === 'All' && streamSubjects && !streamSubjects.includes(r.subject) && !searchQuery.trim()) return false;
    if (activeTab !== 'all' && r.type !== activeTab) return false;
    if (selectedSubject !== 'All' && r.subject !== selectedSubject) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.preview.toLowerCase().includes(q) ||
        r.badge.toLowerCase().includes(q) ||
        (r.chapter || '').toLowerCase().includes(q) ||
        (r.sections || []).some((sec) => sec.heading.toLowerCase().includes(q) || (sec.points || []).some((pt) => pt.toLowerCase().includes(q)))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-blue-950/70 via-slate-900 to-indigo-950 border border-blue-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Study Repository
            </span>
            <span className="text-xs text-slate-400 font-mono">Curated for {currentExam} • {streamKnowledgeCount} chapters • {streamResourceCount} resources</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            Study Guides, Formula Sheets & Lecture Notes
          </h1>
          <p className="text-xs text-slate-300">
            Text-based chapter guides and formula sheets with AI assistance.
          </p>
        </div>

        <button
          onClick={() => launchAIFormulaSheet(currentExam)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition"
        >
          <Sparkles className="w-4 h-4 text-blue-200" />
          <span>Ask AI for Custom Formula Sheet</span>
        </button>
      </div>

      {/* Navigation Tabs, Search & Filters */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3 shadow-sm">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold overflow-x-auto max-w-full custom-scrollbar pb-1 sm:pb-0">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'all' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>All Guides</span>
            </button>
            <button
              onClick={() => setActiveTab('formulas')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'formulas' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Formula Sheets</span>
            </button>
            <button
              onClick={() => setActiveTab('mindmaps')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'mindmaps' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>Concept Maps</span>
            </button>
            <button
              onClick={() => setActiveTab('lectures')}
              className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'lectures' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Lecture Notes</span>
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search study material & topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700 text-xs overflow-x-auto custom-scrollbar">
          {(['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => (
            <button
              key={sub}
              onClick={() => setSelectedSubject(sub)}
              className={`px-3 py-1 rounded-md transition whitespace-nowrap ${
                selectedSubject === sub ? 'bg-slate-700 text-blue-300 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Resources Grid — ZERO-FAKE */}
      {filteredResources.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-2">
          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-slate-200 text-sm font-bold">No study material matches this filter.</p>
          <p className="text-slate-500 text-xs">Try another tab, subject or search term. Chapter guides, notes, formula sheets and concept maps exist for every chapter of your stream; material your teachers publish appears here too.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResources.map((res) => (
            <div
              key={res.id}
              className="p-5 rounded-xl bg-slate-900 border border-slate-800 hover:border-blue-500/40 transition flex flex-col justify-between space-y-4 shadow-sm"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    {res.subject} • {res.badge}
                  </span>
                  <span className="text-xs font-mono text-slate-400">{res.readTime}</span>
                </div>

                <h3 className="text-sm font-bold text-white leading-snug">{res.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{res.preview}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs">
                <span className="text-slate-400">{res.readTime}</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => triggerAIQuickPrompt(`Give me an interactive quiz and study guide on: ${res.title}`)}
                    className="p-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 transition"
                    title="AI Study Guide"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setActiveReadingItem(res)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold transition flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{ctaLabel(res.type)}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Study Guide Modal */}
      {activeReadingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">
                  {activeReadingItem.subject} • {activeReadingItem.badge}
                </span>
                <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">
                  {activeReadingItem.title}
                </h2>
              </div>
              <button
                onClick={() => setActiveReadingItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chapter-library items: full sections */}
            {activeReadingItem.sections && (
              <div className={activeReadingItem.type === 'mindmaps' ? 'grid sm:grid-cols-2 gap-3' : 'space-y-3'}>
                {activeReadingItem.sections.map((section, idx) => (
                  <section key={`${section.heading}_${idx}`} className="rounded-xl bg-slate-950 border border-slate-800 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                      {activeReadingItem.type === 'mindmaps' ? (
                        <Network className="w-4 h-4 text-purple-300" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-blue-300" />
                      )}
                      {section.heading}
                    </h3>
                    {section.body && (
                      <p className={`mt-2 text-xs leading-relaxed ${activeReadingItem.type === 'formulas' ? 'font-mono text-blue-200' : 'text-slate-300'}`}>
                        {section.body}
                      </p>
                    )}
                    {(section.points || []).length > 0 && (
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                        {section.points!.map((pt, i) => (
                          <li key={`${pt}_${i}`} className="flex items-start gap-2">
                            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            )}

            {/* Overview Summary */}
            {activeReadingItem.detailedContent && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                  <strong className="text-white block mb-1">Executive Summary:</strong>
                  {activeReadingItem.detailedContent.summary}
                </div>

                {/* Key Formulas */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-400" />
                    <span>Key Mathematical / Chemical Formulae</span>
                  </h4>
                  <div className="space-y-1.5">
                    {activeReadingItem.detailedContent.keyFormulas.map((f, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-blue-950/30 border border-blue-500/30 text-xs font-mono text-blue-200">
                        {f}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Critical Exam Points */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>High-Yield Exam Takeaways</span>
                  </h4>
                  <div className="space-y-1.5">
                    {activeReadingItem.detailedContent.importantPoints.map((pt, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                        <span>{pt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800">
              {activeReadingItem.type === 'mindmaps' && activeReadingItem.knowledgeId && (
                <button
                  onClick={() => {
                    requestStudyOpen({ knowledgeId: activeReadingItem.knowledgeId!, kind: 'map' });
                    setActiveReadingItem(null);
                    setCurrentView('mind-maps');
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition flex items-center justify-center gap-1.5"
                >
                  <Network className="w-4 h-4" />
                  <span>Open in Mind Maps (edit or improve with AI)</span>
                </button>
              )}
              <button
                onClick={() => {
                  triggerAIQuickPrompt(`Generate 5 challenging NTA/NEET practice questions with full explanations based on: ${activeReadingItem.title}`);
                  setActiveReadingItem(null);
                }}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Practice with Connect AI</span>
              </button>
              <button
                onClick={() => setActiveReadingItem(null)}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
