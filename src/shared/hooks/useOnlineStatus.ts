import { useEffect, useState } from 'react';

export function useOnlineStatus(): boolean {
  // NOTE: navigator.onLine only checks the local network interface — hostel
  // captive Wi-Fi portals still report true until an API call times out.
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const markOnline = () => setIsBrowserOnline(true);
    const markOffline = () => setIsBrowserOnline(false);

    window.addEventListener('online', markOnline);
    window.addEventListener('offline', markOffline);
    return () => {
      window.removeEventListener('online', markOnline);
      window.removeEventListener('offline', markOffline);
    };
  }, []);

  return isBrowserOnline;
}
