import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * A study tool must spend the key the student actually supplied.
 *
 * `/api/freeai/study` accepts an optional `byokKey` (the key the quota engine
 * picked for this one call: the student's own, a community key, or the campus
 * key) and forwards it as `geminiKeyOverride`. Two things have to hold:
 *
 *   1. with an override, Gemini becomes usable even when the server holds no
 *      GEMINI_API_KEY — that is the whole point of BYOK on a free platform;
 *   2. the override is used only for that request and never leaks into the
 *      shared provider config that the next caller reads.
 */

const state = vi.hoisted(() => ({
  clients: [] as Array<{ apiKey?: string }>,
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    constructor(opts: any) {
      state.clients.push(opts);
    }
    models = {
      generateContent: async () => ({ text: 'Torque is a turning effect.', usageMetadata: { totalTokenCount: 12 } }),
    };
  },
  ThinkingLevel: { LOW: 'LOW', HIGH: 'HIGH' },
}));

import { aiProviderConfig } from '../aiProvider';
import { runFreeaiStudy } from '../freeaiStudy';

const ENV_KEYS = [
  'GROQ_API_KEY',
  'NVIDIA_API_KEY',
  'GEMINI_API_KEY',
  'FREEAI_API_KEY',
  'AI_PROVIDER_ORDER',
];

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  state.clients.length = 0;
  process.env.AI_PROVIDER_ORDER = 'gemini';
});

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  vi.unstubAllGlobals();
});

const request = { task: 'explain' as const, subject: 'Physics', level: 'Class 11', topic: 'torque' };
const userKey = `AIza${'b'.repeat(35)}`;

describe('runFreeaiStudy — caller-supplied key', () => {
  it('answers with the caller key when the platform has no Gemini key', async () => {
    const result = await runFreeaiStudy({ ...request, geminiKeyOverride: userKey });

    expect(result.provider).toBe('gemini');
    expect(state.clients).toHaveLength(1);
    expect(state.clients[0].apiKey).toBe(userKey);
  });

  it('stores no key on the shared provider config', async () => {
    await runFreeaiStudy({ ...request, geminiKeyOverride: userKey });

    // The next request must not inherit somebody else's key.
    expect(aiProviderConfig().gemini.key).toBe('');
  });

  it('still fails honestly when neither the caller nor the platform has a key', async () => {
    await expect(runFreeaiStudy(request)).rejects.toThrow(/No AI provider/);
    expect(state.clients).toHaveLength(0);
  });
});
