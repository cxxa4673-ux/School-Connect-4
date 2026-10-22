import { it } from 'vitest';
import { buildDemoSchool } from '../demoSchool';
it('dup ids', () => {
  const s = buildDemoSchool({ ownerId: 'owner-uid-1', today: '2026-10-22' });
  const ids = s.profiles.map((p) => p.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  const scs = s.profiles.map((p) => p.schoolConnectId);
  const dupSc = scs.filter((id, i) => scs.indexOf(id) !== i);
  console.log('DUP_IDS', JSON.stringify(dup), 'DUP_SC', JSON.stringify(dupSc), 'TOTAL', ids.length);
});
