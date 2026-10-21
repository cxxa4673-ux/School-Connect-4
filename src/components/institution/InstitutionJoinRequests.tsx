import React from 'react';
import { UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getStorageMode } from '../../lib/config';
import { JoinRequestsPanel } from '../dashboard/JoinRequestsPanel';
import { AffiliationPanel } from './AffiliationPanel';
import { InstitutionPageHead, Panel } from './InstitutionUi';

/**
 * Students asking to join the campus.
 *
 * Two sources, one screen:
 *
 *   • `AffiliationPanel` is the consent surface the app has always had — the
 *     pending request with its privacy-shaped preview (name, class, exam, city,
 *     masked email; never scores or chats) and the batch picker on approval.
 *   • `JoinRequestsPanel` is the server-backed inbox for a Supabase deployment,
 *     where the request row lives on the student's profile and RLS keeps it
 *     owner-only, so it has to be read through the service-role endpoint.
 *
 * Local mode only has the first; rendering the second there produced an empty
 * "loading" card next to a real request, which is worse than not showing it.
 */
const InstitutionJoinRequests: React.FC = () => {
  const { institution } = useApp();
  const pending = (institution.joinRequests || []).filter((request) => request.status === 'pending');

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Join requests"
        sub={
          pending.length
            ? `${pending.length} waiting for a decision.`
            : 'Nobody is waiting. New requests appear here as students ask.'
        }
        actions={
          <span className="inst-tag-soft">
            <UserPlus size={14} aria-hidden="true" />
            {pending.length} pending
          </span>
        }
      />
      <Panel title="Requests" id="inst-join-title" sub="Approving links the student's account to this campus.">
        <div className="inst-legacy">
          <AffiliationPanel />
        </div>
      </Panel>

      {getStorageMode() === 'supabase' ? (
        <Panel title="Server inbox" id="inst-join-server-title" sub="Requests received by the hosted database.">
          <div className="inst-legacy">
            <JoinRequestsPanel />
          </div>
        </Panel>
      ) : null}
    </div>
  );
};

export default InstitutionJoinRequests;
