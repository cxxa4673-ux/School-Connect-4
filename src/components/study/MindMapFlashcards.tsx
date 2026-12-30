import { useEffect, useRef } from 'react';
import { Menu } from 'lucide-react';
import { TemplateButton } from '../ui/TemplateButton';
import { useOptionalApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';

/**
 * Mind Map tab — "Class XI & XII JEE Master Mind Maps" (standalone design).
 *
 * The design is served from `public/jee-mindmaps.html` (110 chapters,
 * 4-level sketch mind maps, library, notes drawer, rapid quiz and
 * flashcards — markup, styles, content data and script in one file). This
 * view only frames it full-size, so what students see is the supplied
 * design, with the small in-file fixes noted there (library-first landing,
 * class-based dark mode, `__mmSetTheme` host hook).
 *
 * Landing behaviour: the tab opens on the design's own library (chapter
 * picker), not on a preselected chapter. The document itself now guarantees
 * this (library visible on first paint, `openLibrary()` early in init with
 * each init step isolated); the load handler below re-invokes the document's
 * own `openLibrary()` as a belt-and-braces guarantee, with a direct
 * `#library-modal` unhide fallback. All paths are guarded so a
 * cross-origin or script-blocked embed degrades to the document's own
 * Browse button rather than throwing here.
 *
 * Sidebar: the student frame (`StudentNavigationFrame`) reopens the app
 * sidebar from any `button[aria-label="Open navigation"]` inside its
 * content — the previous studio had such a button, the framed document
 * does not, so this wrapper supplies one (bottom-left overlay). Outside
 * that frame the click falls back to the app context's sidebar toggle.
 *
 * Theme: the app theme is pushed into the framed document via its
 * `__mmSetTheme` hook on load and whenever the app theme changes, so
 * night/day follows the app instead of the reader's OS setting.
 *
 * Production note: `vercel.json` carries a dedicated header rule for
 * `/jee-mindmaps.html` (frame-ancestors 'self' + inline-script CSP). Without
 * it, the app-wide `DENY` / `frame-ancestors 'none'` / `script-src 'self'`
 * baseline would refuse to frame the document and block its inline scripts.
 */
export function MindMapFlashcards({ startInWorkspace: _startInWorkspace }: { startInWorkspace?: boolean } = {}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const optionalApp = useOptionalApp();
  const optionalTheme = useOptionalTheme();
  const appTheme = optionalTheme?.theme;

  const frameWindow = () =>
    frameRef.current?.contentWindow as
      | (Window & { openLibrary?: () => void; __mmSetTheme?: (t: string) => void })
      | null
      | undefined;

  // Keep the framed design in step with the app theme (on load the handler
  // below applies it too; before load this is a no-op).
  useEffect(() => {
    try {
      frameWindow()?.__mmSetTheme?.(appTheme ?? 'dark');
    } catch {
      // Not loaded yet or cross-origin: onLoad applies the current theme.
    }
  }, [appTheme]);

  const handleLoad = () => {
    try {
      frameWindow()?.__mmSetTheme?.(appTheme ?? 'dark');
    } catch {
      // Fall through: library opening below does not depend on theme sync.
    }
    try {
      frameWindow()?.openLibrary?.();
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
    <div className="relative h-full w-full min-h-0">
      <iframe
        ref={frameRef}
        onLoad={handleLoad}
        title="Class XI & XII JEE Master Mind Maps — 110 chapters"
        src="/jee-mindmaps.html"
        style={{ display: 'block', width: '100%', height: '100%', border: 0, background: '#faf8f3' }}
      />
      <TemplateButton
        type="button"
        aria-label="Open navigation"
        title="Open navigation"
        className="absolute bottom-3 left-3 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white/90 leading-none text-slate-700 shadow-md backdrop-blur transition hover:border-sky-500 hover:text-sky-600 dark:border-slate-600 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:text-sky-300"
        onClick={() => {
          try {
            optionalApp?.toggleSidebar?.();
          } catch {
            // The student frame's capture handler owns this button there;
            // outside the frame there may be no sidebar to toggle.
          }
        }}
      >
        <Menu size={20} aria-hidden="true" />
      </TemplateButton>
    </div>
  );
}
