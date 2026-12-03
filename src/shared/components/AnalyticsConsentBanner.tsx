import React, { useEffect, useState } from 'react';
import {
  ANALYTICS_CONSENT_CHANGED,
  getAnalyticsConsent,
  isConsentRequired,
  setAnalyticsConsent,
} from '../../lib/analytics';
import { Button } from '../../components/ui/Button';

export const AnalyticsConsentBanner: React.FC = () => {
  const [isBannerOpen, setIsBannerOpen] = useState<boolean>(
    () => isConsentRequired() && getAnalyticsConsent() === 'unset',
  );

  const [sessionOnly, setSessionOnly] = useState(false);
  useEffect(() => {
    const sync = () => setIsBannerOpen(isConsentRequired() && getAnalyticsConsent() === 'unset');
    window.addEventListener(ANALYTICS_CONSENT_CHANGED, sync);
    return () => window.removeEventListener(ANALYTICS_CONSENT_CHANGED, sync);
  }, []);

  if (!isBannerOpen && !sessionOnly) return null;
  function handleConsentDecision(decision: 'granted' | 'denied') {
    const persisted = setAnalyticsConsent(decision);
    setSessionOnly(!persisted);
    setIsBannerOpen(false);
  }

  return (
    <aside
      aria-label="Privacy preference"
      className="fixed bottom-4 right-4 z-[10000] max-w-[calc(100vw-2rem)] sm:max-w-sm rounded-xl border border-slate-700 bg-slate-900/95 p-4 text-slate-200 shadow-2xl"
    >
      {isBannerOpen ? <><p className="text-xs leading-relaxed text-slate-300">
        We use optional usage analytics and performance measurements to improve study tools and reliability.
        You can change your choice at any time in the <a href="/privacy-policy" className="underline">Privacy Policy</a>.
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => handleConsentDecision('denied')}>
          Decline
        </Button>
        <Button variant="primary" onClick={() => handleConsentDecision('granted')}>
          Accept
        </Button>
      </div></> : <div className="text-xs text-slate-300">Your choice applies only to this tab because browser storage is unavailable. <Button variant="ghost" onClick={() => setSessionOnly(false)}>Dismiss</Button></div>}
    </aside>
  );
};
