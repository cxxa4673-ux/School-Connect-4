import React from 'react';
import { phoneLabel, studentKey, type GuardianContact } from '../../lib/campusFamily';
import { fetchGuardianContacts, saveGuardianContact } from '../../services/campusFamilyService';
import { MobileButton, MobileCard, MobileField, MobileInput, MobileSectionTitle } from '../mobile/MobileLayout';
import { DeskEmpty, DeskNote, FamilyDesk, useDesk, useDeskAction } from './FamilyUi';

/** Saved parent numbers by student ID. Empty while loading or when it fails. */
export function useGuardianPhones(enabled = true): Record<string, string> {
  const { data } = useDesk((who) => fetchGuardianContacts(who), 'contacts', enabled);
  return React.useMemo(() => Object.fromEntries((data?.contacts || []).map((row) => [studentKey(row.studentId), row.phone])), [data]);
}

/** The office keeps one parent number per student. */
export function GuardianContactCard({ studentId, studentName, guardianName = '' }: { studentId: string; studentName: string; guardianName?: string }) {
  const { user, data, error, loading, reload } = useDesk((who) => fetchGuardianContacts(who), 'contacts');
  const { busy, note, run } = useDeskAction(reload);
  const saved = data?.contacts.find((row) => studentKey(row.studentId) === studentKey(studentId));
  const [form, setForm] = React.useState<Pick<GuardianContact, 'guardianName' | 'phone'> | null>(null);

  const save = async (next: GuardianContact, done: string) => {
    if (await run('save', () => saveGuardianContact(user, next), done)) setForm(null);
  };

  return (
    <FamilyDesk tone="institution">
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle
          action={!loading && !error && !form ? (
            <MobileButton variant="soft" onClick={() => setForm({ guardianName: saved?.guardianName || guardianName, phone: saved ? `+${saved.phone}` : '' })}>{saved ? 'Change' : 'Add number'}</MobileButton>
          ) : null}
        >
          Parent’s WhatsApp number
        </MobileSectionTitle>
        <DeskNote note={note || (error ? { ok: false, text: error, quiet: true } : null)} />
        {loading && <DeskEmpty>Loading…</DeskEmpty>}
        {!loading && !error && !form && (
          saved
            ? <p className="text-xs">{saved.guardianName ? `${saved.guardianName} · ` : ''}<a className="font-semibold" href={`tel:+${saved.phone}`}>{phoneLabel(saved.phone)}</a></p>
            : <DeskEmpty>No number saved. WhatsApp messages will ask you to pick the contact.</DeskEmpty>
        )}
        {form && (
          <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void save({ studentId, ...form }, 'Number saved.'); }}>
            <MobileField label="Parent’s name">
              <MobileInput maxLength={120} value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
            </MobileField>
            <MobileField label="Mobile number">
              <MobileInput required type="tel" inputMode="tel" autoComplete="off" placeholder="98765 43210" maxLength={24} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </MobileField>
            <div className="flex flex-wrap gap-2">
              <MobileButton type="submit" disabled={Boolean(busy)}>{busy ? 'Saving…' : 'Save number'}</MobileButton>
              <MobileButton variant="ghost" onClick={() => setForm(null)}>Cancel</MobileButton>
              {saved && <MobileButton variant="danger" disabled={Boolean(busy)} ariaLabel={`Remove the parent number for ${studentName}`} onClick={() => void save({ studentId, guardianName: '', phone: '' }, 'Number removed.')}>Remove</MobileButton>}
            </div>
          </form>
        )}
      </MobileCard>
    </FamilyDesk>
  );
}
