/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest';
import { requestParentSyllabusChild, takeParentSyllabusChild } from '../parentSyllabusHandoff';

describe('parent syllabus child handoff', () => {
  beforeEach(() => sessionStorage.clear());
  it('uses an authorized linked child exactly once', () => {
    requestParentSyllabusChild('parent-1', 'SC-STU-2049');
    expect(takeParentSyllabusChild('parent-1', ['SC-STU-2048', 'SC-STU-2049'])).toBe('SC-STU-2049');
    expect(takeParentSyllabusChild('parent-1', ['SC-STU-2049'])).toBeNull();
  });
  it('never hands another account or an unlinked child to the tracker', () => {
    requestParentSyllabusChild('parent-1', 'SC-STU-2049');
    expect(takeParentSyllabusChild('parent-2', ['SC-STU-2049'])).toBeNull();
    requestParentSyllabusChild('parent-1', 'SC-STU-2049');
    expect(takeParentSyllabusChild('parent-1', ['SC-STU-2048'])).toBeNull();
  });
});
