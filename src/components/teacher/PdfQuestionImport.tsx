import React from 'react';
import { AlertTriangle, CheckCircle2, FileUp } from 'lucide-react';
import type { ExamType, Question, SubjectName } from '../../types';
import {
  confirmParsedKey,
  parseQuestionSheet,
  pendingCount,
  summariseImport,
  toQuestion,
  type ImportDefaults,
  type ParsedQuestion,
} from '../../lib/pdfQuestions';
import { newId } from '../../lib/teacherRecords';
import { Button } from '../ui/Button';

/**
 * Import a question paper PDF.
 *
 * The paper is a school's existing asset — a Word document printed to PDF, with
 * numbered questions and (usually) a key at the end. Retyping it is the single
 * most expensive thing a teacher does, so this reads the text layer, splits by
 * numbering and pre-fills the key.
 *
 * The rule that shapes the screen: a question without a key is never saved.
 * Blank answer boxes (`Ans. ______`) are common in workbooks, and guessing would
 * put an unanswerable question in front of students. Those rows stay in a
 * VERIFICATION QUEUE right here — the teacher types the key, the row becomes
 * importable, nothing is silently dropped and nothing is silently assumed.
 *
 * Text extraction is dynamic-imported so the PDF engine (~1 MB) never enters
 * the main bundle of a teacher who never imports a paper.
 */
export interface PdfQuestionImportProps {
  defaults: ImportDefaults;
  authorId: string;
  authorName?: string;
  onImport: (questions: Question[]) => void;
  onCancel: () => void;
  onFlash?: (text: string, kind?: 'success' | 'error') => void;
}

type Stage = 'pick' | 'reading' | 'review';

/** Read the text layer of a PDF. Scanned pages have none — we say so. */
async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  // Vite turns the worker module into its own URL; without this pdfjs throws
  // "No GlobalWorkerOptions.workerSrc specified" at runtime.
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default as string;

  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    // Items arrive in reading order for most generators; a newline per item
    // keeps the numbering splitter (line-anchored) working.
    pages.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join('\n')
        .replace(/\n{2,}/g, '\n'),
    );
  }
  await doc.destroy();
  return pages.join('\n');
}

export const PdfQuestionImport: React.FC<PdfQuestionImportProps> = ({
  defaults,
  authorId,
  authorName,
  onImport,
  onCancel,
  onFlash,
}) => {
  const [stage, setStage] = React.useState<Stage>('pick');
  const [pasted, setPasted] = React.useState('');
  const [keyText, setKeyText] = React.useState('');
  const [answerBoxes, setAnswerBoxes] = React.useState(false);
  const [rows, setRows] = React.useState<ParsedQuestion[]>([]);
  const [warnings, setWarnings] = React.useState<string[]>([]);
  const [readError, setReadError] = React.useState<string | null>(null);
  const [keys, setKeys] = React.useState<Record<number, string>>({});

  const runParse = React.useCallback(
    (text: string) => {
      const parsed = parseQuestionSheet(text, { answerBoxes }, keyText);
      setRows(parsed.questions);
      setWarnings(parsed.warnings);
      setKeys({});
      setStage('review');
      if (!parsed.questions.length) onFlash?.('No question found in that text.', 'error');
    },
    [answerBoxes, keyText, onFlash],
  );

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      onFlash?.('Choose a PDF file.', 'error');
      return;
    }
    setStage('reading');
    setReadError(null);
    try {
      const text = await extractPdfText(file);
      if (!text.trim()) {
        setReadError(
          'This PDF has no text layer — it is a scan or a photo. Run it through an OCR tool first, or paste the questions below.',
        );
        setStage('pick');
        return;
      }
      runParse(text);
    } catch (err) {
      setReadError((err as Error)?.message || 'The PDF could not be read.');
      setStage('pick');
    }
  };

  const confirmRow = (row: ParsedQuestion) => {
    const answer = (keys[row.number] || '').trim();
    if (!answer) return;
    setRows((prev) => prev.map((entry) => (entry.number === row.number ? confirmParsedKey(entry, answer) : entry)));
    setKeys((prev) => {
      const next = { ...prev };
      delete next[row.number];
      return next;
    });
  };

  const summary = summariseImport(rows);
  const unresolved = pendingCount(rows);

  const importAll = () => {
    const built = rows
      .map((row) => toQuestion(row, defaults, { id: newId('q'), authorId, authorName }))
      .filter((question): question is Question => Boolean(question));
    if (!built.length) {
      onFlash?.('Nothing is ready to import yet — fill the keys first.', 'error');
      return;
    }
    onImport(built);
    onFlash?.(`${built.length} question${built.length === 1 ? '' : 's'} imported to your bank.`);
  };

  return (
    <div className="gb-card" role="group" aria-label="Import questions from a PDF">
      <div className="gb-row-between">
        <strong className="gb-label-strong">Import from a question paper</strong>
        <Button variant="ghost" onClick={onCancel}>
          Close
        </Button>
      </div>

      {stage === 'pick' && (
        <>
          <p className="gb-field-help">
            Choose the PDF your school already has. Questions are split by their numbering
            (<code className="gb-mono">1.</code>, <code className="gb-mono">2)</code>,{' '}
            <code className="gb-mono">Q3.</code>), options by <code className="gb-mono">(a)–(d)</code>, and the key is
            read from <code className="gb-mono">Ans.</code> right after each question or from a key page.
          </p>

          <label className="gb-field">
            <span className="toolbar-label">PDF file</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="form-control"
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>

          <label className="gb-check-inline">
            <input
              type="checkbox"
              className="gb-check"
              checked={answerBoxes}
              onChange={(event) => setAnswerBoxes(event.target.checked)}
            />
            <span>This paper prints blank answer boxes (workbook style)</span>
          </label>

          <label className="gb-field">
            <span className="toolbar-label">…or paste the text</span>
            <textarea
              className="form-control"
              rows={6}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={'1. A glass slab of thickness 6 cm is placed on a page. The shift is:\n(a) zero\n(b) 2 cm\n(c) 3 cm\n(d) 6 cm\nAns. (b)'}
            />
          </label>

          <label className="gb-field">
            <span className="toolbar-label">Answer key page (optional)</span>
            <textarea
              className="form-control"
              rows={2}
              value={keyText}
              onChange={(event) => setKeyText(event.target.value)}
              placeholder="1. (b)  2. (d)  3. 30"
            />
          </label>

          <div className="gb-form-actions">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => runParse(pasted)}
              disabled={pasted.trim().length < 10}
            >
              <FileUp className="w-4 h-4" aria-hidden="true" /> Read pasted text
            </Button>
          </div>

          {readError && (
            <p className="gb-warn-text" role="alert">
              {readError}
            </p>
          )}
        </>
      )}

      {stage === 'reading' && (
        <p className="gb-field-help" role="status">
          Reading the PDF…
        </p>
      )}

      {stage === 'review' && (
        <>
          <div className="gb-row-between">
            <p className="gb-field-help">
              {summary.total} question{summary.total === 1 ? '' : 's'} found · {summary.ready} ready ·{' '}
              {summary.needsVerification} need a key
              {summary.numerical ? ` · ${summary.numerical} numerical` : ''}
              {summary.multiCorrect ? ` · ${summary.multiCorrect} multi-correct` : ''}
            </p>
            <Button variant="ghost" onClick={() => setStage('pick')}>
              Choose another file
            </Button>
          </div>

          {warnings.length > 0 && (
            <div className="gb-callout" role="status">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>{warnings.slice(0, 3).join(' ')}</span>
            </div>
          )}

          <div className="gb-list">
            {rows.map((row) => (
              <div
                key={row.number}
                className={`gb-question-row${row.needsVerification ? ' is-pending' : ' is-selected'}`}
              >
                <span className="gb-flex1">
                  <span className="gb-item-title">
                    Q{row.number} ·{' '}
                    {row.needsVerification
                      ? 'needs a key'
                      : row.options.length === 0
                        ? `numerical · ${row.numericalAnswer}`
                        : row.correctOptionIndices.length > 1
                          ? `multi · ${row.correctOptionIndices.map((i) => String.fromCharCode(65 + i)).join(', ')}`
                          : `single · ${String.fromCharCode(65 + row.correctOptionIndex)}`}
                  </span>
                  <span className="gb-meta-clamp">{row.stem}</span>
                  {row.options.length > 0 && (
                    <span className="gb-meta-clamp">
                      {row.options
                        .map((option, index) => `${String.fromCharCode(97 + index)}) ${option}`)
                        .join('   ')}
                    </span>
                  )}
                </span>

                {row.needsVerification && (
                  <span className="gb-row">
                    <input
                      className="form-control"
                      style={{ maxWidth: '7rem' }}
                      value={keys[row.number] ?? ''}
                      onChange={(event) =>
                        setKeys((prev) => ({ ...prev, [row.number]: event.target.value }))
                      }
                      placeholder={row.options.length ? 'e.g. (b)' : 'e.g. 30'}
                      aria-label={`Answer for question ${row.number}`}
                    />
                    <Button variant="secondary" onClick={() => confirmRow(row)} disabled={!keys[row.number]?.trim()}>
                      Set key
                    </Button>
                  </span>
                )}
                {!row.needsVerification && (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>

          <div className="gb-form-actions">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="primary" onClick={importAll} disabled={summary.ready === 0}>
              Import {summary.ready} question{summary.ready === 1 ? '' : 's'}
              {unresolved > 0 ? ` (${unresolved} left for later)` : ''}
            </Button>
          </div>
          {unresolved > 0 && (
            <p className="gb-field-help">
              Questions without a key stay out of the bank until you set one here — a student must
              never receive a question nobody can mark.
            </p>
          )}
        </>
      )}
    </div>
  );
};

/** Kept for callers that only need to know what the panel produces. */
export type { ParsedQuestion, ImportDefaults, SubjectName, ExamType };
