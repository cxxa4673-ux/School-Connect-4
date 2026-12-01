/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest';
import { getParentChild, rememberParentChild } from '../parentActiveChild';

describe('parent portal child selection', () => {
  beforeEach(() => sessionStorage.clear());
  it('is scoped to the parent and checked against their current linked roster', () => {
    rememberParentChild('parent-1', 'SC-STU-2');
    expect(getParentChild('parent-1', ['SC-STU-1', 'SC-STU-2'])).toBe('SC-STU-2');
    expect(getParentChild('parent-2', ['SC-STU-2'])).toBeNull();
    expect(getParentChild('parent-1', ['SC-STU-1'])).toBeNull();
  });
});
