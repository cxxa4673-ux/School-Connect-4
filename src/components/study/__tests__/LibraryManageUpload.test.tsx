/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryManage } from '../LibraryManage';
import { validateBookFile, MAX_BOOK_BYTES } from '../../../services/uploadService';

const state = vi.hoisted(() => ({
  must: {
    addMarketplaceItem: vi.fn(),
    updateMarketplaceItem: vi.fn(),
    removeMarketplaceItem: vi.fn(),
    uploadBookFile: vi.fn() as unknown as (f: File) => Promise<{ ok: boolean; url?: string; error?: string }>,
  },
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: {
      id: 'tea-1',
      name: 'Ravi Sir',
      role: 'teacher',
      institutionId: 'sch-1',
      standardClass: 'Class 11',
    },
    marketplaceItems: [],
    addMarketplaceItem: state.must.addMarketplaceItem,
    updateMarketplaceItem: state.must.updateMarketplaceItem,
    removeMarketplaceItem: state.must.removeMarketplaceItem,
  }),
}));

vi.mock('../../../services/uploadService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/uploadService')>();
  // Wrapper so the call-time fn is used (beforeEach replaces it).
  return { ...actual, uploadBookFile: (file: File) => state.must.uploadBookFile(file) };
});

const pdfFile = (name = 'notes.pdf', size = 2048) => {
  const file = new File(['x'.repeat(16)], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

beforeEach(() => {
  state.must.addMarketplaceItem = vi.fn();
  state.must.updateMarketplaceItem = vi.fn();
  state.must.uploadBookFile = vi.fn(async () => ({
    ok: true,
    url: 'https://storage.example.com/tea-1/notes.pdf',
  }));
});

afterEach(cleanup);

describe('PDF upload (link ke saath-saath)', () => {
  it('PDF chunte hi upload hota hai aur URL item me chala jata hai', async () => {
    render(<LibraryManage />);
    fireEvent.change(screen.getByLabelText('PDF file chuno'), {
      target: { files: [pdfFile()] },
    });

    await waitFor(() => expect(state.must.uploadBookFile).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByLabelText('PDF ya Drive link')).toHaveProperty(
        'value',
        'https://storage.example.com/tea-1/notes.pdf',
      ),
    );

    // Title + publish karo → wahi URL item me jata hai.
    fireEvent.change(screen.getByPlaceholderText(/title/i), {
      target: { value: 'Thermodynamics Notes' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/i }));

    await waitFor(() => expect(state.must.addMarketplaceItem).toHaveBeenCalled());
    expect(state.must.addMarketplaceItem.mock.calls[0][0].url).toBe(
      'https://storage.example.com/tea-1/notes.pdf',
    );
  });

  it('upload fail hone par saaf message, aur link wala rasta khula rehta hai', async () => {
    state.must.uploadBookFile = vi.fn(async () => ({
      ok: false,
      error: 'File 10MB se badi hai — chhoti file chuno ya PDF ka link daalo.',
    }));
    render(<LibraryManage />);
    fireEvent.change(screen.getByLabelText('PDF file chuno'), {
      target: { files: [pdfFile('badi.pdf')] },
    });
    await waitFor(() =>
      expect(screen.getByText(/10MB se badi hai/)).toBeTruthy(),
    );
    // Link manually daal kar aage badh sakte hain.
    fireEvent.change(screen.getByLabelText('PDF ya Drive link'), {
      target: { value: 'https://drive.google.com/file/d/abc/view' },
    });
    expect(screen.getByLabelText('PDF ya Drive link')).toHaveProperty(
      'value',
      'https://drive.google.com/file/d/abc/view',
    );
  });

  it('client-side validation: sirf PDF aur size limit', () => {
    expect(validateBookFile(null)).toMatch(/PDF file chuno/);
    expect(validateBookFile(new File(['x'], 'photo.png', { type: 'image/png' }))).toMatch(/Sirf PDF/);
    // The browser ceiling is no longer 10 MB: a real textbook could never fit,
    // which is why books were link-only. The account's plan is the real cap
    // (checked by the server); this is the absolute maximum a browser reads.
    expect(MAX_BOOK_BYTES).toBeGreaterThanOrEqual(25 * 1024 * 1024);
    const huge = pdfFile('huge.pdf', MAX_BOOK_BYTES + 1);
    expect(validateBookFile(huge)).toMatch(/150MB se badi/);
    expect(validateBookFile(pdfFile())).toBeNull();
    // Extension se bhi PDF pehchanta hai (kuch browsers type khali bhejte hain).
    const noType = new File(['x'], 'book.pdf', { type: '' });
    expect(validateBookFile(noType)).toBeNull();
  });
});

describe('Book Store publish (checklist) upload ke baad', () => {
  it('store publish ke liye uploaded file hi URL banti hai', async () => {
    render(<LibraryManage />);
    fireEvent.change(screen.getByLabelText('PDF file chuno'), {
      target: { files: [pdfFile('store.pdf')] },
    });
    await waitFor(() => expect(state.must.uploadBookFile).toHaveBeenCalled());

    fireEvent.change(screen.getByPlaceholderText(/title/i), {
      target: { value: 'Organic Chemistry Deep Dive' },
    });
    fireEvent.click(screen.getByLabelText(/Book Store me publish karo/));
    fireEvent.change(screen.getByLabelText('Book ka price'), { target: { value: '299' } });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/i }));

    await waitFor(() => expect(state.must.addMarketplaceItem).toHaveBeenCalled());
    const item = state.must.addMarketplaceItem.mock.calls[0][0];
    expect(item.storeVisible).toBe(true);
    expect(item.approvalStatus).toBe('approved');
    expect(item.price).toBe('299');
    expect(item.url).toContain('storage.example.com');
  });
});
