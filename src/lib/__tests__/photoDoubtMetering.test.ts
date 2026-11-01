/**
 * photoDoubtMetering — a photo doubt must spend the PHOTO allowance.
 *
 * The admin console and the pricing page both sell "Photo Doubt Solving
 * (Vision AI)" as its own metered line (`aiPhotoDoubtLimits`: 0/day free,
 * 4/day paid). Every message, picture or not, was metered as `aiChat`, so the
 * photo line never moved and a picture spent a chat message instead.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const files = [
  'src/components/ai/ConnectAIAssistant.tsx',
  'src/components/ai/ConnectAIAssistantDesk.tsx',
];

describe('photo doubt quota wiring', () => {
  for (const file of files) {
    it(`${file} meters a photo as aiPhoto and a text message as aiChat`, () => {
      const src = read(file);
      expect(src).toMatch(/let quotaKind: 'aiPhoto' \| 'aiChat' = imageToSend \? 'aiPhoto' : 'aiChat';/);
      // Peek, the limit-0 fallback peek, and the charge all use `quotaKind`,
      // so the charge can never land on a different allowance than the peek.
      expect((src.match(/checkAndConsumeAiQuota\(currentUser, quotaKind, institution \?\? null, false\)/g) || []).length).toBeGreaterThanOrEqual(2);
      expect(src.match(/checkAndConsumeAiQuota\(currentUser, quotaKind, institution \?\? null, true, aiQuotaPinFrom\(quota\)\)/g) || []).toHaveLength(1);
      // A plan that does not meter photos (limit 0) must keep working: the
      // picture falls back to the chat allowance instead of being refused.
      expect(src).toMatch(/if \(imageToSend && quota\.dailyLimit <= 0\) \{/);
      // The only remaining plain 'aiChat' call is the badge peek, which has no
      // message attached yet and must never spend anything.
      const plain = src.match(/checkAndConsumeAiQuota\(currentUser, 'aiChat', institution \?\? null, false\)/g) || [];
      expect(plain).toHaveLength(1);
    });
  }
});
