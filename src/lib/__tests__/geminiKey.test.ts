/**
 * "Apni key daali, phir bhi jawab platform key se aa raha hai" (2026-10-28).
 *
 * The save form said "Key saved! Your own key now answers your AI runs", the
 * quota engine counted ANY 12+ character string as BYOK and the badge said
 * "Your own key" — while `sendAIChatMessage` and `runStudyTool` dropped anything
 * that was not shaped like a Google AI Studio key before sending. So the
 * platform key answered, the student's own 200/day allowance was never spent,
 * and the one thing the panel promised (whose key answers) was wrong.
 *
 * One definition now, used by the saver, the quota engine and both request
 * builders — and the form refuses a key it cannot use, next to the field.
 */
import { describe, expect, it } from 'vitest';
import {
  GEMINI_KEY_REFUSED,
  geminiKeyProblem,
  isGeminiKey,
  usableGeminiKey,
} from '../geminiKey';

/** A realistic Google AI Studio key: `AIza` + 35 url-safe characters. */
const REAL_KEY = 'AIzaSyD-1234567890abcdefghijklmnopqrstuv'; // 40 chars: AIza + 36

describe('isGeminiKey — what a request builder will actually send', () => {
  it('accepts a real-length key and one that is merely short-but-complete', () => {
    expect(REAL_KEY).toHaveLength(40);
    expect(isGeminiKey(REAL_KEY)).toBe(true);
    // 34 characters after the prefix is the shortest shape Google has issued.
    expect(isGeminiKey(`AIza${'a'.repeat(30)}`)).toBe(true);
  });

  it('refuses a truncated paste even though it has the right prefix', () => {
    // This is the shape a 22-character fake key has — the old engine accepted it
    // as BYOK purely because it was longer than 12 characters.
    expect(isGeminiKey('AIzaSyTestUserKey123456')).toBe(false);
    expect(geminiKeyProblem('AIzaSyTestUserKey123456')).toMatch(/cut short/i);
  });

  it('tolerates surrounding whitespace from a paste', () => {
    expect(isGeminiKey(`  ${REAL_KEY}\n`)).toBe(true);
    expect(usableGeminiKey(`  ${REAL_KEY}\n`)).toBe(REAL_KEY);
  });

  it('refuses the things people paste by mistake', () => {
    expect(isGeminiKey('')).toBe(false);
    expect(isGeminiKey('sk-proj-somethingFromOpenAI')).toBe(false); // wrong vendor
    expect(isGeminiKey('mySecretKey')).toBe(false); // too short, no prefix
    expect(isGeminiKey('AIza')).toBe(false); // prefix only
    expect(isGeminiKey(`${REAL_KEY} extra`)).toBe(false); // pasted two things
    expect(isGeminiKey(null)).toBe(false);
    expect(isGeminiKey(undefined)).toBe(false);
    expect(isGeminiKey(12345)).toBe(false);
  });

  it('never lets a 12+ character junk string through as a key', () => {
    // The old engine rule was `length >= 12` — this is exactly what it accepted.
    for (const junk of ['test key 1234', 'password1234', 'AIza-not-a-real-key!!']) {
      expect(junk.length).toBeGreaterThanOrEqual(12);
      expect(isGeminiKey(junk)).toBe(false);
      expect(usableGeminiKey(junk)).toBeUndefined();
    }
  });
});

describe('geminiKeyProblem — the sentence shown under the field', () => {
  it('says nothing when the key is usable, or when the field is empty', () => {
    expect(geminiKeyProblem(REAL_KEY)).toBeNull();
    // Empty input is how a saved key is removed — not an error.
    expect(geminiKeyProblem('')).toBeNull();
    expect(geminiKeyProblem('   ')).toBeNull();
  });

  it('names the wrong-vendor case instead of a generic "invalid"', () => {
    expect(geminiKeyProblem('sk-proj-openai-key-1234567890')).toMatch(/start with "AIza"/);
  });

  it('spots a key that was cut short mid-copy', () => {
    expect(geminiKeyProblem('AIzaSyShort')).toMatch(/cut short/i);
  });

  it('refuses characters a real key never contains, and keeps the refusal actionable', () => {
    const problem = geminiKeyProblem('AIzaSy 1234567890 abcdefghijklmnop qr') as string;
    expect(problem).toMatch(/characters/i);
    expect(problem).toMatch(/aistudio\.google\.com/);
  });

  it('ships a Hinglish refusal for the save button and it is not empty', () => {
    expect(GEMINI_KEY_REFUSED.length).toBeGreaterThan(20);
    expect(GEMINI_KEY_REFUSED).toMatch(/aistudio\.google\.com/);
  });
});
