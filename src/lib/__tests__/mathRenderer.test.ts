import { describe, it, expect } from 'vitest';
import { tokenizeMath } from '../../utils/mathTokenizer';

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
