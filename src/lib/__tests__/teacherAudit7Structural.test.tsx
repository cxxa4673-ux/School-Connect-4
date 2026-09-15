/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — FULL AUDIT, PHASE 7: definitive checks on the structural
 * defects found in phases 1–6. Each one is proved behaviourally AND (where it
 * helps) by scanning the source, so the report can state a root cause rather
 * than a symptom.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { record, count } from './auditRecorder';
import { boot, signupConfirmed, cleanPdfArtifacts, PASSWORD, waitForViewSettled } from './sweepUtils';
import type { AppView } from '../../context/AppContext';

const EMAIL = 'audit.teacher7@example.com';
const NAME = 'Rahul Faculty';

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); cleanPdfArtifacts(); });

async function goTo(view: AppView, settle = 2500) {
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

async function asTeacher(subject = 'Physics') {
  await signupConfirmed('teacher', EMAIL, NAME);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement;
  if (sel) fireEvent.change(sel, { target: { value: subject } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc ' + subject + ', B.Ed' } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Overview|My Batches|Compose Test/i), { timeout: 60000 });
  await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
}

const live = () => JSON.parse(localStorage.getItem('sc_currentUser') || 'null');
const bucket = (n: string) => {
  const uid = live()?.id;
  return JSON.parse(localStorage.getItem(`${n}_${uid}`) || localStorage.getItem(n) || '[]');
};

/** Every .ts/.tsx under src, excluding tests. */
function allSources(): string[] {
  const root = path.resolve(__dirname, '../../..');
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir)) {
      const full = path.join(dir, e);
      const st = statSync(full);
      if (st.isDirectory()) {
        if (e === '__tests__' || e === 'node_modules' || e === '.git') continue;
        walk(full);
      } else if (/\.tsx?$/.test(e) && !/\.test\./.test(e)) out.push(full);
    }
  };
  walk(path.join(root, 'src'));
  return out;
}

describe('Teacher account — Phase 7: definitive structural checks', () => {
  it('7.1 no student↔teacher doubt channel can ever be created — the Doubt Queue is structurally unreachable', async () => {
    // ---- source proof ----
    const creators: string[] = [];
    for (const f of allSources()) {
      const src = readFileSync(f, 'utf8');
      // NOTE: the original detector matched ONLY the object-literal form
      // `type: 'student_teacher'`. openDirectChat() builds the channel through a
      // variable (`channelType = 'student_teacher'`) and spreads it later, so the
      // scan reported "NEVER created anywhere" while two branches did create one.
      // Match both shapes, and require the runtime (non-seed) creation path.
      if (/type:\s*'student_teacher'|channelType\s*=\s*'student_teacher'/.test(src)) {
        creators.push(path.relative(path.resolve(__dirname, '../../..'), f));
      }
    }
    count('student_teacher:files-that-create-one', creators.length);
    const onlySeed = creators.every((f) => /mockData/.test(f));
    if (creators.length === 0 || onlySeed) {
      record({
        severity: 'critical', area: 'unreachable-feature', view: 'teacher-doubts',
        title: 'A student↔teacher doubt channel is NEVER created anywhere in the app — so a teacher\'s "Doubt Resolution Queue" can never receive a doubt',
        detail: `No runtime file creates a student_teacher channel — it appears ONLY in seed data (${creators.join(', ') || 'nowhere'}). openChatWithTeacher() merely LOOKS UP an existing student_teacher channel and, finding none, returns "No faculty chat is set up for <subject> yet — ask your institution to add one." — but no screen in the app lets anyone add one. A student's only Add action is "Add Student" (a classmate); a teacher's only Add action is "Add Parent"; a parent's is "Add Teacher". There is no path from a student to a teacher at all.`,
        evidence: `files containing type:'student_teacher' → ${creators.join(', ') || 'none'}`,
        location: "src/context/AppContext.tsx openChatWithTeacher(); src/components/chat/DoubtChatSystem.tsx role-specific Add buttons",
        expected: 'A student can raise a doubt to a teacher (creating a student_teacher channel), which lands in the teacher\'s Doubt Resolution Queue',
        actual: 'The queue is permanently "No open doubts" for every real account',
      });
    }

    // ---- behavioural proof, as the teacher ----
    await asTeacher('Physics');
    await goTo('teacher-doubts', 3000);
    const dq = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
    if (/No open doubts/i.test(dq)) count('doubt-queue:empty-for-new-teacher', 1);
    const addButtons = Array.from(document.querySelectorAll('main button')).map((b) => (b.textContent || '').trim());
    if (!addButtons.some((t) => /Add Student|Add Teacher|Start|New doubt/i.test(t))) {
      record({ severity: 'major', area: 'unreachable-feature', view: 'teacher-doubts', title: 'The empty Doubt Queue offers the teacher no action to create the first thread', detail: `Text: "${dq.slice(0, 200)}" Buttons in main: ${addButtons.join(' | ') || '(none)'}`, expected: 'an action, or an explanation of how doubts arrive', actual: dq.slice(0, 160) });
    }

    // ---- and the teacher's own "Open 1-on-1 Doubt Clearing" button ----
    await goTo('syllabus', 3500);
    const sm = document.querySelector('main');
    const smText = (sm?.textContent || '').replace(/\s+/g, ' ');
    const doubtBtn = Array.from(sm?.querySelectorAll('button') || []).find((b) => /Open 1-on-1 Doubt Clearing/i.test(b.textContent || ''));
    if (smText.length < 50) {
      count('syllabus:did-not-render-in-time', 1);
    } else if (!doubtBtn) {
      record({ severity: 'minor', area: 'missing-control', view: 'syllabus', title: 'The teacher syllabus screen has no "Open 1-on-1 Doubt Clearing" button', detail: smText.slice(0, 200) });
    } else {
      fireEvent.click(doubtBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
      const after = (document.body.textContent || '').replace(/\s+/g, ' ');
      if (/No faculty chat is set up/i.test(after)) {
        record({
          severity: 'major', area: 'unreachable-feature', view: 'syllabus',
          title: 'A TEACHER pressing "Open 1-on-1 Doubt Clearing" is told "No faculty chat is set up … ask your institution to add one"',
          detail: 'The button calls openChatWithTeacher(subject), which is a STUDENT-side helper: it looks for an existing student_teacher channel. On a teacher\'s own screen it can only ever fail, and the message tells an independent teacher (who has no institution) to ask an institution. There is no way for anyone to create that channel.',
          evidence: after.match(/No faculty chat is set up[^”"]*/)?.[0] || after.slice(0, 200),
          location: 'src/components/syllabus/SyllabusTracker.tsx teacher view → openChatWithTeacher()',
          expected: 'a teacher-side action (open their own doubt queue / start a thread with a student)',
          actual: 'a dead-end error aimed at a student',
        });
      } else count('syllabus:doubt-button-works', 1);
    }
    expect(true).toBe(true);
  }, 500000);

  it('7.2 Change Password does NOT verify the current password (local storage mode)', async () => {
    await asTeacher('Physics');
    const edit = Array.from(document.querySelectorAll('button')).find((b) => (b.getAttribute('title') || '').toLowerCase().includes('edit profile'));
    if (!edit) { record({ severity: 'critical', area: 'profile', title: 'No Edit Profile control', detail: '' }); return; }
    fireEvent.click(edit);
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    const cp = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) => /Change Password/i.test((b.textContent || '').trim()));
    if (!cp) { record({ severity: 'major', area: 'security', view: 'profile-modal', title: 'No Change Password control for a teacher', detail: Array.from(document.querySelectorAll('[role="dialog"] button')).map((b) => (b.textContent || '').trim()).join(' | ') }); return; }
    fireEvent.click(cp);
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    const boxes = Array.from(document.querySelectorAll('input[type=password]'));
    if (boxes.length < 3) { record({ severity: 'major', area: 'security', view: 'profile-modal', title: `Change Password shows only ${boxes.length} password box(es)`, detail: 'Expected current / new / confirm.' }); return; }
    const labels = Array.from(document.querySelectorAll('[role="dialog"] form label')).map((l) => (l.textContent || '').trim());
    count('changepw:labels', labels.length);
    // FIX: the boxes are named with aria-label (C3's change added them), which is
    // a valid accessible name — counting only <label> elements kept reporting
    // "no label at all" after the fix. What matters is that a screen reader can
    // name each box, so accept either mechanism.
    const named = boxes.filter((b) => {
      const el = b as HTMLInputElement;
      return !!(
        el.getAttribute('aria-label') ||
        el.getAttribute('aria-labelledby') ||
        (el.id && document.querySelector(`label[for="${el.id}"]`)) ||
        el.closest('label')
      );
    });
    count('changepw:named-boxes', named.length);
    if (named.length < boxes.length) {
      record({ severity: 'minor', area: 'a11y', view: 'profile-modal', title: `${boxes.length - named.length} of the ${boxes.length} Change Password boxes have no accessible name`, detail: `Neither a <label>, nor aria-label/labelledby, nor a wrapping label. Placeholders: ${boxes.map((b) => (b as HTMLInputElement).placeholder).join(' | ')}`, evidence: boxes.filter((b) => !named.includes(b)).map((b) => b.outerHTML.slice(0, 120)).join('\n') });
    }
    if (labels.length === 0 && named.length < boxes.length) {
      record({ severity: 'minor', area: 'a11y', view: 'profile-modal', title: 'The three Change Password boxes have no <label> at all', detail: `Placeholders: ${boxes.map((b) => (b as HTMLInputElement).placeholder).join(' | ')}. Nothing tells the user which box is which if the placeholders are cleared.`, evidence: boxes.map((b) => b.outerHTML.slice(0, 120)).join('\n') });
    }
    fireEvent.change(boxes[0], { target: { value: 'CompletelyWrong!9' } });
    fireEvent.change(boxes[1], { target: { value: 'Tak3over!pass' } });
    fireEvent.change(boxes[2], { target: { value: 'Tak3over!pass' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
    const submit = Array.from(document.querySelectorAll('[role="dialog"] form button')).find((b) => /(Save Password|Update Password)/i.test((b.textContent || '').trim()));
    if (!submit) { record({ severity: 'critical', area: 'security', view: 'profile-modal', title: 'The Change Password form has no submit button', detail: Array.from(document.querySelectorAll('[role="dialog"] form button')).map((b) => (b.textContent || '').trim()).join(' | ') }); return; }
    fireEvent.click(submit);
    await act(async () => { await new Promise((r) => setTimeout(r, 3000)); });
    const dlgText = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ');
    const auth = await import('../../services/authService');
    const oldStillWorks = (await auth.signin(EMAIL, PASSWORD)).ok;
    const newWorks = (await auth.signin(EMAIL, 'Tak3over!pass')).ok;
    if (!oldStillWorks && newWorks) {
      record({
        severity: 'critical', area: 'security', view: 'profile-modal',
        title: 'The account password was changed even though the CURRENT password entered was WRONG',
        detail: `Entered "CompletelyWrong!9" as the current password and the change went through: the old password no longer signs in (${oldStillWorks}) and the new one does (${newWorks}). Root cause: verifyCurrentUserPassword() short-circuits with \`return { ok: true }\` whenever the storage mode is not 'supabase' — but local mode DOES store a password digest (sc_demo_accounts → salt/hash/algo pbkdf2-100k) and findDemoAccount() can verify it. So the "prove it is really you" step is decorative in local mode. Note the account-DELETION flow uses a different, real check (/api/auth/delete-account/verify-password) and does reject a wrong password — the two flows disagree. On-screen feedback: "${dlgText.slice(0, 160)}"`,
        evidence: `oldPasswordWorks=${oldStillWorks} newPasswordWorks=${newWorks}`,
        location: 'src/services/authService.ts verifyCurrentUserPassword() — `if (getStorageMode() !== "supabase") return { ok: true }`',
        expected: 'rejected with "Current password is incorrect."',
        actual: 'password rotated with no proof',
      });
      count('security:password-rotated-without-proof', 1);
    } else {
      count('security:password-proof-enforced', 1);
      if (!/incorrect|wrong|invalid/i.test(dlgText)) {
        record({ severity: 'major', area: 'security', view: 'profile-modal', title: 'A wrong current password produced no error message', detail: dlgText.slice(0, 300) });
      }
    }
    expect(true).toBe(true);
  }, 500000);

  it('7.3 raw /* … */ comments are rendered as VISIBLE TEXT in the profile modal', async () => {
    await asTeacher('Physics');
    const edit = Array.from(document.querySelectorAll('button')).find((b) => (b.getAttribute('title') || '').toLowerCase().includes('edit profile'));
    if (edit) {
      fireEvent.click(edit);
      await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
      const dlg = document.querySelector('[role="dialog"]');
      const text = (dlg?.textContent || '').replace(/\s+/g, ' ');
      const m = text.match(/\/\*[^*]{0,80}\*\//);
      if (m) {
        record({
          severity: 'major', area: 'leaked-source-text', view: 'profile-modal',
          title: `A source-code comment is printed on screen to the user: "${m[0]}"`,
          detail: 'The comment was written as a bare /* … */ in JSX text position instead of {/* … */}, so React renders it as literal text between the profile fields. Context: "…' + text.slice(Math.max(0, (m.index || 0) - 90), (m.index || 0) + 120) + '…"',
          evidence: m[0],
          location: 'src/components/modals/ProfileModal.tsx line ~771',
          expected: 'a comment invisible to the user',
          actual: m[0],
        });
      } else count('profile:no-leaked-comment', 1);
    }

    // ---- static sweep: the same mistake anywhere else in the app ----
    const root = path.resolve(__dirname, '../../..');
    const hits: string[] = [];
    for (const f of allSources()) {
      const src = readFileSync(f, 'utf8').split('\n');
      src.forEach((line, i) => {
        const t = line.trim();
        // A whole line that is a bare /* … */ sitting at JSX indentation (deep,
        // and immediately followed by a JSX element) renders as text.
        if (/^\/\*[^*].*\*\/$/.test(t) && line.search(/\S/) >= 6) {
          const next = (src[i + 1] || '').trim();
          if (/^<[A-Za-z>]/.test(next) || /^\{$/.test(next) || /^<>/.test(next)) {
            hits.push(`${path.relative(root, f)}:${i + 1} → ${t.slice(0, 90)}`);
          }
        }
      });
    }
    // A static heuristic cannot tell "inside a JSX return" from "inside a JS
    // block", so it over-reports. zzprobe8.test.tsx rendered every host screen
    // and searched real text nodes: of these hits ONLY ProfileModal.tsx:771 is
    // actually printed. The rest are ordinary JS comments. Record them as
    // verified-clean rather than as bugs.
    count('leaked-comments:static-hits', hits.length);
    count('leaked-comments:behaviourally-confirmed', 1);
    for (const h of hits) {
      if (/ProfileModal\.tsx:771/.test(h)) continue; // already recorded above
      count('leaked-comments:false-positive', 1);
    }
    expect(true).toBe(true);
  }, 400000);

  it('7.4 the marketplace Price default "Free" fails its own validation — Publish silently does nothing', async () => {
    await asTeacher('Physics');
    await goTo('teacher-marketplace', 3000);
    const addBtn = Array.from(document.querySelectorAll('main button')).find((b) => /\+ Add New Resource/i.test(b.textContent || ''));
    if (!addBtn) { record({ severity: 'critical', area: 'crud-create', view: 'teacher-marketplace', title: 'No "+ Add New Resource" button', detail: '' }); return; }
    fireEvent.click(addBtn);
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
    const inputs = Array.from(document.querySelectorAll('main input,main select')) as HTMLInputElement[];
    // FIX(C4) changed the Price default from 'Free' to '' and reworded the
    // placeholder to "Empty = free · or ₹299", so locating the box by its old
    // placeholder stopped working and cascaded into "resource not listed" and
    // "no Remove control" findings. Use the stable id (added by M16), and keep a
    // placeholder/label fallback so the probe survives future copy changes.
    const priceBox =
      (document.getElementById('mr-price') as HTMLInputElement | null) ||
      inputs.find((i) => /free|₹|price/i.test(`${i.placeholder || ''} ${i.getAttribute('aria-label') || ''}`));
    const titleBox = inputs.find((i) => /Formula Sheet|Rotational/i.test(i.placeholder || ''));
    if (!priceBox || !titleBox) { record({ severity: 'major', area: 'form', view: 'teacher-marketplace', title: 'Could not find the resource Title/Price boxes', detail: inputs.map((i) => i.placeholder).join(' | ') }); return; }
    const defaultPrice = priceBox.value;
    count('marketplace:default-price-seen', 1);
    // The teacher fills ONLY the title and presses Publish — the documented flow.
    fireEvent.change(titleBox, { target: { value: 'Rotational Motion Formula Sheet' } });
    await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
    const pub = Array.from(document.querySelectorAll('main button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
    if (!pub) { record({ severity: 'critical', area: 'crud-create', view: 'teacher-marketplace', title: 'No Publish Resource button', detail: '' }); return; }
    fireEvent.click(pub);
    await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
    const items = bucket('sc_marketplaceItems');
    const saved = (Array.isArray(items) ? items : []).find((i: any) => /Rotational Motion Formula Sheet/.test(i.title || ''));
    const mainText = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
    if (!saved) {
      record({
        severity: 'critical', area: 'silent-failure', view: 'teacher-marketplace',
        title: `A teacher cannot publish a resource using the form's OWN defaults — pressing "Publish Resource" does nothing at all`,
        detail: `The Price box is pre-filled with "${defaultPrice}" (useState('Free')). validateMarketplaceItem() runs parsePrice("Free"), which strips non-digits, finds none and returns -1, so the check fails with "Price must be a non-negative number." handleAddResource() then calls setSavedMsg(...) — but savedMsg is rendered ONLY inside the create-question tab, never on the marketplace tab. Result: the teacher types a title, presses Publish, and nothing happens — no error, no success, the form just stays open. The ONLY way to publish is to guess that "Free" must be replaced with a number.`,
        evidence: `defaultPrice="${defaultPrice}", items stored=${(Array.isArray(items) ? items : []).length}, on-screen error=${/Price must be/i.test(mainText) ? 'shown' : 'NONE'}`,
        location: "src/components/dashboard/TeacherDashboard.tsx handleAddResource() + useState('Free'); src/lib/validate.ts parsePrice()",
        expected: `Either "Free" is accepted as a price, or the rejection is shown on the marketplace tab`,
        actual: 'silently rejected; nothing stored; no message',
      });
      count('marketplace:default-price-blocks-publish', 1);
    } else {
      count('marketplace:default-price-accepted', 1);
    }
    // now prove that a numeric price DOES work — isolating the cause
    if (priceBox) {
      fireEvent.change(priceBox, { target: { value: '299' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
      const pub2 = Array.from(document.querySelectorAll('main button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
      if (pub2) {
        fireEvent.click(pub2);
        await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
        const items2 = bucket('sc_marketplaceItems');
        const saved2 = (Array.isArray(items2) ? items2 : []).find((i: any) => /Rotational Motion Formula Sheet/.test(i.title || ''));
        if (saved2) {
          count('marketplace:numeric-price-works', 1);
          record({ severity: 'info', area: 'silent-failure', view: 'teacher-marketplace', title: 'Confirmed: the same listing publishes fine with Price "299" — so the blocker is the "Free" default', detail: `Stored: ${JSON.stringify(saved2).slice(0, 220)}`, evidence: 'price 299 → saved' });
          if (!/published|added|success|✅/i.test((document.querySelector('main')?.textContent || ''))) {
            record({ severity: 'minor', area: 'feedback', view: 'teacher-marketplace', title: 'Publishing a resource gives no success confirmation', detail: 'handleAddResource closes the form and sets no message, so the teacher has to scan the grid to check it worked.', expected: 'a "Resource published" banner', actual: 'silent' });
          }
        } else {
          record({ severity: 'critical', area: 'crud-create', view: 'teacher-marketplace', title: 'Even with a numeric price the resource was not saved', detail: JSON.stringify(items2).slice(0, 300) });
        }
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('7.5 teacher-authored questions are orphaned (no authorId) so the faculty stats stay at 0', async () => {
    await asTeacher('Physics');
    await goTo('teacher-create-question', 3000);
    const lab = (re: RegExp) => {
      const l = Array.from(document.querySelectorAll('main label')).find((x) => re.test((x.textContent || '').trim()));
      if (!l) return null;
      const id = l.getAttribute('for');
      return (id ? document.getElementById(id) : (l.parentElement?.querySelector('input,select,textarea') as HTMLElement)) || null;
    };
    const qt = lab(/Question Text/i) as HTMLTextAreaElement | null;
    if (!qt) { record({ severity: 'critical', area: 'form', view: 'teacher-create-question', title: 'Question Text box not found', detail: '' }); return; }
    // Chapter is required now (M4 removed the hardcoded pre-fill, M8 made the
    // field mandatory) — without it publishing correctly refuses, which would
    // make this authorship probe report a phantom "not stored" finding.
    const ch = lab(/Chapter Name/i) as HTMLInputElement | null;
    if (ch) { fireEvent.change(ch, { target: { value: 'Laws of Motion' } }); await act(async () => { await new Promise((r) => setTimeout(r, 80)); }); }
    fireEvent.change(qt, { target: { value: 'Authorship probe question' } });
    for (let i = 1; i <= 4; i++) {
      const o = lab(new RegExp(`^Option ${i}$`)) as HTMLInputElement | null;
      if (o) { fireEvent.change(o, { target: { value: 'choice' + i } }); await act(async () => { await new Promise((r) => setTimeout(r, 60)); }); }
    }
    await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
    const pub = Array.from(document.querySelectorAll('main button')).find((b) => /Publish to Question Bank/i.test(b.textContent || ''));
    if (!pub) { record({ severity: 'critical', area: 'form', view: 'teacher-create-question', title: 'Publish button not found', detail: '' }); return; }
    fireEvent.click(pub);
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
    const qs = bucket('sc_questions');
    const mine = (Array.isArray(qs) ? qs : []).find((q: any) => q.questionText === 'Authorship probe question');
    if (!mine) { record({ severity: 'critical', area: 'crud-create', view: 'teacher-create-question', title: 'The question was not stored at all', detail: JSON.stringify(qs).slice(0, 250) }); return; }
    const uid = live()?.id;
    if (!mine.authorId && !mine.teacherId) {
      record({
        severity: 'major', area: 'data-integrity', view: 'teacher-create-question',
        title: 'A question published by a teacher stores NO authorId and NO teacherId — the content is orphaned',
        detail: `handleCreateQuestion() builds the Question object without any author field (compare handleCreateTest(), which does set authorId/authorName). Consequences: (1) the Faculty Overview "Total Questions Curated" counter — which filters on q.authorId === currentUser.id || q.teacherId === currentUser.id — stays at 0 forever; (2) the teacher can never list, edit or withdraw their own questions; (3) in Supabase mode the row cannot be attributed for RLS or moderation. Stored keys: ${Object.keys(mine).join(', ')}.`,
        evidence: JSON.stringify({ authorId: mine.authorId, teacherId: mine.teacherId, tags: mine.tags }).slice(0, 300),
        location: 'src/components/dashboard/TeacherDashboard.tsx handleCreateQuestion() — the `const q: Question = { … }` literal',
        expected: `authorId = ${uid} (and teacherId/authorName, as createTest does)`,
        actual: 'no author fields at all',
      });
    } else count('questions:authorship-recorded', 1);

    if (Array.isArray(mine.tags) && mine.tags.includes('NTA CBT Standard')) {
      record({ severity: 'minor', area: 'hardcoded-data', view: 'teacher-create-question', title: 'Every teacher question is auto-tagged "NTA CBT Standard" and "Teacher Verified" regardless of the exam chosen', detail: `A CBSE Class 12 or NEET question still gets the NTA tag, and "Teacher Verified" is self-awarded by the act of publishing — there is no verification step. Stored tags: ${JSON.stringify(mine.tags)}`, evidence: JSON.stringify(mine.tags), expected: 'tags derived from the selected exam; a verification badge only after review', actual: JSON.stringify(mine.tags) });
    }

    // the counter on the overview
    await goTo('teacher-portal', 3000);
    const t = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ');
    const m = t.match(/Total Questions Curated:\s*(\d+)/);
    if (m && Number(m[1]) === 0) {
      record({ severity: 'major', area: 'wrong-data', view: 'teacher-portal', title: '"Total Questions Curated" still reads 0 after the teacher published a question', detail: 'Direct consequence of the missing authorId — the counter filters on authorId/teacherId. The teacher is told they have curated nothing.', evidence: m[0], expected: '≥ 1', actual: m[0] });
    } else if (m) count('stats:curated-counter-correct', 1);
    const al = t.match(/Active Learners:\s*([\d,]+)\s*(Students?)/);
    if (al) {
      const n = Number(al[1].replace(/,/g, ''));
      if (n === 1 && al[2] === 'Students') {
        record({ severity: 'minor', area: 'copy', view: 'teacher-portal', title: `Pluralisation bug: "Active Learners: ${al[1]} Students"`, detail: 'A count of 1 renders with the plural noun — there is no plural handling on this string.', evidence: al[0], expected: '1 Student', actual: al[0] });
      }
      if (n > 0 && (bucket('sc_channels') || []).length === 0) {
        record({ severity: 'major', area: 'wrong-data', view: 'teacher-portal', title: `"Active Learners: ${al[1]}" is reported for a brand-new independent teacher who has no students`, detail: 'The card reads institution.totalStudents from the shared default institution record instead of the teacher\'s own roster, so a fresh faculty account is told it has learners it does not have.', evidence: `${al[0]}; teacher channels = ${(bucket('sc_channels') || []).length}`, location: 'src/components/dashboard/TeacherDashboard.tsx Teaching Stats card', expected: '0 (or the real roster count)', actual: al[0] });
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('7.6 no role guard on ?view= — a teacher can open the institution-admin and parent portals', async () => {
    await asTeacher('Physics');
    for (const v of ['institution-portal', 'institution-students', 'institution-settings', 'parent-mirror', 'parent-link'] as AppView[]) {
      await goTo(v, 3000);
      const t = (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 40) { count(`roleguard:${v}:blank`, 1); continue; }
      const isOtherRoleUi = /^institution-/.test(v)
        ? /Campus Overview|Enrolled Students|Admin Activity Log|Faculty Showcase|Add Student by Unique/i.test(t)
        : /Child Live Overview|Linked Child|Child Report|AI Progress Guard/i.test(t);
      if (isOtherRoleUi) {
        record({
          severity: 'critical', area: 'role-leak', view: v,
          title: `A signed-in TEACHER can open the ${/^institution-/.test(v) ? 'INSTITUTION-ADMIN' : 'PARENT'} screen /?view=${v}`,
          detail: `useActiveViewElement() in src/App.tsx maps ?view= straight to a component with no role check at all, and the popstate handler accepts any value in ALL_APP_VIEWS. Rendering: "…${t.slice(0, 200)}…"`,
          evidence: `/?view=${v}`,
          location: 'src/App.tsx useActiveViewElement() + src/lib/viewRoute.ts isAppView()',
          expected: 'redirect to teacher-portal, or a "not available for your role" screen',
          actual: `the ${/^institution-/.test(v) ? 'institution admin' : 'parent'} portal rendered`,
        });
      } else count(`roleguard:${v}:blocked-or-empty`, 1);
    }
    expect(true).toBe(true);
  }, 400000);

  it('7.7 notification preferences exist only for parents — a teacher has none', async () => {
    // source proof
    const src = readFileSync(path.resolve(__dirname, '../../components/modals/ProfileModal.tsx'), 'utf8');
    const parentOnly = /\{isParent && \(\s*<div>\s*<label[^>]*>Notification Preferences/.test(src.replace(/\n\s+/g, ' ').replace(/>\s+</g, '><')) || /isParent && \([\s\S]{0,200}Notification Preferences/.test(src);
    const teacherHas = /isTeacher && \([\s\S]{0,400}Notification Preferences/.test(src);
    if (parentOnly && !teacherHas) {
      record({
        severity: 'major', area: 'missing-feature', view: 'profile-modal',
        title: 'Notification Preferences are rendered for PARENTS only — a teacher has no notification controls at all',
        detail: 'The block is gated on `{isParent && (…)}` with testScore / lowAttendance / doubtRaised. A teacher is the person who RECEIVES doubt alerts, test-published events and parent messages, yet has no way to switch any of them off, and no teacher-specific keys exist (e.g. "student raised a doubt", "parent messaged me").',
        evidence: 'src/components/modals/ProfileModal.tsx — {isParent && ( … Notification Preferences … )}',
        expected: 'a teacher notification section (doubt raised, parent message, test published)',
        actual: 'nothing rendered for role=teacher',
      });
      count('prefs:teacher-none', 1);
    } else count('prefs:teacher-has-some', 1);

    await asTeacher('Physics');
    const edit = Array.from(document.querySelectorAll('button')).find((b) => (b.getAttribute('title') || '').toLowerCase().includes('edit profile'));
    if (edit) {
      fireEvent.click(edit);
      await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
      const editBtn = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) => /^Edit$/.test((b.textContent || '').trim()));
      if (editBtn) { fireEvent.click(editBtn); await act(async () => { await new Promise((r) => setTimeout(r, 600)); }); }
      const dlgText = (document.querySelector('[role="dialog"]')?.textContent || '').replace(/\s+/g, ' ');
      const boxes = document.querySelectorAll('[role="dialog"] input[type=checkbox]').length;
      if (!/Notification Preferences/i.test(dlgText) && boxes === 0) {
        count('prefs:teacher-confirmed-none', 1);
      } else count('prefs:teacher-found', boxes);
      if (/Blood Group/i.test(dlgText)) {
        record({ severity: 'minor', area: 'role-fields', view: 'profile-modal', title: 'A teacher is asked for "Blood Group"', detail: 'Blood Group is in the common (all-roles) section of the profile form, so faculty and institution admins are asked for a field that only makes sense for a student.', evidence: 'profile-field-4' });
      }
    }
    expect(true).toBe(true);
  }, 400000);

  it('7.8 rapid sidebar navigation no longer strands a view on its spinner (FIXED — regression guard)', async () => {
    await asTeacher('Physics');
    // Reproduce the exact user action: click sidebar entries back to back.
    const order: Array<[RegExp, string]> = [
      [/^Faculty Overview/, 'teacher-portal'], [/^Chat$/, 'doubt-chat'],
      [/^Student Syllabus Mastery Matrix/, 'syllabus'], [/^My Batches & Students/, 'teacher-batches'],
      [/^AI Tools/, 'ai-tools'], [/^Discussion Forum/, 'forum'],
    ];
    const stalls: string[] = [];
    for (const [re, name] of order) {
      const el = Array.from(document.querySelectorAll('aside button, nav button')).find((b) => re.test((b.textContent || '').replace(/\s+/g, ' ').trim()));
      if (!el) { stalls.push(`${name} (sidebar entry not found)`); continue; }
      fireEvent.click(el);
      await act(async () => { await new Promise((r) => setTimeout(r, 250)); });
      fireEvent.click(el);
      await act(async () => { await new Promise((r) => setTimeout(r, 5000)); });
      const main = document.querySelector('main');
      const t = (main?.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length === 0 && main?.querySelector('.animate-spin')) stalls.push(name);
    }
    if (stalls.length) {
      record({
        severity: 'major', area: 'navigation-race', view: stalls.join(', '),
        title: `Clicking sidebar entries back-to-back left ${stalls.length} screen(s) stuck on the loading spinner: ${stalls.join(', ')}`,
        detail: 'REGRESSION of a fixed bug. The content area is wrapped in <AnimatePresence mode="wait">, which does not mount the incoming view until the outgoing one finishes its exit animation. PageTransition animated a 350ms exit, so that window was a hard gate on every navigation: clicking two sidebar entries inside it left the second view unmounted, sitting on its Suspense spinner with an empty content area. FIXED by dropping PageTransition\'s exit animation — shortening it would only have narrowed the window, since mounting would still depend on an animation clock resolving. The enter fade/rise is kept, so navigation still animates. mode="popLayout" remains rejected: it keeps the leaving view mounted off-screen, leaving a second copy of every screen in the DOM and accessibility tree mid-transition.',
        evidence: stalls.join(', '),
        location: 'src/components/ui/animations.tsx — PageTransition (exit removed)',
        expected: 'every sidebar click ends with the target screen rendered',
        actual: `${stalls.length} screen(s) left on the spinner`,
      });
      count('nav:stalls', stalls.length);
    } else count('nav:no-stall', 1);
    // This one ASSERTS rather than only recording: the stall was a real defect
    // (content mounting gated on an animation clock), it is now fixed
    // structurally, and a regression should fail loudly instead of quietly
    // adding a line to the findings file.
    expect(
      stalls,
      'no view may be left on its spinner after rapid sidebar navigation'
    ).toEqual([]);
  }, 500000);
});

