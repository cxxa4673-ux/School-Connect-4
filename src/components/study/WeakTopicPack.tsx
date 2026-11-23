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
import { Button } from '../ui/Button';

interface WeakTopicPackProps {
  /** Start building as soon as the panel mounts (scorecard / dashboard handoff). */
  autoBuild?: boolean;
  onOpenDeck: (deck: string) => void;
  onOpenFormulas: (knowledgeId: string) => void;
  onOpenNotes: (knowledgeId: string) => void;
  onOpenDrill: (knowledgeId: string) => void;
}

const SUBJECT_TONE: Record<string, string> = {
  Physics: 'bg-cyan-950 text-cyan-300 border-cyan-800',
  Chemistry: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  Mathematics: 'bg-violet-950 text-violet-300 border-violet-800',
  Biology: 'bg-rose-950 text-rose-300 border-rose-800',
};

const card = 'rounded-2xl bg-slate-900 border border-slate-800 p-4';

const when = (iso?: string) => {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  return Number.isFinite(Date.parse(String(t))) ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—';
};

const SourceBadge: React.FC<{ source?: string }> = ({ source }) => {
  if (!source) return null;
  const ai = source === 'ai';
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold border ${
        ai ? 'bg-violet-950 text-violet-200 border-violet-700' : 'bg-slate-800 text-slate-300 border-slate-700'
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
      <div className="rounded-2xl border border-violet-800/60 bg-gradient-to-br from-violet-950/70 via-slate-900 to-slate-900 p-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-200 border border-violet-500/40">
                <Brain className="w-3 h-3" /> Weak-topic AI pack
              </span>
              {aiConfigured === false && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-500/40">
                  AI is off right now — the pack uses the bundled material
                </span>
              )}
              {pack && stale && !building && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-500/40">
                  New results since the last pack — update it
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white">Your weakest chapters, turned into study material</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Built from <strong className="text-white">your own wrong answers</strong>: {basis.mockWrong} in mock tests
              {basis.latestTitle ? ` (latest: “${basis.latestTitle}”${basis.latestAt ? `, ${when(basis.latestAt)}` : ''})` : ''}
              {basis.practiceWrong ? ` and ${basis.practiceWrong} in PYQ practice` : ''}. One click creates a flashcard deck, a mind map, focused
              revision notes, a 7-day plan and a booster test for each weak chapter — saved in the app, not just answered in chat.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 min-w-[200px]">
            <Button variant="primary" onClick={() => void build()} disabled={building || !ready || weak.length === 0} fullWidth data-testid="weak-pack-build">
              {building ? <Loader2 className="w-4 h-4 animate-spin" /> : pack ? <RefreshCw className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {building ? 'Building your pack…' : pack ? 'Update my pack' : 'Build my pack'}
            </Button>
            {pack && (
              <span className="text-xs text-slate-400 text-center">
                Last built {when(pack.builtAt)} · {pack.aiUsed ? 'AI + editorial' : 'editorial material'}
              </span>
            )}
          </div>
        </div>

        {(building || progress.length > 0) && (
          <div className="mt-4 rounded-xl bg-slate-950/70 border border-slate-800 p-3" data-testid="weak-pack-progress">
            <Button type="button" onClick={() => setShowLog((v) => !v)} className="w-full flex items-center justify-between text-xs font-bold text-slate-300">
              <span className="inline-flex items-center gap-2">
                {building && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />}
                {progress[progress.length - 1] || 'Starting…'}
              </span>
              {showLog ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </Button>
            {showLog && (
              <ul className="mt-2 space-y-0.5 text-xs text-slate-400 font-mono max-h-48 overflow-auto">
                {progress.map((line, i) => (
                  <li key={i} className="whitespace-pre-wrap">{line}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {error && (
          <div className="mt-3 text-xs text-rose-200 bg-rose-950/50 border border-rose-800 rounded-xl px-3 py-2 flex items-start gap-2">
            <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" /> {error}
          </div>
        )}
      </div>

      {/* Empty state ------------------------------------------------------- */}
      {noEvidence && (
        <div className={`${card} text-center space-y-3`} data-testid="weak-pack-empty">
          <Target className="w-8 h-8 mx-auto text-slate-500" />
          <p className="text-sm font-bold text-slate-200">No weak topic recorded yet</p>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            The pack is derived from your own results — mock-test mistakes, the post-test AI analysis and wrong answers in PYQ practice. Nothing is
            assumed. Attempt one mock or practise a few PYQs and come back.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCurrentView('test-series')}>
              <Play className="w-3 h-3" /> Attempt a mock
            </Button>
            {pyqAllowed && (
              <Button variant="secondary" size="sm" onClick={() => setCurrentView('pyq')}>
                <Target className="w-3 h-3" /> Practise PYQs
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Weak topics ------------------------------------------------------- */}
      {weak.length > 0 && (
        <div className={card}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <TriangleAlert className="w-4 h-4 text-amber-400" /> Weak chapters right now
            </h3>
            <span className="text-xs text-slate-500">ranked by recent wrong answers</span>
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            {weak.map((w, i) => {
              const pyq = w.knowledgeId ? byKnowledge.get(w.knowledgeId) : undefined;
              return (
                <div key={w.key} className="rounded-xl bg-slate-950/60 border border-slate-800 p-3 space-y-2" data-testid="weak-topic-row">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500 font-bold">#{i + 1}</div>
                      <div className="text-sm font-bold text-white leading-tight">{w.chapter}</div>
                    </div>
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded border ${SUBJECT_TONE[w.subject] || 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                      {w.subject || 'Subject?'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {w.wrongCount} wrong{w.mockWrong && w.practiceWrong ? ` (${w.mockWrong} mock · ${w.practiceWrong} practice)` : ''}
                    {w.aiFlagged ? ' · flagged by AI analysis' : ''}
                  </div>
                  {w.topics.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {w.topics.map((t) => (
                        <span key={t} className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-200 border border-amber-500/30 text-xs">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {pyqAllowed && (
                      <Button type="button" onClick={() => openPyqs(w.subject, w.chapter, w.knowledgeId)} variant="secondary">
                        <Target className="w-3 h-3" /> {pyq?.count ? `${pyq.count} PYQs` : 'PYQs'}
                      </Button>
                    )}
                    {w.knowledgeId && (
                      <>
                        <Button type="button" onClick={() => onOpenFormulas(w.knowledgeId!)} variant="secondary">
                          <Sigma className="w-3 h-3" /> Formulas
                        </Button>
                        <Button type="button" onClick={() => onOpenDrill(w.knowledgeId!)} variant="secondary">
                          <Zap className="w-3 h-3" /> Drill
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {(revisionQueue.length > 0 || latestAnalysis?.recommendation) && (
            <div className="mt-4 pt-3 border-t border-slate-800" data-testid="weak-pack-queue">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">From your latest scorecard analysis</div>
              {latestAnalysis?.recommendation && <p className="text-xs text-slate-300 mb-2">{latestAnalysis.recommendation}</p>}
              {revisionQueue.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {revisionQueue.map((q, i) => (
                    <Button key={`${q}-${i}`} type="button" onClick={() => openQueueEntry(q)} variant="secondary" title="Open the notes or PYQs for this item">
                      <ChevronRight className="w-3 h-3" /> {q}
                    </Button>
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
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" /> Your pack
          </h3>
          <div className="grid gap-3 lg:grid-cols-3">
            {pack.items.map((item) => (
              <div key={item.key} className={`${card} space-y-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{item.chapter}</div>
                    <div className="text-xs text-slate-400">
                      {item.subject} · {item.wrongCount} wrong{item.topics.length ? ` · ${item.topics.join(', ')}` : ''}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-slate-200">
                      <Layers className="w-3.5 h-3.5 text-cyan-300" /> Flashcards
                      {item.deckCards ? <span className="text-slate-500">({item.deckCards})</span> : null}
                      <SourceBadge source={item.deckSource} />
                    </span>
                    {item.deck ? (
                      <Button type="button" onClick={() => openDeck(item.deck!)} variant="ghost" className="text-cyan-300">
                        Open deck
                      </Button>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2">
                    <span className="inline-flex items-center gap-2 text-slate-200">
                      <Network className="w-3.5 h-3.5 text-violet-300" /> Mind map
                    </span>
                    {item.knowledgeId ? (
                      <Button type="button" onClick={() => openMap(item)} variant="ghost" className="text-cyan-300">
                        Open map
                      </Button>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </div>

                  <div className="rounded-lg bg-slate-950/60 border border-slate-800 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-slate-200">
                        <FileText className="w-3.5 h-3.5 text-emerald-300" /> Revision notes
                        <SourceBadge source={item.notes?.source} />
                      </span>
                      {item.notes ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          type="button"
                          onClick={() => setOpenNotes((cur) => (cur === item.key ? null : item.key))}
                          className="text-cyan-300"
                          aria-expanded={openNotes === item.key}
                        >
                          {openNotes === item.key ? 'Hide' : 'Read'}
                        </Button>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </div>
                    {openNotes === item.key && item.notes && (
                      <div className="mt-3 pt-3 border-t border-slate-800 text-[13px] leading-relaxed" data-testid="weak-pack-notes">
                        <AiAnswerBody text={item.notes.text} tone="dark" />
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.knowledgeId && (
                            <Button type="button" onClick={() => onOpenNotes(item.knowledgeId!)} variant="secondary">
                              <FileText className="w-3 h-3" /> Full chapter notes
                            </Button>
                          )}
                          <Button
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
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {pyqAllowed && (
                    <Button type="button" onClick={() => openPyqs(item.subject, item.chapter, item.knowledgeId)} variant="secondary">
                      <Target className="w-3 h-3" /> PYQs
                    </Button>
                  )}
                  {item.knowledgeId && (
                    <Button type="button" onClick={() => onOpenDrill(item.knowledgeId!)} variant="secondary">
                      <Zap className="w-3 h-3" /> Rapid drill
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Plan + booster ------------------------------------------------- */}
          <div className="grid gap-3 lg:grid-cols-3">
            <div className={`${card} lg:col-span-2`} data-testid="weak-pack-plan">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-cyan-400" /> 7-day revision plan
                </h4>
                {pack.plan && <SourceBadge source={pack.plan.source === 'local' ? 'editorial' : 'ai'} />}
              </div>
              {pack.plan ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500 text-xs uppercase tracking-wider">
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
                            <tr key={`${d.day}-${i}`} className="border-t border-slate-800/80 align-top">
                              <td className="py-2 pr-3 font-bold text-slate-200 whitespace-nowrap">{d.day}</td>
                              <td className="py-2 pr-3 text-slate-200">
                                {d.topic}
                                {d.subject ? <span className="text-slate-500"> · {d.subject}</span> : null}
                              </td>
                              <td className="py-2 pr-3 text-slate-400">{d.taskType}</td>
                              <td className="py-2 pr-3 text-slate-400 whitespace-nowrap">{d.timeEstimate}</td>
                              <td className="py-2 whitespace-nowrap">
                                {match ? (
                                  <span className="inline-flex gap-1">
                                    {pyqAllowed && (
                                      <Button type="button" onClick={() => openPyqs(match.subject, match.chapter, match.knowledgeId)} variant="ghost" className="text-cyan-300">
                                        PYQs
                                      </Button>
                                    )}
                                    {match.deck && (
                                      <Button type="button" onClick={() => openDeck(match.deck!)} variant="ghost" className="text-cyan-300">
                                        · Deck
                                      </Button>
                                    )}
                                  </span>
                                ) : (
                                  <Button type="button" onClick={() => { setBoosterMsg(startBooster().message); }} variant="ghost" className="text-cyan-300" disabled={!boosterQuestions.length}>
                                    {boosterQuestions.length ? 'Booster' : ''}
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {pack.plan.aiTip && <p className="mt-3 text-xs text-slate-400 italic">{pack.plan.aiTip}</p>}
                </>
              ) : (
                <p className="text-xs text-slate-500">No plan yet.</p>
              )}
            </div>

            <div className={`${card} flex flex-col`} data-testid="weak-pack-booster">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-amber-400" /> AI Booster test
              </h4>
              {pack.booster && boosterQuestions.length > 0 ? (
                <>
                  <p className="text-sm font-bold text-white">{boosterQuestions.length} questions · {Math.min(90, Math.max(10, boosterQuestions.length * 3))} min</p>
                  <ul className="mt-2 space-y-1 text-xs text-slate-400">
                    {pack.items.map((it) => (
                      <li key={it.key} className="flex justify-between gap-2">
                        <span className="truncate">{it.chapter}</span>
                        <span className="text-slate-500">{pack.booster?.perTopic[it.key] || 0} Q</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-slate-500">
                    Real {currentExam} bank questions with official answer keys, picked from your weak chapters. Nothing here is model-written.
                  </p>
                  <Button variant="primary" onClick={() => setBoosterMsg(startBooster().message)} className="mt-auto" fullWidth data-testid="weak-pack-start-booster">
                    <Play className="w-4 h-4" /> Start booster
                  </Button>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  The installed {currentExam} bank has no questions tagged with these chapters yet. Install more banks or practise from the PYQ explorer.
                </p>
              )}
              {boosterMsg && <p className="mt-2 text-xs text-amber-200">{boosterMsg}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeakTopicPack;
