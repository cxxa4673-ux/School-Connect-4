/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SinglePagePdfReader } from '../SinglePagePdfReader';

const mocks = vi.hoisted(() => ({ getDocument: vi.fn(), getPage: vi.fn(), renderPage: vi.fn() }));
vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: mocks.getDocument }));
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/worker.mjs' }));

// The hook reads window.innerWidth; a 390x844 phone is simulated the same way
// the other mobile suites do it.
const setViewportWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
};
beforeEach(() => setViewportWidth(390));
afterEach(() => { cleanup(); vi.restoreAllMocks(); setViewportWidth(1024); });

function loadThreePagePdf() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
  mocks.renderPage.mockReturnValue({ promise: Promise.resolve(), cancel: vi.fn() });
  mocks.getPage.mockResolvedValue({ getViewport: () => ({ width: 600, height: 900 }), render: mocks.renderPage });
  mocks.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 3, getPage: mocks.getPage }), destroy: vi.fn() });
}

describe('single page PDF reader — mobile', () => {
  it('renders the immersive chrome and scrubs to a page', async () => {
    loadThreePagePdf();
    const { container } = render(<SinglePagePdfReader title="Physics 1" src="/book.pdf" onSettled={() => {}} />);

    await screen.findByText('1 / 3 pages');
    const root = container.querySelector('.pdf-reader-mobile') as HTMLElement;
    expect(root).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Page'), { target: { value: '3' } });
    await screen.findByText('3 / 3 pages');
    await waitFor(() => expect(mocks.getPage).toHaveBeenCalledWith(3));
  });

  it('switches reading themes and hides the chrome in focus mode', async () => {
    loadThreePagePdf();
    const { container } = render(<SinglePagePdfReader title="Physics 1" src="/book.pdf" onSettled={() => {}} />);
    await screen.findByText('1 / 3 pages');
    const root = container.querySelector('.pdf-reader-mobile') as HTMLElement;

    expect(root.dataset.readerTheme).toBe('paper');
    fireEvent.click(screen.getByText('Sepia'));
    expect(root.dataset.readerTheme).toBe('sepia');
    fireEvent.click(screen.getByText('Night'));
    expect(root.dataset.readerTheme).toBe('night');

    fireEvent.click(screen.getByLabelText('Focus mode'));
    expect(root.dataset.chrome).toBe('hidden');
    fireEvent.click(screen.getByText('Show Controls'));
    expect(root.dataset.chrome).toBe('shown');
  });

  it('only offers bookmark, contents and Ask AI when real handlers exist', async () => {
    loadThreePagePdf();
    const onToggleBookmark = vi.fn();
    const onAskAi = vi.fn();
    const { rerender } = render(<SinglePagePdfReader title="Physics 1" src="/book.pdf" onSettled={() => {}} />);
    await screen.findByText('1 / 3 pages');
    expect(screen.queryByLabelText('Bookmark')).toBeNull();
    expect(screen.queryByLabelText('Contents')).toBeNull();
    expect(screen.queryByText('Ask AI')).toBeNull();

    rerender(
      <SinglePagePdfReader
        title="Physics 1"
        src="/book.pdf"
        onSettled={() => {}}
        bookmarkedPages={[1]}
        onToggleBookmark={onToggleBookmark}
        chapters={[{ title: 'Units', page: 2 }]}
        onAskAi={onAskAi}
      />
    );
    fireEvent.click(screen.getByLabelText('Bookmark'));
    expect(onToggleBookmark).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByLabelText('Contents'));
    fireEvent.click(screen.getByText('Units'));
    await screen.findByText('2 / 3 pages');

    fireEvent.click(screen.getByText('Ask AI'));
    expect(onAskAi).toHaveBeenCalledWith({ page: 2, totalPages: 3, title: 'Physics 1' });
  });

  it('can be left, and opens another chapter from the contents', async () => {
    loadThreePagePdf();
    const onClose = vi.fn();
    const onOpen = vi.fn();
    render(<SinglePagePdfReader title="Physics 1" src="/book.pdf" onSettled={() => {}} onClose={onClose} bookChapters={[{ title: 'Motion', current: false, onOpen }]} />);
    await screen.findByText('1 / 3 pages');
    fireEvent.click(screen.getByLabelText('Contents'));
    fireEvent.click(screen.getByText('1. Motion'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText('Close reader'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
