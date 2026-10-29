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
