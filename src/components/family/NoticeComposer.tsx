import React from 'react';
import { NOTICE_AUDIENCES, type NoticeAudience } from '../../lib/campusFamily';
import { formatAppDate } from '../../lib/appDate';
import { fetchNotices, publishNotice, removeNotice } from '../../services/campusFamilyService';
import type { Batch } from '../../types';
import { MobileButton, MobileCard, MobileField, MobileInput, MobilePillStrip, MobileSectionTitle, MobileSelect, MobileTextArea, MOBILE_TONES } from '../mobile/MobileLayout';
import { DeskEmpty, DeskNote, DeskRow, FamilyDesk, useDesk, useDeskAction } from './FamilyUi';

const audienceLabel = (id: string) => NOTICE_AUDIENCES.find((item) => item.id === id)?.label || id;

/** The office writes a notice and sees what is already on the board. */
export function NoticeComposer({ batches, openSignal = 0 }: { batches: Batch[]; /** Raise it to open the form and bring it into view. */ openSignal?: number }) {
  const { user, data, error, loading, reload } = useDesk((who) => fetchNotices(who), 'notices');
  const { busy, note, run } = useDeskAction(reload);
  const [audience, setAudience] = React.useState<NoticeAudience>('all');
  const [batchId, setBatchId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [removing, setRemoving] = React.useState('');
  const muted = MOBILE_TONES.institution.muted;
  const rootRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!openSignal) return;
    setOpen(true);
    rootRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [openSignal]);

  const publish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await run('publish', () => publishNotice(user, { audience, batchId, title, body }), 'Notice published.')) {
      setOpen(false);
      setTitle('');
      setBody('');
    }
  };

  return (
    <FamilyDesk tone="institution">
      <div ref={rootRef} />
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle action={<MobileButton variant={open ? 'ghost' : 'soft'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'New notice'}</MobileButton>}>Campus notices</MobileSectionTitle>
        <DeskNote note={note || (error ? { ok: false, text: error, quiet: true } : null)} />
        {open && <form className="space-y-2.5" onSubmit={publish}>
          <MobilePillStrip items={NOTICE_AUDIENCES.map((item) => ({ ...item, active: item.id === audience }))} onSelect={(id) => setAudience(id as NoticeAudience)} />
          <MobileField label="Batch">
            <MobileSelect value={batchId} onChange={(e) => setBatchId(e.target.value)}>
              <option value="">Whole campus</option>
              {batches.map((batch) => <option key={batch.id} value={String(batch.id)}>{batch.name}</option>)}
            </MobileSelect>
          </MobileField>
          <MobileField label="Title">
            <MobileInput required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </MobileField>
          <MobileField label="Notice">
            <MobileTextArea required rows={4} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
          </MobileField>
          <MobileButton type="submit" full disabled={Boolean(busy) || !title.trim() || !body.trim()}>{busy === 'publish' ? 'Publishing…' : 'Publish notice'}</MobileButton>
        </form>}
        {loading ? <DeskEmpty>Loading notices…</DeskEmpty> : !data?.notices.length && !error ? <DeskEmpty>No notices published yet.</DeskEmpty> : null}
        <ul className="max-h-96 overflow-y-auto">
          {(data?.notices || []).map((notice) => (
            <DeskRow key={notice.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="break-words text-xs font-bold">{notice.title}</h3>
                  <p className={`mt-0.5 line-clamp-2 break-words sc-text-11 ${muted}`}>{notice.body}</p>
                  <p className={`mt-0.5 sc-text-10 ${muted}`}>{[audienceLabel(notice.audience), notice.batchName || 'Whole campus', formatAppDate(notice.createdAt)].join(' · ')}</p>
                </div>
                {removing === notice.id ? (
                  <div className="flex shrink-0 gap-1.5">
                    <MobileButton variant="ghost" onClick={() => setRemoving('')}>Keep</MobileButton>
                    <MobileButton variant="danger" disabled={Boolean(busy)} onClick={() => void run(notice.id, () => removeNotice(user, notice.id), 'Notice removed.').then(() => setRemoving(''))}>Remove</MobileButton>
                  </div>
                ) : (
                  <MobileButton variant="ghost" ariaLabel={`Remove notice ${notice.title}`} onClick={() => setRemoving(notice.id)}>Remove</MobileButton>
                )}
              </div>
            </DeskRow>
          ))}
        </ul>
      </MobileCard>
    </FamilyDesk>
  );
}
