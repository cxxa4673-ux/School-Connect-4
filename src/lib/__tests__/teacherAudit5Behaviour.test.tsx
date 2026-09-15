/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 5: behavioural correctness.
 * Not "is the control wired" but "does it do the RIGHT thing":
 * subject defaults, badge/list agreement, whether what the teacher creates is
 * actually visible to students, search boxes that filter, empty states,
 * over-long / hostile input, and fields a teacher should not be asked for.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, count } from './auditRecorder';
import { startConsoleCapture, domFingerprint, type CapturedError } from './auditInventory';
import { boot, signupConfirmed, cleanPdfArtifacts, waitForViewSettled } from './sweepUtils';
import type { AppView } from '../../context/AppContext';

const EMAIL = 'audit.teacher5@example.com';
const NAME = 'Rahul Faculty';
const errors: CapturedError[] = [];
const viewRef = { current: 'behaviour' };
const actionRef = { current: 'boot' };
let stopCapture = () => {};

beforeAll(() => { stopCapture = startConsoleCapture(errors, viewRef, actionRef); });
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts(); errors.length = 0;
});
afterEach(() => { cleanup(); vi.clearAllMocks(); cleanPdfArtifacts(); });

async function goTo(view: AppView, settle = 500) {
  await act(async () => {
    window.history.pushState({}, '', `/?view=${view}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 400));
  });
  // FIX: replaced the fixed `settle` sleep with waitForViewSettled() — a lazy
  // chunk can take longer than any constant we pick, and inspecting the spinner
  // instead of the view produced phantom "control is missing" findings.
  await waitForViewSettled();
  if (settle) {
    await act(async () => { await new Promise((r) => setTimeout(r, settle)); });
  }
}

async function asTeacher(subject = 'Physics', opts: { name?: string } = {}) {
  const onboardingName = opts.name || NAME;
  await signupConfirmed('teacher', EMAIL, NAME);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: onboardingName } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement;
  if (sel) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc ' + subject } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Overview|My Batches|Compose Test/i), { timeout: 60000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
}

function labelField(re: RegExp): HTMLElement | null {
  const lab = Array.from(document.querySelectorAll('label')).find((l) => re.test((l.textContent || '').trim()));
  if (!lab) return null;
  const forId = lab.getAttribute('for');
  if (forId) return document.getElementById(forId);
  return (lab.parentElement?.querySelector('input,select,textarea') as HTMLElement) || null;
}
const live = () => JSON.parse(localStorage.getItem('sc_currentUser') || 'null');
const registry = () => {
  const reg = JSON.parse(localStorage.getItem('sc_demo_accounts') || '{}');
  const rec = Object.values(reg).find((r: any) => r?.profile?.email === EMAIL) as any;
  return rec?.profile || null;
};
const bucket = (name: string) => {
  const uid = live()?.id;
  return JSON.parse(localStorage.getItem(`${name}_${uid}`) || localStorage.getItem(name) || '[]');
};

/** Publish one question through the real form and return it. */
async function publishQuestion(text: string, subject: string, chapter: string) {
  await goTo('teacher-create-question');
  const subjSel = labelField(/^Subject$/i) as HTMLSelectElement | null;
  if (subjSel) { fireEvent.change(subjSel, { target: { value: subject } }); await act(async () => { await new Promise((r) => setTimeout(r, 120)); }); }
  const ch = labelField(/Chapter Name/i) as HTMLInputElement | null;
  if (ch) { fireEvent.change(ch, { target: { value: chapter } }); await act(async () => { await new Promise((r) => setTimeout(r, 120)); }); }
  const tp = labelField(/Micro-Topic/i) as HTMLInputElement | null;
  if (tp) { fireEvent.change(tp, { target: { value: 'Audit topic' } }); await act(async () => { await new Promise((r) => setTimeout(r, 120)); }); }
  const qt = labelField(/Question Text/i) as HTMLTextAreaElement | null;
  if (!qt) { record({ severity: 'critical', area: 'form', view: 'teacher-create-question', title: 'Question Text box missing', detail: '' }); return null; }
  fireEvent.change(qt, { target: { value: text } });
  for (let i = 1; i <= 4; i++) {
    const o = labelField(new RegExp(`^Option ${i}$`)) as HTMLInputElement | null;
    if (o) { fireEvent.change(o, { target: { value: `${text} opt${i}` } }); await act(async () => { await new Promise((r) => setTimeout(r, 50)); }); }
  }
  await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
  const pub = Array.from(document.querySelectorAll('button')).find((b) => /Publish to Question Bank/i.test(b.textContent || ''));
  if (!pub) { record({ severity: 'critical', area: 'form', view: 'teacher-create-question', title: 'Publish button missing', detail: '' }); return null; }
  fireEvent.click(pub);
  await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
  const all = bucket('sc_questions');
  return (Array.isArray(all) ? all : []).find((q: any) => q.questionText === text) || null;
}

describe('Teacher account — Phase 5: does it behave correctly?', () => {
  it('5.1 the Syllabus Matrix opens on the teacher’s OWN subject, not a hardcoded one', async () => {
    await asTeacher('Chemistry');
    viewRef.current = 'syllabus';
    await goTo('syllabus', 3000);
    const mainEl = document.querySelector('main');
    // SCOPED TO <main>: the navbar reads "Faculty & Class Batches Portal", which
    // an unscoped /(\w+) Portal/ match picks up instead of the real heading.
    const t = (mainEl?.textContent || '').replace(/\s+/g, ' ');
    const heading = t.match(/(Physics|Chemistry|Mathematics|Biology) Portal/);
    count('syllabus:visited', 1);
    if (heading && heading[1] !== 'Chemistry') {
      record({
        severity: 'major', area: 'wrong-data', view: 'syllabus',
        title: `A CHEMISTRY teacher's "Student Syllabus Mastery Matrix" opens on the ${heading[1]} portal`,
        detail: `The teacher chose Chemistry during onboarding (profile.subject="Chemistry"), but SyllabusTracker reads \`currentUser.department\` — which onboarding never sets — and falls back to the literal string 'Physics'. So every teacher who does not separately set "Department" in the Profile modal starts on the wrong subject's roster.`,
        evidence: `heading="${heading[0]}" profile.subject=${JSON.stringify(live()?.subject)} profile.department=${JSON.stringify(live()?.department)}`,
        location: "src/components/syllabus/SyllabusTracker.tsx — `teacherSubjectPick || (deptValid ? currentUser.department : 'Physics')`",
        expected: 'Chemistry Portal (the subject the teacher actually teaches)',
        actual: `${heading[1]} Portal`,
      });
    } else if (heading) count('syllabus:subject-correct', 1);
    // The subject dropdown on that screen must list the four subjects
    const subjSel = Array.from((mainEl || document).querySelectorAll('select')).find((s) => Array.from(s.querySelectorAll('option')).some((o) => /Chemistry/.test(o.textContent || '')));
    if (!subjSel) {
      record({ severity: 'major', area: 'missing-control', view: 'syllabus', title: 'The teacher syllabus screen has no subject switcher', detail: 'A teacher who teaches two subjects cannot switch the roster.' });
    } else {
      count('syllabus:subject-switcher', 1);
      fireEvent.change(subjSel, { target: { value: 'Biology' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
      const t2 = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!/Biology/.test(t2)) record({ severity: 'major', area: 'form-logic', view: 'syllabus', title: 'Choosing a different subject in the syllabus switcher did not change the screen', detail: t2.slice(0, 250) });
      else count('syllabus:switch-works', 1);
      // does the pick survive leaving and coming back?
      await goTo('teacher-portal'); await goTo('syllabus', 3000);
      const t3 = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
      const h3 = t3.match(/(Physics|Chemistry|Mathematics|Biology) Portal/);
      if (h3 && h3[1] !== 'Biology') {
        record({ severity: 'minor', area: 'state-loss', view: 'syllabus', title: `The subject pick resets to ${h3[1]} when the teacher navigates away and back`, detail: 'teacherSubjectPick is component state, so it is lost on every navigation and never written to the profile.' });
      }
    }
    // search box must filter
    const search = Array.from(document.querySelectorAll('input')).find((i) => /search/i.test((i.placeholder || '') + (i.getAttribute('aria-label') || '')));
    if (search) {
      fireEvent.change(search, { target: { value: 'zzz-no-such-student-zzz' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
      const t4 = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!/no (students|results|matches)|nothing/i.test(t4) && /Enrolled Students/.test(t4)) {
        const m = t4.match(/Enrolled Students in \w+ \((\d+)\)/);
        if (m && Number(m[1]) > 0) record({ severity: 'major', area: 'search', view: 'syllabus', title: 'The student search box did not filter the roster', detail: `Still showing ${m[1]} student(s) for a query that matches nobody.`, evidence: m[0] });
        else count('search:syllabus-ok', 1);
      } else count('search:syllabus-ok', 1);
    }
    expect(true).toBe(true);
  }, 400000);

  it('5.2 a name typed during onboarding survives (it is edited there, not at signup)', async () => {
    await asTeacher('Physics', { name: 'Dr. Ananya Sharma' });
    viewRef.current = 'onboarding-name';
    await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
    const t = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/Dr\. Ananya Sharma/.test(t)) {
      record({ severity: 'critical', area: 'profile-persistence', view: 'teacher-portal', title: 'The name entered during onboarding does not appear anywhere on the Faculty portal', detail: `Screen shows: ${t.slice(0, 250)}`, expected: 'Dr. Ananya Sharma', actual: 'the signup name or nothing' });
    }
    const reg = registry();
    if (reg && reg.name !== 'Dr. Ananya Sharma') {
      record({
        severity: 'critical', area: 'profile-persistence',
        title: `The onboarding name "${reg.name === NAME ? NAME : reg.name}" overwrote/ignored the name the teacher typed in the wizard`,
        detail: 'Step 1 of onboarding asks for "Your Name" and lets the teacher correct it, but completeOnboarding() never writes the corrected value back to the account record — only to this tab. After a sign-out/sign-in the old name is back.',
        evidence: `registry.name=${JSON.stringify(reg.name)} typed="Dr. Ananya Sharma"`,
        location: 'src/context/AppContext.tsx completeOnboarding() — setCurrentUser only, no patchLocalProfileById()',
        expected: 'Dr. Ananya Sharma', actual: String(reg.name),
      });
    } else count('onboarding:name-persisted', 1);
    const auth = await import('../../services/authService');
    await auth.signout(); cleanup();
    const back = await auth.signin(EMAIL, 'Str0ng!passw0rd');
    if (back.ok && back.user?.name !== 'Dr. Ananya Sharma') {
      record({ severity: 'critical', area: 'profile-persistence', title: `After sign-out → sign-in the teacher's name reverted to "${back.user?.name}"`, detail: 'The name corrected during onboarding was lost.', expected: 'Dr. Ananya Sharma', actual: String(back.user?.name) });
    } else if (back.ok) count('onboarding:name-survives-relogin', 1);
    expect(true).toBe(true);
  }, 400000);

  it('5.3 sidebar badges agree with what the screens actually list', async () => {
    await asTeacher('Physics');
    viewRef.current = 'badges';
    await goTo('teacher-portal');
    const side = (document.body.textContent || '').replace(/\s+/g, ' ');
    const batchBadge = side.match(/My Batches & Students\s*(\d+)\s*Batches?/);
    await goTo('teacher-batches');
    const page = (document.body.textContent || '').replace(/\s+/g, ' ');
    const noBatches = /No batches assigned yet/i.test(page);
    if (batchBadge && noBatches) {
      record({ severity: 'major', area: 'wrong-data', view: 'teacher-batches', title: `The sidebar says "${batchBadge[0].trim()}" but the Batches screen says "No batches assigned yet"`, detail: 'The badge counts chat channels of type class_group/student_teacher/parent_teacher while the page counts institution.batches — two different sources, so they disagree.', evidence: `badge="${batchBadge[0]}" page="No batches assigned yet"`, location: 'src/components/layout/Sidebar.tsx teacherBatchCount vs TeacherDashboard batches tab', expected: 'badge and page agree', actual: 'badge shows a count, page shows none' });
    } else count('badges:batches-agree', 1);

    const doubtBadge = side.match(/Doubt Resolution Queue\s*(\d+)\s*open/);
    await goTo('teacher-doubts');
    const dpage = (document.body.textContent || '').replace(/\s+/g, ' ');
    const dcount = dpage.match(/(\d+)\s*Unresolved Doubt/);
    if (doubtBadge && dcount && doubtBadge[1] !== dcount[1]) {
      record({ severity: 'major', area: 'wrong-data', view: 'teacher-doubts', title: `Sidebar doubt badge (${doubtBadge[1]}) disagrees with the queue header (${dcount[1]})`, detail: `${doubtBadge[0]} vs ${dcount[0]}` });
    } else count('badges:doubts-agree', 1);
    expect(true).toBe(true);
  }, 300000);

  it('5.4 what the teacher publishes is actually visible where it should be', async () => {
    await asTeacher('Physics');
    viewRef.current = 'publish-visibility';
    const before = (bucket('sc_questions') || []).length;
    const q = await publishQuestion('Audit visibility question 1', 'Physics', 'Audit Chapter');
    if (!q) { record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-question', title: 'A valid question could not be published at all', detail: 'publishQuestion returned nothing' }); return; }
    const after = (bucket('sc_questions') || []).length;
    if (after !== before + 1) {
      record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-question', title: `Question bank went ${before} → ${after} after publishing one question`, detail: 'Either it was not added or something else was dropped.' });
    } else count('crud:question-count-correct', 1);

    // attribution
    if (!q.authorId) record({ severity: 'major', area: 'data-integrity', view: 'teacher-create-question', title: 'The published question has no authorId', detail: JSON.stringify(q).slice(0, 300), expected: `authorId = ${live()?.id}`, actual: 'missing' });
    if (!q.teacherId) record({ severity: 'minor', area: 'data-integrity', view: 'teacher-create-question', title: 'The published question sets no teacherId', detail: 'Other screens filter on q.teacherId === currentUser.id (e.g. the Faculty Overview "Total Questions Curated" counter uses authorId OR teacherId), so attribution is inconsistent across the app.', evidence: JSON.stringify({ authorId: q.authorId, teacherId: q.teacherId }) });

    // Faculty Overview counter
    await goTo('teacher-portal');
    const t = (document.body.textContent || '').replace(/\s+/g, ' ');
    const curated = t.match(/Total Questions Curated:\s*(\d+)/);
    if (curated && Number(curated[1]) < 1) {
      record({ severity: 'major', area: 'wrong-data', view: 'teacher-portal', title: `"Total Questions Curated" still reads ${curated[1]} after publishing a question`, detail: 'The stat does not count what the teacher just created.', evidence: curated[0] });
    } else if (curated) count('stats:curated-count-updates', 1);
    const learners = t.match(/Active Learners:\s*([\d,]+)\s*Students?/);
    if (learners) {
      const n = Number(learners[1].replace(/,/g, ''));
      if (n === 1 && /1 Students/.test(learners[0])) {
        record({ severity: 'minor', area: 'copy', view: 'teacher-portal', title: `Pluralisation bug: "${learners[0]}"`, detail: 'One learner is rendered as "1 Students". The string has no plural handling.', evidence: learners[0], location: 'src/components/dashboard/TeacherDashboard.tsx Teaching Stats card', expected: '1 Student', actual: learners[0] });
      }
      if (n > 0 && (bucket('sc_channels') || []).length === 0) {
        record({ severity: 'major', area: 'wrong-data', view: 'teacher-portal', title: `"Active Learners: ${learners[1]}" is shown for a brand-new independent teacher with no students at all`, detail: 'The card reads institution.totalStudents from the shared/default institution record, not the teacher\'s own roster, so a fresh faculty account is told it has learners it does not have.', evidence: `${learners[0]}; channels=${(bucket('sc_channels') || []).length}`, location: 'TeacherDashboard Teaching Stats → institution.totalStudents', expected: '0 (or the real count from the teacher’s batches)', actual: learners[0] });
      }
    }
    const instName = t.match(/Assigned Institution:\s*([A-Za-z .&'-]+)/);
    if (instName && /Independent Candidate/i.test(instName[1]) === false && live()?.accountType === 'independent') {
      record({ severity: 'minor', area: 'wrong-data', view: 'teacher-portal', title: `An INDEPENDENT teacher is shown "Assigned Institution: ${instName[1].trim()}"`, detail: 'They are not assigned to any institution.', evidence: instName[0] });
    }

    // Compose Test picker must list it
    await goTo('teacher-create-test');
    const tp = (document.body.textContent || '').replace(/\s+/g, ' ');
    if (!/Audit visibility question 1/.test(tp)) {
      record({ severity: 'critical', area: 'crud-read', view: 'teacher-create-test', title: 'The question just published does not appear in the Compose Test picker', detail: tp.slice(0, 300) });
    } else count('crud:question-in-picker', 1);

    // Student-facing bank
    await goTo('pyq');
    const pyq = (document.body.textContent || '').replace(/\s+/g, ' ');
    count('pyq:visited-as-teacher', 1);

    // `pyq` is a student study screen: VIEW_ROLES puts it in STUDENT_ONLY and the
    // teacher sidebar never offered it, so the guarded setCurrentView redirects a
    // teacher back to teacher-portal. That redirect is CORRECT — but it means the
    // PYQ Explorer never renders here, and the old check read that empty screen as
    // "the question is not visible", blaming the data for a navigation rule.
    // Detect the bounce and assert it instead; only judge PYQ visibility when the
    // screen actually opened.
    const bounced = /view=teacher-portal/.test(window.location.search) ||
      /Faculty (&|and) Content Creator Portal/i.test(pyq);
    if (bounced) {
      count('pyq:teacher-redirected-to-portal', 1);
      if (!/Faculty (&|and) Content Creator Portal/i.test(pyq)) {
        record({ severity: 'major', area: 'navigation', view: 'pyq', title: 'A teacher asking for ?view=pyq landed on neither PYQ nor their own portal', detail: 'The role guard redirected, but not to a usable screen.', evidence: pyq.slice(0, 220) });
      }
    } else if (!/Audit visibility question 1/.test(pyq)) {
      count('pyq:reached-but-question-missing', 1);
      record({ severity: 'info', area: 'crud-read', view: 'pyq', title: 'A teacher-authored question is not visible on the PYQ Explorer screen (as this teacher)', detail: 'The screen DID open, so this is about the data, not the role guard: check whether students see it — the PYQ view may filter to official papers only, in which case the "published to School-Connect Practice Bank" success message over-promises.', evidence: pyq.slice(0, 250) });
    } else {
      count('pyq:question-visible', 1);
    }
    expect(true).toBe(true);
  }, 500000);

  it('5.5 hostile / over-long input in the teacher forms', async () => {
    await asTeacher('Physics');
    viewRef.current = 'input-abuse';
    // 4001-char question text (limit is 4000)
    const long = 'A'.repeat(4001);
    await goTo('teacher-create-question');
    const qt = labelField(/Question Text/i) as HTMLTextAreaElement | null;
    if (qt) {
      fireEvent.change(qt, { target: { value: long } });
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      for (let i = 1; i <= 4; i++) { const o = labelField(new RegExp(`^Option ${i}$`)) as HTMLInputElement | null; if (o) fireEvent.change(o, { target: { value: 'x' + i } }); }
      await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
      const pub = Array.from(document.querySelectorAll('button')).find((b) => /Publish to Question Bank/i.test(b.textContent || ''));
      if (pub) { fireEvent.click(pub); await act(async () => { await new Promise((r) => setTimeout(r, 900)); }); }
      const saved = (bucket('sc_questions') || []).find((q: any) => (q.questionText || '').length > 4000);
      const msg = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (saved) {
        record({ severity: 'major', area: 'validation', view: 'teacher-create-question', title: 'A 4001-character question was saved despite the 4000-character limit', detail: `validateQuestion caps questionText at 4000, but the stored length is ${saved.questionText.length}.`, evidence: `stored length ${saved.questionText.length}`, expected: 'rejected with "Question text must be 4000 characters or fewer."', actual: 'accepted and stored' });
      } else if (/4000|fewer|too long/i.test(msg)) count('validation:length-enforced', 1);
      else record({ severity: 'minor', area: 'feedback', view: 'teacher-create-question', title: 'An over-long question was rejected with no explanation on screen', detail: msg.slice(0, 250) });
    }
    // script tag in a marketplace title
    await goTo('teacher-marketplace');
    const addBtn = Array.from(document.querySelectorAll('button')).find((b) => /\+ Add New Resource/i.test(b.textContent || ''));
    if (addBtn) {
      fireEvent.click(addBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
      const rt = labelField(/Resource Title/i) as HTMLInputElement | null;
      if (rt) {
        fireEvent.change(rt, { target: { value: '<img src=x onerror=alert(1)> Audit' } });
        await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
        const pub = Array.from(document.querySelectorAll('button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
        if (pub) { fireEvent.click(pub); await act(async () => { await new Promise((r) => setTimeout(r, 900)); }); }
        const items = bucket('sc_marketplaceItems') || [];
        const xss = items.find((i: any) => /onerror=/.test(i.title || ''));
        if (xss) {
          const rendered = Array.from(document.querySelectorAll('h3')).some((h) => (h.innerHTML || '').includes('<img'));
          record({
            severity: rendered ? 'critical' : 'minor',
            area: rendered ? 'xss' : 'validation', view: 'teacher-marketplace',
            title: rendered ? 'A marketplace title containing HTML was stored AND rendered as HTML' : 'A marketplace title accepts raw HTML/markup (stored as-is)',
            detail: `Stored title: ${JSON.stringify(xss.title)}. Rendered as HTML: ${rendered}. Even when React escapes it, the raw markup is stored and will be shown to students verbatim.`,
            evidence: JSON.stringify(xss).slice(0, 250),
          });
        } else count('security:xss-title-rejected', 1);
        // javascript: URL
        const urlBox = labelField(/link URL|File \/ link/i) as HTMLInputElement | null;
        if (urlBox) {
          fireEvent.change(urlBox, { target: { value: 'javascript:alert(document.cookie)' } });
          const t2 = labelField(/Resource Title/i) as HTMLInputElement | null;
          if (t2) fireEvent.change(t2, { target: { value: 'Audit JS URL item' } });
          await act(async () => { await new Promise((r) => setTimeout(r, 150)); });
          const pub2 = Array.from(document.querySelectorAll('button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
          if (pub2) { fireEvent.click(pub2); await act(async () => { await new Promise((r) => setTimeout(r, 900)); }); }
          const bad = (bucket('sc_marketplaceItems') || []).find((i: any) => /^javascript:/i.test(i.url || ''));
          if (bad) record({ severity: 'critical', area: 'security', view: 'teacher-marketplace', title: 'A javascript: URL was accepted as a resource link', detail: `Stored: ${JSON.stringify(bad.url)}. Students clicking it execute script in the app origin.`, evidence: JSON.stringify(bad).slice(0, 250) });
          else count('security:js-url-blocked', 1);
        }
      }
    }
    expect(true).toBe(true);
  }, 500000);

  it('5.6 a teacher is not asked for student-only data, and vice versa', async () => {
    await asTeacher('Physics');
    viewRef.current = 'role-fields';
    await goTo('teacher-portal');
    const t = (document.body.textContent || '').replace(/\s+/g, ' ');
    // "Change Target Exam" is a student concept
    const examBtn = Array.from(document.querySelectorAll('button')).find((b) => /Change Target Exam/i.test(b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || ''));
    if (examBtn) {
      record({ severity: 'minor', area: 'role-fields', view: 'navbar', title: 'A teacher is offered "Change Target Exam"', detail: `targetExam is the student's exam goal; a teacher's profile carries targetExam="${live()?.targetExam}" (defaulted to JEE Main at signup) which is then used to derive the AI Tools subject/level for a faculty account.`, evidence: examBtn.getAttribute('aria-label') || examBtn.textContent || '', expected: 'hidden for role=teacher, or relabelled to the exams they teach', actual: 'shown' });
      const fp = domFingerprint();
      fireEvent.click(examBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
      const opts = Array.from(document.querySelectorAll('[role="dialog"] button, [role="menu"] button, [role="listbox"] [role="option"]'));
      if (!opts.length && fp === domFingerprint()) {
        record({ severity: 'major', area: 'no-op-button', view: 'navbar', title: 'The "Change Target Exam" button does nothing for a teacher', detail: 'No menu, dialog or list opened and the screen did not change.' });
      } else if (opts.length) {
        count('exam-picker:opens', 1);
        fireEvent.click(opts[0]);
        await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
        const reg = registry();
        if (reg && reg.targetExam === 'JEE Main' && live()?.targetExam !== 'JEE Main') {
          record({ severity: 'major', area: 'profile-persistence', view: 'navbar', title: 'Changing the target exam updated the session but not the account record', detail: `session=${live()?.targetExam} registry=${reg.targetExam}`, expected: 'both updated', actual: 'registry stale' });
        }
      }
      fireEvent.keyDown(window, { key: 'Escape' });
      await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    }
    if (/Daily Prep Streak|Launch Live CBT Mock/i.test(t)) {
      record({ severity: 'major', area: 'role-fields', view: 'teacher-portal', title: 'Student-only widgets appear on the Faculty portal', detail: t.slice(0, 300) });
    }
    count('role-fields:portal-checked', 1);
    expect(true).toBe(true);
  }, 300000);

  it('5.7 empty states are honest on every teacher screen', async () => {
    await asTeacher('Physics');
    const screens: Array<[AppView, RegExp]> = [
      ['teacher-portal', /No open doubts right now|Recent Student Doubts/i],
      ['teacher-batches', /No batches assigned yet|Assigned Batches/i],
      ['teacher-doubts', /No open doubts|Active Student Doubts/i],
      ['teacher-create-test', /Question bank is empty|Select questions to include/i],
      ['teacher-marketplace', /No resources yet|Marketplace Listings/i],
      ['study-groups', /No |Create|Study Groups/i],
      ['forum', /No |Start|Discussion/i],
    ];
    for (const [view, re] of screens) {
      viewRef.current = `empty:${view}`;
      await goTo(view);
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!re.test(t)) {
        record({ severity: 'minor', area: 'empty-state', view, title: `${view} shows neither its data nor an empty-state explanation`, detail: t.slice(0, 300), expected: String(re), actual: 'neither' });
      } else count('empty-state:honest', 1);
      // a fake/hardcoded showcase would show names/numbers for a brand-new account
      if (/Aarav|Priya|Sharma|Dr\. Meena|1,240|4\.9\s*\(|4\.8\s*\(/.test(t)) {
        record({ severity: 'major', area: 'fake-data', view, title: `${view} shows demo/fake content to a brand-new teacher account`, detail: `Matched: ${t.match(/Aarav|Priya|Sharma|Dr\. Meena|1,240|4\.9\s*\(|4\.8\s*\(/)?.[0]}`, evidence: t.slice(0, 300) });
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('5.8 the Connect AI assistant opens, accepts a prompt and answers honestly for a teacher', async () => {
    await asTeacher('Physics');
    viewRef.current = 'connect-ai';
    await goTo('teacher-portal');
    const ai = Array.from(document.querySelectorAll('button')).find((b) => /Connect AI/i.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
    if (!ai) { record({ severity: 'major', area: 'ai-assistant', view: 'teacher-portal', title: 'No "Connect AI" control for a teacher', detail: 'The floating assistant did not render on the Faculty portal.' }); return; }
    fireEvent.click(ai);
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    // The assistant's composer is the box whose Send button is gated on it
    // (`disabled={!inputMessage.trim() && !attachedImage}`), so find the panel
    // first and take the field inside it rather than any box on the page.
    const panel = document.querySelector('[role="dialog"]') || document.body;
    const box = Array.from(panel.querySelectorAll('textarea,input[type=text]')).find((t) =>
      /message|ask|type|prompt|question|apna|likh/i.test(((t as HTMLInputElement).placeholder || '') + (t.getAttribute('aria-label') || ''))
    ) || panel.querySelector('textarea');
    if (!box) { record({ severity: 'critical', area: 'unfillable-box', view: 'connect-ai', title: 'The Connect AI panel opened with no message box to type into', detail: (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 300) }); return; }
    fireEvent.change(box, { target: { value: 'How many students are in my batches?' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
    if ((box as HTMLInputElement).value !== 'How many students are in my batches?') {
      record({ severity: 'critical', area: 'unfillable-box', view: 'connect-ai', title: 'The Connect AI message box will not accept typed text', detail: `value after typing: "${(box as HTMLInputElement).value}"`, expected: 'the typed prompt', actual: (box as HTMLInputElement).value || '(empty)' });
      return;
    }
    count('ai:prompt-typed', 1);
    // NB: the assistant's Send button is icon-only and carries `title="Send"` with
    // no aria-label and no text, so a finder that reads aria-label||textContent
    // cannot see it. Read title too.
    const btnName = (b: Element) => ((b.textContent || '').trim() || b.getAttribute('aria-label') || b.getAttribute('title') || '');
    const anySend = Array.from(document.querySelectorAll('button')).find((b) => /Send|↑|➤|Ask/i.test(btnName(b)));
    if (anySend && !anySend.getAttribute('aria-label') && !(anySend.textContent || '').trim()) {
      record({ severity: 'minor', area: 'a11y', view: 'connect-ai', title: 'The Connect AI Send button has no accessible name', detail: 'It is icon-only (an ArrowUp) with just `title="Send"` — no aria-label and no visible text, so a screen reader announces an unnamed button and voice-control users cannot say "Send".', evidence: anySend.outerHTML.slice(0, 160), location: 'src/components/ai/ConnectAIAssistant.tsx — Circular Up Arrow Send Button', expected: 'aria-label="Send message"', actual: 'title only' });
    }
    const send = anySend && !(anySend as HTMLButtonElement).disabled ? anySend : null;
    if (!anySend) {
      record({ severity: 'major', area: 'ai-assistant', view: 'connect-ai', title: 'The Connect AI panel has no Send control at all', detail: `Buttons: ${Array.from(document.querySelectorAll('button')).map((b) => (b.getAttribute('aria-label') || (b.textContent || '').trim())).filter(Boolean).slice(0, 30).join(' | ')}` });
    } else if (!send) {
      // Send is gated on `!inputMessage.trim() && !attachedImage` — if a prompt
      // IS in the box and it is still disabled, the composer state is not wired.
      record({ severity: 'major', area: 'ai-assistant', view: 'connect-ai', title: 'The Connect AI Send button stays disabled with a prompt typed into the box', detail: `The box holds "${(box as HTMLInputElement)?.value}" but Send is still disabled, so the teacher cannot ask anything. Either the field found is not the composer, or the composer state is not connected to Send.`, evidence: (box as HTMLInputElement)?.outerHTML?.slice(0, 200) });
    } else {
      errors.length = 0;
      fireEvent.click(send);
      await act(async () => { await new Promise((r) => setTimeout(r, 4000)); });
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (!/How many students/.test(t)) record({ severity: 'major', area: 'ai-assistant', view: 'connect-ai', title: 'The teacher’s prompt did not appear in the conversation after sending', detail: t.slice(0, 300) });
      else count('ai:prompt-sent', 1);
      if (/undefined|NaN|\[object Object\]/.test(t)) {
        record({ severity: 'major', area: 'ai-assistant', view: 'connect-ai', title: 'The AI answer renders a raw undefined/NaN/[object Object]', detail: `Matched "${t.match(/undefined|NaN|\[object Object\]/)?.[0]}" in: ${t.slice(Math.max(0, t.search(/undefined|NaN|\[object Object\]/) - 120), t.search(/undefined|NaN|\[object Object\]/) + 160)}` });
      }
      for (const e of errors.filter((x) => x.level === 'error')) {
        if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS|fetch failed|Failed to fetch/i.test(e.message)) continue;
        record({ severity: 'major', area: 'console-error', view: 'connect-ai', title: 'Console error while using Connect AI as a teacher', detail: e.message });
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('5.9 no console error or unhandled rejection anywhere in a full teacher session', async () => {
    await asTeacher('Physics');
    viewRef.current = 'console-sweep';
    const seen = new Set<string>();
    for (const v of ['teacher-portal', 'teacher-batches', 'teacher-doubts', 'teacher-create-question', 'teacher-create-test', 'teacher-marketplace', 'syllabus', 'doubt-chat', 'ai-tools', 'forum', 'study-groups'] as AppView[]) {
      await goTo(v);
      for (const e of errors) {
        if (e.level !== 'error') continue;
        if (/not wrapped in act|The current testing environment|Not implemented|Could not parse CSS/i.test(e.message)) continue;
        const key = e.message.slice(0, 160);
        if (seen.has(key)) continue;
        seen.add(key);
        record({ severity: 'major', area: 'console-error', view: v, title: `Console error on ${v}`, detail: e.message, evidence: `${e.view}/${e.action}` });
      }
      errors.length = 0;
    }
    count('console:views-swept', 11);
    expect(seen.size).toBeGreaterThanOrEqual(0);
  }, 400000);
});
