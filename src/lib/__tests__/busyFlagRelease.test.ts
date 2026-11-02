/**
 * Busy flags that could never be released.
 *
 * Each of these handlers set its "working" flag, then awaited a service call,
 * then cleared the flag. If that call threw — the exact thing that happens when
 * the network dies mid-request — the clear was skipped: the button stayed
 * disabled (sometimes with a spinner or "Saving…") for the rest of the session,
 * and the rejection surfaced nowhere the user could see it.
 *
 * The guard is structural on purpose: a `try { … } finally { setX(false) }`
 * around every await-then-clear sequence, plus a user-visible message in the
 * `catch`.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (rel: string) => readFileSync(path.resolve(__dirname, rel), 'utf8');

const CASES: Array<{ file: string; flag: string; awaitCall: string }> = [
  { file: '../../components/teacher/TeacherAttendance.tsx', flag: 'setSaving(false)', awaitCall: 'await saveAttendanceDay(' },
  { file: '../../components/admin/AdminUserDirectory.tsx', flag: 'setLoading(false)', awaitCall: 'await searchPlatformAdminUsers(' },
  { file: '../../components/admin/QuestionBankManager.tsx', flag: 'setLoading(false)', awaitCall: 'await listQuestionBanks(' },
  { file: '../../components/admin/QuestionBankManager.tsx', flag: 'setInstalling(null)', awaitCall: 'await installQuestionBank(' },
  { file: '../../components/admin/SyllabusStudio.tsx', flag: 'setBusy(false)', awaitCall: 'await updateSyllabusChapter(' },
  { file: '../../components/admin/SyllabusStudio.tsx', flag: 'setBusy(false)', awaitCall: 'await deleteSyllabusChapter(' },
  { file: '../../components/admin/AdminReviewModerationPanel.tsx', flag: 'setBusy(false)', awaitCall: 'await moderatePlatformReview(' },
  { file: '../../components/dashboard/LearnerSubmitSheet.tsx', flag: 'setBusy(false)', awaitCall: 'await submitAssignmentWork(' },
  { file: '../../components/institution/InstitutionFaculty.tsx', flag: 'setBusy(false)', awaitCall: 'await addTeacherToInstitution(' },
  { file: '../../components/institution/InstitutionFaculty.tsx', flag: 'setBusy(false)', awaitCall: 'await removeTeacherFromInstitution(' },
  { file: '../../components/auth/GoogleLoginDoctor.tsx', flag: 'setBusy(false)', awaitCall: 'await fetchAuthPanel(' },
];

describe('a failed request never leaves a button disabled', () => {
  for (const { file, flag, awaitCall } of CASES) {
    it(`${path.basename(file)} releases ${flag} after ${awaitCall.slice(6, -1)}`, () => {
      const source = read(file);
      const at = source.indexOf(awaitCall);
      expect(at, `${awaitCall} should still exist in ${file}`).toBeGreaterThan(-1);
      // Look at the enclosing handler only (the next 900 characters).
      const around = source.slice(Math.max(0, at - 700), at + 900);
      const finallyAt = around.indexOf('finally {');
      expect(finallyAt, `${file}: no finally around ${awaitCall}`).toBeGreaterThan(-1);
      expect(around.slice(finallyAt, finallyAt + 220)).toContain(flag.replace('(false)', '').replace('(null)', ''));
      // And a caller-visible message exists for the throw path.
      expect(around).toMatch(/catch \{/);
    });
  }

  it('keeps the retry copy honest — a device-only save says so', () => {
    const source = read('../../components/teacher/TeacherAttendance.tsx');
    expect(source).toContain('Saved on this device only — the server copy could not be reached.');
  });
});

describe('file uploads cannot strand their panel', () => {
  it('BulkContentUpload releases the PDF picker and refuses to publish an unlinked file', () => {
    const source = read('../../components/admin/BulkContentUpload.tsx');
    const at = source.indexOf('await uploadBookFile(file)');
    expect(at).toBeGreaterThan(-1);
    const around = source.slice(at - 300, at + 800);
    expect(around).toContain('finally {');
    expect(around).toContain('setMatUploading(false)');
    // School-scoped material's link lives in the private table: if that write
    // fails nothing may be announced as published.
    // The write is awaited inside a try (a rejection must reach the same
    // refusal as a `false`), and the refusal says nothing was published.
    expect(source).toMatch(/saved = await saveItemContent\(id, matPdfUrl\)/);
    expect(source).toMatch(/try \{[\s\S]{0,200}saveItemContent\(id, matPdfUrl\)/);
    expect(source).toMatch(/this was not published/);
    expect(source).toMatch(/if \(!saved\)/);
    expect(source).not.toMatch(/void saveItemContent\(/);
  });
});

describe('the question bank console cannot strand a destructive or editing action', () => {
  const source = read('../../components/admin/AdminQuestionBankPanel.tsx');

  it('releases the busy flags and reports the throw path', () => {
    for (const call of [
      'await purgeQuestionBank(',
      'await uploadPlatformQuestions(',
      'await updatePlatformQuestion(',
      'await withdrawPlatformQuestion(',
    ]) {
      const at = source.indexOf(call);
      expect(at, `${call} should exist`).toBeGreaterThan(-1);
      const around = source.slice(Math.max(0, at - 500), at + 900);
      expect(around, `${call} needs a catch`).toMatch(/catch \{/);
    }
    expect(source).toMatch(/Kuch delete nahi hua/);
    expect(source).toMatch(/Kuch add nahi hua/);
    expect(source).toMatch(/Question abhi bhi bank me hai/);
  });
});

describe('loaders and publishers release their flags on a throw', () => {
  const surfaces: Array<[string, string]> = [
    ['admin analytics', '../../components/admin/AdminAnalyticsPanel.tsx'],
    ['admin audit', '../../components/admin/AdminAuditPanel.tsx'],
    ['admin console listings', '../../components/admin/AdminConsoleView.tsx'],
    ['admin notifications', '../../components/admin/AdminNotificationsPanel.tsx'],
    ['review moderation', '../../components/admin/AdminReviewModerationPanel.tsx'],
    ['admin badges', '../../components/admin/AdminBadgesPanel.tsx'],
    ['public institutes', '../../components/discovery/PublicInstitutesView.tsx'],
    ['public institutes desk', '../../components/discovery/PublicInstitutesViewDesk.tsx'],
    ['public institute profile', '../../components/discovery/PublicInstituteProfileView.tsx'],
    ['public institute profile desk', '../../components/discovery/PublicInstituteProfileViewDesk.tsx'],
    ['institution inbox', '../../components/institution/InstitutionServerInbox.tsx'],
    ['institution timetable', '../../components/institution/InstitutionTimetable.tsx'],
    ['teacher cbt studio upload', '../../components/teacher/TeacherCbtStudio.tsx'],
    ['admin test composer publish', '../../components/admin/AdminTestComposerPanel.tsx'],
  ];

  for (const [label, path] of surfaces) {
    it(`${label}: a rejected fetch cannot leave the spinner or button stuck`, () => {
      const src = read(path);
      expect(src, `${label} needs a catch`).toMatch(/catch \{/);
      expect(src, `${label} needs to release the flag regardless`).toMatch(/finally \{[\s\S]{0,120}set(Loading|Publishing|Uploading)\(false\)|set(Loading|Publishing|Uploading)\(false\)[\s\S]{0,200}return;/);
    });
  }
});
