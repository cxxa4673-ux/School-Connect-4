import { getStorageMode } from './config';

/**
 * Is this the browser-only demo campus?
 *
 * The Registrar pack screens draw a full school. The demo campus that ships
 * with the app (`inst_apex_1` — the profile the DEV "Preview Institute" panel
 * signs in as) only holds a handful of records, so its screens were empty
 * states on top of a finished design.
 *
 * The rule is deliberately narrow:
 *
 *   - local mode only — a Supabase campus always shows its own records;
 *   - the demo campus id only — a real school that signed up on this device
 *     must never see another school's children.
 *
 * `demoCoverage` (see `src/lib/__tests__/registrarScreens.test.ts`) pins both
 * halves so neither can be relaxed by accident.
 */
export const DEMO_CAMPUS_ID = 'inst_apex_1';
export const DEMO_CAMPUS_CODE = 'SC-INS-9001';

export function isDemoCampus(institution: { id?: string; schoolConnectId?: string } | null | undefined): boolean {
  if (!institution) return false;
  if (getStorageMode() !== 'local') return false;
  return institution.id === DEMO_CAMPUS_ID || institution.schoolConnectId === DEMO_CAMPUS_CODE;
}
