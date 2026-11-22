import { describe, it, expect } from 'vitest';
import { tokenizeMath, dropStrayEmphasisMarkers } from '../../utils/mathTokenizer';
import { normalizeMathDelimiters } from '../../utils/aiText';

describe('tokenizeMath', () => {
  it('extracts inline math', () => {
    const tokens = tokenizeMath('Force is $F = ma$ here');
    expect(tokens).toEqual([
      { type: 'text', value: 'Force is ' },
      { type: 'inline', value: 'F = ma' },
      { type: 'text', value: ' here' },
    ]);
  });

  it('extracts display math', () => {
    const tokens = tokenizeMath('Formula:\n$$E = mc^2$$\ndone');
    expect(tokens).toContainEqual({ type: 'display', value: 'E = mc^2' });
  });

  it('does NOT treat currency as math', () => {
    const tokens = tokenizeMath('It costs $5 and $10 total');
    expect(tokens.filter((t) => t.type !== 'text')).toHaveLength(0);
  });

  it('handles math with spaces inside', () => {
    const tokens = tokenizeMath('$a + b = c$ is the result');
    expect(tokens).toContainEqual({ type: 'inline', value: 'a + b = c' });
  });

  it('returns a single text token for plain text', () => {
    expect(tokenizeMath('just text')).toEqual([{ type: 'text', value: 'just text' }]);
  });

  it('handles empty input', () => {
    expect(tokenizeMath('')).toEqual([]);
  });

  it('treats an unmatched dollar sign as literal text (no infinite loop)', () => {
    const tokens = tokenizeMath('It costs $5 total');
    expect(tokens.filter((t) => t.type !== 'text')).toHaveLength(0);
  });
});

describe('dropStrayEmphasisMarkers', () => {
  it('drops ** on both sides of display math', () => {
    const tokens = dropStrayEmphasisMarkers(tokenizeMath('**$$E = mc^2$$**'));
    expect(tokens).toEqual([{ type: 'display', value: 'E = mc^2' }]);
  });

  it('drops a lone * before math and trims ** after math', () => {
    const tokens = dropStrayEmphasisMarkers(tokenizeMath('**$\\sqrt{LC}$** is it'));
    expect(tokens).toEqual([
      { type: 'inline', value: '\\sqrt{LC}' },
      { type: 'text', value: 'is it' },
    ]);
  });

  it('keeps * with no math adjacent to it', () => {
    const tokens = dropStrayEmphasisMarkers(tokenizeMath('a * b * c'));
    expect(tokens).toEqual([{ type: 'text', value: 'a * b * c' }]);
  });

  it('drops * sandwiched between two math spans', () => {
    const tokens = dropStrayEmphasisMarkers(tokenizeMath('$a$ * $b$'));
    expect(tokens.map((t) => t.type)).toEqual(['inline', 'inline']);
  });
});

describe('dropStrayEmphasisMarkers — leading markers before math', () => {
  it('strips ** that opens emphasis before a math span', () => {
    const tokens = dropStrayEmphasisMarkers(
      tokenizeMath(normalizeMathDelimiters('**Answer: \\omega_0 = 1/\\sqrt{LC}**'))
    );
    // the trailing ** is dropped whole once it is left alone against a math boundary
    expect(tokens.map((t) => t.type)).toEqual(['text', 'inline', 'text', 'inline']);
    expect(tokens[0].value).toBe('Answer: ');
    expect(tokens.every((t) => !t.value.includes('**'))).toBe(true);
  });
});
