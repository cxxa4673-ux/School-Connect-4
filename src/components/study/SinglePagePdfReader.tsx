import { MobileTap } from '../mobile/MobileLayout';
import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ArrowLeft, Bookmark, List, Maximize2, Minimize2, Minus, Plus, X } from 'lucide-react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import './SinglePagePdfReader.css';

export interface PdfChapterEntry { title: string; page: number }
export interface PdfBookChapter { title: string; current: boolean; onOpen: () => void }
export interface PdfAiContext { page: number; totalPages: number; title: string }

/** Renders exactly one PDF page; browser PDF viewer layout preferences cannot change it. */
export function SinglePagePdfReader({ src, title, onSettled, chapters, bookChapters, bookmarkedPages, onToggleBookmark, onAskAi, onClose, initialPage, onPageChange }: {
  src: string;
  title: string;
  onSettled: () => void;
  /** Real table of contents; the drawer is only offered when a list is passed. */
  chapters?: PdfChapterEntry[];
  /** The book's other chapters; choosing one opens that chapter's own PDF. */
  bookChapters?: PdfBookChapter[];
  /** Saved page bookmarks; the toggle is only offered with a handler. */
  bookmarkedPages?: number[];
  onToggleBookmark?: (page: number) => void;
  /** Leaves the full-screen phone reader. */
  onClose?: () => void;
  /** Opens the AI tutor with the page the learner is actually reading. */
  onAskAi?: (context: PdfAiContext) => void;
  /** Page to open on (saved reading position); clamped once the PDF length is known. */
  initialPage?: number;
  /** Reports the page being read so the caller can persist the position. */
  onPageChange?: (page: number, totalPages: number) => void;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(() => (initialPage && initialPage >= 1 ? Math.floor(initialPage) : 1));
  const [failed, setFailed] = useState(false);
  const [fit, setFit] = useState<'width' | 'page'>('width');
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const isMobile = useIsMobileViewport();
  const [readingTheme, setReadingTheme] = useState<'paper' | 'sepia' | 'night'>('paper');
  const [focusMode, setFocusMode] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const reader = useRef<HTMLDivElement>(null);
  const pageArea = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const settled = useRef(onSettled);
  const pageReporter = useRef(onPageChange);
  pageReporter.current = onPageChange;
  useEffect(() => {
    const tp = document?.numPages ?? 0;
    if (tp > 0 && page > tp) setPage(tp);
  }, [page, document]);
  useEffect(() => {
    pageReporter.current?.(page, document?.numPages ?? 0);
  }, [page, document]);
  settled.current = onSettled;

  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    setDocument(null);
    setPage(initialPage && initialPage >= 1 ? Math.floor(initialPage) : 1);
    setZoom(1);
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
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setExpanded(false); return; }
      if (event.key === 'Tab' && reader.current) {
        const focusable = Array.from(reader.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex="0"], iframe'));
        if (!focusable.length) return;
        const active = globalThis.document.activeElement;
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (event.shiftKey && (active === first || !reader.current.contains(active))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (active === last || !reader.current.contains(active))) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [expanded]);

  useEffect(() => {
    if (!document || !canvas.current) return;
    let cancelled = false;
    let renderTask: import('pdfjs-dist').RenderTask | undefined;
    void (async () => {
      try {
        const pdfPage = await document.getPage(page);
        if (cancelled || !canvas.current) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const fitScale = fit === 'page' ? Math.min(size.width / base.width, size.height / base.height) : size.width / base.width;
        const scale = Math.max(0.05, Math.min(fitScale * zoom, 4));
        const viewport = pdfPage.getViewport({ scale });
        // Bound canvas memory even at high zoom on retina displays.
        const outputScale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(16000000 / (viewport.width * viewport.height)));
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
  }, [document, page, size, fit, zoom]);

  if (failed) {
    return (
      <div ref={reader} className="pdf-reader" role={expanded ? 'dialog' : undefined} aria-modal={expanded ? true : undefined} aria-label={title}>
        {expanded && <TemplateButton type="button" onClick={() => setExpanded(false)}>Exit full screen</TemplateButton>}
        <p role="alert" className="p-3 text-sm text-[#1e293b]">Single-page reader could not load this PDF. Browser viewer is shown instead; its page layout depends on your browser. <a href={src} target="_blank" rel="noopener noreferrer" className="underline">Open PDF in new tab</a>.</p>
        <iframe title={title} src={`${src.split('#')[0]}#page=1&view=Fit`} referrerPolicy="no-referrer" className="w-full h-[65vh] bg-white" />
      </div>
    );
  }

  const totalPages = document?.numPages ?? 0;
  const themes = [['paper', 'Paper'], ['sepia', 'Sepia'], ['night', 'Night']] as const;
  const marks = bookmarkedPages || [];

  if (isMobile) {
    const showChrome = !focusMode;
    const last = Math.max(1, totalPages);
    const goTo = (next: number) => { setPage(Math.min(Math.max(1, next), last)); setTocOpen(false); };
    return (
      <div
        ref={reader}
        className="pdf-reader pdf-reader-mobile"
        data-reader-theme={readingTheme}
        data-chrome={showChrome ? 'shown' : 'hidden'}
        role="dialog"
        aria-modal={true}
        aria-label={title}
        onKeyDown={event => { if (event.key === 'Escape') { if (tocOpen) setTocOpen(false); else onClose?.(); } }}
      >
        {showChrome ? (
          <div className="pdf-mobile-chrome">
            <div className="pdf-mobile-top">
              {onClose && <MobileTap aria-label="Close reader" onClick={onClose}><ArrowLeft size={16} /></MobileTap>}
              <div className="pdf-mobile-heading">
                <p className="pdf-mobile-title">{title}</p>
                <p className="pdf-mobile-sub">{page} / {totalPages || '…'} pages</p>
              </div>
              <div className="pdf-mobile-actions">
                {chapters?.length || bookChapters?.length ? (
                  <MobileTap aria-label="Contents" aria-expanded={tocOpen} onClick={() => setTocOpen(v => !v)}><List size={16} /></MobileTap>
                ) : null}
                {onToggleBookmark ? (
                  <MobileTap aria-label="Bookmark" aria-pressed={marks.includes(page)} disabled={!document} onClick={() => onToggleBookmark(page)}><Bookmark size={16} fill={marks.includes(page) ? 'currentColor' : 'none'} /></MobileTap>
                ) : null}
                <MobileTap aria-label="Focus mode" aria-pressed={focusMode} onClick={() => { setFocusMode(true); setTocOpen(false); }}><Maximize2 size={16} /></MobileTap>
              </div>
            </div>
            <div className="pdf-mobile-row">
              <MobileTap aria-label="Previous page" className="pdf-mobile-step" disabled={!document || page <= 1} onClick={() => goTo(page - 1)}>← Prev</MobileTap>
              <input type="range" aria-label="Page" min={1} max={last} value={Math.min(page, last)} onChange={event => setPage(Number(event.target.value))} disabled={!document} />
              <span className="pdf-mobile-count" aria-hidden="true">{page}/{totalPages || '…'}</span>
              <MobileTap aria-label="Next page" className="pdf-mobile-step pdf-mobile-step-next" disabled={!document || page >= totalPages} onClick={() => goTo(page + 1)}>Next →</MobileTap>
            </div>
            <div className="pdf-mobile-row">
              <div className="pdf-mobile-themes" role="group" aria-label="Reading theme">
                {themes.map(([id, label]) => <MobileTap key={id} aria-pressed={readingTheme === id} onClick={() => setReadingTheme(id)}>{label}</MobileTap>)}
              </div>
              <div className="pdf-mobile-zoom">
                <MobileTap aria-label="Zoom out" disabled={!document || zoom <= 0.6} onClick={() => setZoom(z => Math.max(0.6, Math.round((z - 0.2) * 100) / 100))}><Minus size={13} /></MobileTap>
                <span aria-live="polite">{Math.round(zoom * 100)}%</span>
                <MobileTap aria-label="Zoom in" disabled={!document || zoom >= 3} onClick={() => setZoom(z => Math.min(3, Math.round((z + 0.2) * 100) / 100))}><Plus size={13} /></MobileTap>
                <MobileTap aria-label="Fit width" onClick={() => { setFit('width'); setZoom(1); }}>Fit</MobileTap>
              </div>
              {onAskAi ? <MobileTap className="pdf-mobile-ask" onClick={() => onAskAi({ page, totalPages, title })}>Ask AI</MobileTap> : null}
            </div>
          </div>
        ) : (
          <MobileTap className="pdf-mobile-show" onClick={() => { setFocusMode(false); }}><Minimize2 size={14} /> Show Controls</MobileTap>
        )}

        {tocOpen && (
          <div className="pdf-mobile-toc-layer">
            <div className="pdf-mobile-toc" role="dialog" aria-label="Contents and pages">
              <div className="pdf-mobile-toc-head">
                <span>Contents &amp; Pages</span>
                <MobileTap aria-label="Close contents" onClick={() => setTocOpen(false)}><X size={16} /></MobileTap>
              </div>
              <div className="pdf-mobile-toc-body">
                {bookChapters?.length ? <p>Chapters ({bookChapters.length})</p> : null}
                {bookChapters?.map((entry, index) => (
                  <MobileTap key={`book-${index}`} aria-current={entry.current ? 'true' : undefined} onClick={() => { setTocOpen(false); entry.onOpen(); }}><span>{index + 1}. {entry.title}</span></MobileTap>
                ))}
                {chapters?.length ? <p>Contents</p> : null}
                {chapters?.map((entry, index) => (
                  <MobileTap key={`${entry.title}-${index}`} aria-current={entry.page === page ? 'true' : undefined} onClick={() => goTo(entry.page)}><span>{entry.title}</span><span>P.{entry.page}</span></MobileTap>
                ))}
                {marks.length ? <p>Bookmarked pages</p> : null}
                {[...marks].sort((a, b) => a - b).map(mark => (
                  <MobileTap key={`mark-${mark}`} aria-current={mark === page ? 'true' : undefined} onClick={() => goTo(mark)}><span>Page {mark}</span><Bookmark size={13} /></MobileTap>
                ))}
              </div>
            </div>
            <MobileTap className="pdf-mobile-toc-shade" aria-label="Close contents panel" onClick={() => setTocOpen(false)} />
          </div>
        )}

        <div
          ref={pageArea}
          className="pdf-page-area"
          tabIndex={0}
          aria-label="PDF page, scroll to read"
        >
          <div className="pdf-page-inner"><canvas ref={canvas} aria-label={`${title}, page ${page}`} className="pdf-page-canvas" /></div>
        </div>
      </div>
    );
  }

  return (
    <div ref={reader} className={`pdf-reader ${expanded ? 'pdf-reader-expanded' : ''}`} role={expanded ? 'dialog' : undefined} aria-modal={expanded ? true : undefined} aria-label={title}>
      <div className="pdf-toolbar" role="toolbar" aria-label="PDF reader controls">
        <div className="pdf-control-group">
          <TemplateButton type="button" onClick={() => setPage(p => p - 1)} disabled={!document || page <= 1}>Previous page</TemplateButton>
          <span aria-live="polite">Page {page} of {document?.numPages ?? '…'}</span>
          <TemplateButton type="button" onClick={() => setPage(p => p + 1)} disabled={!document || page >= document.numPages}>Next page</TemplateButton>
        </div>
        <div className="pdf-control-group">
          <TemplateButton type="button" aria-label="Zoom out" disabled={!document || zoom <= 0.5} onClick={() => setZoom(z => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}><Minus size={16} /></TemplateButton>
          <span aria-live="polite">{Math.round(zoom * 100)}%</span>
          <TemplateButton type="button" aria-label="Zoom in" disabled={!document || zoom >= 3} onClick={() => setZoom(z => Math.min(3, Math.round((z + 0.25) * 100) / 100))}><Plus size={16} /></TemplateButton>
          <TemplateButton type="button" aria-pressed={fit === 'width'} onClick={() => { setFit('width'); setZoom(1); }}>Fit width</TemplateButton>
          <TemplateButton type="button" aria-pressed={fit === 'page'} onClick={() => { setFit('page'); setZoom(1); }}>Fit page</TemplateButton>
          <TemplateButton type="button" onClick={() => setExpanded(v => !v)} aria-label={expanded ? 'Exit full screen reader' : 'Full screen reader'}>{expanded ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}<span>{expanded ? 'Exit full screen' : 'Full screen'}</span></TemplateButton>
        </div>
      </div>
      <div ref={pageArea} className="pdf-page-area" tabIndex={0} aria-label="PDF page, scroll to read">
        <div className="pdf-page-inner"><canvas ref={canvas} aria-label={`${title}, page ${page}`} className="pdf-page-canvas" /></div>
      </div>
    </div>
  );
}
