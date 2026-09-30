import React from 'react';
import type { Question } from '../../types';
import { neetPaperReferences } from '../../lib/neetPaperCatalog';
import { fetchNeetPaperReferences, type NeetPaperReference } from '../../services/neetPyqCatalogService';

/**
 * A dated reference index, never an exam/test or an assertion that a key is
 * verified. The practiceable year cards elsewhere are built ONLY from actual
 * questions_safe rows. A metadata row with 0 bank questions cannot be started.
 */
export const NeetPaperReferences: React.FC<{ questions: Question[] }> = ({ questions }) => {
  const [databasePapers, setDatabasePapers] = React.useState<NeetPaperReference[] | null>(null);
  React.useEffect(() => {
    let active = true;
    void fetchNeetPaperReferences().then((rows) => { if (active && rows) setDatabasePapers(rows); });
    return () => { active = false; };
  }, []);

  const papers = databasePapers
    ? [...new Map([...neetPaperReferences, ...databasePapers].map((paper) => [paper.paperId, paper])).values()]
      .sort((a, b) => b.examDate.localeCompare(a.examDate))
    : [...neetPaperReferences].sort((a, b) => b.examDate.localeCompare(a.examDate));
  const byYear = new Map<number, NeetPaperReference[]>();
  for (const paper of papers) byYear.set(paper.year, [...(byYear.get(paper.year) || []), paper]);
  const bankCounts = new Map<string, number>();
  for (const q of questions) {
    if (q.shiftOrSet) bankCounts.set(q.shiftOrSet, (bankCounts.get(q.shiftOrSet) || 0) + 1);
  }

  return (
    <section aria-label="NEET dated paper references" className="rounded-xl border border-sky-500/30 bg-slate-900 p-3.5 space-y-3">
      <div>
        <h2 className="text-sm font-bold text-sky-200">NEET-UG / AIPMT 2013–2026 · {papers.length} dated paper references</h2>
        <p className="text-[11px] text-slate-300 mt-1">
          Ye dates aur source leads hain, uploaded papers ya verified questions nahin. Printed question-slot
          totals ko uploaded question count na samjhein. Sirf Question Bank mein asli question + options + answer
          + solution aane par hi practice aur custom test mein sawal milenge.
          {databasePapers ? ' Database paper list synced.' : ' Dated reference index shown; database sync not confirmed.'}
        </p>
      </div>
      <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
        {[...byYear.entries()].sort((a, b) => b[0] - a[0]).map(([year, yearPapers]) => {
          const count = yearPapers.reduce((total, paper) => total + (bankCounts.get(paper.shiftOrSet) || 0), 0);
          return (
            <details key={year} className="rounded-lg border border-slate-700/70 bg-slate-800/50" open={year === 2026 ? true : undefined}>
              <summary className="cursor-pointer px-3 py-2 text-xs text-slate-100 font-semibold">
                {year} · {yearPapers.length} {yearPapers.length === 1 ? 'sitting' : 'sittings'} · {count} tagged bank questions
              </summary>
              <div className="border-t border-slate-700/70 px-3 py-2 space-y-2">
                {yearPapers.map((paper) => {
                  const uploaded = bankCounts.get(paper.shiftOrSet) || 0;
                  return (
                    <div key={paper.paperId} className="text-[11px] text-slate-300 flex flex-wrap gap-x-2 gap-y-1">
                      <span className="font-medium text-slate-100">{paper.examDate} · {paper.historicalExam} · {paper.sitting}</span>
                      {paper.status === 'cancelled' && <span className="text-rose-300 font-bold">CANCELLED (archive)</span>}
                      <span>{uploaded} question{uploaded === 1 ? '' : 's'} in bank{uploaded === 0 ? ' — no practice yet' : ' — not necessarily a complete paper'}</span>
                      <a href={paper.paperSourceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline">Source lead ({paper.sourceKind})</a>
                    </div>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
};
