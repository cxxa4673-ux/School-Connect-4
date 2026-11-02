/**
 * Status messages must stay on screen long enough to be read.
 *
 * Every "saved!" notice in these panels worked like this:
 *
 *     setMsg({ ok, text });
 *     setTimeout(() => setMsg(null), 6000);
 *
 * The timer was never cancelled, so with two saves a few seconds apart the FIRST
 * timer cleared the SECOND message — the confirmation for the action the teacher
 * just took blinked away in a fraction of a second, and on the next save the
 * stale timer cleared it again. One ref per panel fixes it.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (rel: string) => readFileSync(path.resolve(__dirname, rel), 'utf8');

const FILES = [
  '../../components/admin/AdminNotesPublisherPanel.tsx',
  '../../components/admin/AdminQuestionBankPanel.tsx',
  '../../components/admin/AdminTestComposerPanel.tsx',
  '../../components/institution/InstitutionPublicProfile.tsx',
  '../../components/institution/InstitutionSeatControlPanel.tsx',
  '../../components/teacher/TeacherAssignments.tsx',
  '../../components/teacher/TeacherAttendance.tsx',
  '../../components/teacher/TeacherGradebook.tsx',
];

describe('auto-dismissing notices keep a single timer', () => {
  for (const file of FILES) {
    it(`${path.basename(file)} clears its previous dismiss timer first`, () => {
      const source = read(file);
      // Every armed dismiss timeout is guarded by clearTimeout on the same ref.
      const timers = source.match(/window\.setTimeout\(\(\) => set(?:Msg|null)\(/g) || [];
      expect(timers.length, `${file} should arm a dismiss timer`).toBeGreaterThan(0);
      expect(source).toMatch(/clearTimeout\((?:flashTimer|msgTimer)\.current\)/);
      // And no bare, unguarded dismiss timer is left behind.
      expect(source).not.toMatch(/^\s*setTimeout\(\(\) => setMsg\(null\)/m);
    });
  }
});
