/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreparationProvider } from '../../../context/PreparationContext';
import { Library } from '../Library';
import type { ResourceItem } from '../../../types';
import {
  setLibraryManageIntent,
  takeLibraryManageIntent,
} from '../../../lib/libraryFocus';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'student-a',
    name: 'A',
    role: 'student',
    standardClass: 'Class 12',
    institutionId: '',
  } as any,
  marketplaceItems: [] as ResourceItem[],
  ncertResources: [],
  triggerAIQuickPrompt: vi.fn(),
  launchAIFormulaSheet: vi.fn(),
  addMarketplaceItem: (item: ResourceItem) => {
    state.marketplaceItems = [item, ...state.marketplaceItems];
  },
  updateMarketplaceItem: (id: string, patch: Partial<ResourceItem>) => {
    state.marketplaceItems = state.marketplaceItems.map((i) =>
      i.id === id ? { ...i, ...patch } : i,
    );
    return true;
  },
  removeMarketplaceItem: (id: string) => {
    state.marketplaceItems = state.marketplaceItems.filter((i) => i.id !== id);
  },
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/config', () => ({
  getStorageMode: () => 'local',
  serverDataPlaneAvailable: () => false,
}));

const item = (patch: Partial<ResourceItem>): ResourceItem => ({
  id: patch.id || 'x',
  title: 'T',
  tag: 'General',
  price: 'Free',
  downloads: 0,
  rating: 0,
  authorName: 'Teacher',
  createdAt: '2026-09-01T00:00:00.000Z',
  contentType: 'Notes',
  ...patch,
});

const mount = () =>
  render(
    <PreparationProvider>
      <Library />
    </PreparationProvider>,
  );

describe('Library page', () => {
  beforeEach(() => {
    // Shelf chips ki yaaddasht aur publish-intent hand-off test ke beech leak na ho.
    localStorage.clear();
    sessionStorage.clear();
    state.currentUser = {
      id: 'student-a',
      name: 'A',
      role: 'student',
      standardClass: 'Class 12',
      institutionId: '',
    };
    state.marketplaceItems = [
      item({
        id: 'own',
        title: 'Ray Optics Practice Set',
        contentType: 'Practice Set',
        subject: 'Physics',
        classLevel: 'Class 12',
        chapter: 'Ray Optics and Optical Instruments',
        audience: 'global',
      }),
      item({
        id: 'other-class',
        title: 'Class 11 Notes',
        subject: 'Physics',
        classLevel: 'Class 11',
        audience: 'global',
      }),
      item({
        id: 'other-school',
        title: 'Private school paper',
        subject: 'Physics',
        classLevel: 'Class 12',
        schoolId: 'sch-9',
        audience: 'school',
      }),
    ];
  });
  afterEach(cleanup);

  it('exposes the active library section as a pressed selector state', () => {
    mount();
    const ncert = screen.getByRole('button', { name: 'NCERT Hub' });
    const school = screen.getByRole('button', { name: 'School Library' });
    expect(ncert.getAttribute('aria-pressed')).toBe('true');
    expect(school.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(school);
    expect(ncert.getAttribute('aria-pressed')).toBe('false');
    expect(school.getAttribute('aria-pressed')).toBe('true');
  });

  it('jis class ki NCERT book nahi hai, wahan se seedha School Library khulti hai', () => {
    state.currentUser = {
      id: 'student-a',
      name: 'A',
      role: 'student',
      standardClass: 'Class 9',
      institutionId: '',
    };
    state.marketplaceItems = [
      item({
        id: 'class9-notes',
        title: 'Class 9 Motion Notes',
        subject: 'Physics',
        classLevel: 'Class 9',
        chapter: 'Motion',
        audience: 'global',
      }),
    ];
    mount();
    // Default NCERT Hub: Class 9 ki book nahi hai → doosre raaste dikhte hain.
    // Class 9 ki NCERT books abhi app me nahi hain (Class 10 tak ka default
    // subject Science hai).
    expect(
      screen.getByText(/Class 9 · Science ki NCERT book file abhi app me nahi hai/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'School Library kholo' }));
    // Section switch ho gaya: School Library ka material dikhne laga.
    expect(screen.getByText('Class 9 Motion Notes')).toBeTruthy();
  });

  it('Class 10 School Library me subject Science + Mathematics hain (NCERT wale)', () => {
    state.currentUser = {
      id: 'student-a',
      name: 'A',
      role: 'student',
      standardClass: 'Class 10',
      institutionId: '',
    };
    state.marketplaceItems = [
      item({
        id: 'sci10',
        title: 'Electricity Numericals',
        subject: 'Science',
        classLevel: 'Class 10',
        chapter: 'Electricity',
        audience: 'global',
      }),
      item({
        id: 'phy12',
        title: 'Ray Optics Practice Set',
        subject: 'Physics',
        classLevel: 'Class 12',
        audience: 'global',
      }),
    ];
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    // Class 10 ke subjects: NCERT me ek hi Science book hai, physics alag nahi
    expect(screen.getByRole('button', { name: 'Science' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mathematics' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Physics' })).toBeNull();
    // Class 10 Science ka material apne NCERT chapter ke neeche dikhta hai,
    // dusri class ka material nahi.
    expect(screen.getByText('Electricity Numericals')).toBeTruthy();
    expect(screen.queryByText('Ray Optics Practice Set')).toBeNull();
    const chapterSelect = screen.getByRole('combobox') as HTMLSelectElement;
    const chapterNames = Array.from(chapterSelect.options).map((o) => o.textContent);
    expect(chapterNames.some((t) => (t || '').includes('Electricity'))).toBe(true);
  });

  it('do sections: NCERT Hub aur School Library', () => {
    mount();
    expect(screen.getByText('Library')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'NCERT Hub' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'School Library' })).toBeTruthy();
  });

  it('School Library: class → subject → chapter → material dikhta hai', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    // apni class ka material hi (Class 11 wala nahi)
    expect(screen.queryByText('Class 11 Notes')).toBeNull();
    expect(screen.getByText('Ray Optics Practice Set')).toBeTruthy();

    // subject badlo → Physics ka material gayab
    fireEvent.click(screen.getByRole('button', { name: 'Chemistry' }));
    expect(screen.queryByText('Ray Optics Practice Set')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Physics' }));

    // chapter choose karke detail kholo
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'Ray Optics and Optical Instruments' },
    });
    fireEvent.click(screen.getByText('Ray Optics Practice Set'));
    // detail sheet khul gaya (title card + sheet dono me hota hai)
    expect(screen.getByRole('button', { name: 'Band karo' })).toBeTruthy();
  });

  it('searches the visible school shelf without exposing other schools', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.getByRole('heading', { name: 'Your learning shelf' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search materials'), { target: { value: 'Ray Optics' } });
    expect(screen.getByText('Ray Optics Practice Set')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search materials'), { target: { value: 'Private school paper' } });
    expect(screen.queryByText('Private school paper')).toBeNull();
    expect(screen.getByText('No materials match your search in this selection.')).toBeTruthy();
  });

  it('independent student ko dusre school ka private paper nahi dikhta', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.queryByText('Private school paper')).toBeNull();
  });

  it('apne school se juda student ko apne school ka paper dikhta hai', () => {
    state.currentUser = { ...state.currentUser, institutionId: 'sch-9' };
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.getByText('Private school paper')).toBeTruthy();
  });

  it('shelves wahi hain jo Study Repository me: Practice / Notes', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    expect(screen.queryByText('Ray Optics Practice Set')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Practice/ }));
    expect(screen.getByText('Ray Optics Practice Set')).toBeTruthy();
  });

  it('student ko upload/manage ka access nahi hai', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.queryByRole('button', { name: 'Upload / manage material' })).toBeNull();
  });

  it('teacher Library me material publish kar sakta hai (Books shelf par)', async () => {
    state.currentUser = {
      id: 't1',
      name: 'Sharma Sir',
      role: 'teacher',
      standardClass: 'Class 12',
      institutionId: 'sch-1',
    };
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Upload / manage material' }));

    fireEvent.change(screen.getByPlaceholderText(/Title —/), {
      target: { value: 'School Physics Book' },
    });
    fireEvent.change(screen.getByDisplayValue('Notes'), { target: { value: 'Book' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish to Library' }));

    // Publish ab awaited hai: private-content link write ke baad hi "ho gaya".
    expect(await screen.findByText(/Library me publish ho gaya/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Class 12' }));
    fireEvent.click(screen.getByRole('button', { name: /^Books/ }));
    // Naam shelf card aur "publish ho gaya" confirmation dono me aata hai.
    expect(screen.getAllByText('School Physics Book').length).toBeGreaterThan(0);
  });

  it('"Nayi book publish karo" ka intent School Library + khula publish panel (Book type chuna hua) laata hai', () => {
    // SellerPanel/TeacherDashboard ka button ab sirf Library nahi kholta —
    // intent bhi bhejta hai. Ye test wahi hand-off pin karta hai.
    state.currentUser = {
      id: 't1',
      name: 'Sharma Sir',
      role: 'teacher',
      standardClass: 'Class 12',
      institutionId: 'sch-1',
    };
    setLibraryManageIntent({ contentType: 'Book', publishToStore: true });
    mount();

    // School Library seedha khula (NCERT Hub nahi)…
    expect(screen.getByRole('button', { name: 'School Library' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'NCERT Hub' }).getAttribute('aria-pressed')).toBe('false');
    // …publish panel bina toggle dabaye khula hai, aur Book type pehle se chuna hai.
    expect(screen.getByText('Naya material daalo')).toBeTruthy();
    expect((screen.getByDisplayValue('Book') as HTMLSelectElement).value).toBe('Book');
    expect((screen.getByLabelText(/Book Store me publish karo/) as HTMLInputElement).checked).toBe(true);
    // Intent ek hi baar consume hota hai — dobara mount par panel khud nahi khulega.
    expect(takeLibraryManageIntent()).toBeNull();
  });

  it('publish ke baad confirmation batata hai ki book asli me kahan dikhegi', async () => {
    state.currentUser = {
      id: 't1',
      name: 'Sharma Sir',
      role: 'teacher',
      standardClass: 'Class 12',
      institutionId: 'sch-1',
    };
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Upload / manage material' }));

    fireEvent.change(screen.getByPlaceholderText(/Title —/), {
      target: { value: 'Mera Physics Compendium' },
    });
    fireEvent.change(screen.getByDisplayValue('Notes'), { target: { value: 'Book' } });
    // Store checklist valid PDF link maangta hai — wahi dena hai jo teacher deta hai.
    fireEvent.change(screen.getByLabelText('PDF ya Drive link'), {
      target: { value: 'https://storage.example.com/t1/compendium.pdf' },
    });
    fireEvent.click(screen.getByLabelText(/Book Store me publish karo/));
    fireEvent.click(screen.getByRole('button', { name: 'Publish to Library' }));
    await screen.findByText(/ab live hai — kahan dikhegi/i);

    // Item asli store me gaya — store-visible listing ke saath.
    const saved = state.marketplaceItems.find((i) => i.title === 'Mera Physics Compendium');
    expect(saved?.contentType).toBe('Book');
    expect(saved?.storeVisible).toBe(true);
    // Confirmation me asli jagah ke links — Store wali book ke liye Store bhi.
    expect(screen.getByText(/ab live hai — kahan dikhegi/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Study page ↗' })).toBeTruthy();
    expect(screen.getByTitle('Book Store ki listing')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Meri books \/ bikri dekho/ })).toBeTruthy();
  });

  it('teacher ka material dusre school ke student ko nahi dikhta', () => {
    state.currentUser = {
      id: 's2',
      name: 'B',
      role: 'student',
      standardClass: 'Class 12',
      institutionId: 'sch-other',
    };
    state.marketplaceItems = [
      item({
        id: 'school-only',
        title: 'Sirf sch-1 ke liye',
        subject: 'Physics',
        classLevel: 'Class 12',
        schoolId: 'sch-1',
        audience: 'school',
      }),
    ];
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    expect(screen.queryByText('Sirf sch-1 ke liye')).toBeNull();
  });

  it('admin global material daal sakta hai jo independent student ko dikhe', () => {
    state.currentUser = {
      id: 'admin-1',
      name: 'Admin',
      role: 'institution_admin',
      standardClass: 'Class 12',
      institutionId: 'sch-1',
    };
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Upload / manage material' }));
    fireEvent.change(screen.getByPlaceholderText(/Title —/), {
      target: { value: 'Global Revision Paper' },
    });
    fireEvent.change(screen.getByDisplayValue('Notes'), {
      target: { value: 'Revision Paper' },
    });
    fireEvent.click(screen.getByLabelText('Sabhi (independent students bhi)'));
    fireEvent.click(screen.getByRole('button', { name: 'Publish to Library' }));

    const saved = state.marketplaceItems.find((i) => i.title === 'Global Revision Paper');
    expect(saved?.audience).toBe('global');
    expect(saved?.schoolId).toBeUndefined();
  });

  it('apna material edit aur delete ho sakta hai', async () => {
    state.currentUser = {
      id: 't1',
      name: 'Sharma Sir',
      role: 'teacher',
      standardClass: 'Class 12',
      institutionId: 'sch-1',
    };
    state.marketplaceItems = [
      item({
        id: 'mine',
        title: 'Purana naam',
        subject: 'Physics',
        classLevel: 'Class 12',
        authorId: 't1',
        schoolId: 'sch-1',
        audience: 'school',
      }),
    ];
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Upload / manage material' }));

    fireEvent.click(screen.getByRole('button', { name: 'Edit Purana naam' }));
    fireEvent.change(screen.getByDisplayValue('Purana naam'), {
      target: { value: 'Naya naam' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(state.marketplaceItems.find((i) => i.id === 'mine')?.title).toBe('Naya naam'),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Delete Naya naam' }));
    expect(state.marketplaceItems.find((i) => i.id === 'mine')).toBeUndefined();
  });
});

/**
 * "Jo button zyada use hota hai wo pehle dikhe" — Library ke shelf chips bhi
 * wahi yaaddasht use karte hain jo Study page karta hai (ek hi key, per
 * account), isliye dono page ek jaise sajte hain.
 */
describe('Library shelves — zyada use wali shelf pehle', () => {
  beforeEach(() => {
    localStorage.clear();
    state.currentUser = {
      id: 'student-a',
      name: 'A',
      role: 'student',
      standardClass: 'Class 12',
      institutionId: '',
    };
    state.marketplaceItems = [
      item({
        id: 'practice',
        title: 'Ray Optics Practice Set',
        contentType: 'Practice Set',
        subject: 'Physics',
        classLevel: 'Class 12',
        chapter: 'Ray Optics and Optical Instruments',
        audience: 'global',
      }),
      item({
        id: 'notes',
        title: 'Ray Optics Notes',
        contentType: 'Notes',
        subject: 'Physics',
        classLevel: 'Class 12',
        chapter: 'Ray Optics and Optical Instruments',
        audience: 'global',
      }),
    ];
  });
  afterEach(cleanup);

  const shelfOrder = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('button[data-shelf]')).map((b) =>
      b.getAttribute('data-shelf'),
    );

  const openSchoolLibrary = () => {
    const view = mount();
    fireEvent.click(screen.getByRole('button', { name: 'School Library' }));
    return view;
  };

  it('default order canonical hai, `All` hamesha pehla', () => {
    const { container } = openSchoolLibrary();
    expect(shelfOrder(container)[0]).toBe('All');
    expect(shelfOrder(container)[1]).toBe('Books');
  });

  it('tap karne par wahi shelf `All` ke baad aa jati hai aur rehti hai', () => {
    const { container } = openSchoolLibrary();
    fireEvent.click(screen.getByRole('button', { name: /^Revision Papers/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Revision Papers/ }));
    expect(shelfOrder(container).slice(0, 2)).toEqual(['All', 'Revision Papers']);
    expect(
      within(container).getByTitle(/Revision Papers — tumne 2 baar khola/),
    ).toBeTruthy();

    // Naya mount = wahi order (per-account yaaddasht).
    cleanup();
    const again = openSchoolLibrary();
    expect(shelfOrder(again.container).slice(0, 2)).toEqual(['All', 'Revision Papers']);
  });

  it('dusre account ka hisaab alag — uske liye purana order', () => {
    const { container } = openSchoolLibrary();
    fireEvent.click(screen.getByRole('button', { name: /^Revision Papers/ }));
    expect(shelfOrder(container).slice(0, 2)).toEqual(['All', 'Revision Papers']);

    cleanup();
    state.currentUser = { ...state.currentUser, id: 'student-b' };
    const other = openSchoolLibrary();
    expect(shelfOrder(other.container).slice(0, 2)).toEqual(['All', 'Books']);
  });
});
