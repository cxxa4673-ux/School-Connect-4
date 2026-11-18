import { describe, expect, it } from 'vitest';
import { studentStudyLabel } from '../trackRules';

describe('student study labels are not roles or assumed school affiliation', () => {
  it.each([undefined, '', 'indep', ' indep '])('graduate without a real school (%s) is independent', (institutionId) => {
    const profile = { standardClass: 'Graduate / Other', institutionId };
    expect(studentStudyLabel(profile)).toBe('Independent study');
    expect(studentStudyLabel(JSON.parse(JSON.stringify(profile)))).toBe('Independent study');
  });
  it('class study does not claim school membership', () => {
    expect(studentStudyLabel({ standardClass: 'Class 12' })).toBe('Class study');
    expect(studentStudyLabel({ standardClass: 'Class 6', institutionId: 'indep' })).toBe('Class study');
  });
  it('only a real school link earns the school label', () => {
    expect(studentStudyLabel({ standardClass: 'Class 12', institutionId: 'school-1' })).toBe('School study');
  });
  it('missing class and dropper profiles are not school classes', () => {
    expect(studentStudyLabel(undefined)).toBe('Independent study');
    expect(studentStudyLabel({ standardClass: 'Dropper Batch' })).toBe('Independent study');
  });
});
