/**
 * Research index, NOT published PYQs. Admins can consult/download the 23 date-wise
 * sittings and use a sitting label while entering verified questions. No catalog
 * row is ever sent to the Question Bank or Test Composer as a fake question/test.
 */
import React from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { Button } from '../ui/Button';
import { neetPaperReferences, neetPaperCatalogCsv } from '../../lib/neetPaperCatalog';
import questionTemplateCsv from '../../../data/neet-pyq/question-import-template.csv?raw';
import { fetchNeetPaperReferences, type NeetPaperReference } from '../../services/neetPyqCatalogService';

export { neetPaperReferences } from '../../lib/neetPaperCatalog';

function downloadCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  // In the document (Firefox ignores a detached anchor) and revoked on a later
  // tick (Safari reads the blob after the click handler returns).
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AdminNeetPaperCatalog: React.FC<{
  onSelectPaper: (paper: NeetPaperReference) => void;
}> = ({ onSelectPaper }) => {
  const [open, setOpen] = React.useState(false);
  const [databasePapers, setDatabasePapers] = React.useState<NeetPaperReference[] | null>(null);
  React.useEffect(() => {
    let active = true;
    void fetchNeetPaperReferences().then((rows) => { if (active && rows) setDatabasePapers(rows); });
    return () => { active = false; };
  }, []);
  const papers = databasePapers
    ? [...new Map([...neetPaperReferences, ...databasePapers].map((paper) => [paper.paperId, paper])).values()]
      // `exam_date` is nullable in the DB, and `fetchNeetPaperReferences` passes
      // it through — `null.localeCompare` is a TypeError, which took down this
      // whole admin card the moment one paper had no date. Undated papers sort
      // first rather than pretending to have a date.
      .sort((a, b) => String(a.examDate || '').localeCompare(String(b.examDate || '')))
    : neetPaperReferences;
  return (
    <section className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 text-xs space-y-2.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h4 className="font-bold text-sky-200">NEET-UG / AIPMT 2013–2026 · {papers.length} date-wise papers (metadata)</h4>
          {databasePapers && <p className="text-xs text-emerald-300">Database paper list synced · actual verified questions alag se import karne honge.</p>}
          <p className="text-slate-400 mt-1">
            Reference list only — is CSV mein actual PYQ questions nahi hain. Cancelled originals alag hain; booklet codes alag paper nahi hain.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(!open)}>
          {open ? 'List band karein' : 'Paper list dekhein'}
        </Button>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Button size="sm" onClick={() => downloadCsv('neet-ug-paper-catalog-2013-2026.csv', neetPaperCatalogCsv)}>
          <Download className="w-3.5 h-3.5" /> 23 paper metadata CSV
        </Button>
        <Button size="sm" onClick={() => downloadCsv('neet-ug-question-import-template.csv', questionTemplateCsv)}>
          <Download className="w-3.5 h-3.5" /> Blank question CSV header
        </Button>
      </div>
      {open && (
        <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
          <p className="text-amber-200">Metadata CSV ko Bulk Import mein paste NA karein: wahan sirf verified question + options + sahi answer wali rows chalti hain. “Is paper ke liye Q add karein” sirf exam, year aur paper/sitting tag ko form mein bharta hai — question, options aur answer aapko verified source se khud add karne honge.</p>
          {papers.map((paper) => (
            <div key={paper.paperId} className="rounded-lg bg-slate-900 border border-slate-800 p-2.5 flex items-start justify-between gap-3 flex-wrap">
              <div className="space-y-1 min-w-0">
                <div className="font-semibold text-slate-100">
                  {paper.examDate || 'Date not recorded'} · {paper.historicalExam} · {paper.sitting}{' '}
                  {paper.status === 'cancelled' && <span className="text-rose-300 font-bold">(CANCELLED)</span>}
                </div>
                <p className="text-slate-400">{paper.candidateScope} · <code className="text-sky-200 select-all break-all">{paper.shiftOrSet}</code></p>
                <p className="text-slate-500 font-mono">{paper.paperId}</p>
                <a href={paper.paperSourceUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-300 hover:underline inline-flex gap-1 items-center">
                  Paper source ({paper.sourceKind}) <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {paper.officialNoticeUrl && <>{' · '}<a href={paper.officialNoticeUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-300 hover:underline">Official notice</a></>}
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => onSelectPaper(paper)}
                className="shrink-0"
                title="Exam, year aur paper/sitting tag ke saath question form kholein"
              >
                Is paper ke liye Q add karein
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
