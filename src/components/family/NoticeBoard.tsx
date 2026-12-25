import React from 'react';
import { formatAppDate } from '../../lib/appDate';
import { fetchNotices } from '../../services/campusFamilyService';
import { MobileBadge, MobileButton, MobileCard, MobileSectionTitle, MOBILE_TONES, type MobileTone } from '../mobile/MobileLayout';
import { DeskNote, DeskRow, FamilyDesk, useDesk } from './FamilyUi';

/** Notices for the reader's own batch. Nothing is drawn when there are none. */
export function NoticeBoard({ tone, childId }: { tone: MobileTone; childId?: string | null }) {
  const { data, error } = useDesk((user) => fetchNotices(user, childId), `notices|${childId || ''}`);
  const [all, setAll] = React.useState(false);
  const notices = data?.notices || [];
  if (!notices.length && !error) return null;
  return (
    <FamilyDesk tone={tone}>
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle action={notices.length ? <MobileBadge>{notices.length}</MobileBadge> : null}>School notices</MobileSectionTitle>
        <DeskNote note={error ? { ok: false, text: error, quiet: true } : null} />
        <ul>
          {(all ? notices : notices.slice(0, 3)).map((notice) => (
            <DeskRow key={notice.id}>
              <h3 className="text-xs font-bold">{notice.title}</h3>
              <p className="mt-0.5 whitespace-pre-line break-words text-xs">{notice.body}</p>
              <p className={`mt-1 sc-text-10 ${MOBILE_TONES[tone].muted}`}>
                {[notice.authorName, formatAppDate(notice.createdAt), notice.batchName].filter(Boolean).join(' · ')}
              </p>
            </DeskRow>
          ))}
        </ul>
        {notices.length > 3 && (
          <MobileButton variant="ghost" full onClick={() => setAll(!all)}>{all ? 'Show latest only' : `Show all ${notices.length}`}</MobileButton>
        )}
      </MobileCard>
    </FamilyDesk>
  );
}
