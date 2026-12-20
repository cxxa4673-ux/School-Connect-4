import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Bookmark, BookOpen, List, Maximize2, Minimize2, Minus, Moon, Plus, Sparkles, Sun } from 'lucide-react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import './SinglePagePdfReader.css';

export interface PdfChapterEntry { title: string; page: number }
export interface PdfAiContext { page: number; totalPages: number; title: string }

/** Renders exactly one PDF page; browser PDF viewer layout preferences cannot change it. */
export function SinglePagePdfReader({ src, title, onSettled, chapters, bookmarked, onToggleBookmark, onAskAi }: {
  src: string;
  title: string;
  onSettled: () => void;
  /** Real table of contents; the drawer is only offered when a list is passed. */
  chapters?: PdfChapterEntry[];
  /** Real persisted bookmark state; the toggle is only offered with a handler. */
  bookmarked?: boolean;
  onToggleBookmark?: () => void;
  /** Opens the AI tutor with the page the learner is actually reading. */
  onAskAi?: (context: PdfAiContext) => void;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [fit, setFit] = useState<'width' | 'page'>('width');
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const isMobile = useIsMobileViewport();
  const [readingTheme, setReadingTheme] = useState<'paper' | 'sepia' | 'night'>('paper');
  const [focusMode, setFocusMode] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [tocOpen, setTocOpen] = useState(false);
  const reader = useRef<HTMLDivElement>(null);
  const pageArea = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const settled = useRef(onSettled);
  settled.current = onSettled;

  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    setDocument(null);
    setPage(1);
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
  const themes = [
    { id: 'paper' as const, label: 'Paper', icon: <BookOpen size={15} /> },
    { id: 'sepia' as const, label: 'Sepia', icon: <Sun size={15} /> },
    { id: 'night' as const, label: 'Night', icon: <Moon size={15} /> },
  ];
  const cycleTheme = () => setReadingTheme(current => themes[(themes.findIndex(t => t.id === current) + 1) % themes.length].id);

  if (isMobile) {
    const showChrome = !focusMode || chromeVisible;
    return (
      <div
        ref={reader}
        className="pdf-reader pdf-reader-mobile"
        data-reader-theme={readingTheme}
        data-chrome={showChrome ? 'shown' : 'hidden'}
        role="dialog"
        aria-modal={true}
        aria-label={title}
      >
        {showChrome && (
          <div className="pdf-mobile-top">
            <div className="pdf-mobile-heading">
              <p className="pdf-mobile-title">{title}</p>
              <p className="pdf-mobile-sub">{page} / {totalPages || '…'} pages</p>
            </div>
            <div className="pdf-mobile-actions">
              {chapters?.length ? (
                <button type="button" aria-label="Contents" aria-expanded={tocOpen} onClick={() => setTocOpen(v => !v)}><List size={17} /></button>
              ) : null}
              {onToggleBookmark ? (
                <button type="button" aria-label="Bookmark" aria-pressed={Boolean(bookmarked)} onClick={onToggleBookmark}><Bookmark size={17} /></button>
              ) : null}
              <button type="button" aria-label="Reading theme" onClick={cycleTheme}>{themes.find(t => t.id === readingTheme)?.icon}</button>
              <button type="button" aria-label="Focus mode" aria-pressed={focusMode} onClick={() => { setFocusMode(v => !v); setChromeVisible(true); }}><Maximize2 size={17} /></button>
            </div>
          </div>
        )}

        {tocOpen && chapters?.length ? (
          <div className="pdf-mobile-toc" role="dialog" aria-label="Contents">
            <div className="pdf-mobile-toc-head">
              <span>Contents</span>
              <button type="button" aria-label="Close contents" onClick={() => setTocOpen(false)}>×</button>
            </div>
            <ul>
              {chapters.map((entry, index) => (
                <li key={`${entry.title}-${index}`}>
                  <button
                    type="button"
                    aria-current={entry.page === page ? 'true' : undefined}
                    onClick={() => { setPage(Math.min(Math.max(1, entry.page), totalPages || entry.page)); setTocOpen(false); }}
                  >
                    <span>{entry.title}</span>
                    <span>{entry.page}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div
          ref={pageArea}
          className="pdf-page-area"
          tabIndex={0}
          aria-label="PDF page, scroll to read"
          onClick={() => { if (focusMode) setChromeVisible(v => !v); }}
        >
          <div className="pdf-page-inner"><canvas ref={canvas} aria-label={`${title}, page ${page}`} className="pdf-page-canvas" /></div>
        </div>

        {showChrome && (
          <div className="pdf-mobile-bottom">
            <input
              type="range"
              aria-label="Page"
              min={1}
              max={Math.max(1, totalPages)}
              value={Math.min(page, Math.max(1, totalPages))}
              onChange={event => setPage(Number(event.target.value))}
              disabled={!document}
            />
            <div className="pdf-mobile-controls">
              <button type="button" aria-label="Previous page" disabled={!document || page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <button type="button" aria-label="Next page" disabled={!document || page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</button>
              <span className="pdf-mobile-zoom">
                <button type="button" aria-label="Zoom out" disabled={!document || zoom <= 0.85} onClick={() => setZoom(z => Math.max(0.85, Math.round((z - 0.1) * 100) / 100))}><Minus size={15} /></button>
                <span aria-live="polite">{Math.round(zoom * 100)}%</span>
                <button type="button" aria-label="Zoom in" disabled={!document || zoom >= 1.45} onClick={() => setZoom(z => Math.min(1.45, Math.round((z + 0.1) * 100) / 100))}><Plus size={15} /></button>
              </span>
              {onAskAi ? (
                <button type="button" className="pdf-mobile-ask" onClick={() => onAskAi({ page, totalPages, title })}>
                  <Sparkles size={15} /> Ask AI
                </button>
              ) : null}
            </div>
          </div>
        )}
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
