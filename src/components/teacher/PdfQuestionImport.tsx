import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileTextArea, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { AlertTriangle, CheckCircle2, FileUp, ScanText } from 'lucide-react';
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
import { forViewer, userFacingMessage } from '../../lib/userFacingError';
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

interface ExtractionResult {
  text: string;
  pages: number;
  /** True when the PDF has no text layer (a scan / photo). */
  empty: boolean;
}

/** Load a PDF once; both the text path and the OCR path need the document. */
async function loadPdf(file: File) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default as string;
  const data = new Uint8Array(await file.arrayBuffer());
  return pdfjs.getDocument({ data, isEvalSupported: false }).promise;
}

/** Read the text layer of a PDF. Scanned pages have none — we say so. */
async function extractPdfText(file: File): Promise<ExtractionResult> {
  const doc = await loadPdf(file);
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
  const total = doc.numPages;
  await doc.destroy();
  const text = pages.join('\n');
  return { text, pages: total, empty: text.replace(/\s/g, '').length < 40 };
}

/**
 * OCR a scanned paper.
 *
 * No text layer means the PDF is a picture of a page — a photo, a scan, a
 * photocopy of a photocopy. That is extremely common in Indian schools, and
 * "retype 40 questions" is the alternative. Tesseract runs IN THE BROWSER, so
 * the paper never leaves the teacher's device and there is no per-page bill.
 *
 * It is slow (roughly 2–4 s per page on a laptop) and its output is messier
 * than a real text layer, which is exactly why the parse goes through the same
 * review screen: every question is shown before it is imported, and a mangled
 * one is visible rather than silently wrong.
 */
async function ocrPdf(
  file: File,
  onProgress: (done: number, total: number, phase: string) => void,
): Promise<ExtractionResult> {
  const doc = await loadPdf(file);
  const tesseract = await import('tesseract.js');
  const total = doc.numPages;
  const worker = await tesseract.createWorker('eng', 1, {
    logger: (message: { status?: string; progress?: number }) => {
      if (message.status === 'recognizing text') {
        onProgress(Math.min(total, Math.max(0, Math.round((message.progress || 0) * total))), total, 'Reading page text…');
      }
    },
  });

  const pages: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      onProgress(pageNumber - 1, total, `Scanning page ${pageNumber} of ${total}…`);
      const page = await doc.getPage(pageNumber);
      // 2× scale: enough resolution for 10-pt text without blowing memory on a
      // 40-page paper. `getViewport` uses the page's own rotation.
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser cannot render the PDF pages.');
      await page.render({ canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas);
      pages.push(String(result.data.text || ''));
      // Release the bitmap before the next page; a big paper otherwise keeps
      // every canvas alive and the tab runs out of memory.
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await worker.terminate().catch(() => undefined);
    // A cleanup failure must never replace the real error (or look like a
    // successful OCR run). Tesseract/pdf.js keep the exception for their own
    // teardown; the caller only needs to know the import failed.
    try {
      await doc.destroy();
    } catch {
      /* already torn down */
    }
  }
  onProgress(total, total, 'Done');
  const text = pages.join('\n');
  return { text, pages: total, empty: text.replace(/\s/g, '').length < 40 };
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
  const [lastFile, setLastFile] = React.useState<File | null>(null);
  const [ocrState, setOcrState] = React.useState<{ done: number; total: number; phase: string } | null>(null);
  const [keys, setKeys] = React.useState<Record<number, string>>({});
  const isMobileViewport = useIsMobileViewport();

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
    setLastFile(file);
    try {
      const extracted = await extractPdfText(file);
      if (extracted.empty) {
        // A scan is not a failure: offer OCR instead of telling the teacher to
        // go and find another tool.
        setReadError(
          `This PDF has no text layer — it is a scan or a photo (${extracted.pages} page${extracted.pages === 1 ? '' : 's'}). You can read it with OCR, or paste the questions below.`,
        );
        setStage('pick');
        return;
      }
      runParse(extracted.text);
    } catch (err) {
      const raw = (err as Error)?.message || '';
      setReadError(
        forViewer(
          raw,
          userFacingMessage(raw, 'The PDF could not be read. Try another file, or paste the questions below.'),
        ),
      );
      setStage('pick');
    }
  };

  const runOcr = async () => {
    if (!lastFile) return;
    setStage('reading');
    setReadError(null);
    setOcrState({ done: 0, total: 1, phase: 'Preparing OCR…' });
    try {
      const extracted = await ocrPdf(lastFile, (done, total, phase) => setOcrState({ done, total, phase }));
      if (extracted.empty) {
        setReadError(
          'OCR could not read any text from this PDF. Try a sharper scan, or paste the questions below.',
        );
        setStage('pick');
        return;
      }
      runParse(extracted.text);
    } catch (err) {
      setReadError(
        `OCR could not run (${userFacingMessage((err as Error)?.message || '', 'engine load failed')}). Check the connection — the OCR engine is downloaded once — or paste the text below.`,
      );
      setStage('pick');
    } finally {
      setOcrState(null);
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone="teacher">
        <MobileSectionTitle tone="teacher">Import from a question paper</MobileSectionTitle>
        {readError && <p className="sc-text-11 text-rose-500" role="alert">{readError}</p>}
        {stage === 'pick' && (
          <>
            <MobileButton tone="teacher" variant="ghost" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'application/pdf'; input.onchange = () => void onFile(input.files?.[0]); input.click(); }}>Choose PDF</MobileButton>
            {lastFile && <MobileButton tone="teacher" variant="ghost" onClick={() => void runOcr()}>OCR scan ({lastFile.name})</MobileButton>}
            <MobileTextArea tone="teacher" rows={4} placeholder="Or paste the question text here" value={pasted} onChange={(event) => setPasted(event.target.value)} />
            <MobileTextArea tone="teacher" rows={2} placeholder="Optional answer key text (e.g. 1-A, 2-C)" value={keyText} onChange={(event) => setKeyText(event.target.value)} />
            <label className="flex items-center gap-2 sc-text-11"><input type="checkbox" checked={answerBoxes} onChange={(e) => setAnswerBoxes(e.target.checked)} /> Answers written in boxes</label>
            <MobileButton tone="teacher" variant="solid" onClick={() => runParse(pasted)} disabled={!pasted.trim()}>Parse questions</MobileButton>
          </>
        )}
        {stage === 'reading' && (
          <p className="sc-text-11" role="status">{ocrState ? `${ocrState.phase} — ${ocrState.done}/${ocrState.total}` : 'Reading PDF…'}</p>
        )}
        {stage === 'review' && (
          <>
            {warnings.map((w) => <p key={w} className="sc-text-11 text-amber-500">{w}</p>)}
            <p className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{summary.total} total · {summary.ready} ready · {unresolved} key{unresolved === 1 ? '' : 's'} to fill</p>
            {rows.map((row) => (
              <MobileRowCard key={row.number} tone="teacher" title={`Q${row.number} · ${row.stem.replace(/<[^>]*>/g, ' ').slice(0, 70)}`} sub={row.needsVerification ? 'Needs a key' : row.options.length === 0 ? `numerical · ${row.numericalAnswer}` : row.correctOptionIndices.length > 1 ? 'multi correct' : 'key set'} right={
                <MobileButton tone="teacher" variant={row.needsVerification ? 'ghost' : 'solid'} onClick={() => confirmRow(row)}>Confirm key</MobileButton>
              }>
                {row.needsVerification && (
                  <MobileInput tone="teacher" placeholder="Answer key (e.g. A)" value={keys[row.number] || ''} onChange={(e) => setKeys((prev) => ({ ...prev, [row.number]: e.target.value }))} />
                )}
              </MobileRowCard>
            ))}
            <MobileButton tone="teacher" variant="solid" onClick={importAll}>Import {rows.length} questions</MobileButton>
          </>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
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
            <div className="gb-callout" role="alert">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span>{readError}</span>
            </div>
          )}

          {readError && lastFile && /no text layer/i.test(readError) && (
            <Button variant="secondary" onClick={() => void runOcr()}>
              <ScanText className="w-4 h-4" aria-hidden="true" /> Read this scan with OCR
            </Button>
          )}
        </>
      )}

      {stage === 'reading' && (
        <p className="gb-field-help" role="status">
          {ocrState
            ? `${ocrState.phase}${ocrState.total > 1 ? ` (${ocrState.done}/${ocrState.total})` : ''}`
            : 'Reading the PDF…'}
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
    </DesktopShell>
  </>);
};

/** Kept for callers that only need to know what the panel produces. */
export type { ParsedQuestion, ImportDefaults, SubjectName, ExamType };
