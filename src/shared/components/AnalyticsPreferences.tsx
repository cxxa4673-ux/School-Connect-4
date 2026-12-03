import React, { useEffect, useState } from 'react';
import { ANALYTICS_CONSENT_CHANGED, getAnalyticsConsent, setAnalyticsConsent } from '../../lib/analytics';
import { Button } from '../../components/ui/Button';

/** Browser-level preference is available to guests and every signed-in role. */
export function AnalyticsPreferences({ lang }: { lang: 'en' | 'hi' }) {
  const [choice, setChoice] = useState(getAnalyticsConsent);
  const [sessionOnly, setSessionOnly] = useState(false);
  useEffect(() => {
    const sync = () => setChoice(getAnalyticsConsent());
    window.addEventListener(ANALYTICS_CONSENT_CHANGED, sync);
    return () => window.removeEventListener(ANALYTICS_CONSENT_CHANGED, sync);
  }, []);

  const choose = (next: 'granted' | 'denied') => {
    setSessionOnly(!setAnalyticsConsent(next));
    setChoice(next);
  };
  return <section aria-labelledby="analytics-preference-heading" className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-5">
    <h2 id="analytics-preference-heading" className="text-sm font-bold text-white">{lang === 'hi' ? 'वैकल्पिक analytics की पसंद' : 'Optional analytics preference'}</h2>
    <p className="mt-2 text-xs leading-relaxed text-slate-300">{lang === 'hi' ? 'इस browser पर usage analytics और performance measurements की अनुमति दें या मना करें। आप कभी भी अपनी पसंद बदल सकते हैं।' : 'Allow or decline optional usage analytics and performance measurements on this browser. You can change your choice at any time.'}</p>
    <p role="status" className="mt-2 text-xs text-slate-300">{choice === 'granted' ? (lang === 'hi' ? 'Analytics की अनुमति है।' : 'Analytics allowed.') : choice === 'denied' ? (lang === 'hi' ? 'Analytics बंद है।' : 'Analytics declined.') : (lang === 'hi' ? 'अभी कोई पसंद नहीं चुनी गई है।' : 'No preference saved; default settings apply.')}</p>
    {sessionOnly && <p role="status" className="mt-2 text-xs text-amber-200">{lang === 'hi' ? 'Browser storage बंद है; यह पसंद केवल इस tab में लागू है।' : 'Browser storage is unavailable; this choice applies only to this tab.'}</p>}
    <div className="mt-3 flex flex-wrap gap-2">
      <Button variant={choice === 'granted' ? 'primary' : 'secondary'} aria-pressed={choice === 'granted'} onClick={() => choose('granted')}>{lang === 'hi' ? 'Analytics अनुमति दें' : 'Allow analytics'}</Button>
      <Button variant={choice === 'denied' ? 'primary' : 'secondary'} aria-pressed={choice === 'denied'} onClick={() => choose('denied')}>{lang === 'hi' ? 'Analytics मना करें' : 'Decline analytics'}</Button>
    </div>
  </section>;
}
