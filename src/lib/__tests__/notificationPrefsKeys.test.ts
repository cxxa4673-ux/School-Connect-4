import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The institution alert keys are written in three places — the phone profile
 * (RoleProfilePhone INSTITUTION_ALERTS), both desktop/phone ProfileModals'
 * "Campus Alerts" rows, and read by useInstitutionAlerts. If one drifts, a
 * switch silently stops gating its alert. Pin the four keys together.
 */
const READ = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

function keysIn(source: string, marker: string, length: number): string[] {
  const start = source.indexOf(marker);
  expect(start, `marker not found: ${marker}`).toBeGreaterThanOrEqual(0);
  const slice = source.slice(start, start + length);
  return [...slice.matchAll(/\['([a-zA-Z]+)',/g)].map((m) => m[1]);
}

const EXPECTED = ['joinRequests', 'feeOverdue', 'batchAttendance', 'publicReviews'];

describe('notificationPrefs institution keys stay in sync', () => {
  it('RoleProfilePhone INSTITUTION_ALERTS defines the campus keys', () => {
    expect(keysIn(READ('src/components/modals/RoleProfilePhone.tsx'), 'const INSTITUTION_ALERTS', 600)).toEqual(EXPECTED);
  });

  it.each(['src/components/modals/ProfileModal.tsx', 'src/components/modals/ProfileModalDesk.tsx'])(
    '%s Campus Alerts rows use the same keys',
    (rel) => {
      expect(keysIn(READ(rel), 'Campus Alerts', 700)).toEqual(EXPECTED);
    },
  );

  it('useInstitutionAlerts consumes exactly those prefs keys', () => {
    const source = READ('src/components/institution/useInstitutionAlerts.ts');
    const consumed = [...source.matchAll(/prefs\?\.\.?\[?\'?([a-zA-Z]+)/g)].map((m) => m[1]);
    expect(new Set(consumed)).toEqual(new Set(EXPECTED));
  });

  it('types.ts documents the shared vocabulary', () => {
    const source = READ('src/types.ts');
    for (const key of EXPECTED) {
      expect(source).toContain(key);
    }
  });
});
