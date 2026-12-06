import React from 'react';
import { Sparkles, History as HistoryIcon, Trash2, Copy, Check, Download, Volume2, RotateCcw, Loader2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import type { StudyLanguageId, StudyToolId } from '../../lib/studyTools';

/**
 * AI Study Tools — the supplied phone design (student/mobile/AIStudyTools.tsx).
 *
 * Design: tool pill row, one "Generate Instant Study Aid" card (subject /
 * level / language selects + topic box + Generate), the generated output card
 * with "Convert to flashcards · Copy notes", then recent generations.
 *
 * Everything is a control over the SAME state the desktop `AIStudyTools`
 * owns — this component holds no copy of the tool list, the subject/level
 * derivation, the quota engine or the result renderer. `resultNode` is the
 * desktop's answer block (quiz cards / flashcard deck / markdown) handed in
 * as a node, so the phone never grows a second answer renderer.
 */

export interface AiStudyToolRow {
  id: StudyToolId;
  label: string;
  hint: string;
}

export interface AiStudyHistoryRow {
  id: string;
  label: string;
  topic: string;
  stale: boolean;
}

export interface AiStudyLangRow {
  id: StudyLanguageId;
  label: string;
}

interface AIStudyToolsMobileProps {
  tools: readonly AiStudyToolRow[];
  toolId: StudyToolId;
  onPickTool: (id: StudyToolId) => void;
  subjects: string[];
  subject: string;
  setSubject: (value: string) => void;
  levels: string[];
  level: string;
  setLevel: (value: string) => void;
  languages: readonly AiStudyLangRow[];
  language: StudyLanguageId;
  setLanguage: (value: StudyLanguageId) => void;
  topic: string;
  setTopic: (value: string) => void;
  examples: string[];
  countable: boolean;
  count: number;
  setCount: (value: number) => void;
  onGenerate: () => void;
  busy: boolean;
  elapsed: number;
  error: string | null;
  resultLabel: string | null;
  resultSubject?: string;
  resultLevel?: string;
  resultProvider?: string;
  resultModel?: string;
  resultTruncated: boolean;
  resultNode: React.ReactNode;
  copied: boolean;
  onCopyResult: () => void;
  onDownload: () => void;
  onSpeak: () => void;
  speaking: boolean;
  history: AiStudyHistoryRow[];
  onOpenHistory: (id: string) => void;
  onClearHistory: () => void;
  emptyHint: string;
  onOpenFlashcards: (() => void) | null;
  flashcardSaved: number | null;
}

export function AIStudyToolsMobile({
  tools, toolId, onPickTool, subjects, subject, setSubject, levels, level, setLevel,
  languages, language, setLanguage, topic, setTopic, examples, countable, count, setCount,
  onGenerate, busy, elapsed, error, resultLabel, resultSubject, resultLevel, resultProvider,
  resultModel, resultTruncated, resultNode, copied, onCopyResult, onDownload, onSpeak, speaking,
  history, onOpenHistory, onClearHistory, emptyHint, onOpenFlashcards, flashcardSaved,
}: AIStudyToolsMobileProps) {
  return (
    <StudentNavigationPortal title="AI Study Tools" active="ai-tools">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <h1 className="flex items-center gap-1.5 text-sm font-bold text-smp-ink">
              <Sparkles size={14} className="text-smp-violet" aria-hidden="true" /> AI Study Tools
            </h1>
            <p className="text-xs text-smp-ink3">{languages.length} languages · answers stay in your history</p>
          </div>

          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="tablist" aria-label="Study tool">
            {tools.map((item) => {
              const active = item.id === toolId;
              return (
                <Button
                  key={item.id}
                  type="button"
                  role="tab"
                  variant="ghost"
                  aria-selected={active}
                  onClick={() => onPickTool(item.id)}
                  className={`smp-btn shrink-0 ${active ? 'smp-btn--primary' : 'smp-btn--outline'}`}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>

          <section className="smp-card smp-card--pad" aria-label="Generate study aid">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-smp-ink">Generate instant study aid</h2>
              <span className="smp-pill smp-pill--violet">AI studio</span>
            </div>
            <p className="mt-0.5 text-xs text-smp-ink3">{tools.find((item) => item.id === toolId)?.hint}</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <label className="smp-field">
                <span className="smp-label">Subject</span>
                <select aria-label="Subject" className="smp-select" value={subject} onChange={(event) => setSubject(event.target.value)}>
                  <option value="">Auto</option>
                  {subjects.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label className="smp-field">
                <span className="smp-label">Level</span>
                <select aria-label="Level" className="smp-select" value={level} onChange={(event) => setLevel(event.target.value)}>
                  {levels.length === 0 && <option value="">Not set</option>}
                  {levels.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <label className="smp-field">
                <span className="smp-label">Language</span>
                <select aria-label="Language" className="smp-select" value={language} onChange={(event) => setLanguage(event.target.value as StudyLanguageId)}>
                  {languages.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}
                </select>
              </label>
              {countable && (
                <label className="smp-field">
                  <span className="smp-label">How many</span>
                  <select aria-label="How many" className="smp-select" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                    {[3, 5, 8, 10, 12, 15].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
            </div>
            <label className="smp-field mt-2">
              <span className="smp-label">Topic</span>
              <input
                className="smp-input"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="e.g. Lenz’s law and eddy currents"
                aria-label="Topic"
              />
            </label>
            {topic.trim() === '' && examples.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {examples.slice(0, 3).map((example) => (
                  <Button key={example} type="button" variant="ghost" className="smp-pill smp-pill--muted" onClick={() => setTopic(example)}>
                    {example}
                  </Button>
                ))}
              </div>
            )}
            <Button
              type="button"
              variant="primary"
              className="smp-btn smp-btn--primary smp-btn--block mt-2.5"
              disabled={busy || topic.trim() === ''}
              onClick={onGenerate}
            >
              {busy ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Sparkles size={13} aria-hidden="true" />}
              {busy ? `Generating… ${elapsed}s` : 'Generate study aid'}
            </Button>
          </section>

          {error && (
            <div role="alert" className="smp-card smp-card--tight text-xs text-smp-red">{error}</div>
          )}

          {resultNode && resultLabel && (
            <section className="smp-card smp-card--pad" aria-label="Generated output">
              <div className="flex items-center justify-between gap-2">
                <span className="smp-pill smp-pill--emerald">Generated · saved to history</span>
                <Button type="button" variant="ghost" className="smp-iconbtn" aria-label={speaking ? 'Building audio' : 'Listen'} onClick={onSpeak} disabled={speaking}>
                  {speaking ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
                </Button>
              </div>
              <h2 className="mt-1 text-sm font-bold text-smp-ink">{resultLabel}</h2>
              <p className="text-xs text-smp-ink3">
                {[resultSubject, resultLevel].filter(Boolean).join(' · ') || 'Your topic'}
                {resultProvider ? ` · ${resultProvider}${resultModel ? ` / ${resultModel}` : ''}` : ''}
              </p>
              {resultTruncated && (
                <p className="smp-note mt-1.5 text-smp-amber">
                  This answer stopped at the output limit — ask for a smaller part of the topic to get all of it.
                </p>
              )}
              <div className="mt-2">{resultNode}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onCopyResult}>
                  {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy notes'}
                </Button>
                {onOpenFlashcards && (
                  <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onOpenFlashcards}>
                    {flashcardSaved ? `${flashcardSaved} cards saved ✓` : 'Open flashcards'}
                  </Button>
                )}
                <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onDownload}>
                  <Download size={12} aria-hidden="true" /> .txt
                </Button>
                <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onGenerate} disabled={busy}>
                  <RotateCcw size={12} aria-hidden="true" /> Again
                </Button>
              </div>
            </section>
          )}

          {!resultNode && !busy && !error && (
            <p className="smp-note">{emptyHint}</p>
          )}

          {history.length > 0 && (
            <section aria-label="Recent generations">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1 text-xs font-bold text-smp-ink3">
                  <HistoryIcon size={12} aria-hidden="true" /> Recent
                </h2>
                <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-red" onClick={onClearHistory}>
                  <Trash2 size={11} aria-hidden="true" /> Clear
                </Button>
              </div>
              <div className="mt-1 space-y-1.5">
                {history.map((entry) => (
                  <Button
                    key={entry.id}
                    type="button"
                    variant="ghost"
                    className="smp-card smp-card--tight w-full text-left"
                    onClick={() => onOpenHistory(entry.id)}
                  >
                    <span className="block text-xs font-bold text-smp-ink2">{entry.label}</span>
                    <span className="block truncate text-xs text-smp-ink3">{entry.topic}</span>
                    {entry.stale && <span className="block text-xs text-smp-amber">Expired — run it again</span>}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default AIStudyToolsMobile;
