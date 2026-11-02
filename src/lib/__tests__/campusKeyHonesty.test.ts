/**
 * The campus AI key must not be donated, and must not be declared saved when it
 * only exists on one browser.
 *
 * `saveInstitutionLicense` fired its PUT with `.catch(() => {})`, and the campus
 * console reported "Campus AI key saved and shared with community! All students,
 * teachers, and community members now have Unlimited AI." Three separate lies:
 *
 *   · the request may have failed (401/403 for anyone but the licensed owner, or
 *     simply offline) — the key then lived in ONE localStorage and no student on
 *     any other device ever had it;
 *   · "shared with community" was automatic, so the college's paid key was
 *     donated to strangers with no way to refuse;
 *   · the daily ceiling is this app's own counter (300 per student), not Google's
 *     "unlimited" tier.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const panel = readFileSync(
  path.resolve(__dirname, '../../components/institution/InstitutionSeatControlPanel.tsx'),
  'utf8',
);
const service = readFileSync(
  path.resolve(__dirname, '../../services/monetizationService.ts'),
  'utf8',
);

describe('campus AI key — opt-in sharing, reported sync', () => {
  it('never shares the campus key unless the office ticked the box', () => {
    expect(panel).toMatch(/schoolByokContributeCommunity: !!campusKey && shareCampusKey/);
    expect(panel).not.toMatch(/schoolByokContributeCommunity: !!campusKey,/);
    expect(panel).toContain('Also share this key with the community pool');
    // The checkbox reflects what is stored, so saving does not un-share by accident.
    expect(panel).toMatch(/setShareCampusKey\(!!license\.schoolByokContributeCommunity\)/);
    // Pool add is behind the same flag (and, since the panel now reports the
    // server push, inside a try/catch rather than as the first statement).
    expect(panel).toMatch(/if \(campusKey && shareCampusKey\) \{[\s\S]{0,240}addToCommunityKeyPool\(/);
  });

  it('awaits the server sync and reports which outcome happened', () => {
    expect(panel).toContain('await syncInstitutionLicense(');
    expect(panel).toMatch(/saved on THIS device only/);
    expect(service).toContain('export async function syncInstitutionLicense');
    // The silent fail-fast sync is gone from the save path's default branch…
    expect(service).not.toMatch(/body: JSON\.stringify\(\{ license \}\),\s*\}\)\.catch\(\(\) => \{\}\);/);
    // …and the old blanket promise is not repeated in the panel.
    expect(panel).not.toMatch(/Unlimited AI for All/);
    expect(panel).not.toMatch(/now have Unlimited AI/);
  });

  it('does not claim the key makes AI unlimited', () => {
    expect(panel).toContain('This is not unlimited.');
  });
});
