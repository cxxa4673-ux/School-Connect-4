import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

/** Renders exactly one PDF page; browser PDF viewer layout preferences cannot change it. */
export function SinglePagePdfReader({ src, title, onSettled }: {
  src: string;
  title: string;
  onSettled: () => void;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const pageArea = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const settled = useRef(onSettled);
  settled.current = onSettled;

  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    setDocument(null);
    setPage(1);
    setFailed(false);
    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const archivePrefix = 'https://web.archive.org/web/2024id_/';
        const url = src.startsWith(archivePrefix)
          ? `/api/ncert/book?archive=1&src=${encodeURIComponent(src.slice(archivePrefix.length).split('#')[0])}`
          : src.split('#')[0];
        loadingTask = pdfjs.getDocument({ url, isEvalSupported: false });
        const pdf = await loadingTask.promise;
        if (!cancelled) setDocument(pdf);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) settled.current();
      }
    })();
    return () => { cancelled = true; void loadingTask?.destroy(); };
  }, [src]);

  useEffect(() => {
    const element = pageArea.current;
    if (!element || failed) return;
    const update = () => {
      // client dimensions include padding; reserve it on both sides of the page.
      setSize({ width: Math.max(1, element.clientWidth - 24), height: Math.max(1, element.clientHeight - 24) });
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [failed]);

  useEffect(() => {
    if (!document || !canvas.current) return;
    let cancelled = false;
    let renderTask: import('pdfjs-dist').RenderTask | undefined;
    void (async () => {
      try {
        const pdfPage = await document.getPage(page);
        if (cancelled || !canvas.current) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(size.width / base.width, size.height / base.height, 2.5);
        const viewport = pdfPage.getViewport({ scale });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const element = canvas.current;
        element.width = Math.floor(viewport.width * outputScale);
        element.height = Math.floor(viewport.height * outputScale);
        element.style.width = `${viewport.width}px`;
        element.style.height = `${viewport.height}px`;
        const context = element.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        renderTask = pdfPage.render({ canvasContext: context, viewport, transform: [outputScale, 0, 0, outputScale, 0, 0] });
        await renderTask.promise;
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; renderTask?.cancel(); };
  }, [document, page, size]);

  return (
    <div className="rounded-xl border border-slate-300 bg-slate-100 overflow-hidden" aria-label={title}>
      {failed ? (
        <>
          <p role="alert" className="p-3 text-sm text-[#1e293b]">Single-page reader could not load this PDF. Browser viewer is shown instead; its page layout depends on your browser. <a href={src} target="_blank" rel="noopener noreferrer" className="underline">Open PDF in new tab</a>.</p>
          <iframe title={title} src={`${src.split('#')[0]}#page=1&view=Fit`} referrerPolicy="no-referrer" className="w-full h-[65vh] bg-white" />
        </>
      ) : (
        <>
          <div className="flex items-center justify-center gap-2 sm:gap-4 p-3 text-sm">
            <button type="button" className="rounded border border-[#64748b] bg-white px-3 py-2 font-semibold text-[#1e293b] hover:bg-[#e2e8f0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369a1] disabled:cursor-not-allowed disabled:bg-[#e2e8f0] disabled:text-[#475569]" onClick={() => setPage(p => p - 1)} disabled={!document || page <= 1}>Previous page</button>
            <span className="font-semibold text-[#1e293b] whitespace-nowrap" aria-live="polite">Page {page} of {document?.numPages ?? '…'}</span>
            <button type="button" className="rounded border border-[#64748b] bg-white px-3 py-2 font-semibold text-[#1e293b] hover:bg-[#e2e8f0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369a1] disabled:cursor-not-allowed disabled:bg-[#e2e8f0] disabled:text-[#475569]" onClick={() => setPage(p => p + 1)} disabled={!document || page >= document.numPages}>Next page</button>
          </div>
          <div ref={pageArea} className="h-[65vh] overflow-hidden flex justify-center items-center bg-slate-200 p-3">
            <canvas ref={canvas} aria-label={`${title}, page ${page}`} className="bg-white shadow" />
          </div>
        </>
      )}
    </div>
  );
}
