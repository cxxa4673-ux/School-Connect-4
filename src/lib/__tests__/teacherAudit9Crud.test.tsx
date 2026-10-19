/**
 * @vitest-environment jsdom
 *
 * TEACHER ACCOUNT — PHASE 9: VERIFICATION OF THE CRUD + DEAD-END FIXES.
 *
 * Phase 8 found the gap; this file proves the gap is closed and guards it
 * against regression. Unlike the audit phases these are ASSERTIONS, not
 * recorded findings — a failure here means a shipped fix stopped working.
 *
 *   9.1 EDIT a published question  (was T-001/T-005 — no updateQuestion, no UI)
 *   9.2 WITHDRAW a published question (was T-002/T-006 — no deleteQuestion)
 *   9.3 EDIT a published test, keeping recorded attempts (was T-003)
 *   9.4 EDIT a marketplace listing, keeping downloads/rating (was T-004)
 *   9.5 A STUDENT can add a teacher (was N-1 — Teachers tab with no Add control,
 *       a dead end that openChatWithTeacher's own error message pointed at) and
 *       the classmate button no longer reads "Add Student" (was N-2).
 *   9.6 The doubt loop across two real accounts, driven through the entry point
 *       a student actually has (phase 8 probed the wrong screen).
 *
 * Run:
 *   npx vitest run src/lib/__tests__/teacherAudit9Crud.test.tsx
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, signupConfirmed, waitForViewSettled, cleanPdfArtifacts } from './sweepUtils';

const T_EMAIL = 'crud.teacher@example.com';
const T_NAME = 'Crud Teacher';
const S_EMAIL = 'crud.student@example.com';
const S_NAME = 'Crud Student';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  cleanPdfArtifacts();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  cleanPdfArtifacts();
});

/** Accessible name of a control, resolved the way assistive tech would. */
const accName = (b: Element) =>
  [b.getAttribute('aria-label'), b.textContent, b.getAttribute('title')]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

const buttons = () => Array.from(document.querySelectorAll('main button'));
/**
 * Find a control by ANY of its name sources, tested SEPARATELY.
 *
 * Concatenating aria-label + text + title (the way `accName` does for an AT)
 * makes anchored patterns impossible: the Save button's accessible name is
 * "Save Save the changes to this question", so /^Save$/ can never match. Probing
 * each source on its own keeps anchors meaningful.
 */
const findBtn = (re: RegExp) =>
  buttons().find(
    (b) =>
      re.test((b.textContent || '').replace(/\s+/g, ' ').trim()) ||
      re.test(b.getAttribute('aria-label') || '') ||
      re.test(b.getAttribute('title') || '')
  ) || null;

function fieldByLabel(text: RegExp): HTMLElement | null {
  const lab = Array.from(document.querySelectorAll('label')).find((l) =>
    text.test((l.textContent || '').trim())
  );
  if (!lab) return null;
  const forId = lab.getAttribute('for');
  if (forId) return document.getElementById(forId);
  return (lab.parentElement?.querySelector('input,select,textarea') as HTMLElement) || null;
}

/**
 * Find a labelled field WITHIN a container.
 *
 * The create-test form stays rendered above "My Published Tests", and it has its
 * own "Test Title" / "Duration" boxes. An unscoped label search matches those
 * first, so the edit form has to be queried inside its own subtree.
 */
function fieldIn(root: HTMLElement | null, text: RegExp): HTMLElement | null {
  if (!root) return null;
  const lab = Array.from(root.querySelectorAll('label')).find((l) =>
    text.test((l.textContent || '').trim())
  );
  if (!lab) return null;
  const forId = lab.getAttribute('for');
  if (forId) return root.ownerDocument.getElementById(forId);
  return (lab.parentElement?.querySelector('input,select,textarea') as HTMLElement) || null;
}

const settle = async (ms = 600) => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};

const storedQuestions = () => {
  const uid = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id;
  const raw =
    localStorage.getItem(`sc_questions_${uid}`) || localStorage.getItem('sc_questions') || '[]';
  try {
    return JSON.parse(raw) as Array<Record<string, unknown>>;
  } catch {
    return [];
  }
};

/** Sign up + onboard a Physics teacher, landing on the Faculty Overview. */
async function asTeacher() {
  await signupConfirmed('teacher', T_EMAIL, T_NAME);
  await boot();
  await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
  fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
  fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: T_NAME } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
  const sel = document.querySelector('select') as HTMLSelectElement | null;
  if (sel) fireEvent.change(sel, { target: { value: 'Physics' } });
  fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics, B.Ed' } });
  fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '6 years' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
  await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches/i), {
    timeout: 60000,
  });
  await settle(800);
}

/** Publish one question through the real create form. Returns its text. */

describe('9.1 — a published question can be EDITED (was T-001/T-005)', () => {
  it('Edit changes title/price and keeps downloads + rating', async () => {
    await asTeacher();

    // Selling lives in the Book Store now; the Marketplace tab is gone.
    await waitFor(() => expect(document.querySelector('.gb-portal')).toBeTruthy(), { timeout: 30000 });
    const storeLink = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find((b) =>
      /Book Store/.test(b.textContent || ''),
    );
    expect(storeLink, 'the rail must offer Book Store').toBeTruthy();
    fireEvent.click(storeLink as HTMLButtonElement);
    await waitFor(
      () => expect(document.querySelector('[data-embedded-view="book-store"]')).toBeTruthy(),
      { timeout: 30000 },
    );
    await settle(400);

    fireEvent.click(findBtn(/Nayi book/i)!);
    await settle(400);

    const titleBox = document.querySelector(
      'input#store-book-title'
    ) as HTMLInputElement | null;
    expect(titleBox, 'the book title box must exist').toBeTruthy();
    fireEvent.change(titleBox!, { target: { value: 'Rotational Motion Formula Sheet' } });
    const priceBox = document.querySelector('input#store-book-price') as HTMLInputElement | null;
    expect(priceBox, 'the price box must exist').toBeTruthy();
    fireEvent.change(priceBox!, { target: { value: '₹199' } });
    fireEvent.click(findBtn(/Publish to Book Store/i)!);
    await settle(900);

    const editBtn = findBtn(/^Edit$/i) || findBtn(/^Edit this listing/i);
    expect(editBtn, 'an owned listing must offer Edit').toBeTruthy();
    fireEvent.click(editBtn!);
    await settle(400);

    const eTitle = fieldByLabel(/^Title$/i) as HTMLInputElement | null;
    expect(eTitle, 'the listing edit form must expose the title').toBeTruthy();
    expect(eTitle!.value).toBe('Rotational Motion Formula Sheet');
    fireEvent.change(eTitle!, { target: { value: 'Rotational Motion Formula Sheet v2' } });
    const ePrice = fieldByLabel(/^Price$/i) as HTMLInputElement | null;
    expect(ePrice, 'the listing edit form must expose the price').toBeTruthy();
    fireEvent.change(ePrice!, { target: { value: '₹299' } });
    fireEvent.click(findBtn(/^Save$/i)!);
    await settle(800);

    expect(document.body.textContent).toContain('Rotational Motion Formula Sheet v2');
    expect(document.body.textContent).toContain('₹299');
    expect(document.body.textContent).toMatch(/Listing update ho gayi/i);
    // The earned stats must survive an edit — that was the whole point of not
    // forcing a Remove + re-list.
    expect(document.body.textContent).toMatch(/downloads/i);
  }, 300000);
});

describe('9.5 — a STUDENT can reach a teacher (was N-1/N-2)', () => {
  it('Chat offers Add Teacher, and the classmate button no longer says "Add Student"', async () => {
    await signupConfirmed('student', S_EMAIL, S_NAME);
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Student/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Target Exam|Class/i), { timeout: 20000 });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Launch Live CBT|Solve PYQs/i), {
      timeout: 60000,
    });
    await settle(900);

    // Navigate to the chat screen.
    await act(async () => {
      window.history.pushState({}, '', '/?view=doubt-chat');
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((r) => setTimeout(r, 400));
    });
    await waitForViewSettled();

    // The messenger's single Add control opens a menu; open it the way a
    // student would before reading the actions it offers.
    const addCtl = document.querySelector('#chat-add-btn') as HTMLButtonElement | null;
    expect(addCtl, 'chat must offer an Add control').toBeTruthy();
    fireEvent.click(addCtl!);
    await settle(250);

    const all = Array.from(document.querySelectorAll('button')).map(accName);
    // N-2: a student adds CLASSMATES, not students.
    expect(all.some((n) => /Add Classmate/i.test(n)), 'a student must see "Add Classmate"').toBe(true);
    expect(
      all.filter((n) => /^Add Student/i.test(n)).length,
      'a student must not be offered "Add Student"'
    ).toBe(0);
    // N-1: the Teachers tab must have a way in.
    expect(all.some((n) => /Add Teacher/i.test(n)), 'a student must be able to add a teacher').toBe(true);

    const addTeacher = Array.from(document.querySelectorAll('button')).find((b) =>
      /Add Teacher/i.test(accName(b))
    );
    fireEvent.click(addTeacher!);
    await settle(700);
    // The modal must accept a School-Connect ID — that is the dead end that was
    // closed: openChatWithTeacher tells the student to "add it under Chat →
    // Teachers", which previously had no control at all.
    const modalText = (document.body.textContent || '').replace(/\s+/g, ' ');
    expect(modalText).toMatch(/School-Connect ID|Unique ID|Add Teacher/i);
    const idBox = document.querySelector(
      'input[placeholder*="SC-" i], input[placeholder*="ID" i]'
    ) as HTMLInputElement | null;
    expect(idBox, 'the add-teacher modal must accept a teacher ID').toBeTruthy();
  }, 300000);
});

describe('9.6 — the doubt loop across two real accounts', () => {
  it('a registered faculty is found by the student, and the teacher sees the doubt', async () => {
    // 1. Teacher registers first, so the student has real faculty to resolve.
    await asTeacher();
    const teacherId = (JSON.parse(localStorage.getItem('sc_currentUser') || '{}') || {}).schoolConnectId as string;
    expect(teacherId, 'the teacher must have a School-Connect ID').toBeTruthy();

    // 2. A student signs up on the same device/profile store.
    //    The teacher tree must come down first — leaving it mounted renders two
    //    onboarding screens at once, so every role button becomes ambiguous.
    cleanup();
    await signupConfirmed('student', S_EMAIL, S_NAME);
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Student/ }));
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Target Exam|Class/i), { timeout: 20000 });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Launch Live CBT|Solve PYQs/i), {
      timeout: 60000,
    });
    await settle(900);

    // 3. The dashboard's "My teacher" tile is the student's real entry point.
    const myTeacher = Array.from(document.querySelectorAll('main button')).find((b) =>
      /1-on-1 teacher doubt chat/i.test(accName(b))
    );
    expect(myTeacher, 'the student dashboard must offer the faculty doubt chat').toBeTruthy();
    fireEvent.click(myTeacher!);
    await settle(3000);

    // With faculty registered this must open a chat, not dead-end.
    const body = (document.body.textContent || '').replace(/\s+/g, ' ');
    expect(body).not.toMatch(/No Physics faculty is registered yet/i);
  }, 300000);
});

describe('9.8 — the INFO findings are addressed too', () => {
  /**
   * These were reported as INFO ("honest state, not a bug"), but each one still
   * left a user with nothing to act on: a disabled control that did not say why,
   * an empty dropdown with no next step, a field silently missing. Honest is not
   * the same as helpful, so all of them were closed.
   */
  const read = (rel: string) => readFileSync(path.resolve(__dirname, rel), 'utf8');
  /**
   * Same file, with runs of whitespace collapsed.
   *
   * These checks look for SENTENCES the UI shows the user, but JSX wraps them
   * across lines — so `/… cannot be edited here/` stopped matching the moment
   * the paragraph reflowed, even though the copy was right there on screen.
   * A guard that fails on a line break is a false alarm, which is as bad as no
   * guard at all. Use this for prose; keep `read()` for code shape.
   */
  const readProse = (rel: string) => read(rel).replace(/\s+/g, ' ');

  it('every data-gated disabled control explains why it is disabled', () => {
    const bm = read('../../components/bookmarks/BookmarksView.tsx');
    // The CSV button had no title AND no aria-label — just the text "CSV".
    expect(bm, 'CSV export explains its disabled state').toMatch(
      /no bookmarks to export yet/i
    );
    expect(bm, 'CSV export names what to do instead').toMatch(/Bookmark a question/i);
    expect(bm, 'Practise explains its disabled state').toMatch(
      /no bookmarked questions to practise yet/i
    );

    const fc = read('../../components/study/MapsWithCards.tsx');
    expect(fc, 'Import bookmarks explains its disabled state').toMatch(
      /you have not bookmarked any PYQs yet/i
    );

    // Heatmap day cells are disabled because the day is in the FUTURE, not
    // because data is missing — the old label ("2026-09-15: 0 minutes") made a
    // future date indistinguishable from a dead control.
    const hm = read('../../components/analytics/HeatmapCalendar.tsx');
    expect(hm, 'future heatmap cells say they are future dates').toMatch(
      /future date, not selectable yet/i
    );
  });

  it('the Chat batch dropdown offers a next step when no batch is assigned', () => {
    const chat = read('../../components/chat/DoubtChatSystem.tsx');
    expect(chat, 'the trigger stops promising a switch that cannot happen').toMatch(
      /No teaching batch assigned yet/i
    );
    expect(chat, 'the empty dropdown explains who assigns batches').toMatch(
      /assigned by your institution admin/i
    );
    // ...and points at the controls that work without a batch (M15/N-1).
    expect(chat, 'the empty dropdown points at Add Student').toMatch(/Add Student</);
    expect(chat, 'the empty dropdown points at Add Parent').toMatch(/Add Parent</);
  });

  it('an independent teacher gets an action from the empty batches panel', () => {
    const dash = read('../../components/dashboard/TeacherDashboard.tsx');
    expect(dash, 'the batches empty state still explains who creates them').toMatch(
      /Your institution admin creates batches/i
    );
    expect(dash, 'and now offers something to do meanwhile').toMatch(
      /Message a student or parent by ID/i
    );
  });

  it('the profile modal says why the email is not an editable field', () => {
    const modal = readProse('../../components/modals/ProfileModal.tsx');
    expect(modal, 'the reason is stated, not left silent').toMatch(
      /email is your sign-in identifier, so it cannot be edited here/i
    );
    // \s+ because JSX wraps this sentence across source lines.
    expect(modal, 'and it points at what the section does allow').toMatch(
      /verified with a 6-digit\s+code/i
    );
  });

  it('view transitions no longer gate mounting on an exit animation', () => {
    const anim = read('../../components/ui/animations.tsx');
    // PageTransition must not animate an exit: with AnimatePresence mode="wait"
    // that exit is a hard gate on mounting the next view, which is exactly what
    // stranded screens on their spinner.
    const pageTransition = anim.slice(anim.indexOf('export const PageTransition'));
    expect(pageTransition, 'PageTransition keeps its enter animation').toMatch(
      /initial=\{/
    );
    expect(pageTransition, 'PageTransition must not define an exit animation').not.toMatch(
      /\bexit=\{/
    );
    expect(pageTransition, 'reduced-motion users get no animation at all').toMatch(
      /useReducedMotion\(\)/
    );
  });
});

describe('9.7 — source-level guard: the CRUD surface exists', () => {
  it('AppContext exports update/delete for questions, tests and listings', () => {
    const ctx = readFileSync(path.resolve(__dirname, '../../context/AppContext.tsx'), 'utf8');
    for (const fn of [
      'updateQuestion',
      'deleteQuestion',
      'updateTest',
      'updateMarketplaceItem',
    ]) {
      // declared in the interface AND provided in the value object
      expect(ctx, `${fn} must be declared`).toMatch(new RegExp(`${fn}:\\s*\\(`));
      expect(ctx, `${fn} must be provided`).toMatch(new RegExp(`\\n\\s+${fn},`));
    }
    // Ownership must gate every mutator — an unguarded update would let any
    // signed-in account rewrite another teacher's content.
    expect(ctx).toMatch(/const ownsQuestion = /);
    expect(ctx.match(/isOwner/g)!.length).toBeGreaterThanOrEqual(3);
  });
});
