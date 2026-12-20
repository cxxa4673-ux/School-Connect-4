import React, { useEffect, useRef } from 'react';
import { useIsMobileViewport } from './useIsMobileViewport';

export interface NewMobileShellProps {
  role?: 'student' | 'teacher' | 'parent' | 'institution' | 'admin' | string;
  userName?: string;
  schoolConnectId?: string;
  theme?: 'dark' | 'light';
}

const MAX_SYNC_FIELD_LENGTH = 80;

/**
 * The frame renders the profile fields through HTML template strings, so any
 * markup that reaches it becomes live DOM. Strip it at the boundary.
 */
export const sanitizeHostSyncValue = (value?: string) =>
  (value ?? '')
    .replace(/[<>&"'`]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, MAX_SYNC_FIELD_LENGTH);

/**
 * Full-screen drop-in Mobile Shell for School-Connect (< 768px only).
 * Desktop (>= 768px) renders nothing from this component and stays 100% untouched.
 */
export const NewMobileShell: React.FC<NewMobileShellProps> = ({
  role = 'student',
  userName,
  schoolConnectId,
  theme = 'dark',
}) => {
  const isMobile = useIsMobileViewport();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const pushHostSync = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'SC_HOST_SYNC',
        role: sanitizeHostSyncValue(role),
        name: sanitizeHostSyncValue(userName),
        scId: sanitizeHostSyncValue(schoolConnectId),
        theme,
      },
      window.location.origin
    );
  };

  useEffect(() => {
    if (isMobile) pushHostSync();
  }, [isMobile, role, userName, schoolConnectId, theme]);

  if (!isMobile) return null;

  return (
    <div
      data-new-mobile-shell="true"
      className="fixed inset-0 z-[9999] w-screen h-[100dvh] bg-[#070b14] overflow-hidden md:hidden"
    >
      <iframe
        ref={iframeRef}
        src="/mobile-app.html"
        title="School-Connect Mobile"
        onLoad={pushHostSync}
        className="w-full h-full border-0 block"
        allow="microphone; camera; clipboard-write"
      />
    </div>
  );
};

export default NewMobileShell;
