/**
 * @vitest-environment node
 *
 * Two machine-checked promises about the button vocabulary migration.
 *
 * 1. THE RATCHET — the audited pages (and the chrome they mount) are on
 *    `Button` / `Chip`; the rest of the app still hand-rolls buttons and that is
 *    a per-page job. What must never happen is the number going UP while it is
 *    being done, so the per-file raw-`<button>` count is frozen in
 *    `scripts/button-budget.json` and any file that grows fails this test.
 *    Re-record after a migration with `node scripts/button-inventory.mjs --write`
 *    (`npm run check:buttons` prints the same report for humans).
 *
 * 2. THE EXEMPTIONS — every raw `<button>` left inside an audited file must be
 *    one of the marked families the shared vocabulary cannot express (a glyph
 *    cell, a full-screen click-catcher, a role="switch" track). This is checked
 *    here with the TypeScript compiler's JSX parser, i.e. with a *different*
 *    scanner from `designSystemGuard.test.ts` — that one reads the source with a
 *    regex, and the two disagreeing is exactly how a silent regression gets
 *    caught.
 *
 * A regex scanner is not used for the counting: it desyncs on the first
 * attribute containing `=>` or a template literal and then reports "0" for a
 * file that is full of buttons (which is how the first version of the audit
 * script mis-measured the chat page by 22 buttons).
 */
import { describe, it, expect } from 'vitest';
// Plain .mjs helper (no types emitted for it, so the shapes are asserted here).
import { inventory, readBudget, regressions, rawButtons } from '../../../scripts/button-inventory.mjs';

/** Every file either audit cleaned, plus the chrome both pages mount. */
const AUDITED_FILES = [
  // ?view=dashboard scope
  'src/components/layout/Navbar.tsx',
  'src/components/layout/Sidebar.tsx',
  'src/components/dashboard/StudentDashboard.tsx',
  'src/components/dashboard/LibraryQuickCard.tsx',
  'src/components/dashboard/DailyChallenges.tsx',
  'src/components/dashboard/PerformanceTrendsAnalytics.tsx',
  'src/components/dashboard/RevisionSchedule.tsx',
  'src/components/institution/AffiliationPanel.tsx',
  'src/components/settings/NotificationSettings.tsx',
  'src/components/study/StudyTimer.tsx',
  'src/components/ui/ExportButton.tsx',
  'src/components/ui/HeatmapCalendar.tsx',
  // …the parent's dashboard, which the same ?view=dashboard URL renders…
  'src/components/dashboard/ParentDashboard.tsx',
  'src/components/dashboard/TeacherDashboard.tsx',
  'src/components/dashboard/InstitutionDashboard.tsx',
  // …and the institution dashboard's two tabs.
  'src/components/dashboard/PublicProfilePanel.tsx',
  'src/components/dashboard/JoinRequestsPanel.tsx',
  // ?view=doubt-chat scope: the messenger + every dialog it opens
  'src/components/chat/DoubtChatSystem.tsx',
  'src/components/chat/AddClassmateModal.tsx',
  'src/components/chat/AddTeacherModal.tsx',
  'src/components/chat/AddParentModal.tsx',
  'src/components/chat/CallHistoryPanel.tsx',
  'src/components/chat/CallOverlay.tsx',
  'src/components/chat/MediaLightboxModal.tsx',
  // chrome both pages mount
  'src/components/layout/SyncErrorBanner.tsx',
  'src/components/layout/SessionNoticeBanner.tsx',
  'src/components/layout/BlockedViewNotice.tsx',
  'src/components/layout/OfflineIndicator.tsx',
  'src/components/modals/ProfileModal.tsx',
  'src/components/layout/MobileBottomNavigation.tsx',
  // ?view=ai-assistant scope: the leaderboard/study overlay the student
  // dashboard opens (measured separately by scripts/audit-design-tokens.mjs
  // --view=ai-assistant, because it carries its own light+dark palette).
  'src/components/ai/ConnectAIAssistant.tsx',
  // ?view=auth scope: the sign-in page and the account modal every signed-in
  // page can open (the modal renders the shared auth/AuthForm).
  'src/components/auth/LoginPage.tsx',
  'src/components/auth/AuthCard.tsx',
  'src/components/auth/AuthForm.tsx',
  'src/components/AuthForm.tsx',
  'src/components/auth/PhoneOtpForm.tsx',
  'src/components/auth/GoogleLoginDoctor.tsx',
  'src/components/modals/AuthModal.tsx',
  'src/components/auth/OnboardingPage.tsx',
  // ?view=pyq scope: the explorer, the subject and chapter pages, and the
  // question card they all render.
  'src/components/pyq/PYQExplorer.tsx',
  'src/components/pyq/SubjectPage.tsx',
  'src/components/pyq/ChapterPage.tsx',
  'src/components/pyq/QuestionCard.tsx',
  // ?view=flashcards scope: the flashcard studio (the app shell it renders is
  // already audited above).
  'src/components/study/MapsWithCards.tsx',
  // ?view=test-engine scope: the exam screen.
  'src/components/test-engine/CBTTestEngine.tsx',
  // ?view=bookmarks scope: the saved-questions shelf.
  'src/components/bookmarks/BookmarksView.tsx',
  // ?view=forum scope: the community page.
  'src/components/forum/ForumView.tsx',
  // ?view=mistakes scope: the mistake notebook.
  'src/components/study/MistakeNotebook.tsx',
  // ?view=study scope: the study hub.
  'src/components/study/StudyHub.tsx',
];

const EXEMPT = /data-glyph-cell|data-structural|data-stateful|data-surface|role="switch"/;

describe('button vocabulary — the migration ratchet', () => {
  it('no file hand-rolls more buttons than its budget', () => {
    const grew = regressions() as Array<{ file: string; was: number; now: number }>;
    expect(
      grew,
      grew.length
        ? 'Raw <button> count grew — use <Button>/<Chip> instead:\n' +
          grew.map((r) => `  ${r.file}: ${r.was} -> ${r.now}`).join('\n')
        : ''
    ).toEqual([]);
  });

  it('the ratchet is not vacuous (a one-button regression trips it)', () => {
    const budget = readBudget() as Record<string, number>;
    const current = inventory() as Record<string, number>;
    const [file, count] = Object.entries(budget).sort((a, b) => b[1] - a[1])[0];
    const sneaked = { ...current, [file]: current[file] + 1 };
    expect((regressions(sneaked, { ...budget, [file]: count + 1 }) as unknown[]).length).toBe(0);
    expect(
      (regressions(sneaked, budget) as Array<{ file: string }>).map((r) => r.file)
    ).toContain(file);
    expect(count).toBeGreaterThan(0);
  });

  it('every raw <button> left in an audited file is a marked exemption', () => {
    const offenders: string[] = [];
    let exemptCount = 0;
    for (const rel of AUDITED_FILES) {
      for (const btn of rawButtons(new URL(`../../../${rel}`, import.meta.url).pathname) as Array<{
        line: number;
        text: string;
      }>) {
        if (EXEMPT.test(btn.text)) exemptCount += 1;
        else offenders.push(`${rel}:${btn.line}`);
      }
    }
    expect(offenders, `unmarked hand-rolled buttons: ${offenders.join(', ')}`).toEqual([]);
    // …and the exemptions are real, not a list that quietly went empty.
    expect(exemptCount).toBeGreaterThanOrEqual(12);
  });
});
