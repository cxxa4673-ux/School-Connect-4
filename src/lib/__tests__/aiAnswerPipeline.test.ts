/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The AI answer pipeline spans five files: the sanitizer, the classifier, the
 * provider route, the service and the chat bubble. Each link is unit-tested on its
 * own; this file only asserts that they are still WIRED — the failure mode it guards
 * is a refactor that keeps every test green while a value stops reaching the student
 * (e.g. the server computes `check` and the UI never renders it, so a verified answer
 * and a wrong one look identical).
 *
 * Written as source assertions because `server.ts` is a single Express file and the
 * component needs the whole AppContext to mount; the repo already reads source for
 * exactly this class of check (see `apiResponseBody.test.ts`).
 */
const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

describe('AI answer pipeline wiring', () => {
  const server = read('server.ts');
  const start = server.indexOf("app.post('/api/ai/chat'");
  const after = server.indexOf("app.post('/api/ai", start + 10);
  // If the slice boundaries ever stop holding, say so directly — an empty `route`
  // would otherwise make every assertion below "pass" by matching nothing.
  const route = (() => {
    expect(start).toBeGreaterThan(-1);
    expect(after).toBeGreaterThan(start);
    return server.slice(start, after);
  })();

  it('finds the chat route in server.ts', () => {
    expect(route.length).toBeGreaterThan(2000);
    expect(route).toContain('withoutProvider');
  });

  it('cleans the student message before anything else uses it', () => {
    expect(route).toMatch(/const cleanedInput = sanitizeChatMessage\(rawMessage\)/);
    // the model must see the cleaned text, the transcript the echo-safe version
    expect(route).toMatch(/modelPrompt/);
    expect(route).toMatch(/echoText/);
  });

  it('routes the turn through a style profile instead of one fixed word cap', () => {
    expect(route).toMatch(/styleForQuestion\(cleanedInput\.text, Boolean\(rawImage\?\.data\)\)/);
    expect(route).toMatch(/temperature: styleProfile\.temperature/);
    expect(route).toMatch(/maxTokens: styleProfile\.maxTokens/);
    expect(route).toMatch(/Turn rule \(\$\{styleProfile\.style\}\)/);
    // No global length sermon left in either persona prompt.
    expect(server).not.toMatch(/under (250|300) words unless/);
  });

  it('verifies the arithmetic and ships the verdict through every layer', () => {
    expect(route).toMatch(/checkAnswerAgainstQuestion\(/);
    expect(route).toMatch(/check: check\.verdict/);
    expect(read('src/services/aiService.ts')).toMatch(/check: data\.check === 'agree'/);
    const bubble = read('src/components/ai/ConnectAIAssistant.tsx');
    expect(bubble).toMatch(/data-ai-note=\{/);
    expect(bubble).toMatch(/msg\.check === 'mismatch'/);
    expect(bubble).toMatch(/msg\.check === 'agree'/);
    expect(read('src/context/AppContext.tsx')).toMatch(/check: answer\.check/);
    expect(read('src/types.ts')).toMatch(/check\?: 'agree' \| 'mismatch' \| 'skip'/);
  });

  it('never shows a green tick for something it did not verify', () => {
    // `skip` must fall to the unverified branch: a tick that is always green is worse
    // than no tick, because a student stops reading the answer.
    const bubble = read('src/components/ai/ConnectAIAssistant.tsx');
    const agreeIdx = bubble.indexOf("msg.check === 'agree'");
    const skipIdx = bubble.indexOf("msg.check === 'skip'");
    expect(agreeIdx).toBeGreaterThan(-1);
    expect(skipIdx).toBe(-1);
  });
  it('tells the student ONE thing when the answer is cut off', () => {
    // The hint lives in `questionStyle.ts` and both routes import it; two hand-written
    // variants meant a chat reply said "continue from there" while the same truncation
    // in an explanation said "ask again", and only one of them was ever true.
    expect(route).toContain('TRUNCATION_HINT');
    expect(server.slice(server.indexOf("app.post('/api/ai/explain-question'"))).toMatch(
      /explanationNote = result\.truncated \? TRUNCATION_HINT/
    );
    expect(read('src/lib/questionStyle.ts')).toContain('export const TRUNCATION_HINT');
  });
});
