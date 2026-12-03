/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryManage } from '../LibraryManage';
import { validateBookFile, validateVideoFile, MAX_BOOK_BYTES } from '../../../services/uploadService';

const state = vi.hoisted(() => ({
  must: {
    addMarketplaceItem: vi.fn(),
    updateMarketplaceItem: vi.fn(),
    removeMarketplaceItem: vi.fn(),
    uploadBookFile: vi.fn() as unknown as (f: File) => Promise<{ ok: boolean; url?: string; error?: string }>,
    uploadVideoFile: vi.fn() as unknown as (f: File) => Promise<{ ok: boolean; url?: string; error?: string }>,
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
  return {
    ...actual,
    uploadBookFile: (file: File) => state.must.uploadBookFile(file),
    uploadVideoFile: (file: File) => state.must.uploadVideoFile(file),
  };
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
  state.must.uploadVideoFile = vi.fn(async () => ({
    ok: true,
    url: 'https://storage.example.com/tea-1/lecture.mp4',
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

const videoFile = (name = 'lecture.mp4', size = 4096) => {
  const file = new File(['x'.repeat(16)], name, { type: 'video/mp4' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('Video Lecture upload (teacher/admin panel)', () => {
  it('Video Lecture type chunte hi upload video ka ho jata hai aur link box me aa jata hai', async () => {
    render(<LibraryManage />);
    fireEvent.change(screen.getByLabelText('Material type'), {
      target: { value: 'Video Lecture' },
    });
    // File chooser ab video maangta hai (PDF nahi).
    expect(screen.getByLabelText('Video lecture file chuno')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Video lecture file chuno'), {
      target: { files: [videoFile()] },
    });

    await waitFor(() => expect(state.must.uploadVideoFile).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByLabelText('Video link')).toHaveProperty(
        'value',
        'https://storage.example.com/tea-1/lecture.mp4',
      ),
    );
    // PDF wala rasta is type par band rehta hai.
    expect(state.must.uploadBookFile).not.toHaveBeenCalled();
  });

  it('uploaded video ka URL contentType "Video Lecture" ke saath publish hota hai', async () => {
    render(<LibraryManage />);
    fireEvent.change(screen.getByLabelText('Material type'), {
      target: { value: 'Video Lecture' },
    });
    fireEvent.change(screen.getByLabelText('Video lecture file chuno'), {
      target: { files: [videoFile('motion.mp4')] },
    });
    await waitFor(() => expect(state.must.uploadVideoFile).toHaveBeenCalled());

    fireEvent.change(screen.getByPlaceholderText(/title/i), {
      target: { value: 'Motion in a Straight Line — Lecture 1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/i }));

    await waitFor(() => expect(state.must.addMarketplaceItem).toHaveBeenCalled());
    const item = state.must.addMarketplaceItem.mock.calls[0][0];
    expect(item.contentType).toBe('Video Lecture');
    expect(item.url).toBe('https://storage.example.com/tea-1/lecture.mp4');
  });

  it('YouTube/Vimeo link bhi chale hai (file ke bina)', async () => {
    render(<LibraryManage />);
    fireEvent.change(screen.getByLabelText('Material type'), {
      target: { value: 'Video Lecture' },
    });
    fireEvent.change(screen.getByPlaceholderText(/title/i), {
      target: { value: 'Ray Optics — Full Chapter' },
    });
    fireEvent.change(screen.getByLabelText('Video link'), {
      target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/i }));

    await waitFor(() => expect(state.must.addMarketplaceItem).toHaveBeenCalled());
    const item = state.must.addMarketplaceItem.mock.calls[0][0];
    expect(item.contentType).toBe('Video Lecture');
    expect(item.url).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });

  it('client-side validation: sirf playable video formats aur size limit', () => {
    expect(validateVideoFile(null)).toMatch(/video file chuno/);
    expect(validateVideoFile(new File(['x'], 'notes.pdf', { type: 'application/pdf' }))).toMatch(/Sirf MP4/);
    // .mkv/.avi browser player nahi chalata — storage me `.bin` ban jaate, isliye pehle hi mana.
    expect(validateVideoFile(new File(['x'], 'movie.mkv', { type: 'video/x-matroska' }))).toMatch(/Sirf MP4/);
    expect(validateVideoFile(videoFile('huge.mp4', 150 * 1024 * 1024 + 1))).toMatch(/150MB se badi/);
    expect(validateVideoFile(videoFile())).toBeNull();
    // Kuch browsers type khali bhejte hain — extension se pehchano.
    expect(validateVideoFile(new File(['x'], 'clip.webm', { type: '' }))).toBeNull();
    expect(validateVideoFile(new File(['x'], 'clip.mov', { type: 'video/quicktime' }))).toBeNull();
  });
});
