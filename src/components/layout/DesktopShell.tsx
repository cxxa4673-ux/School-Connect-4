/**
 * DesktopShell — the desktop pane of a role screen.
 *
 * Equivalent to `hidden md:block`, and kept byte-for-byte identical to the
 * wrapper the app has always used, so the desktop layout is unchanged. It is
 * the only survivor of the old mobile design kit: every legacy mobile shell,
 * header, dashboard, pill strip and bottom bar has been deleted, and
 * < 768px is now owned by `NewMobileShell` (`/mobile-app.html`).
 */
import React from 'react';

export function DesktopShell({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`hidden md:block ${className}`}>{children}</div>;
}

export default DesktopShell;
