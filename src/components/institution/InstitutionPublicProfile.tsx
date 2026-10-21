import React from 'react';
import { Globe } from 'lucide-react';
import { PublicProfilePanel } from '../dashboard/PublicProfilePanel';
import { InstitutionPageHead, Panel } from './InstitutionUi';

/**
 * The public listing, inside the campus console.
 *
 * The panel itself is unchanged — it already owns the validation, the server
 * round trip and the listing lifecycle (off → submitted → listed → verified).
 * Re-writing 323 lines of that to change its colours would be churn with a real
 * chance of losing a rule, so it renders inside the theme's panel and the
 * `.inst-legacy` bridge (see `institutionPortalExtras.css`) maps its slate
 * palette onto the campus surfaces.
 */
const InstitutionPublicProfile: React.FC = () => (
  <div className="inst-stack">
    <InstitutionPageHead
      eyebrow="Campus · School office"
      title="Public profile"
      sub="What a parent sees when they find your campus in the directory."
      actions={
        <span className="inst-tag-soft">
          <Globe size={14} aria-hidden="true" />
          Directory listing
        </span>
      }
    />
    <Panel title="Listing details" id="inst-public-title" sub="Only a listed campus appears in the student-facing directory.">
      <div className="inst-legacy">
        <PublicProfilePanel />
      </div>
    </Panel>
  </div>
);

export default InstitutionPublicProfile;
