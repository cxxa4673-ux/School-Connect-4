import React, { useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileField, MOBILE_TONES } from '../mobile/MobileLayout';
import { userFacingMessage } from '../../lib/userFacingError';
import { BookOpen, Building2, FileUp, GraduationCap, Link2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InstituteDesignation, Institution } from '../../types';
import { DESIGNATION_LABELS, INSTITUTE_DESIGNATIONS, hasCampusCap } from '../../lib/designations';
import { ExamClassManager } from '../admin/ExamClassManager';
import { SyllabusStudio } from '../admin/SyllabusStudio';
import { BulkContentUpload } from '../admin/BulkContentUpload';
import { QuestionBankManager } from '../admin/QuestionBankManager';
import { SyllabusMappingPanel } from '../admin/SyllabusMappingPanel';
import InstitutionAffiliationPanel from './InstitutionAffiliationPanel';
import { InstitutionPageHead, Panel } from './InstitutionUi';

type SettingsSection = 'profile' | 'exams' | 'syllabus' | 'bulk' | 'bank' | 'affiliation';

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: React.ElementType; cap?: 'C6' | 'C1' | 'C3' }> = [
  { id: 'profile', label: 'Campus profile', icon: Building2 },
  { id: 'exams', label: 'Exams & classes', icon: GraduationCap, cap: 'C6' },
  { id: 'syllabus', label: 'Syllabus', icon: BookOpen, cap: 'C1' },
  { id: 'bulk', label: 'Bulk content', icon: FileUp, cap: 'C3' },
  { id: 'bank', label: 'Question bank', icon: BookOpen, cap: 'C3' },
  { id: 'affiliation', label: 'Affiliation', icon: Link2 },
];

/**
 * Campus settings.
 *
 * The profile block is native — it is a form over `updateInstitution`, which
 * already validates and audits. The four authoring tools below it are the dense
 * admin widgets the console has had all along; they keep their logic and render
 * through the `.inst-legacy` bridge so the campus has ONE menu, one header and
 * one palette, even while those tools are still being re-skinned panel by panel.
 */
const InstitutionSettings: React.FC = () => {
  const { institution, currentUser, updateInstitution, changeInstituteDesignation } = useApp();
  const [section, setSection] = useState<SettingsSection>('profile');
  const [form, setForm] = useState<
    Pick<Institution, 'name' | 'type' | 'city' | 'contactEmail' | 'contactPhone'> & {
      /** Kept as a string so an empty box means "not recorded", not 1970. */
      establishedYear: string;
    }
  >({
    name: institution.name || '',
    type: institution.type || 'School',
    city: institution.city || '',
    contactEmail: institution.contactEmail || '',
    contactPhone: institution.contactPhone || '',
    establishedYear: institution.establishedYear ? String(institution.establishedYear) : '',
  });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [designation, setDesignation] = useState<InstituteDesignation>(
    currentUser.instituteDesignation || 'principal',
  );
  const [designationBusy, setDesignationBusy] = useState(false);
  const isMobileViewport = useIsMobileViewport();

  const canProfile = hasCampusCap(currentUser, 'C6');

  const saveProfile = (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setMessage({ ok: false, text: 'A campus needs a name.' });
      return;
    }
    if (name.length > 120) {
      setMessage({ ok: false, text: 'Keep the campus name under 120 characters.' });
      return;
    }
    // Same rule the onboarding wizard applies: an address that cannot receive
    // mail is not a contact address. The old console let any string through
    // here, which was a way around the wizard's check.
    const email = form.contactEmail.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setMessage({ ok: false, text: 'Please enter a valid contact email address.' });
      return;
    }
    // The founding year is either a real year or absent — never invented.
    const yearText = form.establishedYear.trim();
    const year = yearText ? Number(yearText) : 0;
    const thisYear = new Date().getFullYear();
    if (yearText && (!Number.isInteger(year) || year < 1800 || year > thisYear)) {
      setMessage({ ok: false, text: `Established year must be between 1800 and ${thisYear}.` });
      return;
    }
    updateInstitution({
      name,
      type: form.type,
      city: form.city.trim(),
      contactEmail: email,
      contactPhone: form.contactPhone.trim(),
      establishedYear: year,
    });
    setMessage({ ok: true, text: 'Campus profile saved.' });
  };

  const saveDesignation = async () => {
    setDesignationBusy(true);
    try {
      const result = await changeInstituteDesignation(designation);
      setMessage({ ok: result.ok, text: result.message });
    } catch (err) {
      // A throw left the button disabled with no message at all — the office
      // could not tell whether the campus role had changed.
      setMessage({
        ok: false,
        text: userFacingMessage(String((err as Error)?.message || err), 'Designation save nahi hua. Dobara try karein.'),
      });
    } finally {
      setDesignationBusy(false);
    }
  };

  const visibleSections = SECTIONS.filter((entry) => !entry.cap || hasCampusCap(currentUser, entry.cap));
  // A designation can change while this screen is open (the control below does
  // exactly that). If the new one does not grant the section that was selected,
  // its tab disappears — and the page used to render nothing at all. Fall back
  // to the profile block, which every campus account can see.
  const activeSection = visibleSections.some((entry) => entry.id === section) ? section : 'profile';

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <header className="space-y-1">
        <h1 className="text-lg font-bold">Settings</h1>
        <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>Campus profile, exams, syllabus, uploads and affiliation</p>
      </header>
      {message && <div role={message.ok?'status':'alert'} className={`sc-text-11 rounded-xl border p-2 ${message.ok?'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>{message.text}</div>}
      <MobilePillStrip items={visibleSections.map(entry=>({id:entry.id,label:entry.label,active:activeSection===entry.id}))} onSelect={id=>setSection(id as SettingsSection)} />
      {activeSection === 'profile' ? <MobileCard tone="institution">
        <h2 className="text-sm font-bold">Campus profile</h2>
        <form className="mt-2 space-y-2" onSubmit={saveProfile}>
          <MobileField label="Campus name"><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="{w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]}" /></MobileField>
          <div className="grid grid-cols-2 gap-2">
            <MobileField label="Type"><input value={form.type} onChange={e=>setForm({...form,type:e.target.value as typeof form.type})} className="{w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]}" /></MobileField>
            <MobileField label="City"><input value={form.city} onChange={e=>setForm({...form,city:e.target.value})} className="{w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]}" /></MobileField>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <MobileField label="Contact email"><input value={form.contactEmail} onChange={e=>setForm({...form,contactEmail:e.target.value})} className="{w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]}" /></MobileField>
            <MobileField label="Contact phone"><input value={form.contactPhone} onChange={e=>setForm({...form,contactPhone:e.target.value})} className="{w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]}" /></MobileField>
          </div>
          <MobileField label="Established year"><input value={form.establishedYear} onChange={e=>setForm({...form,establishedYear:e.target.value})} className="{w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]}" /></MobileField>
          <MobileButton tone="institution" full type="submit" disabled={!canProfile}>Save profile</MobileButton>
        </form>
        <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <h3 className="text-sm font-bold">Designation</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['owner','director','principal','coordinator','administrator','teacher'] as const).map(role=>(
              <MobileButton key={role} tone="institution" variant={designation===role?'solid':'ghost'} disabled={designationBusy} onClick={()=>{setDesignation(role);saveDesignation();}}>{role.charAt(0).toUpperCase()+role.slice(1)}</MobileButton>
            ))}
          </div>
        </div>
      </MobileCard> : null}
      {isMobileViewport && activeSection === 'exams' ? <MobileCard tone="institution"><div className="inst-legacy"><ExamClassManager /></div></MobileCard> : null}
      {isMobileViewport && activeSection === 'syllabus' ? <><MobileCard tone="institution"><div className="inst-legacy"><SyllabusStudio /></div></MobileCard><MobileCard tone="institution"><div className="inst-legacy"><SyllabusMappingPanel /></div></MobileCard></> : null}
      {isMobileViewport && activeSection === 'bulk' ? <MobileCard tone="institution"><div className="inst-legacy"><BulkContentUpload /></div></MobileCard> : null}
      {isMobileViewport && activeSection === 'bank' ? <MobileCard tone="institution"><div className="inst-legacy"><QuestionBankManager /></div></MobileCard> : null}
      {isMobileViewport && activeSection === 'affiliation' ? <InstitutionAffiliationPanel embedded /> : null}
    </MobileShell>}<DesktopShell className="h-full">    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Settings"
        sub="The campus, its classes, its syllabus and its question bank."
      />

      {message ? (
        <div className={`notice ${message.ok ? 'notice-ok' : 'notice-bad'}`} role="status">
          {message.text}
        </div>
      ) : null}

      <div className="inst-toolbar" role="tablist" aria-label="Settings sections">
        {visibleSections.map((entry) => {
          const Icon = entry.icon;
          const active = activeSection === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`btn ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setSection(entry.id)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{entry.label}</span>
            </button>
          );
        })}
      </div>

      {activeSection === 'profile' ? (
        <>
          <Panel title="Campus profile" id="inst-settings-profile-title" sub="Printed on papers, letters and the public listing.">
            <form onSubmit={saveProfile} className="inst-stack" style={{ gap: 12 }}>
              <div className="inst-split" style={{ gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label" htmlFor="campus-name">
                    Name
                  </label>
                  <input
                    id="campus-name"
                    className="form-control"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    disabled={!canProfile}
                    maxLength={120}
                  />
                </div>
                <div>
                  <label className="form-label" htmlFor="campus-type">
                    Type
                  </label>
                  <select
                    id="campus-type"
                    className="form-select"
                    value={form.type}
                    onChange={(event) => setForm({ ...form, type: event.target.value as Institution['type'] })}
                    disabled={!canProfile}
                  >
                    <option value="School">School</option>
                    <option value="Coaching Institute">Coaching Institute</option>
                    <option value="Tuition Center">Tuition Center</option>
                  </select>
                </div>
              </div>
              <div className="inst-split" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label" htmlFor="campus-city">
                    City
                  </label>
                  <input
                    id="campus-city"
                    className="form-control"
                    value={form.city}
                    onChange={(event) => setForm({ ...form, city: event.target.value })}
                    disabled={!canProfile}
                  />
                </div>
                <div>
                  <label className="form-label" htmlFor="campus-phone">
                    Phone
                  </label>
                  <input
                    id="campus-phone"
                    className="form-control"
                    value={form.contactPhone}
                    onChange={(event) => setForm({ ...form, contactPhone: event.target.value })}
                    disabled={!canProfile}
                  />
                </div>
              </div>
              <div className="inst-split" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label" htmlFor="campus-established">
                    Established year
                  </label>
                  <input
                    id="campus-established"
                    className="form-control"
                    inputMode="numeric"
                    placeholder="Not recorded"
                    value={form.establishedYear}
                    onChange={(event) => setForm({ ...form, establishedYear: event.target.value })}
                    disabled={!canProfile}
                  />
                  <p className="panel-sub" style={{ margin: '6px 0 0' }}>
                    {/* Honest placeholder: the old banner printed nothing rather
                        than guess a year the admin never gave us. */}
                    {form.establishedYear.trim() ? `Estd. ${form.establishedYear.trim()}` : 'Estd. —'}
                  </p>
                </div>
                <div>
                <label className="form-label" htmlFor="campus-email">
                  Contact email
                </label>
                <input
                  id="campus-email"
                  type="email"
                  className="form-control"
                  value={form.contactEmail}
                  onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
                  disabled={!canProfile}
                />
                </div>
              </div>
              {canProfile ? (
                <div>
                  <button type="submit" className="btn btn-primary">
                    Save profile
                  </button>
                </div>
              ) : (
                <p className="panel-sub">Your designation can read this page but not change it.</p>
              )}
            </form>
          </Panel>

          <Panel
            title="Your designation"
            id="inst-settings-designation-title"
            sub="What this account may do on campus. Changing it changes this console's menu."
          >
            <div className="inst-toolbar" style={{ marginBottom: 0 }}>
              <div className="inst-toolbar-grow">
                <label className="form-label" htmlFor="campus-designation">
                  Designation
                </label>
                <select
                  id="campus-designation"
                  className="form-select"
                  value={designation}
                  onChange={(event) => setDesignation(event.target.value as InstituteDesignation)}
                  disabled={designationBusy}
                >
                  {INSTITUTE_DESIGNATIONS.map((value) => (
                    <option key={value} value={value}>
                      {DESIGNATION_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn btn-primary" onClick={saveDesignation} disabled={designationBusy}>
                {designationBusy ? 'Saving…' : 'Change designation'}
              </button>
            </div>
          </Panel>
        </>
      ) : null}

      {activeSection === 'exams' ? (
        <Panel title="Exams & classes" id="inst-settings-exams-title" sub="The boards, classes and streams this campus teaches.">
          <div className="inst-legacy">
            {!isMobileViewport && <ExamClassManager />}
          </div>
        </Panel>
      ) : null}

      {activeSection === 'syllabus' ? (
        <>
          <Panel title="Syllabus studio" id="inst-settings-syllabus-title" sub="Write the campus syllabus chapter by chapter.">
            <div className="inst-legacy">
              {!isMobileViewport && <SyllabusStudio />}
            </div>
          </Panel>
          <Panel title="Platform chapter mapping" id="inst-settings-mapping-title" sub="Which platform questions belong to which school chapter.">
            <div className="inst-legacy">
              {!isMobileViewport && <SyllabusMappingPanel />}
            </div>
          </Panel>
        </>
      ) : null}

      {activeSection === 'bulk' ? (
        <Panel title="Bulk content" id="inst-settings-bulk-title" sub="Upload a chapter set, a question bank or a PDF in one go.">
          <div className="inst-legacy">
            {!isMobileViewport && <BulkContentUpload />}
          </div>
        </Panel>
      ) : null}

      {activeSection === 'bank' ? (
        <Panel title="Question bank" id="inst-settings-bank-title" sub="This campus's own questions — never the platform's.">
          <div className="inst-legacy">
            {!isMobileViewport && <QuestionBankManager />}
          </div>
        </Panel>
      ) : null}

      {activeSection === 'affiliation' ? (
        <Panel title="Affiliation" id="inst-settings-affiliation-title" sub="Which campus this account is linked to.">
          {!isMobileViewport && <InstitutionAffiliationPanel embedded />}
        </Panel>
      ) : null}
    </div>
  </DesktopShell></>);
};

export default InstitutionSettings;
