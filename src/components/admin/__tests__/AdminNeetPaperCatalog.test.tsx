// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AdminNeetPaperCatalog } from '../AdminNeetPaperCatalog';

describe('admin NEET paper metadata reference', () => {
  it('lists 23 distinct sittings and prefills only a paper label, not fabricated questions', () => {
    const choose = vi.fn();
    render(<AdminNeetPaperCatalog onSelectPaper={choose} />);
    expect(screen.getByText(/23 date-wise papers \(metadata\)/)).toBeTruthy();
    expect(screen.getByText(/is CSV mein actual PYQ questions nahi hain/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Paper list dekhein' }));
    expect(screen.getAllByRole('button', { name: 'Q form mein chunein' })).toHaveLength(23);
    expect(screen.getAllByText('(CANCELLED)')).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Q form mein chunein' })[1]);
    expect(choose).toHaveBeenCalledWith(expect.objectContaining({
      paperId: 'neet-ug-2013-05-18-karnataka-sitting',
      year: 2013,
      shiftOrSet: '2013-05-18 | NEET-UG | Karnataka sitting',
    }));
  });
});
