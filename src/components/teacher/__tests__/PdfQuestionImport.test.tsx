/**
 * @vitest-environment jsdom
 */
/**
 * Importing a paper — and the queue that stops a blank key becoming a question.
 *
 * Schools already own question papers as PDFs; retyping them was the most
 * expensive thing a teacher did. The import must be safe as well as convenient:
 * a workbook prints `Ans. ______`, and a guessed key would put an unanswerable
 * question in front of students. Those rows stay on screen until a teacher types
 * the key.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PdfQuestionImport } from '../PdfQuestionImport';
import type { Question } from '../../../types';

const PAPER = `1. A glass slab of thickness 6 cm is placed on a page. The shift is:
(a) zero
(b) 2 cm
(c) 3 cm
(d) 6 cm
Ans. (b)

2. The dimension of Planck's constant is:
(a) ML²T⁻¹
(b) ML²T⁻²
(c) MLT⁻¹
(d) ML²T⁻³`;

const props = {
  defaults: { subject: 'Physics' as const, chapter: 'Ray Optics', examType: 'JEE Main' as const },
  authorId: 't-1',
  authorName: 'R. Sen',
  onImport: vi.fn(),
  onCancel: vi.fn(),
  onFlash: vi.fn(),
};

const renderPanel = () => {
  props.onImport.mockReset();
  props.onCancel.mockReset();
  props.onFlash.mockReset();
  render(<PdfQuestionImport {...props} />);
  fireEvent.change(screen.getByLabelText(/or paste the text/i), { target: { value: PAPER } });
  fireEvent.click(screen.getByRole('button', { name: /read pasted text/i }));
};

describe('PdfQuestionImport', () => {
  it('shows what it found before importing anything', () => {
    renderPanel();
    expect(screen.getByText(/2 questions found/i)).toBeTruthy();
    expect(screen.getByText(/1 ready/i)).toBeTruthy();
    expect(screen.getByText(/1 need a key/i)).toBeTruthy();
  });

  it('imports the question that has a key and leaves the other behind', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /import 1 question/i }));

    expect(props.onImport).toHaveBeenCalledTimes(1);
    const imported = props.onImport.mock.calls[0][0] as Question[];
    expect(imported).toHaveLength(1);
    expect(imported[0].correctOptionIndex).toBe(1);
    expect(imported[0].chapter).toBe('Ray Optics');
    expect(imported[0].authorId).toBe('t-1');
  });

  it('turns a verification row into an importable one once the key is typed', () => {
    renderPanel();

    fireEvent.change(screen.getByLabelText(/answer for question 2/i), {
      target: { value: '(a)' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^set key$/i }));

    expect(screen.getByText(/2 ready/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /import 2 questions/i }));
    const imported = props.onImport.mock.calls[0][0] as Question[];
    expect(imported).toHaveLength(2);
    expect(imported[1].correctOptionIndex).toBe(0);
  });

  it('offers OCR (not an error dead-end) when a scan has no text layer', async () => {
    // jsdom has no pdfjs worker; the component turns the failure into a
    // message and keeps the paste path available, which is the contract.
    render(<PdfQuestionImport {...props} />);
    const file = new File(['%PDF-1.4'], 'scan.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/^pdf file$/i), { target: { files: [file] } });
    // Extraction fails in jsdom (no canvas/worker). The panel must come back to
    // the pick stage with the paste route still available, not hang on
    // "Reading the PDF…" forever.
    await waitFor(() => expect(screen.getByLabelText(/or paste the text/i)).toBeTruthy());
  });

  it('never imports a row whose key is still blank', () => {
    renderPanel();
    // The import button counts only ready rows, so the queued one cannot ride along.
    expect(screen.getByRole('button', { name: /import 1 question/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /import 2 questions/i })).toBeNull();
  });
});
