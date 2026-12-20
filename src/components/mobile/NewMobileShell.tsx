import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp, type AppView } from '../../context/AppContext';
import { useIsMobileViewport } from './useIsMobileViewport';

export interface NewMobileShellProps {
  role?: 'student' | 'teacher' | 'parent' | 'institution' | 'admin' | string;
  userName?: string;
  schoolConnectId?: string;
  theme?: 'dark' | 'light';
}

/**
 * Shell → document view names (`go('…')` inside `public/mobile-app.html`).
 *
 * Only the ids that mean the SAME thing in this app are mapped; anything the
 * shell invents for its own mock screens is ignored, so a tap in the shell can
 * never deep-link the desktop tree into a view it does not have.
 */
const SHELL_VIEW_TO_APP_VIEW: Record<string, AppView> = {
  // Only routes the shell document actually implements (its own `go('…')`
  // targets plus the `switch (state.view)` cases in public/mobile-app.html).
  // Anything else would render the shell's generic list screen, or bounce the
  // desktop tree into a view it does not have.
  dashboard: 'dashboard',
  pyq: 'pyq',
  syllabus: 'syllabus',
  revise: 'revise',
  study: 'study',
  ncert: 'ncert',
  'book-store': 'book-store',
  'test-series': 'test-series',
  history: 'history',
  bookmarks: 'bookmarks',
  chat: 'chat',
  'ai-tools': 'ai-tools',
  'daily-goals': 'daily-goals',
  'mind-map-flashcards': 'mind-map-flashcards',
  analytics: 'analytics',
};

/** App view → the shell screen that mirrors it (same table, reversed). */
const APP_VIEW_TO_SHELL_VIEW: Partial<Record<AppView, string>> = Object.entries(
  SHELL_VIEW_TO_APP_VIEW
).reduce<Partial<Record<AppView, string>>>((acc, [shellView, appView]) => {
  if (!acc[appView]) acc[appView] = shellView;
  return acc;
}, {});

/** `institution_admin` is the data-level role; the shell calls it `institution`. */
export function toShellRole(role?: string | null, platformAdmin = false): string {
  if (platformAdmin) return 'admin';
  const raw = String(role || 'student').toLowerCase();
  if (raw === 'institution_admin' || raw === 'institution') return 'institution';
  if (raw === 'teacher' || raw === 'parent' || raw === 'admin') return raw;
  return 'student';
}

/**
 * Full-screen drop-in Mobile Shell for School-Connect (< 768px only).
 *
 * The shell is a single self-contained document (`public/mobile-app.html`)
 * rendered edge-to-edge in an iframe, so mobile can never inherit a single
 * legacy desktop/mobile style or component from the React tree. Desktop
 * (>= 768px) renders nothing from this component and stays 100% untouched.
 *
 * Host ⇄ shell contract (both directions are additive, the shell works alone):
 *   • `SC_HOST_SYNC`      host → shell: role, display name, SC id, theme, view
 *   • `SC_VIEW_CHANGE`    shell → host: the tab the user just opened, so the
 *                         address bar (and a rotate-to-desktop) lands on the
 *                         same screen instead of resetting to the dashboard
 */
export const NewMobileShell: React.FC<NewMobileShellProps> = ({
  role: roleProp,
  userName,
  schoolConnectId,
  theme: themeProp = 'dark',
}) => {
  const isMobile = useIsMobileViewport();
  const { currentView, setCurrentView, currentUser, platformAdmin } = useApp();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const readyRef = useRef(false);

  // The ThemeProvider is the only writer of `.light` / `.dark` on <html>; the
  // shell mirrors whatever the host currently wears instead of guessing.
  const [hostTheme, setHostTheme] = useState<'dark' | 'light'>(themeProp);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const read = () => setHostTheme(root.classList.contains('light') ? 'light' : 'dark');
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const role = roleProp || toShellRole(currentUser?.role, platformAdmin);

  const pushHostSync = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'SC_HOST_SYNC',
        role,
        name: userName,
        scId: schoolConnectId,
        theme: hostTheme,
        view: APP_VIEW_TO_SHELL_VIEW[currentView],
      },
      window.location.origin
    );
  }, [role, userName, schoolConnectId, hostTheme, currentView]);

  // Push whenever the identity, the theme or the host view changes.
  useEffect(() => {
    if (isMobile) pushHostSync();
  }, [isMobile, pushHostSync]);

  // Shell → host: keep the router in sync with the shell's own navigation.
  useEffect(() => {
    if (!isMobile) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { type?: string; view?: string } | null;
      if (!data || data.type === undefined) return;
      if (data.type === 'SC_SHELL_READY') {
        readyRef.current = true;
        pushHostSync();
        return;
      }
      if (data.type !== 'SC_VIEW_CHANGE' || !data.view) return;
      const next = SHELL_VIEW_TO_APP_VIEW[data.view];
      if (!next || next === currentView) return;
      setCurrentView(next);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isMobile, currentView, setCurrentView, pushHostSync]);

  if (!isMobile) return null;

  return (
    <div
      data-new-mobile-shell="true"
      className="fixed inset-0 z-[9999] h-[100dvh] w-screen overflow-hidden bg-[#020617] md:hidden"
    >
      <iframe
        ref={iframeRef}
        src="/mobile-app.html"
        title="School-Connect Mobile"
        onLoad={pushHostSync}
        className="block h-full w-full border-0"
        allow="microphone; camera; clipboard-write"
      />
    </div>
  );
};

export default NewMobileShell;
