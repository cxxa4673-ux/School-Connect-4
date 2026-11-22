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
  it('grounds the weakness tail in the student’s own records, not in the model', () => {
    // The feature is a promise about DATA, so the test is about wiring: the route must
    // match against `recentWrong`, must fall back to an explicit SILENCE instruction when
    // nothing matches, and must send the matched labels back as `tail` so the UI can stamp
    // the paragraph as measured. A route that quietly starts asking the model for its
    // opinion about the student would pass every other test in this file.
    // Asserted on the whole file, not the route slice: the match runs BEFORE the guarded
    // block so the offline path and the log line can use the same result, and a slice
    // that quietly excludes it would make this test pass for the wrong reason.
    expect(server).toContain('buildWeaknessTail(');
    expect(server).toContain('const recentWrong = (Array.isArray(rawContext.recentWrong)');
    expect(server).toContain('No recorded wrong answer overlaps this question, so say NOTHING');
    expect(server).toContain('tail: weakness.matches.length ? weakness.matches : undefined');
    expect(read('src/lib/answerTail.ts')).toContain('never end the reply by asking whether the student wants this');
    // "linked" vs "pattern" must survive the trip to the client, or the label blurs a
    // real topic link with a mere repetition in the results.
    expect(route).toContain("weaknessKind: weakness.matches.length");
    const svc = read('src/services/aiService.ts');
    expect(svc).toContain('Array.isArray(data.tail) && data.tail.length ? (data.weaknessKind');
  });

  it('gives the chat a memory of the whole thread, at no extra model call', () => {
    // 8 turns was too short a window for follow-ups; the digest is what makes widening it
    // affordable, and it must key the cache so one thread's reply is never served to another.
    expect(route).toContain('.slice(-16)');
    expect(route).toContain('modelPrompt + weakness.digestNote');
    expect(server).toContain('threadMemory: `${recentWrong.length}:${rawHistory.length}`');
    expect(server).toContain('history: rawHistory.slice(-2)');
  });

  it('shows the weakness line as a separate, labelled band in the UI', () => {
    const ui = read('src/components/ai/ConnectAIAssistant.tsx');
    expect(ui).toContain('data-ai-weakness');
    // Two labels, because two different claims. Blurring them is the failure mode here.
    expect(ui).toContain('From your own mistakes:');
    expect(ui).toContain('Pattern in your past tests:');
    expect(ui).toContain('weakness: answer.weakness');
    expect(ui).toContain('weaknessKind: answer.weaknessKind');
  });

  it('does not call a genuine model answer "no readable explanation"', () => {
    // The note used to ride along in the success-path fallback object, so a real,
    // on-topic solution was labelled boilerplate. The success fallback must carry no
    // note; the dishonesty only ever belonged to the rejection path, which
    // normalizeExplanation synthesises itself.
    const slice = server.slice(server.indexOf("app.post('/api/ai/explain-question'"));
    const callIdx = slice.indexOf('normalizeExplanation(');
    expect(callIdx).toBeGreaterThan(-1);
    const callEnd = slice.indexOf('})', callIdx);
    const successFallback = slice.slice(callIdx, callEnd);
    expect(successFallback).not.toContain('no readable explanation');
    // Honest rejection text still lives in the normaliser.
    expect(read('src/server/aiResponse.ts')).toContain('No AI explanation was available');
  });
});
