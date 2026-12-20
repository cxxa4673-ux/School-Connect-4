import React, { useEffect, useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { userFacingMessage } from '../../lib/userFacingError';
import { useApp } from '../../context/AppContext';
import { ExamType, ResourceItem, SubjectName } from '../../types';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { contentUrlFor } from '../../services/storeService';
import {
  isLibraryStaff,
  itemMatchesShelf,
  itemsForClass,
  libraryChaptersFor,
  libraryClassesFor,
  visibleLibraryItems,
  LIBRARY_SHELVES,
  LibraryShelf,
} from '../../lib/libraryScope';
import {
  Library as LibraryIcon,
  BookOpen,
  FileText,
  Network,
  Sigma,
  ClipboardList,
  GraduationCap,
  ChevronDown,
  X,
  ExternalLink,
  Upload,
} from 'lucide-react';
import { NCERTHub } from './NCERTHub';
import {
  takeLibraryFocus,
  takeLibraryManageIntent,
  type LibraryManageIntent,
} from '../../lib/libraryFocus';
import { ncertSubjectsForClass } from '../../lib/ncertScope';
import { useExamBundledFilter } from '../../lib/useExamChapterScope';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { ExamScopeNotice } from './ExamScopeNotice';
import { orderShelvesByUsage, readShelfUsage, recordShelfUse } from '../../lib/shelfUsage';
import { LibraryManage } from './LibraryManage';
import { Button } from '../ui/Button';

/**
 * Class 6–10 me NCERT ke subjects alag hain ('Science' + 'Mathematics'), 11–12
 * me chaar. Shelf ka chapter list bhi isi class+subject par khulta hai, isliye
 * dono ek hi source (`ncertSubjectsForClass`) se aate hain.
 */
const classSubjects = (classLevel: number, exam?: ExamType): SubjectName[] =>
  ncertSubjectsForClass(classLevel, { targetExam: exam });

const SHELF_ICON: Record<LibraryShelf, React.ReactNode> = {
  All: <LibraryIcon className="w-3.5 h-3.5" />,
  Books: <BookOpen className="w-3.5 h-3.5" />,
  Guides: <GraduationCap className="w-3.5 h-3.5" />,
  Notes: <FileText className="w-3.5 h-3.5" />,
  'Concept Maps': <Network className="w-3.5 h-3.5" />,
  'Formula Sheets': <Sigma className="w-3.5 h-3.5" />,
  Practice: <ClipboardList className="w-3.5 h-3.5" />,
  'Revision Papers': <ClipboardList className="w-3.5 h-3.5" />,
};

const TYPE_CHIP: Record<string, string> = {
  Book: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Guide: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Notes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Concept Map': 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  'Formula Sheet': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  'Practice Set': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  'Test Series': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  'Revision Paper': 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  Course: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  'Video Lecture': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

/**
 * Library — do hisse:
 *  1) NCERT Hub  — official NCERT books (class → book → chapter → PDF)
 *  2) School Library — wahi material jo teacher/admin yahan upload karta hai:
 *     class → subject → chapter → Books / Practice / Revision / Notes …
 *
 * Dono ek hi store (STUDY_REPOSITORY_ITEMS + marketplaceItems) padhte hain,
 * isliye yahan ki har cheez Study aur baaki pages par bhi dikhti
 * hai: ek jagah badlo to poore app me badalta hai.
 */
export const Library: React.FC<{ initialSection?: 'ncert' | 'school'; onShowNcert?: () => void }> = ({ initialSection, onShowNcert }) => {
  const { currentUser, platformAdmin = false, marketplaceItems, setCurrentView, currentExam, triggerAIQuickPrompt } = useApp();
  // Bundled editorial rows (repository guides + chapter resources) are chapter
  // material: they follow the EXAM, like every other chapter surface. Teacher /
  // admin uploads stay untouched.
  const { items: chapterKnowledge } = useChapterKnowledge();
  const examFilter = useExamBundledFilter(chapterKnowledge);
  // PYQ/syllabus se "Library me kholo" aaya ho to seedha usi chapter par khulo.
  const focus = useMemo(() => takeLibraryFocus(false), []);
  // "Nayi book publish karo" jaise buttons ka publish-intent: School Library
  // seedha khule + publish panel pehle se khula mile (ek hi baar padha jata hai).
  const manageIntent = useMemo(() => takeLibraryManageIntent(false), []);
  useEffect(() => { if (focus) takeLibraryFocus(); if (manageIntent) takeLibraryManageIntent(); }, [focus, manageIntent]);
  const isMobileViewport = useIsMobileViewport();
  const [section, setSection] = useState<'ncert' | 'school'>(
    focus || manageIntent ? 'school' : (initialSection ?? 'ncert'),
  );
  // Ek hi store: bundled editorial content + teacher/admin uploads. Isi ko
  // Study page bhi padhta hai — isliye yahan badlav poore app me dikhta
  // hai. (Hook hamesha chalega, tab ke andar nahi.)
  const allItems = useMemo(() => {
    const authored = new Set(marketplaceItems.map((i) => i.id));
    return [
      ...STUDY_REPOSITORY_ITEMS.filter((i) => !authored.has(i.id)),
      ...marketplaceItems,
    ].filter(examFilter.keep);
  }, [marketplaceItems, examFilter.keep]);

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Library</MobileSectionTitle>
        <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>NCERT books aur teacher/admin dwara upload kiya gaya material — sab ek hi jagah.</p>
        <MobilePillStrip items={[{ id: 'ncert', label: 'NCERT Hub', active: section === 'ncert' }, { id: 'school', label: 'School Library', active: section === 'school' }]} onSelect={(key) => (key === 'ncert' && onShowNcert ? onShowNcert() : setSection(key as 'ncert' | 'school'))} />
        <div className="flex flex-wrap gap-2">
          <MobileButton tone="student" variant="ghost" onClick={() => setCurrentView('book-store' as never)}>Book Store</MobileButton>
          <MobileButton tone="student" variant="ghost" onClick={() => setCurrentView('study' as never)}>Study / Meri Study</MobileButton>
        </div>
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      <div className="nested-hero p-5 rounded-xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-slate-900 border border-emerald-500/30 text-white shadow-lg">
        <div className="flex items-start gap-3">
          <LibraryIcon className="w-6 h-6 text-emerald-300 mt-0.5" />
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">Library</h1>
            <p className="text-xs text-slate-300 mt-1">
              NCERT books aur teacher/admin dwara upload kiya gaya material — sab ek hi jagah.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(
            [
              ['ncert', 'NCERT Hub'],
              ['school', 'School Library'],
            ] as const
          ).map(([key, label]) => (
            <Button variant="ghost"
              key={key}
              type="button"
              aria-pressed={section === key}
              onClick={() => key === 'ncert' && onShowNcert ? onShowNcert() : setSection(key)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all duration-200 ${
                section === key
                  ? 'bg-emerald-500 text-slate-900 shadow-lg shadow-emerald-500/20 scale-[1.02]'
                  : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`} stateful>
              {label}
            </Button>
          ))}

          {/* Base ek hi hai — isliye yahan se hi Store aur Study tak jaata hai. */}
          <span className="hidden sm:block h-5 w-px bg-slate-700 mx-1" aria-hidden="true" />
          <Button variant="ghost"
            type="button"
            onClick={() => setCurrentView('book-store' as never)}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800/70 text-amber-200 hover:bg-slate-800 hover:text-amber-100 transition"
          >
            Book Store ↗
          </Button>
          <Button variant="ghost"
            type="button"
            onClick={() => setCurrentView('study' as never)}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800/70 text-blue-200 hover:bg-slate-800 hover:text-blue-100 transition"
          >
            Study / Meri Study ↗
          </Button>
        </div>
      </div>

      {!isMobileViewport && (section === 'ncert' ? (
        <NCERTHub onShowSchoolLibrary={() => setSection('school')} />
      ) : (
        <>
          {/* Which exam's bundled editorial material is inside the School Library. */}
          <ExamScopeNotice
            scope={examFilter.scope}
            showGeneral={examFilter.showGeneral}
            onToggleGeneral={examFilter.setShowGeneral}
            onGenerate={() =>
              triggerAIQuickPrompt(
                `Build a study guide + short notes set for ${currentExam}: the highest-weightage chapters, ` +
                  `key concepts, formulas and traps in each. Use the ${currentExam} syllabus — not another exam's chapter list.`
              )
            }
          />
          <SchoolLibrary
            items={allItems}
            user={{ ...currentUser, platformAdmin }}
            initial={focus}
            manageIntent={manageIntent}
          />
        </>
      ))}
    </div>
    </DesktopShell>
    {isMobileViewport && section === 'ncert' && <NCERTHub onShowSchoolLibrary={() => setSection('school')} />}
    {isMobileViewport && section !== 'ncert' && (
      <>
        <ExamScopeNotice
          scope={examFilter.scope}
          showGeneral={examFilter.showGeneral}
          onToggleGeneral={examFilter.setShowGeneral}
          onGenerate={() =>
            triggerAIQuickPrompt(
              `Build a study guide + short notes set for ${currentExam}: the highest-weightage chapters, ` +
                `key concepts, formulas and traps in each. Use the ${currentExam} syllabus — not another exam's chapter list.`
            )
          }
        />
        <SchoolLibrary
          items={allItems}
          user={{ ...currentUser, platformAdmin }}
          initial={focus}
          manageIntent={manageIntent}
        />
      </>
    )}
  </>);
};

type SchoolLibraryProps = {
  items: ResourceItem[];
  user: { id?: string; role?: string; standardClass?: string; targetExam?: string; institutionId?: string; platformAdmin?: boolean };
  /** PYQ/syllabus se aaya hua focus (class/subject/chapter). */
  initial?: { classLevel: number; subject: string; chapter: string } | null;
  /** "Nayi book publish karo" jaise buttons ka intent — publish panel khula mile. */
  manageIntent?: LibraryManageIntent | null;
};

const SchoolLibrary: React.FC<SchoolLibraryProps> = ({ items, user, initial, manageIntent }) => {
  // `user` yahan sirf role/class ka slice hai — usage ka hisaab poore account
  // (id) par hota hai, isliye context se lete hain.
  const { currentUser, syllabus = [], currentExam } = useApp();
  const accountId = currentUser?.id;
  const classOptions = useMemo(() => libraryClassesFor(user), [user]);
  const [classLevel, setClassLevel] = useState<number>(() => {
    if (initial && classOptions.some((c) => c.value === initial.classLevel)) {
      return initial.classLevel;
    }
    const ownNum = parseInt(String(user.standardClass || '').replace(/\D/g, ''), 10);
    if (Number.isFinite(ownNum) && classOptions.some((c) => c.value === ownNum)) {
      return ownNum;
    }
    return classOptions[0]?.value ?? 11;
  });
  const allowed = useMemo(() => visibleLibraryItems(items, user), [items, user]);

  /**
   * Us class ke subject chips: NCERT ke subjects pehle (Class 6–10 me Science +
   * Mathematics, 11–12 me chaar), phir wahi subjects jinme teachers ne pehle se
   * material upload kiya ho. Isse junior class ka purana Physics/Chemistry
   * material chhup nahi jata.
   */
  const chipsFor = (cls: number): SubjectName[] => {
    // Exam-scoped subject set (JEE → PCM, NEET → PCB, Boards → all four): the
    // chips used to be class-only, so every exam showed the same four subjects.
    const base = classSubjects(cls, currentExam);
    const scope = itemsForClass(allowed, cls);
    const extra = scope
      .map((i) => i.subject)
      .filter((s): s is SubjectName => !!s && !base.includes(s));
    return [...base, ...Array.from(new Set(extra))];
  };
  const subjectChips = useMemo(() => chipsFor(classLevel), [allowed, classLevel, currentExam]);

  const [subject, setSubject] = useState<SubjectName>(() => {
    const chips = chipsFor(classLevel);
    // Focus (PYQ chapter page → Library) apna subject laata hai — Class 10 ka
    // Science focus Physics par na gire, isliye pehle usi ko maano.
    const wanted = initial?.subject as SubjectName | undefined;
    if (wanted && chips.includes(wanted)) return wanted;
    // Warna wo subject jo waqai material rakhta hai, warna class ka pehla.
    const scope = itemsForClass(allowed, classLevel);
    return chips.find((s) => scope.some((i) => i.subject === s)) ?? chips[0];
  });
  const [chapter, setChapter] = useState<string>(initial?.chapter || '');
  /** Class badalne par subject usi class me valid rehna chahiye. */
  const changeClass = (next: number) => {
    setClassLevel(next);
    setChapter('');
    const chips = chipsFor(next);
    if (!chips.includes(subject)) setSubject(chips[0]);
  };
  /**
   * Profile ki class/exam badle (ProfileModal is page ke upar overlay hai) to
   * shelf bhi usi class par aaye — pehle `classLevel` sirf mount par padha
   * jaata tha, isliye purani class ka material dikhta rehta tha.
   */
  const ownClassNum = parseInt(String(user.standardClass || '').replace(/\D/g, ''), 10);
  const classOptionsKey = classOptions.map((c) => c.value).join('|');
  React.useEffect(() => {
    if (initial) return; // deep-link focus apni class laata hai
    const want = Number.isFinite(ownClassNum) && classOptions.some((c) => c.value === ownClassNum)
      ? ownClassNum
      : classOptions.some((c) => c.value === classLevel)
        ? classLevel
        : classOptions[0]?.value;
    if (want && want !== classLevel) changeClass(want);
  }, [ownClassNum, classOptionsKey]);
  /**
   * Exam badalne par subject chips bhi badalte hain (JEE → NEET me Mathematics
   * hat jaata hai). Pehle se chuna hua subject scope se bahar chala jaaye to
   * pehle valid chip par aa jaao, warna khali shelf dikhti rehti thi.
   */
  React.useEffect(() => {
    if (!subjectChips.includes(subject)) {
      setSubject(subjectChips[0]);
      setChapter('');
    }
  }, [subjectChips.join('|'), currentExam]);
  const [shelf, setShelf] = useState<LibraryShelf>('All');
  // Jo shelf zyada use hoti hai wo pehle (per account, Study page ke saath shared).
  const [usageTick, setUsageTick] = useState(0);
  const [selected, setSelected] = useState<ResourceItem | null>(null);

  const chapters = useMemo(() => {
    const base = libraryChaptersFor(allowed, classLevel, subject);
    const seen = new Set(base.map((c) => c.title.trim().toLowerCase()));
    let next = (base[base.length - 1]?.no || 0) + 1;
    const merged = [...base];
    for (const ch of syllabus) {
      if (ch.standardClass === `Class ${classLevel}` && ch.subject === subject) {
        const title = (ch.name || '').trim();
        if (title && !seen.has(title.toLowerCase())) {
          seen.add(title.toLowerCase());
          merged.push({ no: next++, title });
        }
      }
    }
    return merged;
  }, [allowed, classLevel, subject, syllabus]);

  const forScope = useMemo(() => {
    const cls = itemsForClass(allowed, classLevel).filter((i) => i.subject === subject);
    return chapter ? cls.filter((i) => (i.chapter || '').trim() === chapter) : cls;
  }, [allowed, classLevel, subject, chapter]);

  // Usage pehle padho (usageTick = naya tap), phir uske hisaab se row sajai.
  const shelfUsage = useMemo(
    () => readShelfUsage(accountId),
    [accountId, usageTick],
  );

  const shelves = useMemo(() => {
    const ordered = orderShelvesByUsage(LIBRARY_SHELVES, shelfUsage);
    return ordered.map((s) => ({
      shelf: s,
      count: forScope.filter((i) => itemMatchesShelf(i, s)).length,
    }));
  }, [forScope, shelfUsage]);

  const visible = useMemo(
    () => forScope.filter((i) => itemMatchesShelf(i, shelf)),
    [forScope, shelf],
  );

  // Publish-intent aaya ho to panel pehle se khula rehta hai (staff ke liye hi).
  const [managing, setManaging] = useState(Boolean(manageIntent));
  // Panel auto-open hua ho to use viewport me le aao — warna button se aaya
  // user Library ke upar hi rah jata hai aur panel nazar nahi aata.
  // (jsdom me scrollIntoView nahi hota — guard zaroori hai.)
  const manageAnchorRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!manageIntent) return;
    if (typeof manageAnchorRef.current?.scrollIntoView === 'function') {
      manageAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);
  // Private (paid/school) material ka link listing me nahi hota — kholne par
  // RLS-check hone wale table se aata hai.
  const [fileNote, setFileNote] = useState('');
  const isMobileViewport = useIsMobileViewport();
  const openMaterialFile = async (item: ResourceItem) => {
    let url: string | null = null;
    try {
      url = await contentUrlFor(item);
    } catch (err) {
      // A rejected resolve (offline / expired session) left the button silent.
      setFileNote(
        userFacingMessage(String((err as Error)?.message || err), 'File link resolve nahi hua — connection check karke dobara try karein.'),
      );
      return;
    }
    if (!url) {
      setFileNote('Is material ka koi file/link attached nahi hai.');
      return;
    }
    setFileNote('');
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const staff = isLibraryStaff(user);

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        {staff && <MobileButton tone="student" variant="ghost" onClick={() => setManaging((v) => !v)}>{managing ? 'Band karo' : 'Upload / manage material'}</MobileButton>}
        {managing && staff && <LibraryManage initialContentType={manageIntent?.contentType} initialPublishToStore={manageIntent?.publishToStore} />}
        <MobilePillStrip items={classOptions.map((c) => ({ id: String(c.value), label: c.label, active: classLevel === c.value }))} onSelect={(id) => changeClass(Number(id))} />
        <MobilePillStrip items={subjectChips.map((sub) => ({ id: sub, label: sub, active: subject === sub }))} onSelect={(id) => { setSubject(id as typeof subject); setChapter(''); }} />
        <MobileSelect aria-label="Chapter" value={chapter} onChange={(e) => setChapter(e.target.value)}>
          <option value="">All chapters</option>
          {chapters.map((c) => <option key={c.no} value={c.title}>{c.title}</option>)}
        </MobileSelect>
        <MobilePillStrip items={shelves.map(({ shelf: s, count }) => ({ id: s, label: `${s} (${count})`, active: shelf === s }))} onSelect={(id) => setShelf(id as LibraryShelf)} />
        {visible.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Koi material nahi mila.</p></MobileCard>
        ) : visible.map((item) => (
          <MobileRowCard key={item.id} tone="student" title={item.title} sub={`${item.subject || 'General'} · ${item.contentType}${item.classLevel ? ` · Class ${item.classLevel}` : ''}${item.chapter ? ` · ${item.chapter}` : ''}`} onClick={() => setSelected(item)} />
        ))}
        {selected && (
          <MobileCard tone="student" className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="sc-text-11 font-bold">{selected.contentType}{selected.subject ? ` · ${selected.subject}` : ''}</p>
                <h2 className="text-sm font-bold">{selected.title}</h2>
                <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{selected.authorName}{selected.classLevel ? ` · ${selected.classLevel}` : ''}{selected.chapter ? ` · ${selected.chapter}` : ''}</p>
              </div>
              <MobileButton tone="student" variant="ghost" onClick={() => { setSelected(null); setFileNote(''); }}>X</MobileButton>
            </div>
            {selected.description && <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{selected.description}</p>}
            {!!selected.topics?.length && (
              <div className="flex flex-wrap gap-1.5">
                {selected.topics.map((t) => <MobileBadge key={t} tone="student">{t}</MobileBadge>)}
              </div>
            )}
            {!!selected.sections?.length && (
              <div className="space-y-1.5">
                {selected.sections.map((sec) => (
                  <div key={sec.heading}>
                    <p className="sc-text-11 font-bold">{sec.heading}</p>
                    <ul className="mt-1 space-y-1">{(sec.points || []).map((pt) => <li key={pt} className="sc-text-10">{pt}</li>)}</ul>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <MobileButton tone="student" variant="solid" onClick={() => void openMaterialFile(selected)}>Open file</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { setSelected(null); setFileNote(''); }}>Close</MobileButton>
            </div>
            {fileNote && <p className="sc-text-11">{fileNote}</p>}
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <section className="space-y-4" ref={manageAnchorRef}>
      {staff && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost"
            type="button"
            onClick={() => setManaging((v) => !v)}
            aria-expanded={managing}
            className="px-3 py-1.5 rounded-lg text-xs font-bold border border-emerald-500/40 text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 transition"
          >
            {managing ? 'Band karo' : 'Upload / manage material'}
          </Button>
          <span className="text-xs text-slate-500">
            Yahan daala gaya material Study page me bhi dikhta hai.
          </span>
        </div>
      )}
      {managing && staff && (
        <LibraryManage
          initialContentType={manageIntent?.contentType}
          initialPublishToStore={manageIntent?.publishToStore}
        />
      )}

      {/* Class → Subject → Chapter: NCERT website jaisa simple flow */}
      <div className="p-4 rounded-xl border border-slate-700 bg-slate-900/60 text-white space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-slate-400 w-16">Class</span>
          {classOptions.map((c) => (
            <Button variant="ghost"
              key={c.value}
              type="button"
              onClick={() => changeClass(c.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                classLevel === c.value
                  ? 'bg-emerald-500 text-slate-900'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`} stateful>
              {c.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-slate-400 w-16">Subject</span>
          {subjectChips.map((s) => (
            <Button variant="ghost"
              key={s}
              type="button"
              onClick={() => {
                setSubject(s);
                setChapter('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                subject === s
                  ? 'bg-emerald-500 text-slate-900'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`} stateful>
              {s}
            </Button>
          ))}
        </div>
        <div className="library-chapter-filter flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-slate-400 w-16">Chapter</span>
          <div className="relative library-chapter-select">
            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="appearance-none bg-slate-800 border border-slate-700 text-xs text-white rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="">All chapters</option>
              {chapters.map((c) => (
                <option key={`${c.no}-${c.title}`} value={c.title}>
                  Chapter {c.no} · {c.title}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
          </div>
          {chapter && (
            <Button variant="ghost"
              type="button"
              onClick={() => setChapter('')}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
            >
              <X className="w-3 h-3" /> clear
            </Button>
          )}
        </div>
      </div>

      {/* Shelves: wahi categories jo Study Repository me dikhti hain */}
      <div className="flex flex-wrap gap-2">
        {shelves.map(({ shelf: s, count }) => (
          <Button variant="ghost"
            key={s}
            type="button"
            data-shelf={s}
            title={
              s === 'All' || !shelfUsage[s]
                ? s
                : `${s} — tumne ${shelfUsage[s]} baar khola, isliye aage hai`
            }
            onClick={() => {
              setShelf(s);
              if (s !== 'All') {
                recordShelfUse(accountId, s);
                setUsageTick((n) => n + 1);
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 ${
              shelf === s
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-white'
            }`} stateful>
            {SHELF_ICON[s]}
            {s}
            <span className="text-xs opacity-70">{count}</span>
          </Button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="p-8 rounded-xl border border-dashed border-slate-700 bg-slate-900/40 text-center">
          <p className="text-sm text-slate-300 font-semibold">
            Is chapter ke liye abhi kuch upload nahi hua.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Teacher/admin yahan book, practice set, revision paper ya notes daal sakte hain —
            daalte hi poore app me dikhega.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <Button variant="ghost"
              key={item.id}
              type="button"
              fullWidth
              wrap
              onClick={() => setSelected(item)}
              // flex-col: rows must stack vertically; the shared Button is a
              // row flex container, so without this the card's lines ran
              // side-by-side past the card edge.
              className="flex-col items-stretch text-left p-4 rounded-xl border border-slate-700 bg-slate-900/60 hover:border-emerald-500/40 hover:bg-slate-900 transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>
                <span
                  className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full border ${
                    TYPE_CHIP[item.contentType] || 'bg-slate-700/40 text-slate-300 border-slate-600'
                  }`}
                >
                  {item.contentType}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {item.authorName}
                {item.classLevel ? ` · ${item.classLevel}` : ''}
                {item.chapter ? ` · Ch: ${item.chapter}` : ''}
              </p>
              {item.description && (
                <p className="text-xs text-slate-400 mt-2 line-clamp-2">{item.description}</p>
              )}
            </Button>
          ))}
        </div>
      )}

      {selected && (
        <ItemSheet
          item={selected}
          onClose={() => {
            setSelected(null);
            setFileNote('');
          }}
          onOpenFile={openMaterialFile}
          fileNote={fileNote}
          canManage={isLibraryStaff(user) && selected.authorId === (user as { id?: string }).id}
        />
      )}
    </section>
    </DesktopShell>
  </>);
};

const ItemSheet: React.FC<{
  item: ResourceItem;
  onClose: () => void;
  onOpenFile: (item: ResourceItem) => void | Promise<void>;
  fileNote: string;
  canManage: boolean;
}> = ({ item, onClose, onOpenFile, fileNote }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
    <div className="w-full sm:max-w-2xl max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-700 bg-slate-900 text-white p-5 animate-[fadeIn_0.2s_ease-out]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
              TYPE_CHIP[item.contentType] || 'bg-slate-700/40 text-slate-300 border-slate-600'
            }`}
          >
            {item.contentType}
          </span>
          <h2 className="text-lg font-black mt-2">{item.title}</h2>
          <p className="text-xs text-slate-400 mt-1">
            {item.authorName}
            {item.classLevel ? ` · ${item.classLevel}` : ''}
            {item.subject ? ` · ${item.subject}` : ''}
            {item.chapter ? ` · ${item.chapter}` : ''}
          </p>
        </div>
        <Button variant="ghost"
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      {item.description && (
        <p className="text-xs text-slate-300 mt-3 leading-relaxed">{item.description}</p>
      )}

      {!!item.topics?.length && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {item.topics.map((t) => (
            <span
              key={t}
              className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700"
            >
              {t}
            </span>
          ))}
        </div>
      )}

      {!!item.sections?.length && (
        <div className="mt-4 space-y-3">
          {item.sections.map((s) => (
            <div key={s.heading}>
              <h4 className="text-xs font-bold text-emerald-300">{s.heading}</h4>
              {s.body && <p className="text-xs text-slate-300 mt-1">{s.body}</p>}
              {!!s.points?.length && (
                <ul className="mt-1 space-y-0.5 list-disc list-inside">
                  {s.points.map((p) => (
                    <li key={p} className="text-xs text-slate-400">
                      {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex items-center gap-2">
        <Button variant="ghost"
          type="button"
          onClick={() => void onOpenFile(item)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-900 text-xs font-bold hover:bg-emerald-400 transition"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Open material ↗
        </Button>
        {fileNote && (
          <span role="status" className="text-xs text-amber-300">
            {fileNote}
          </span>
        )}
        <Button variant="ghost"
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition"
        >
          Band karo
        </Button>
      </div>

      <p className="text-xs text-slate-500 mt-3 flex items-center gap-1">
        <Upload className="w-3 h-3" />
        Library se hi manage hota hai — yahan ki cheez Study page me bhi dikhti hai.
      </p>
    </div>
  </div>
);
