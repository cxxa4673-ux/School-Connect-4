import React, { useEffect, useMemo, useState } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { useApp } from '../../context/AppContext';
import { canUserAccessView } from '../../lib/viewRoute';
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
import { Library as LibraryIcon, BookOpen, FileText, Network, Sigma, ClipboardList, GraduationCap, X, ExternalLink, Upload } from 'lucide-react';
import { NCERTHub } from './NCERTHubDesk';
import {
  takeLibraryFocus,
  takeLibraryManageIntent,
  type LibraryManageIntent,
} from '../../lib/libraryFocus';
import { ncertSubjectsForClass } from '../../lib/ncertScope';
import { useExamBundledFilter } from '../../lib/useExamChapterScope';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { ExamScopeNotice } from './ExamScopeNoticeDesk';
import { orderShelvesByUsage, readShelfUsage, recordShelfUse } from '../../lib/shelfUsage';
import { LibraryManage } from './LibraryManageDesk';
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

// Content types read as tints of the template's own chip palette — the six
// subject tones plus quiet/emerald/marking — instead of one hue per type.
const TYPE_CHIP: Record<string, string> = {
  Book: 'chip-sci',
  Guide: 'chip-emerald',
  Notes: 'chip-quiet',
  'Concept Map': 'chip-chem',
  'Formula Sheet': 'chip-quiet',
  'Practice Set': 'chip-marking',
  'Test Series': 'chip-chem',
  'Revision Paper': 'chip-sci',
  Course: 'chip-quiet',
  'Video Lecture': 'chip-marking',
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
  // The shelf cross-links must respect the viewer's own allowlist, or a staff
  // account is offered a button that only bounces it back home.
  const canOpenStudy = canUserAccessView(currentUser, 'study');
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

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            <LibraryIcon className="ic" aria-hidden="true" /> Library
          </p>
          <h1 className="page-title">Har book, ek hi shelf par</h1>
          <p className="lede">
            NCERT books aur teacher/admin dwara upload kiya gaya material — sab ek hi jagah.
          </p>
        </div>
        <div className="page-head-actions">
          <div className="seg seg-sm" aria-label="Library section">
            {(
              [
                ['ncert', 'NCERT Hub'],
                ['school', 'School Library'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="seg-btn"
                aria-pressed={section === key}
                onClick={() => key === 'ncert' && onShowNcert ? onShowNcert() : setSection(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {/* Base ek hi hai — isliye yahan se hi Store aur Study tak jaata hai.
              Study is the learner's own hub: a teacher or an institute admin
              cannot open it, so the link used to bounce them home with a
              "blocked" notice. Hidden instead of dead. */}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setCurrentView('book-store' as never)}
          >
            Book Store ↗
          </button>
          {canOpenStudy && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setCurrentView('study' as never)}
            >
              Study / Meri Study ↗
            </button>
          )}
        </div>
      </section>

      {section === 'ncert' ? (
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
      )}
    </div>
  );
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

  return (
    <section className="space-y-4" ref={manageAnchorRef}>
      {staff && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setManaging((v) => !v)}
            aria-expanded={managing}
          >
            {managing ? 'Band karo' : 'Upload / manage material'}
          </button>
          <span className="gb-note mb-0">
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
      <section className="card-desk">
        <div className="flex flex-wrap items-center gap-2">
          <span className="card-eyebrow mb-0" style={{ width: 64 }}>Class</span>
          <div className="seg seg-sm">
            {classOptions.map((c) => (
              <button
                key={c.value}
                type="button"
                className="seg-btn"
                aria-pressed={classLevel === c.value}
                onClick={() => changeClass(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="card-eyebrow mb-0" style={{ width: 64 }}>Subject</span>
          <div className="seg seg-sm">
            {subjectChips.map((s) => (
              <button
                key={s}
                type="button"
                className="seg-btn"
                aria-pressed={subject === s}
                onClick={() => {
                  setSubject(s);
                  setChapter('');
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <label className="card-eyebrow mb-0" htmlFor="library-chapter" style={{ width: 64 }}>
            Chapter
          </label>
          <select
            id="library-chapter"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            className="form-control"
            style={{ maxWidth: 360 }}
          >
            <option value="">All chapters</option>
            {chapters.map((c) => (
              <option key={`${c.no}-${c.title}`} value={c.title}>
                Chapter {c.no} · {c.title}
              </option>
            ))}
          </select>
          {chapter && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setChapter('')}>
              <X className="ic" aria-hidden="true" /> clear
            </button>
          )}
        </div>
      </section>

      {/* Shelves: wahi categories jo Study Repository me dikhti hain */}
      <div className="seg seg-sm" aria-label="Shelves" style={{ maxWidth: '100%', overflowX: 'auto' }}>
        {shelves.map(({ shelf: s, count }) => (
          <button
            key={s}
            type="button"
            className="seg-btn"
            data-shelf={s}
            aria-pressed={shelf === s}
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
          >
            {SHELF_ICON[s]}
            {s}
            <span>{count}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <section className="card-desk text-center" style={{ borderStyle: 'dashed' }}>
          <p className="card-title">Is chapter ke liye abhi kuch upload nahi hua.</p>
          <p className="gb-note mb-0">
            Teacher/admin yahan book, practice set, revision paper ya notes daal sakte hain —
            daalte hi poore app me dikhega.
          </p>
        </section>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="class-card p-4 text-start"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="class-title mb-0 leading-snug">{item.title}</h3>
                <span className={`chip shrink-0 ${TYPE_CHIP[item.contentType] || 'chip-quiet'}`}>
                  {item.contentType}
                </span>
              </div>
              <p className="gb-note mt-1 mb-0">
                {item.authorName}
                {item.classLevel ? ` · ${item.classLevel}` : ''}
                {item.chapter ? ` · Ch: ${item.chapter}` : ''}
              </p>
              {item.description && (
                <p className="gb-note mt-2 mb-0 line-clamp-2">{item.description}</p>
              )}
            </button>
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
  );
};

const ItemSheet: React.FC<{
  item: ResourceItem;
  onClose: () => void;
  onOpenFile: (item: ResourceItem) => void | Promise<void>;
  fileNote: string;
  canManage: boolean;
}> = ({ item, onClose, onOpenFile, fileNote }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ background: 'rgba(20, 30, 24, .55)' }}>
    <div className="card-desk w-full sm:max-w-2xl max-h-[85vh] overflow-y-auto" style={{ borderRadius: '16px 16px 0 0' }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className={`chip ${TYPE_CHIP[item.contentType] || 'chip-quiet'}`}>
            {item.contentType}
          </span>
          <h2 className="card-title mt-2">{item.title}</h2>
          <p className="gb-note mt-1 mb-0">
            {item.authorName}
            {item.classLevel ? ` · ${item.classLevel}` : ''}
            {item.subject ? ` · ${item.subject}` : ''}
            {item.chapter ? ` · ${item.chapter}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="btn btn-quiet btn-sm"
        >
          <X className="ic" aria-hidden="true" />
        </button>
      </div>

      {item.description && (
        <p className="gb-note mt-3 mb-0" style={{ lineHeight: 1.6 }}>{item.description}</p>
      )}

      {!!item.topics?.length && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {item.topics.map((t) => (
            <span key={t} className="chip chip-quiet">{t}</span>
          ))}
        </div>
      )}

      {!!item.sections?.length && (
        <div className="mt-4 space-y-3">
          {item.sections.map((s) => (
            <div key={s.heading}>
              <h4 className="card-eyebrow mb-1" style={{ color: 'var(--brand-ink)' }}>{s.heading}</h4>
              {s.body && <p className="gb-note mt-1 mb-0">{s.body}</p>}
              {!!s.points?.length && (
                <ul className="mt-1 space-y-0.5 list-disc list-inside">
                  {s.points.map((p) => (
                    <li key={p} className="gb-note">
                      {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void onOpenFile(item)} className="btn btn-primary">
          <ExternalLink className="ic" aria-hidden="true" /> Open material ↗
        </button>
        {fileNote && (
          <span role="status" className="form-warn mb-0">
            {fileNote}
          </span>
        )}
        <button type="button" onClick={onClose} className="btn btn-outline">
          Band karo
        </button>
      </div>

      <p className="gb-note mt-3 mb-0 flex items-center gap-1">
        <Upload className="ic" aria-hidden="true" />
        Library se hi manage hota hai — yahan ki cheez Study page me bhi dikhti hai.
      </p>
    </div>
  </div>
);
