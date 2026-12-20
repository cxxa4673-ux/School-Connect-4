import React, { useEffect, useRef } from 'react';
import { useIsMobileViewport } from './useIsMobileViewport';

export interface NewMobileShellProps {
  role?: 'student' | 'teacher' | 'parent' | 'institution' | 'admin' | string;
  userName?: string;
  schoolConnectId?: string;
  theme?: 'dark' | 'light';
}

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
        role,
        name: userName,
        scId: schoolConnectId,
        theme,
      },
      '*'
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
