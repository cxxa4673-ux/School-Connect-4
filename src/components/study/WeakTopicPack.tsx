import React, { useEffect, useState } from 'react';
import {
  Brain,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  Loader2,
  Network,
  Play,
  RefreshCw,
  Sigma,
  Sparkles,
  Target,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { seesPYQ } from '../../lib/trackRules';
import { AiAnswerBody } from '../../utils/richBlocks';
import { requestPyqOpen, requestStudyOpen, LAST_DECK_KEY } from '../../lib/studyHandoff';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { chapterCandidates, type WeakPackItem } from '../../lib/weakTopics';
import { usePyqIndex } from './usePyqIndex';
import { useWeakTopicPack } from './useWeakTopicPack';

/** Template button vocabulary for this screen (see ChapterPage's adapter). */
type StudioButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  stateful?: boolean;
  align?: 'left' | 'center';
  wrap?: boolean;
};

const Btn: React.FC<StudioButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  stateful: _stateful,
  align: _align,
  wrap: _wrap,
  className,
  children,
  ...rest
}) => (
  <button
    type="button"
    className={[
      'btn',
      variant === 'primary'
        ? 'btn-primary'
        : variant === 'ghost'
          ? 'btn-quiet'
          : variant === 'danger'
            ? 'btn-danger-text'
            : 'btn-outline',
      size === 'sm' ? 'btn-sm' : '',
      fullWidth ? 'w-full' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);

interface WeakTopicPackProps {
  /** Start building as soon as the panel mounts (scorecard / dashboard handoff). */
  autoBuild?: boolean;
  onOpenDeck: (deck: string) => void;
  onOpenFormulas: (knowledgeId: string) => void;
  onOpenNotes: (knowledgeId: string) => void;
  onOpenDrill: (knowledgeId: string) => void;
}

const SUBJECT_TONE: Record<string, string> = {
  Physics: 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--line)]',
  Chemistry: 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]',
  Mathematics: 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--line)]',
  Biology: 'bg-[var(--accent-soft)] text-[var(--danger-ink)] border-[var(--danger)]',
};

const card = 'rounded-2xl bg-[var(--surface-2)] border border-[var(--line-soft)] p-4';

const when = (iso?: string) => {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

const SourceBadge: React.FC<{ source?: string }> = ({ source }) => {
  if (!source) return null;
  const ai = source === 'ai';
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold border ${
        ai ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--line)]' : 'bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]'
      }`}
      title={ai ? 'Written by AI from your weak sub-topics' : 'Bundled School-Connect material'}
    >
      {ai ? <Sparkles className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
      {ai ? 'AI' : source === 'library' || source === 'editorial' ? 'Editorial' : source}
    </span>
  );
};

export const WeakTopicPack: React.FC<WeakTopicPackProps> = ({ autoBuild, onOpenDeck, onOpenFormulas, onOpenNotes, onOpenDrill }) => {
  const { setCurrentView, currentExam, triggerAIQuickPrompt, currentUser } = useApp();
  // The PYQ Explorer is prep-track only (trackRules.seesPYQ): the router refuses
  // it for a school-only student, so every "practise PYQs" button below used to
  // bounce them back to the dashboard. Their equivalent work is the chapter
  // drill (`onOpenDrill`, in place) and their own class papers.
  const pyqAllowed = seesPYQ(currentUser);
  const { byKnowledge } = usePyqIndex();
  const {
    weak,
    basis,
    pack,
    stale,
    building,
    progress,
    error,
    aiConfigured,
    ready,
    knowledge,
    latestAnalysis,
    revisionQueue,
    boosterQuestions,
    build,
    startBooster,
  } = useWeakTopicPack();

  const [openNotes, setOpenNotes] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [boosterMsg, setBoosterMsg] = useState<string | null>(null);
  const autoRan = React.useRef(false);

  // Scorecard / dashboard handoff: build on arrival — unless the saved pack is
  // already up to date, in which case just show it (no AI calls spent twice).
  useEffect(() => {
    if (!autoBuild || autoRan.current || !ready || building) return;
    if (!weak.length) return;
    autoRan.current = true;
    if (pack && !stale) return;
    void build();
  }, [autoBuild, ready, building, weak.length, build, pack, stale]);

  useEffect(() => {
    if (!boosterMsg) return;
    const t = window.setTimeout(() => setBoosterMsg(null), 5000);
    return () => window.clearTimeout(t);
  }, [boosterMsg]);

  const openPyqs = (subject: string, chapter: string, knowledgeId?: string) => {
    if (!pyqAllowed) {
      // School side: drill the chapter they are weak in, right here.
      if (knowledgeId) onOpenDrill(knowledgeId);
      else setCurrentView('test-series');
      return;
    }
    const info = knowledgeId ? byKnowledge.get(knowledgeId) : undefined;
    requestPyqOpen(info?.bankChapters[0] ? { subject, chapter: info.bankChapters[0] } : { subject: subject || undefined, search: chapter });
    setCurrentView('pyq');
  };
  const openMap = (item: WeakPackItem) => {
    if (item.knowledgeId) requestStudyOpen({ knowledgeId: item.knowledgeId, kind: 'map' });
    setCurrentView('mind-maps');
  };
  const openDeck = (deck: string) => {
    try {
      sessionStorage.setItem(LAST_DECK_KEY, deck);
    } catch {
      /* ignore */
    }
    onOpenDeck(deck);
  };
  const openQueueEntry = (label: string) => {
    const { subject, phrases } = chapterCandidates(label);
    for (const phrase of phrases) {
      const k = findChapterKnowledge(knowledge, subject, phrase);
      if (k) {
        onOpenNotes(k.id);
        return;
      }
    }
    if (!pyqAllowed) {
      // No bundled chapter matched the label, so there is nothing specific to
      // open — send them to their own study surface rather than to the exam bank
      // they cannot open. (Guessing `knowledge[0]` here would have opened a
      // completely unrelated chapter's notes.)
      setCurrentView('study');
      return;
    }
    requestPyqOpen({ search: phrases[0] || label });
    setCurrentView('pyq');
  };

  const noEvidence = ready && weak.length === 0;

  return (
    <div className="space-y-5" data-testid="weak-topic-pack">
      {/* Header ------------------------------------------------------------ */}
      <div className="rounded-2xl border border-[var(--line)] bg-gradient-to-br from-[var(--brand-fill)] via-[var(--surface-2)] to-[var(--surface-2)] p-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--line)]">
                <Brain className="w-3 h-3" /> Weak-topic AI pack
              </span>
              {aiConfigured === false && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)]">
                  AI is off right now — the pack uses the bundled material
                </span>
              )}
              {pack && stale && !building && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--line)]">
                  New results since the last pack — update it
                </span>
              )}
            </div>
            <h2 className="card-title">Your weakest chapters, turned into study material</h2>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              Built from <strong className="text-[var(--ink)]">your own wrong answers</strong>: {basis.mockWrong} in mock tests
              {basis.latestTitle ? ` (latest: “${basis.latestTitle}”${basis.latestAt ? `, ${when(basis.latestAt)}` : ''})` : ''}
              {basis.practiceWrong ? ` and ${basis.practiceWrong} in PYQ practice` : ''}. One click creates a flashcard deck, a mind map, focused
              revision notes, a 7-day plan and a booster test for each weak chapter — saved in the app, not just answered in chat.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 min-w-[200px]">
            <Btn variant="primary" onClick={() => void build()} disabled={building || !ready || weak.length === 0} fullWidth data-testid="weak-pack-build">
              {building ? <Loader2 className="w-4 h-4 animate-spin" /> : pack ? <RefreshCw className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {building ? 'Building your pack…' : pack ? 'Update my pack' : 'Build my pack'}
            </Btn>
            {pack && (
              <span className="text-xs text-[var(--muted)] text-center">
                Last built {when(pack.builtAt)} · {pack.aiUsed ? 'AI + editorial' : 'editorial material'}
              </span>
            )}
          </div>
        </div>

        {(building || progress.length > 0) && (
          <div className="mt-4 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] p-3" data-testid="weak-pack-progress">
            <Btn type="button" onClick={() => setShowLog((v) => !v)} className="w-full flex items-center justify-between text-xs font-bold text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-2">
                {building && <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--brand-ink)]" />}
                {progress[progress.length - 1] || 'Starting…'}
              </span>
              {showLog ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </Btn>
            {showLog && (
              <ul className="mt-2 space-y-0.5 text-xs text-[var(--muted)] font-mono max-h-48 overflow-auto">
                {progress.map((line, i) => (
                  <li key={i} className="whitespace-pre-wrap">{line}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {error && (
          <div className="mt-3 text-xs text-[var(--danger-ink)] bg-[var(--accent-soft)] border border-[var(--danger)] rounded-xl px-3 py-2 flex items-start gap-2">
            <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" /> {error}
          </div>
        )}
      </div>

      {/* Empty state ------------------------------------------------------- */}
      {noEvidence && (
        <div className={`${card} text-center space-y-3`} data-testid="weak-pack-empty">
          <Target className="w-8 h-8 mx-auto text-[var(--muted)]" />
          <p className="text-sm font-bold text-[var(--ink-2)]">No weak topic recorded yet</p>
          <p className="text-xs text-[var(--muted)] max-w-lg mx-auto">
            The pack is derived from your own results — mock-test mistakes, the post-test AI analysis and wrong answers in PYQ practice. Nothing is
            assumed. Attempt one mock or practise a few PYQs and come back.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Btn variant="secondary" size="sm" onClick={() => setCurrentView('test-series')}>
              <Play className="w-3 h-3" /> Attempt a mock
            </Btn>
            {pyqAllowed && (
              <Btn variant="secondary" size="sm" onClick={() => setCurrentView('pyq')}>
                <Target className="w-3 h-3" /> Practise PYQs
              </Btn>
            )}
          </div>
        </div>
      )}

      {/* Weak topics ------------------------------------------------------- */}
      {weak.length > 0 && (
        <div className={card}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)] flex items-center gap-2">
              <TriangleAlert className="w-4 h-4 text-[var(--warn-ink)]" /> Weak chapters right now
            </h3>
            <span className="text-xs text-[var(--muted)]">ranked by recent wrong answers</span>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {weak.map((w, i) => {
              const pyq = w.knowledgeId ? byKnowledge.get(w.knowledgeId) : undefined;
              return (
                <div key={w.key} className="rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] p-3 space-y-2" data-testid="weak-topic-row">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-[var(--muted)] font-bold">#{i + 1}</div>
                      <div className="text-sm font-bold text-[var(--ink)] leading-tight">{w.chapter}</div>
                    </div>
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded border ${SUBJECT_TONE[w.subject] || 'bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]'}`}>
                      {w.subject || 'Subject?'}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--muted)]">
                    {w.wrongCount} wrong{w.mockWrong && w.practiceWrong ? ` (${w.mockWrong} mock · ${w.practiceWrong} practice)` : ''}
                    {w.aiFlagged ? ' · flagged by AI analysis' : ''}
                  </div>
                  {w.topics.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {w.topics.map((t) => (
                        <span key={t} className="px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)] text-xs">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {pyqAllowed && (
                      <Btn type="button" onClick={() => openPyqs(w.subject, w.chapter, w.knowledgeId)} variant="secondary">
                        <Target className="w-3 h-3" /> {pyq?.count ? `${pyq.count} PYQs` : 'PYQs'}
                      </Btn>
                    )}
                    {w.knowledgeId && (
                      <>
                        <Btn type="button" onClick={() => onOpenFormulas(w.knowledgeId!)} variant="secondary">
                          <Sigma className="w-3 h-3" /> Formulas
                        </Btn>
                        <Btn type="button" onClick={() => onOpenDrill(w.knowledgeId!)} variant="secondary">
                          <Zap className="w-3 h-3" /> Drill
                        </Btn>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {(revisionQueue.length > 0 || latestAnalysis?.recommendation) && (
            <div className="mt-4 pt-3 border-t border-[var(--line-soft)]" data-testid="weak-pack-queue">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)] mb-2">From your latest scorecard analysis</div>
              {latestAnalysis?.recommendation && <p className="text-xs text-[var(--ink-2)] mb-2">{latestAnalysis.recommendation}</p>}
              {revisionQueue.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {revisionQueue.map((q, i) => (
                    <Btn key={`${q}-${i}`} type="button" onClick={() => openQueueEntry(q)} variant="secondary" title="Open the notes or PYQs for this item">
                      <ChevronRight className="w-3 h-3" /> {q}
                    </Btn>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Pack items -------------------------------------------------------- */}
      {pack && pack.items.length > 0 && (
        <div className="space-y-3" data-testid="weak-pack-items">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)] flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--brand-ink)]" /> Your pack
          </h3>
          <div className="grid gap-3 lg:grid-cols-3">
            {pack.items.map((item) => (
              <div key={item.key} className={`${card} space-y-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">{item.chapter}</div>
                    <div className="text-xs text-[var(--muted)]">
                      {item.subject} · {item.wrongCount} wrong{item.topics.length ? ` · ${item.topics.join(', ')}` : ''}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-[var(--ink-2)]">
                      <Layers className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Flashcards
                      {item.deckCards ? <span className="text-[var(--muted)]">({item.deckCards})</span> : null}
                      <SourceBadge source={item.deckSource} />
                    </span>
                    {item.deck ? (
                      <Btn type="button" onClick={() => openDeck(item.deck!)} variant="ghost" className="text-[var(--brand-ink)]">
                        Open deck
                      </Btn>
                    ) : (
                      <span className="text-[var(--muted)]">—</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-[var(--ink-2)]">
                      <Network className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Mind map
                    </span>
                    {item.knowledgeId ? (
                      <Btn type="button" onClick={() => openMap(item)} variant="ghost" className="text-[var(--brand-ink)]">
                        Open map
                      </Btn>
                    ) : (
                      <span className="text-[var(--muted)]">—</span>
                    )}
                  </div>

                  <div className="rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[var(--ink-2)]">
                        <FileText className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Revision notes
                        <SourceBadge source={item.notes?.source} />
                      </span>
                      {item.notes ? (
                        <Btn
                          variant="ghost"
                          size="sm"
                          type="button"
                          onClick={() => setOpenNotes((cur) => (cur === item.key ? null : item.key))}
                          className="text-[var(--brand-ink)]"
                          aria-expanded={openNotes === item.key}
                        >
                          {openNotes === item.key ? 'Hide' : 'Read'}
                        </Btn>
                      ) : (
                        <span className="text-[var(--muted)]">—</span>
                      )}
                    </div>
                    {openNotes === item.key && item.notes && (
                      <div className="mt-3 pt-3 border-t border-[var(--line-soft)] text-[13px] leading-relaxed" data-testid="weak-pack-notes">
                        <AiAnswerBody text={item.notes.text} tone="dark" />
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.knowledgeId && (
                            <Btn type="button" onClick={() => onOpenNotes(item.knowledgeId!)} variant="secondary">
                              <FileText className="w-3 h-3" /> Full chapter notes
                            </Btn>
                          )}
                          <Btn
                            variant="secondary"
                            size="sm"
                            type="button"
                            onClick={() =>
                              triggerAIQuickPrompt(
                                `These are my revision notes for "${item.chapter}" (${currentExam}), focused on ${item.topics.join(', ') || 'the chapter'}. Quiz me with 5 questions on exactly these points, one at a time:\n\n${item.notes!.text.slice(0, 1500)}`
                              )
                            }
                          >
                            <Sparkles className="w-3 h-3" /> Quiz me on these notes
                          </Btn>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {pyqAllowed && (
                    <Btn type="button" onClick={() => openPyqs(item.subject, item.chapter, item.knowledgeId)} variant="secondary">
                      <Target className="w-3 h-3" /> PYQs
                    </Btn>
                  )}
                  {item.knowledgeId && (
                    <Btn type="button" onClick={() => onOpenDrill(item.knowledgeId!)} variant="secondary">
                      <Zap className="w-3 h-3" /> Rapid drill
                    </Btn>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Plan + booster ------------------------------------------------- */}
          <div className="grid gap-3 lg:grid-cols-3">
            <div className={`${card} lg:col-span-2`} data-testid="weak-pack-plan">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)] flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[var(--brand-ink)]" /> 7-day revision plan
                </h4>
                {pack.plan && <SourceBadge source={pack.plan.source === 'local' ? 'editorial' : 'ai'} />}
              </div>
              {pack.plan ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-[var(--muted)] text-xs uppercase tracking-wider">
                          <th className="py-1.5 pr-3">Day</th>
                          <th className="py-1.5 pr-3">Topic</th>
                          <th className="py-1.5 pr-3">Task</th>
                          <th className="py-1.5 pr-3">Time</th>
                          <th className="py-1.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {pack.plan.days.map((d, i) => {
                          const match = pack.items.find((it) => d.topic.toLowerCase().includes(it.chapter.toLowerCase()));
                          return (
                            <tr key={`${d.day}-${i}`} className="border-t border-[var(--line-soft)] align-top">
                              <td className="py-2 pr-3 font-bold text-[var(--ink-2)] whitespace-nowrap">{d.day}</td>
                              <td className="py-2 pr-3 text-[var(--ink-2)]">
                                {d.topic}
                                {d.subject ? <span className="text-[var(--muted)]"> · {d.subject}</span> : null}
                              </td>
                              <td className="py-2 pr-3 text-[var(--muted)]">{d.taskType}</td>
                              <td className="py-2 pr-3 text-[var(--muted)] whitespace-nowrap">{d.timeEstimate}</td>
                              <td className="py-2 whitespace-nowrap">
                                {match ? (
                                  <span className="inline-flex gap-1">
                                    {pyqAllowed && (
                                      <Btn type="button" onClick={() => openPyqs(match.subject, match.chapter, match.knowledgeId)} variant="ghost" className="text-[var(--brand-ink)]">
                                        PYQs
                                      </Btn>
                                    )}
                                    {match.deck && (
                                      <Btn type="button" onClick={() => openDeck(match.deck!)} variant="ghost" className="text-[var(--brand-ink)]">
                                        · Deck
                                      </Btn>
                                    )}
                                  </span>
                                ) : (
                                  <Btn type="button" onClick={() => { setBoosterMsg(startBooster().message); }} variant="ghost" className="text-[var(--brand-ink)]" disabled={!boosterQuestions.length}>
                                    {boosterQuestions.length ? 'Booster' : ''}
                                  </Btn>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {pack.plan.aiTip && <p className="mt-3 text-xs text-[var(--muted)] italic">{pack.plan.aiTip}</p>}
                </>
              ) : (
                <p className="text-xs text-[var(--muted)]">No plan yet.</p>
              )}
            </div>

            <div className={`${card} flex flex-col`} data-testid="weak-pack-booster">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)] flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-[var(--warn-ink)]" /> AI Booster test
              </h4>
              {pack.booster && boosterQuestions.length > 0 ? (
                <>
                  <p className="text-sm font-bold text-[var(--ink)]">{boosterQuestions.length} questions · {Math.min(90, Math.max(10, boosterQuestions.length * 3))} min</p>
                  <ul className="mt-2 space-y-1 text-xs text-[var(--muted)]">
                    {pack.items.map((it) => (
                      <li key={it.key} className="flex justify-between gap-2">
                        <span className="truncate">{it.chapter}</span>
                        <span className="text-[var(--muted)]">{pack.booster?.perTopic[it.key] || 0} Q</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    Real {currentExam} bank questions with official answer keys, picked from your weak chapters. Nothing here is model-written.
                  </p>
                  <Btn variant="primary" onClick={() => setBoosterMsg(startBooster().message)} className="mt-auto" fullWidth data-testid="weak-pack-start-booster">
                    <Play className="w-4 h-4" /> Start booster
                  </Btn>
                </>
              ) : (
                <p className="text-xs text-[var(--muted)]">
                  The installed {currentExam} bank has no questions tagged with these chapters yet. Install more banks or practise from the PYQ explorer.
                </p>
              )}
              {boosterMsg && <p className="mt-2 text-xs text-[var(--warn-ink)]">{boosterMsg}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeakTopicPack;
