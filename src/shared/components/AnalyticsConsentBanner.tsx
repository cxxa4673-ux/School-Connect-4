import React, { useState } from 'react';
import {
  getAnalyticsConsent,
  isConsentRequired,
  setAnalyticsConsent,
} from '../../lib/analytics';
import { Button } from '../../components/ui/Button';

export const AnalyticsConsentBanner: React.FC = () => {
  const [isBannerOpen, setIsBannerOpen] = useState<boolean>(
    () => isConsentRequired() && getAnalyticsConsent() === 'unset',
  );

  if (!isBannerOpen) return null;

  // TODO: Expose a matching toggle inside Settings -> Privacy so EU users can
  // flip their choice later without clearing site storage.
  function handleConsentDecision(decision: 'granted' | 'denied') {
    setAnalyticsConsent(decision);
    setIsBannerOpen(false);
  }

  return (
    <aside
      aria-label="Privacy preference"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-slate-700 bg-slate-900/95 p-4 text-slate-200 shadow-2xl"
    >
      <p className="text-xs leading-relaxed text-slate-300">
        We use privacy-friendly usage analytics to improve study tools and mock test reliability.
        You can accept or decline optional analytics at any time.
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => handleConsentDecision('denied')}>
          Decline
        </Button>
        <Button variant="primary" onClick={() => handleConsentDecision('granted')}>
          Accept
        </Button>
      </div>
    </aside>
  );
};
