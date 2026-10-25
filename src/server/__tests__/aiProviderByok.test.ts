import { beforeEach, describe, expect, it } from 'vitest';
import { aiProviderConfig, configForRequest } from '../aiProvider';

/**
 * BYOK / community / campus keys.
 *
 * The client's quota engine (`checkAndConsumeAiQuota`) picks a key for each AI
 * call — the student's own, a shared community key, or the school's campus key
 * — and the server is expected to spend THAT key for that one request. Before
 * this, nothing ever reached the server: the box said "Unlimited (Own Key)"
 * while every call was billed to the platform key.
 *
 * The rules pinned here:
 *   1. an override replaces only the Gemini key;
 *   2. provider order, models and every other provider are untouched;
 *   3. the base config object is never mutated (requests are per-request);
 *   4. no override (or a blank one) leaves the platform config exactly as is.
 */
const ENV_KEYS = [
  'GROQ_API_KEY',
  'NVIDIA_API_KEY',
  'GEMINI_API_KEY',
  'FREEAI_API_KEY',
  'AI_PROVIDER_ORDER',
];

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

describe('configForRequest — caller-supplied Gemini key', () => {
  it('replaces only the Gemini key and leaves everything else as configured', () => {
    process.env.GEMINI_API_KEY = 'platform-gemini-key';
    process.env.GROQ_API_KEY = 'platform-groq-key';
    process.env.AI_PROVIDER_ORDER = 'groq,gemini,freeai';

    const base = aiProviderConfig();
    const scoped = configForRequest({ geminiKeyOverride: 'AIzaUserSuppliedKey1234567890abcdefghij' });

    expect(scoped.gemini.key).toBe('AIzaUserSuppliedKey1234567890abcdefghij');
    expect(scoped.groq.key).toBe(base.groq.key);
    expect(scoped.gemini.model).toBe(base.gemini.model);
    expect(scoped.order).toEqual(base.order);
    // The shared config is rebuilt per request; the override must not leak into it.
    expect(aiProviderConfig().gemini.key).toBe('platform-gemini-key');
  });

  it('trims the key and ignores a blank one', () => {
    process.env.GEMINI_API_KEY = 'platform-gemini-key';

    expect(configForRequest({ geminiKeyOverride: '  AIzaPadded  ' }).gemini.key).toBe('AIzaPadded');
    expect(configForRequest({ geminiKeyOverride: '   ' }).gemini.key).toBe('platform-gemini-key');
    expect(configForRequest({}).gemini.key).toBe('platform-gemini-key');
  });
});
