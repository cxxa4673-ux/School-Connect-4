/**
 * Chat openers must answer, never explode.
 *
 * `openDirectChat` and `openChatWithTeacher` are awaited straight inside
 * onClick handlers in eight components (student, parent, syllabus tracker,
 * result doubt buttons…). In Supabase mode they reach the network for the peer
 * profile, so a flaky connection rejected the promise: the rejection left the
 * click handler, nothing was written to the component's error slot, and the
 * "Message" button looked dead — no spinner, no message, no chat.
 *
 * Both entry points now resolve `{ ok: false, message }` in every case. The
 * implementation detail (the `…Unsafe` inner function) keeps the diff small but
 * means the wrapper — not the raw body — must be what the context exposes.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const source = readFileSync(path.resolve(__dirname, '../../context/AppContext.tsx'), 'utf8');
const study = readFileSync(path.resolve(__dirname, '../../context/StudyContext.tsx'), 'utf8');

describe('context chat openers never reject', () => {
  for (const name of ['openDirectChat', 'openChatWithTeacher']) {
    it(`${name} wraps its body in try/catch`, () => {
      const wrapperAt = source.indexOf(`const ${name} = async (`);
      expect(wrapperAt, `${name} wrapper should exist`).toBeGreaterThan(-1);
      const body = source.slice(wrapperAt, wrapperAt + 500);
      expect(body).toContain('try {');
      expect(body).toContain(`await ${name}Unsafe(`);
      expect(body).toMatch(/catch \{[\s\S]*ok: false[\s\S]*message:/);
      // The raw implementation must not be exported under the public name.
      expect(source.match(new RegExp(`const ${name} = `, 'g'))?.length).toBe(1);
    });
  }

  it('joinGroupByCode catches corrupt localStorage buckets too', () => {
    const at = study.indexOf('const joinGroupByCode = useCallback');
    const body = study.slice(at, at + 4200);
    // Local-mode bucket scan sits inside a try now, not only the supabase call.
    expect(body).toContain("Could not read the saved groups on this device. Retry.");
  });
});
