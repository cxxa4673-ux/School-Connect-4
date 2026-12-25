import React from 'react';
import { Check, Link2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  buildMappingReport,
  mappingProgress,
  suggestChapter,
  type MappingRow,
} from '../../lib/syllabusMapping';
import type { SyllabusChapter } from '../../types';
import { Button } from '../ui/Button';

/**
 * Mapping the free text a teacher typed onto the syllabus the school buys.
 *
 * "Ray Optics", "ray optics" and "Ray Optics & Instruments" are one chapter and
 * three rows in every report. The fix is one confirmation per row, with the
 * score and the target visible — never a bulk "merge everything above 70%",
 * because a wrong merge silently rewrites a school's history.
 *
 * The panel only proposes. `mapQuestionChapter` writes the id and the official
 * name onto the questions, so the coverage chips and this screen agree after
 * one click.
 */
export interface SyllabusMappingPanelProps {
  onFlash?: (text: string, kind?: 'success' | 'error') => void;
}

import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileSelect, MOBILE_TONES } from '../mobile/MobileLayout';
export const SyllabusMappingPanel: React.FC<SyllabusMappingPanelProps> = ({ onFlash }) => {
  const { questions, syllabus, currentUser, mapQuestionChapter } = useApp();
  const institutionId = currentUser.institutionId || null;

  const [picked, setPicked] = React.useState<Record<string, string>>({});
  const [dismissed, setDismissed] = React.useState<Record<string, true>>({});
  const isMobileViewport = useIsMobileViewport();

  const rows = React.useMemo(
    () => buildMappingReport(questions, syllabus, { institutionId }),
    [questions, syllabus, institutionId],
  );
  const visible = React.useMemo(
    () => rows.filter((row) => !dismissed[row.text] && row.status !== 'already_mapped'),
    [rows, dismissed],
  );
  const progress = React.useMemo(() => mappingProgress(rows), [rows]);

  const targetFor = (row: MappingRow): SyllabusChapter | null => {
    const override = picked[row.text];
    if (override) return syllabus.find((chapter) => chapter.id === override) || null;
    return row.target;
  };

  const apply = (row: MappingRow) => {
    const target = targetFor(row);
    if (!target) {
      onFlash?.('Choose a chapter for that row first.', 'error');
      return;
    }
    const changed = mapQuestionChapter(row.text, target);
    if (!changed) {
      onFlash?.('No question was changed — the rows may already point here.', 'error');
      return;
    }
    onFlash?.(`${changed} question${changed === 1 ? '' : 's'} now filed under “${target.name}”.`);
  };

  const applyAllExact = () => {
    const exact = visible.filter((row) => row.status === 'exact' && row.target);
    let total = 0;
    exact.forEach((row) => {
      total += mapQuestionChapter(row.text, row.target as SyllabusChapter);
    });
    onFlash?.(total > 0 ? `${total} question${total === 1 ? '' : 's'} mapped in ${exact.length} chapter${exact.length === 1 ? '' : 's'}.` : 'Nothing left to map automatically.');
  };

  return (<>
    {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold">Chapter Mapping ({visible.length} to map)</h2>
            <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{progress.questionsCovered} of {progress.questionsTotal} questions already point to a syllabus chapter.</p>
            {visible.length === 0 && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>Sab chapters map ho gaye, koi pending row nahi.</p>}
            {visible.map((row) => (
              <div key={row.text} className={`space-y-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><p className="break-words font-semibold">{row.text}</p><p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{row.count} question{row.count === 1 ? '' : 's'} · {row.status}</p></div>
                  <MobileButton tone="admin" variant="plain" onClick={() => setDismissed((prev) => ({ ...prev, [row.text]: true }))} className="shrink-0 !px-1 !py-0 sc-text-10">Skip</MobileButton>
                </div>
                <div className="flex gap-1.5">
                  <MobileSelect tone="admin" value={picked[row.text] || ''} onChange={(e) => setPicked((prev) => ({ ...prev, [row.text]: e.target.value }))} aria-label={`Chapter for ${row.text}`}>
                    <option value="">Choose chapter</option>
                    {syllabus.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.name}</option>)}
                  </MobileSelect>
                  <MobileButton tone="admin" disabled={!picked[row.text]} onClick={() => apply(row)}>Map</MobileButton>
                </div>
              </div>
            ))}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <section aria-labelledby="map-heading" className="space-y-3">
      <div>
        <h2 id="map-heading" className="text-sm font-semibold text-slate-100">
          Chapter mapping
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {progress.questionsCovered} of {progress.questionsTotal} questions already point at a
          syllabus chapter · {progress.total - progress.mapped} distinct name
          {progress.total - progress.mapped === 1 ? '' : 's'} to review. A school&apos;s copy never
          changes the shared syllabus.
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-xs text-slate-400">
          Every chapter name in the bank matches a syllabus row. Nothing to review.
        </p>
      ) : (
        <>
          {visible.some((row) => row.status === 'exact' && row.target) && (
            <Button variant="secondary" onClick={applyAllExact}>
              <Link2 className="w-4 h-4" aria-hidden="true" /> Map {visible.filter((row) => row.status === 'exact').length} exact match
              {visible.filter((row) => row.status === 'exact').length === 1 ? '' : 'es'}
            </Button>
          )}

          <ul className="space-y-2">
            {visible.map((row) => {
              const target = targetFor(row);
              const suggestion = row.target ? null : suggestChapter(row.text, syllabus, { institutionId });
              return (
                <li
                  key={row.text}
                  className="rounded-xl border border-slate-800 bg-slate-900/40 p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-100">{row.text}</span>
                    <span className="chip chip-quiet text-xs">{row.count} question{row.count === 1 ? '' : 's'}</span>
                    <span
                      className={`chip text-xs ${
                        row.status === 'exact'
                          ? 'chip-emerald'
                          : row.status === 'suggested'
                            ? 'chip-marking'
                            : 'chip-quiet'
                      }`}
                    >
                      {row.status === 'exact'
                        ? 'exact name'
                        : row.status === 'suggested'
                          ? `${Math.round(row.score * 100)}% match`
                          : 'no match'}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="text-xs text-slate-400">
                      File under
                      <select
                        className="ml-2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                        value={target?.id || ''}
                        onChange={(event) =>
                          setPicked((prev) => ({ ...prev, [row.text]: event.target.value }))
                        }
                        aria-label={`Syllabus chapter for ${row.text}`}
                      >
                        <option value="">Choose a chapter…</option>
                        {suggestion?.alternatives.length
                          ? suggestion.alternatives.map((entry) => (
                              <option key={entry.chapter.id} value={entry.chapter.id}>
                                {entry.chapter.name} ({Math.round(entry.score * 100)}%)
                              </option>
                            ))
                          : syllabus.map((chapter) => (
                              <option key={chapter.id} value={chapter.id}>
                                {chapter.name}
                              </option>
                            ))}
                      </select>
                    </label>

                    <Button variant="primary" onClick={() => apply(row)} disabled={!target}>
                      <Check className="w-4 h-4" aria-hidden="true" /> Apply
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setDismissed((prev) => ({ ...prev, [row.text]: true }))}
                    >
                      Keep as it is
                    </Button>
                    {row.status === 'suggested' && (
                      <span className="text-xs text-slate-500">
                        <Sparkles className="inline w-3 h-3" aria-hidden="true" /> suggested, not applied
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
    </DesktopShell>
  </>);
};
