/** @vitest-environment jsdom */
/**
 * "Rename collection" and "Copy/Move selected" must answer every click.
 *
 * Both handlers collapsed every precondition into one bare `return`: a duplicate
 * name, an empty selection, a missing destination, or a move into the collection
 * the questions already sit in all produced the same nothing. A Button that does
 * nothing is indistinguishable from a broken one.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const state = {
  bookmarks: [{ id: 'b1', questionId: 'q1', question: {} }] as unknown[],
};
const put = vi.fn();

vi.mock('../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../context/PreparationContext', () => ({
  usePreparation: () => ({
    // One collection already named "Optics" so a duplicate is easy to produce.
    rows: [
      { id: 'u:collection:c1', kind: 'collection', data: { name: 'Optics', questionIds: ['q1'] } },
      { id: 'u:collection:c2', kind: 'collection', data: { name: 'Waves', questionIds: [] } },
    ],
    put,
  }),
}));

import { BookmarkCollections } from '../../components/preparation/BookmarkCollections';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const renderPanel = () =>
  render(<BookmarkCollections active="u:collection:c2" onSelect={() => {}} selectedIds={[]} />);

describe('bookmark collections answer every click', () => {
  it('explains a refused rename instead of doing nothing', () => {
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue('Optics'); // already taken
    renderPanel();
    fireEvent.click(screen.getByText('Rename collection'));
    expect(screen.getByRole('status').textContent).toMatch(/already exists/i);
    expect(put).not.toHaveBeenCalled();
    prompt.mockRestore();
  });

  it('renames and says so when the name is free', () => {
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue('Interference');
    renderPanel();
    fireEvent.click(screen.getByText('Rename collection'));
    expect(screen.getByRole('status').textContent).toMatch(/renamed to .*Interference/i);
    expect(put).toHaveBeenCalled();
    prompt.mockRestore();
  });

  it('treats Cancel as a decision, not an error', () => {
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null);
    renderPanel();
    fireEvent.click(screen.getByText('Rename collection'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(put).not.toHaveBeenCalled();
    prompt.mockRestore();
  });

  it('says why Copy/Move are disabled instead of leaving dead buttons', () => {
    renderPanel();
    const copy = screen.getByText('Copy selected') as HTMLButtonElement;
    expect(copy.disabled).toBe(true);
    expect(screen.getByText(/Select questions below to copy or move them\./)).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });
});
