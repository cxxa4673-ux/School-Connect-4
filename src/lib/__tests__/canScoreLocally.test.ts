import { describe, expect, it } from 'vitest';
import type { Question } from '../../types';
import { canScoreLocally } from '../canScoreLocally';
import { SERVER_CHECK_COMMUNITY_IDS } from '../requiresServerAnswerCheck';
import { DISPUTED_PYQ_IDS, containsDisputedPyq } from '../disputedPyq';

const question = (fields: Partial<Question>) => ({ id: 'normal', questionType: 'single_correct', correctOptionIndex: 0, ...fields } as Question);

describe('local scoring eligibility', () => {
  it('refuses every question with server-only alternatives even with a primary key', () => {
    for (const id of SERVER_CHECK_COMMUNITY_IDS) {
      expect(canScoreLocally([question({ id })])).toBe(false);
    }
  });
  it('refuses known disputed questions, even with a local key', () => {
    for (const id of DISPUTED_PYQ_IDS) {
      expect(containsDisputedPyq([question({ id })])).toBe(true);
      expect(canScoreLocally([question({ id })])).toBe(false);
    }
    expect(containsDisputedPyq([question({})])).toBe(false);
  });
  it('accepts ordinary local keys and rejects safe questions without one', () => {
    expect(canScoreLocally([])).toBe(false);
    expect(canScoreLocally([question({})])).toBe(true);
    expect(canScoreLocally([question({ correctOptionIndex: undefined })])).toBe(false);
    expect(canScoreLocally([question({ questionType: 'numerical', numericalAnswer: 4 })])).toBe(true);
    expect(canScoreLocally([question({ questionType: 'numerical', numericalAnswer: undefined })])).toBe(false);
    expect(canScoreLocally([question({ questionType: 'multi_correct', correctOptionIndex: undefined, correctOptionIndices: [1, 2] })])).toBe(true);
    expect(canScoreLocally([question({ questionType: 'subjective' })])).toBe(true);
  });
});
