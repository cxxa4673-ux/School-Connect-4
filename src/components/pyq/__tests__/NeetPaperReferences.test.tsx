// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { Question } from '../../../types';
import { NeetPaperReferences } from '../NeetPaperReferences';

vi.mock('../../../services/neetPyqCatalogService', () => ({
  fetchNeetPaperReferences: vi.fn(async () => null),
}));
afterEach(cleanup);

describe('student NEET date references are separate from actual questions', () => {
  it('lists all 23 reference sittings across 14 years but never offers empty-paper practice', () => {
    render(<NeetPaperReferences questions={[]} />);
    expect(screen.getByText(/23 dated paper references/)).toBeTruthy();
    expect(document.querySelectorAll('details')).toHaveLength(14);
    expect(screen.getByText(/2024 · 2 sittings · 0 tagged bank questions/)).toBeTruthy();
    expect(screen.getAllByText(/CANCELLED \(archive\)/)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Practice/ })).toBeNull();
    expect(screen.getByText(/uploaded papers ya verified questions nahin/)).toBeTruthy();
  });

  it('counts only questions with a matching actual sitting label; references remain non-tests', () => {
    const question = {
      id: 'q_verified_2024', examType: 'NEET UG', year: 2024,
      shiftOrSet: '2024-05-05 | NEET-UG | Main', subject: 'Biology', chapter: 'Cells',
      topic: 'Mitosis', questionText: 'Authenticated paper text',
    } as Question;
    render(<NeetPaperReferences questions={[question]} />);
    expect(screen.getByText(/2024 · 2 sittings · 1 tagged bank questions/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Practice/ })).toBeNull();
    expect(screen.getByText(/not necessarily a complete paper/)).toBeTruthy();
  });
});
