/**
 * communityShareHonesty — "shared with the community" is a claim about OTHER
 * devices, so it may only be made after the server accepted the key.
 *
 * `saveCommunityKeyPool` pushed the pool with a fire-and-forget
 * `.catch(() => {})`. A 401 (no server session), a demo device, or an offline
 * laptop left the key in ONE browser's localStorage while the panel said "saved
 * and shared with the community — for you and for others in the pool". Nobody
 * else could ever get it.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('community key sharing', () => {
  const service = read('src/services/monetizationService.ts');
  const panel = read('src/components/dashboard/PlanEntitlementBanner.tsx');

  it('the push reports whether the server accepted it', () => {
    expect(service).toMatch(/export async function pushCommunityKeysToServer/);
    expect(service).toMatch(/communitySyncOk = res\.ok/);
    expect(service).toMatch(/export function communityKeySyncReachedServer/);
  });

  it('the panel awaits the push before promising a shared key', () => {
    const at = panel.indexOf('pushCommunityKeysToServer()');
    expect(at).toBeGreaterThan(-1);
    // It must be awaited…
    expect(panel.slice(at - 20, at)).toMatch(/await\s/);
    // …and the refusal must be a different sentence, not the happy path.
    expect(panel).toMatch(/did not reach the server/);
    expect(panel).toMatch(/THIS device/);
  });
});

describe('key badges only claim a key that can actually answer', () => {
  const badgeFiles = [
    'src/components/dashboard/PlanEntitlementBanner.tsx',
    'src/components/institution/InstitutionSeatControlPanel.tsx',
  ];

  for (const file of badgeFiles) {
    it(`${file} shape-checks the key before saying "Active"`, () => {
      const src = read(file);
      expect(src).toMatch(/isGeminiKey\(/);
      // A bare truthiness check on the stored key is exactly the bug: any
      // 12+ character string saved by an older build read as "Active ✓".
      expect(src).not.toMatch(/byokGeminiKey \? '/);
      expect(src).not.toMatch(/schoolByokGeminiKey \? '/);
    });
  }
});

describe('campus key sharing (institution seat panel)', () => {
  const panel = read('src/components/institution/InstitutionSeatControlPanel.tsx');

  it('awaits the community push before saying the key is shared', () => {
    const at = panel.indexOf('pushCommunityKeysToServer()');
    expect(at).toBeGreaterThan(-1);
    expect(panel.slice(at - 20, at)).toMatch(/await\s/);
    // The failure path must be its own sentence, not the happy path.
    expect(panel).toMatch(/could NOT be shared with the community pool/);
  });

  it('never claims a campus-only key was shared', () => {
    expect(panel).toMatch(/It is for your campus only/);
  });
});
