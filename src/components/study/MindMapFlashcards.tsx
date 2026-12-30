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
 * Production note: `vercel.json` carries a dedicated header rule for
 * `/jee-mindmaps.html` (frame-ancestors 'self' + inline-script CSP). Without
 * it, the app-wide `DENY` / `frame-ancestors 'none'` / `script-src 'self'`
 * baseline would refuse to frame the document and block its inline scripts.
 */
export function MindMapFlashcards({ startInWorkspace: _startInWorkspace }: { startInWorkspace?: boolean } = {}) {
  return (
    <div style={{ height: '100%', width: '100%', minHeight: 0 }}>
      <iframe
        title="Class XI & XII JEE Master Mind Maps — 110 chapters"
        src="/jee-mindmaps.html"
        style={{ display: 'block', width: '100%', height: '100%', border: 0, background: '#faf8f3' }}
      />
    </div>
  );
}
