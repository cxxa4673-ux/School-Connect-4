/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SinglePagePdfReader } from '../SinglePagePdfReader';

const mocks = vi.hoisted(() => ({ getDocument: vi.fn(), getPage: vi.fn(), renderPage: vi.fn() }));
vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: mocks.getDocument }));
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/worker.mjs' }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('single page PDF reader', () => {
  it('renders one page at a time and navigates within bounds', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
    mocks.renderPage.mockReturnValue({ promise: Promise.resolve(), cancel: vi.fn() });
    mocks.getPage.mockResolvedValue({ getViewport: () => ({ width: 600, height: 900 }), render: mocks.renderPage });
    mocks.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 2, getPage: mocks.getPage }), destroy: vi.fn() });
    render(<SinglePagePdfReader title="Chapter" src="/api/ncert/book?src=x#page=1" onSettled={() => {}} />);
    await screen.findByText('Page 1 of 2');
    await waitFor(() => expect(mocks.getPage).toHaveBeenCalledWith(1));
    expect((screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByText('Page 2 of 2');
    await waitFor(() => expect(mocks.getPage).toHaveBeenCalledWith(2));
    expect(screen.getAllByLabelText(/Chapter, page/)).toHaveLength(1);
    expect((screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('fits width by default, supports zoom, fit page and expansion, and responds to resize', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
    let width = 824;
    let height = 524;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => height);
    let resize = () => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resize = callback; }
      observe() {}
      disconnect() {}
    });
    mocks.renderPage.mockReturnValue({ promise: Promise.resolve(), cancel: vi.fn() });
    const getViewport = vi.fn(({ scale }: { scale: number }) => ({ width: 600 * scale, height: 900 * scale }));
    mocks.getPage.mockResolvedValue({ getViewport, render: mocks.renderPage });
    mocks.getDocument.mockReturnValue({ promise: Promise.resolve({ numPages: 1, getPage: mocks.getPage }), destroy: vi.fn() });
    render(<SinglePagePdfReader title="Fit" src="/book.pdf" onSettled={() => {}} />);
    const canvas = await screen.findByLabelText('Fit, page 1');
    await waitFor(() => expect(parseFloat(canvas.style.width)).toBeCloseTo(800));
    expect(parseFloat(canvas.style.height)).toBeCloseTo(1200);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    await waitFor(() => expect(parseFloat(canvas.style.width)).toBeCloseTo(1000));
    expect(screen.getByText('125%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fit page' }));
    await waitFor(() => expect(parseFloat(canvas.style.height)).toBeCloseTo(500));
    fireEvent.click(screen.getByRole('button', { name: 'Full screen reader' }));
    expect(screen.getByLabelText('Fit').className).toContain('pdf-reader-expanded');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Full screen reader' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fit width' }));
    width = 324;
    height = 624;
    act(() => resize());
    await waitFor(() => expect(parseFloat(canvas.style.width)).toBeCloseTo(300));
    expect(parseFloat(canvas.style.height)).toBeCloseTo(450);
    vi.unstubAllGlobals();
  });
  it('proxies archived PDFs and offers browser fallback if loading fails', async () => {
    mocks.getDocument.mockReturnValue({ promise: Promise.reject(new Error('offline')), destroy: vi.fn() });
    const src = 'https://web.archive.org/web/2024id_/https://ncert.nic.in/textbook/pdf/leph101.pdf';
    render(<SinglePagePdfReader title="Chapter" src={src} onSettled={() => {}} />);
    await screen.findByRole('alert');
    expect(mocks.getDocument).toHaveBeenLastCalledWith(expect.objectContaining({ url: expect.stringContaining('/api/ncert/book?archive=1&src=') }));
    expect(screen.getByTitle('Chapter').getAttribute('src')).toBe(`${src}#page=1&view=Fit`);
  });
});
