import { describe, expect, it } from 'vitest';
import { extractDeckTitle, looksLikeFlashcardDeck, parseFlashcardDeck } from '../parseFlashcardDeck';

const SAMPLE_TABLE = `
# Definite Integrals – 10-Card Revision Deck

| # | Front | Back | Formula |
|---|-------|------|---------|
| 1 | State King's property | ∫ₐᵇ f(x)dx = ∫ₐᵇ f(a+b−x)dx | ∫ₐᵇ f(x)=∫ₐᵇ f(a+b−x) |
| 2 | What is ∫ₐᵃ f(x)dx? | Zero | ∫ₐᵃ = 0 |
| 3 | Even function on [-a,a] | 2 ∫₀ᵃ f | — |
| 4 | Odd function on [-a,a] | 0 | — |
| 5 | ∫ₐᵇ + ∫ᵇᶜ | ∫ₐᶜ | — |
| 6 | Wallis formula use | half-range sin/cos powers | — |
| 7 | Leibniz rule | d/dx ∫ = integrand at bound | — |
| 8 | Area between curves | ∫ (upper-lower) | — |
| 9 | Substitution u=a+b-x | swaps bounds usefully | — |
| 10 | ∫₀^{π/2} sinⁿ | reduction formula | — |
`;

describe('parseFlashcardDeck', () => {
  it('extracts title and 10 cards from a revision-deck markdown table', () => {
    expect(looksLikeFlashcardDeck(SAMPLE_TABLE)).toBe(true);
    const deck = parseFlashcardDeck(SAMPLE_TABLE);
    expect(deck.title).toMatch(/Definite Integrals/i);
    expect(deck.cards.length).toBe(10);
    expect(deck.cards[0].front).toMatch(/King/i);
    expect(deck.cards[0].back).toMatch(/a\+b/);
    expect(deck.cards[0].formula).toBeTruthy();
  });

  it('parses numbered Q/A pairs', () => {
    const text = `
Flashcards for Optics
1. Q: What is Snell's law?
   A: μ₁ sin i = μ₂ sin r
2. Q: Critical angle formula?
   A: sin C = 1/μ
3. Front: Lens maker
   Back: 1/f = (μ-1)(1/R1-1/R2)
`;
    expect(looksLikeFlashcardDeck(text)).toBe(true);
    const deck = parseFlashcardDeck(text);
    expect(deck.cards.length).toBeGreaterThanOrEqual(3);
  });

  it('ignores plain prose without a deck shape', () => {
    expect(looksLikeFlashcardDeck('Hello, how are you studying today?')).toBe(false);
    expect(parseFlashcardDeck('just a tip about sleep').cards).toEqual([]);
  });

  it('extractDeckTitle prefers a revision-deck heading', () => {
    expect(extractDeckTitle(SAMPLE_TABLE)).toMatch(/Definite Integrals/i);
  });
});
