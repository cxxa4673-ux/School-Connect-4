import { useRef } from 'react';

/**
 * Mind Map tab — "Class XI & XII JEE Master Mind Maps" (standalone design).
 *
 * The design is served exactly as provided: the single-file document at
 * `public/jee-mindmaps.html` (110 chapters, 4-level sketch mind maps,
 * library, notes drawer, rapid quiz and flashcards — all of its markup,
 * styles, content data and script live inside that one file). This view
 * only frames it full-size, so what students see is byte-for-byte the
 * supplied design rather than a re-implementation of it.
 *
 * Landing behaviour: the tab opens on the design's own library (chapter
 * picker), not on a preselected chapter. The document's init calls its
 * `openLibrary()` as its last step, but if that step is ever interrupted
 * (e.g. a browser error earlier in init) the reader would land directly
 * on the default chapter map instead. So once the framed document has
 * loaded, this wrapper invokes the document's own `openLibrary()` — and,
 * as a fallback, unhides its `#library-modal` directly. Same-origin
 * framing (see the header exception below) makes both available; every
 * path is guarded so a cross-origin or script-blocked embed degrades to
 * the document's own Browse button rather than throwing here.
 *
 * Production note: `vercel.json` carries a dedicated header rule for
 * `/jee-mindmaps.html` (frame-ancestors 'self' + inline-script CSP). Without
 * it, the app-wide `DENY` / `frame-ancestors 'none'` / `script-src 'self'`
 * baseline would refuse to frame the document and block its inline scripts.
 */
export function MindMapFlashcards({ startInWorkspace: _startInWorkspace }: { startInWorkspace?: boolean } = {}) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  const openLibraryOnLoad = () => {
    try {
      const win = frameRef.current?.contentWindow as
        | (Window & { openLibrary?: () => void })
        | null
        | undefined;
      win?.openLibrary?.();
    } catch {
      // Fall through to the direct unhide below.
    }
    try {
      const modal = frameRef.current?.contentDocument?.getElementById('library-modal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.scrollTop = 0;
      }
    } catch {
      // Cross-origin embed: the document's own Browse Mind Maps button
      // remains the way into the library.
    }
  };

  return (
    <div style={{ height: '100%', width: '100%', minHeight: 0 }}>
      <iframe
        ref={frameRef}
        onLoad={openLibraryOnLoad}
        title="Class XI & XII JEE Master Mind Maps — 110 chapters"
        src="/jee-mindmaps.html"
        style={{ display: 'block', width: '100%', height: '100%', border: 0, background: '#faf8f3' }}
      />
    </div>
  );
}
