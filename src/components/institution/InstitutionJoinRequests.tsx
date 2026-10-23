import React from 'react';
import { getStorageMode } from '../../lib/config';
import InstitutionAffiliationPanel from './InstitutionAffiliationPanel';
import InstitutionServerInbox from './InstitutionServerInbox';

/**
 * Students asking to join the campus.
 *
 * Two doors, both owned by the console now:
 *
 *   • `InstitutionAffiliationPanel` is the consent surface the app has always
 *     had — the SC-INS join request with its privacy-shaped preview and the
 *     batch picker on approval.
 *   • `InstitutionServerInbox` is the hosted inbox for a Supabase deployment,
 *     where a request sent from the PUBLIC profile lives on the student's own
 *     row and can only be read through the service-role endpoint.
 *
 * Local mode only has the first; rendering the second there produced an empty
 * "loading" card next to a real request, which is worse than not showing it.
 * (Before this port the two dark panels were simply dropped inside a wrapper,
 * each with its own copy of the same request.)
 */
const InstitutionJoinRequests: React.FC = () => (
  <div className="inst-stack">
    <InstitutionAffiliationPanel />
    {getStorageMode() === 'supabase' ? <InstitutionServerInbox /> : null}
  </div>
);

export default InstitutionJoinRequests;
