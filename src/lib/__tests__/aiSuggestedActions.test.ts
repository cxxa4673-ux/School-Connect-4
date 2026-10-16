/**
 * QA-STU-16 — every AI "suggested action" either goes somewhere real or is
 * refused on purpose. No dead buttons, no invisible payload.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  AI_ACTIONS_WITH_NO_DESTINATION,
  AI_ACTION_NAMES,
  isLiveAiAction,
  resolveAiAction,
} from '../aiActions';
import { ALL_APP_VIEWS, canRoleView } from '../viewRoute';

const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

/** Every action name the API can put on a reply. */
function emittedActions(): Set<string> {
  const found = new Set<string>();
  for (const file of ['server.ts', 'src/context/AppContext.tsx']) {
    for (const m of read(file).matchAll(/action:\s*'([A-Z_]+)'/g)) found.add(m[1]);
  }
  return found;
}

const ROLES = ['student', 'parent', 'teacher', 'institution_admin'] as const;

describe('the action list the server ships is the action list we handle', () => {
  it('every emitted action resolves for some role, or is refused with a reason', () => {
    const emitted = emittedActions();
    expect(emitted.size, 'the scan found no actions — did the source shape change?').toBeGreaterThan(10);

    const unhandled = [...emitted].filter(
      (a) => !ROLES.some((role) => isLiveAiAction(a, role)) && !AI_ACTIONS_WITH_NO_DESTINATION[a]
    );
    expect(
      unhandled,
      `actions with no destination and no documented refusal: ${unhandled.join(', ')}`
    ).toEqual([]);
  });

  it('the refusal list stays truthful — a refused action really has no home', () => {
    for (const action of Object.keys(AI_ACTIONS_WITH_NO_DESTINATION)) {
      for (const role of ROLES) expect(resolveAiAction(action, role), `${action} resolves for ${role}`).toBeNull();
      expect(AI_ACTION_NAMES).toContain(action);
    }
  });

  it('no chip points at a view the router would bounce', () => {
    for (const action of AI_ACTION_NAMES) {
      for (const role of ROLES) {
        const resolved = resolveAiAction(action, role);
        if (!resolved || resolved.kind !== 'view') continue;
        expect(ALL_APP_VIEWS).toContain(resolved.view);
        expect(
          canRoleView(role, resolved.view),
          `${role} got a chip for ${resolved.view}, which the guard would refuse`
        ).toBe(true);
      }
    }
  });
});

describe('resolveAiAction', () => {
  it('maps a student’s practice actions to their own screens', () => {
    expect(resolveAiAction('OPEN_PYQS', 'student')).toEqual({ kind: 'view', view: 'pyq' });
    expect(resolveAiAction('OPEN_TESTS', 'student')).toEqual({ kind: 'view', view: 'test-series' });
    expect(resolveAiAction('VIEW_REVISION', 'student')).toEqual({ kind: 'view', view: 'revise' });
    expect(resolveAiAction('VIEW_FORMULA_SHEET', 'student')).toEqual({ kind: 'run', run: 'formula-sheet' });
  });

  it('does not hand a student a staff CTA', () => {
    // The reply text may mention them; the chip must not exist.
    expect(resolveAiAction('OPEN_CREATE_TEST', 'student')).toBeNull();
    expect(resolveAiAction('OPEN_ADMIN_STUDENTS', 'student')).toBeNull();
    expect(resolveAiAction('OPEN_PARENT_REPORTS', 'student')).toBeNull();
    // …and the same actions are live for the role that owns them.
    expect(resolveAiAction('OPEN_CREATE_TEST', 'teacher')).toEqual({ kind: 'view', view: 'teacher-create-test' });
    expect(resolveAiAction('OPEN_ADMIN_STUDENTS', 'institution_admin')).toEqual({
      kind: 'view',
      view: 'institution-students',
    });
    expect(resolveAiAction('OPEN_PARENT_REPORTS', 'parent')).toEqual({ kind: 'view', view: 'parent-reports' });
  });

  it('“doubt queue” means the faculty queue for staff and the student chat for students', () => {
    expect(resolveAiAction('OPEN_DOUBTS', 'teacher')).toEqual({ kind: 'view', view: 'teacher-doubts' });
    // An admin has no doubt queue of their own — they get the chat, never a chip
    // the role guard would refuse.
    expect(resolveAiAction('OPEN_DOUBTS', 'institution_admin')).toEqual({ kind: 'view', view: 'doubt-chat' });
    expect(resolveAiAction('OPEN_DOUBTS', 'student')).toEqual({ kind: 'view', view: 'doubt-chat' });
  });

  it('a school-only student is not offered a chip for a view the router refuses', () => {
    const schoolOnly = {
      role: 'student' as const,
      standardClass: 'Class 12',
      enrolledExams: [],
    };
    const onExamTrack = { ...schoolOnly, enrolledExams: ['JEE Main'] as const };
    // No profile → role-only behaviour, unchanged.
    expect(resolveAiAction('OPEN_PYQS', 'student')).toEqual({ kind: 'view', view: 'pyq' });
    expect(resolveAiAction('OPEN_PYQS', 'student', onExamTrack as never)).toEqual({
      kind: 'view',
      view: 'pyq',
    });
    expect(resolveAiAction('OPEN_PYQS', 'student', schoolOnly as never)).toBeNull();
    // The school-side views a student keeps are unaffected.
    expect(resolveAiAction('OPEN_SYLLABUS', 'student', schoolOnly as never)).toEqual({
      kind: 'view',
      view: 'syllabus',
    });
  });

  it('an unknown or empty action resolves to nothing', () => {
    expect(resolveAiAction('TELEPORT_TO_MOON', 'student')).toBeNull();
    expect(resolveAiAction(undefined, 'student')).toBeNull();
    expect(resolveAiAction('', 'student')).toBeNull();
    expect(isLiveAiAction('OPEN_PYQS', undefined)).toBe(false);
  });
});

describe('the chips are actually rendered (QA-STU-16’s other half)', () => {
  it('ConnectAIAssistant reads suggestedActions and closes the panel on navigate', () => {
    const panel = read('src/components/ai/ConnectAIAssistant.tsx');
    expect(panel).toMatch(/msg\.suggestedActions/);
    // The profile rides along so a chip the student's OWN track refuses (a
    // school-only student being offered "Open PYQs") is never rendered —
    // role-only resolution could not see that.
    expect(panel).toMatch(
      /resolveAiAction\(act\.action, currentUser\?\.role, currentUser\)/,
    );
    expect(panel).toMatch(/if \(!resolved\) return null;/); // no dead button
    expect(panel).toMatch(/setIsAIAssistantOpen\(false\)/); // navigation is visible
    // …and the field is no longer unread anywhere in the app.
    expect(read('src/lib/aiActions.ts')).toMatch(/export function resolveAiAction/);
  });
});
