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

  it('the panel proves the key with a real request before saving it', () => {
    /**
     * Shipped shape: the save path no longer trusts the string's shape alone, it
     * asks Google for one real answer with the pasted key and only saves a
     * `valid` verdict (`verifyAndSaveByokKey`). It also never announces the key
     * as shared — the live check is the only claim made.
     */
    expect(panel).toMatch(/await verifyAndSaveByokKey\(\{/);
    expect(panel).toMatch(/contributeToCommunity: byokShareCommunity/);
    // Sharing is opt-in: a key pasted by its owner must never be donated by default.
    expect(panel).toMatch(/byokShareCommunity, setByokShareCommunity\] = useState\(false\)/);
    // The old blanket "saved and shared … for others in the pool" promise is gone.
    expect(panel).not.toMatch(/shared with the community —/);
  });
});

describe('key badges only claim a key that can actually answer', () => {
  it('the plan banner labels the key from what was PROVED about it', () => {
    const src = read('src/components/dashboard/PlanEntitlementBanner.tsx');
    // `describeSavedKeyStatus` renders "tested" / "rejected" / "not tested yet"
    // from the last live check — a truthiness check on the stored string is the
    // bug that produced "Own AI Key Active ✓" for a deleted key.
    expect(src).toMatch(/describeSavedKeyStatus\(/);
    expect(src).not.toMatch(/byokGeminiKey \? '/);
  });

  it('the campus panel shape-checks the key before saying "Active"', () => {
    const src = read('src/components/institution/InstitutionSeatControlPanel.tsx');
    expect(src).toMatch(/isGeminiKey\(/);
    expect(src).not.toMatch(/schoolByokGeminiKey \? '/);
  });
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
