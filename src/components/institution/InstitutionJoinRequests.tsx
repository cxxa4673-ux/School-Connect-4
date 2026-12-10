import React from 'react';
import { Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getStorageMode } from '../../lib/config';
import { isDemoUser } from '../../lib/userScope';
import InstitutionAffiliationPanel from './InstitutionAffiliationPanel';
import InstitutionServerInbox from './InstitutionServerInbox';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MOBILE_TONES } from '../mobile/MobileLayout';

/**
 * Students asking to join the campus.
 *
 * The ID-based request list is owned by the campus record. The hosted public-
 * profile inbox is a separate, server-backed flow and must never be queried
 * with a synthetic demo persona. Demo decisions are saved to the demo school
 * only; they do not contact or link a real student account.
 */
const InstitutionJoinRequests: React.FC = () => {
  const { currentUser } = useApp();
  const demo = isDemoUser(currentUser);
  const showServerInbox = !demo && getStorageMode() === 'supabase';
  const isMobileViewport = useIsMobileViewport();

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <header className="space-y-1">
        <h1 className="text-lg font-bold">Join Requests</h1>
        <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>Students asking to join the campus — approve or reject each request.</p>
      </header>
      {demo && <MobileCard tone="institution">
        <div className="text-sm font-bold">Demo mode.</div>
        <p className={`mt-1 sc-text-11 ${MOBILE_TONES.institution.muted}`}>Sample requests are interactive: approve/reject updates this demo roster only; no real student account is linked.</p>
      </MobileCard>}
      <InstitutionAffiliationPanel />
      {showServerInbox ? <InstitutionServerInbox /> : null}
    </MobileShell>}<DesktopShell className="h-full"><div className="inst-stack">
      {demo ? (
        <div className="inst-demo-callout" role="note">
          <Info size={17} aria-hidden="true" />
          <p>
            {demo && <strong>Demo mode.</strong>} Sample requests below are interactive: approve/reject updates this demo roster
            only; no real student account is linked. No outgoing invitations are seeded, and the public-profile server
            inbox appears only for live school accounts.
          </p>
        </div>
      ) : null}
      <InstitutionAffiliationPanel />
      {showServerInbox ? <InstitutionServerInbox /> : null}
    </div></DesktopShell></>);
};

export default InstitutionJoinRequests;
