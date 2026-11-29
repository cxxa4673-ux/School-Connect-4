/**
 * Study = pehle do page the ("Study" aur "Study Repository"). Ab ek hi page.
 *
 * Ye test wahi guarantees pin karta hai jo purane Study Repository page ke the
 * (topic-level search, shelves, subject + shelf combine) — plus merge ke naye
 * vaade: ek hi list (koi duplicate card nahi), Meri Study, aur AI buttons.
 */
/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';

const state = vi.hoisted(() => ({
  marketplaceItems: [] as any[],
  currentExam: 'JEE Main',
  triggerAIQuickPrompt: vi.fn(),
  launchAIFormulaSheet: vi.fn(),
  setCurrentView: vi.fn(),
  loadOrders: vi.fn(() => [] as any[]),
  currentUser: {
    id: 'real-student',
    name: 'Real Student',
    email: 'student@example.test',
    role: 'student',
    accountType: 'independent',
    schoolConnectId: 'SC-STU-9000',
    avatar: '',
    purchasedItems: [] as string[],
    createdAt: '2026-09-01T00:00:00.000Z',
  },
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    marketplaceItems: state.marketplaceItems,
    currentUser: state.currentUser,
    currentExam: state.currentExam,
    triggerAIQuickPrompt: state.triggerAIQuickPrompt,
    launchAIFormulaSheet: state.launchAIFormulaSheet,
    setCurrentView: state.setCurrentView,
  }),
}));
vi.mock('../../services/storeService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/storeService')>();
  return { ...actual, loadOrders: () => state.loadOrders() };
});

import { StudyHub } from '../../components/study/StudyHub';

beforeEach(() => {
  // Shelf chips ki yaaddasht test ke beech leak na ho.
  localStorage.clear();
  state.marketplaceItems = [];
  state.currentExam = 'JEE Main';
  state.currentUser = { ...state.currentUser, purchasedItems: [] };
  state.loadOrders = vi.fn(() => []);
  state.triggerAIQuickPrompt = vi.fn();
  state.launchAIFormulaSheet = vi.fn();
  state.setCurrentView = vi.fn();
});

afterEach(cleanup);

describe('merged Study page', () => {
  it('ek hi page hai: Explore + Meri Study, purana "Study Repository" nav nahi', () => {
    render(<StudyHub />);
    expect(screen.getByRole('button', { name: 'Explore' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Meri Study/ })).toBeTruthy();
    expect(screen.queryByText('Study Repository')).toBeNull();
  });

  it('opens with the overview subject, shelf and search filters', () => {
    render(<StudyHub initialFilters={{ shelf: 'Guides', subject: 'Physics', query: 'total internal reflection' }} />);
    expect((screen.getByLabelText('Study material me dhoondo') as HTMLInputElement).value).toBe('total internal reflection');
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();
    expect(screen.queryByText('Definite Integration Strategy Guide')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Ray Optics: NCERT-to-JEE Study Guide' }));
    expect(screen.getByRole('dialog', { name: /Ray Optics: NCERT-to-JEE Study Guide/i })).toBeTruthy();
  });

  it('embedded browser retains shelf, search, reader and reset interactions', () => {
    const { container } = render(<StudyHub embedded initialFilters={{ shelf: 'Guides', subject: 'Physics', query: 'total internal reflection' }} />);
    expect(screen.getByRole('heading', { name: 'Guides', level: 1 })).toBeTruthy();
    expect(container.querySelector('[aria-label="Material type"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Ray Optics: NCERT-to-JEE Study Guide' }));
    const dialog = screen.getByRole('dialog', { name: /Ray Optics: NCERT-to-JEE Study Guide/i });
    expect(within(dialog).getByText('Start with the sign convention')).toBeTruthy();
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Band karo' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect((screen.getByLabelText('Study material me dhoondo') as HTMLInputElement).value).toBe('');
    expect(screen.getByRole('heading', { name: 'Guides', level: 1 })).toBeTruthy();
  });

  it.each([['Books', 'Reference Books'], ['Formula Sheets', 'Formula Sheets'], ['Notes', 'Revision Notes'], ['Practice', 'Practice Worksheets']] as const)('opens a dedicated %s page', (shelf, title) => {
    const browse = vi.fn();
    render(<StudyHub embedded initialFilters={{ shelf }} onBrowseAll={browse}/>);
    expect(screen.getByRole('heading', { name: title, level: 1 })).toBeTruthy();
    expect(screen.queryByLabelText('Material type')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Browse all materials' }));
    expect(browse).toHaveBeenCalledOnce();
  });

  it('topic-level search bundled content me kaam karta hai (purana guarantee)', () => {
    render(<StudyHub />);
    fireEvent.change(screen.getByLabelText('Study material me dhoondo'), {
      target: { value: 'total internal reflection' },
    });
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();
    expect(screen.queryByText('Definite Integration Strategy Guide')).toBeNull();
  });

  it('guide kholne par uske sections dikhte hain', () => {
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Ray Optics: NCERT-to-JEE Study Guide' }));
    const dialog = screen.getByRole('dialog', { name: /Ray Optics: NCERT-to-JEE Study Guide/i });
    expect(within(dialog).getByText('Start with the sign convention')).toBeTruthy();
    expect(within(dialog).getByText(/Critical angle is defined only/i)).toBeTruthy();
  });

  it('centres the Study switcher and keeps search, material cards and subject chips in one finder', () => {
    const { container } = render(<StudyHub />);
    const explore = screen.getByRole('button', { name: 'Explore' });
    const finder = screen.getByLabelText('Study material finder');
    const search = screen.getByLabelText('Study material me dhoondo');
    const materialCards = Array.from(container.querySelectorAll<HTMLButtonElement>('button[data-shelf]'));
    // JEE Main → PCM chips: the exam decides the subject set (see
    // examScopeSurfaces.test.tsx for the NEET side of the same rule).
    const maths = screen.getByRole('button', { name: 'Mathematics' });

    expect(finder.contains(explore)).toBe(true);
    expect(finder.contains(search)).toBe(true);
    expect(materialCards).toHaveLength(8);
    expect(finder.contains(maths)).toBe(true);
    // Both tabs deliberately get the same wider geometry and sit in their own
    // centred selector, rather than looking like two tiny filter chips.
    expect(explore.className).toContain('min-w-32');
    expect(screen.getByRole('button', { name: /Meri Study/ }).className).toContain('min-w-32');
  });

  it('remembers the most-used material card while keeping All first', () => {
    localStorage.clear();
    const { container, unmount } = render(<StudyHub />);
    const materialOrder = () =>
      Array.from(container.querySelectorAll('button[data-shelf]')).map((button) =>
        button.getAttribute('data-shelf'),
      );

    expect(materialOrder().slice(0, 3)).toEqual(['All', 'Books', 'Guides']);

    fireEvent.click(screen.getByRole('button', { name: /^Revision Papers/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Revision Papers/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Revision Papers/ }));
    expect(materialOrder().slice(0, 3)).toEqual(['All', 'Revision Papers', 'Notes']);

    unmount();
    const again = render(<StudyHub />);
    expect(
      Array.from(again.container.querySelectorAll('button[data-shelf]'))
        .map((button) => button.getAttribute('data-shelf'))
        .slice(0, 3),
    ).toEqual(['All', 'Revision Papers', 'Notes']);
  });

  it('material cards and familiar subject chips still filter the library', () => {
    render(<StudyHub />);

    fireEvent.click(screen.getByRole('button', { name: /^Concept Maps/ }));
    expect(screen.getByText('Organic Chemistry Functional-Group Concept Map')).toBeTruthy();
    // JEE Main par NEET-only records nahi (pehle har exam ko sab kuch dikhta tha).
    expect(screen.queryByText('Human Physiology Systems Concept Map')).toBeNull();
    expect(screen.queryByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^Guides/ }));
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chemistry' }));
    // JEE Main: Physics notes chip ke andar nahi, aur NEET-only notes bhi nahi.
    expect(screen.queryByText('Electrostatics Core Notes and Formula Links')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Physics' }));
    expect(screen.getByText('Electrostatics Core Notes and Formula Links')).toBeTruthy();

    // NEET UG par hi Biology notes aate hain — exam switch = content switch.
    cleanup();
    state.currentExam = 'NEET UG';
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Biology' }));
    expect(screen.getByText('Molecular Basis of Inheritance — NCERT Notes')).toBeTruthy();
    expect(screen.queryByText('Electrostatics Core Notes and Formula Links')).toBeNull();
  });
});

describe('dedupe — ek chapter, ek card', () => {
  it('Study ke purane 6 guides ab repository me hi hain (duplicate nahi)', () => {
    const titles = STUDY_REPOSITORY_ITEMS.map((i) => i.title);
    // Purane Study page ke guides ke topics ab existing items me jud gaye hain.
    const ray = STUDY_REPOSITORY_ITEMS.filter((i) => i.title.includes('Ray Optics'));
    expect(ray).toHaveLength(1);
    expect(ray[0].sections?.some((s) => s.heading.includes('Complete derivations'))).toBe(true);

    const electro = STUDY_REPOSITORY_ITEMS.filter((i) =>
      i.title.includes('Electrostatics'),
    );
    expect(electro).toHaveLength(1);
    expect(electro[0].sections?.some((s) => s.heading.includes('flux integrals'))).toBe(true);

    // Chemical Kinetics aur Name-Reactions pehle kisi chapter par nahi the —
    // wahi do naye card bane, aur title duplicate nahi.
    expect(titles.filter((t) => t.includes('Chemical Kinetics'))).toHaveLength(1);
    expect(titles.filter((t) => t.includes('Name-Reactions'))).toHaveLength(1);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('page par ek hi Ray Optics card dikhta hai', () => {
    render(<StudyHub />);
    expect(screen.getAllByText('Ray Optics: NCERT-to-JEE Study Guide')).toHaveLength(1);
  });

  it('bundled aur teacher ka same id wala item do baar nahi dikhta', () => {
    state.marketplaceItems = [
      {
        ...STUDY_REPOSITORY_ITEMS[0],
        title: 'Ray Optics: teacher version',
        authorId: 'tea-1',
      },
    ];
    render(<StudyHub />);
    expect(screen.getByText('Ray Optics: teacher version')).toBeTruthy();
    expect(screen.queryByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeNull();
  });
});

describe('Meri Study — jo liya/kharida wahi', () => {
  it('purchased items Meri Study tab me dikhte hain', () => {
    state.currentUser = { ...state.currentUser, purchasedItems: ['repo_guide_ray_optics'] };
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /Meri Study/ }));
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();
    expect(screen.getByText('MERI STUDY')).toBeTruthy();
    expect(screen.queryByText('Definite Integration Strategy Guide')).toBeNull();
  });

  it('Book Store ka paid order bhi Meri Study me aata hai', () => {
    state.loadOrders = vi.fn(() => [
      {
        id: 'ord_1',
        itemId: 'repo_guide_ray_optics',
        itemTitle: 'Ray Optics: NCERT-to-JEE Study Guide',
        buyerId: 'real-student',
        sellerId: 'tea-1',
        amountPaise: 29900,
        currency: 'INR',
        status: 'paid',
        gateway: 'manual',
        platformFeePaise: 4485,
        sellerEarningPaise: 25415,
        createdAt: '2026-09-01T00:00:00.000Z',
        updatedAt: '2026-09-01T00:00:00.000Z',
      },
    ]);
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /Meri Study/ }));
    expect(screen.getByText('Ray Optics: NCERT-to-JEE Study Guide')).toBeTruthy();
  });

  it('khali hone par Book Store ka rasta dikhata hai', () => {
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /Meri Study/ }));
    expect(screen.getByText('Meri Study abhi khali hai.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Book Store kholo/ }));
    expect(state.setCurrentView).toHaveBeenCalledWith('book-store');
  });
});

describe('AI buttons merge me bache rehte hain', () => {
  it('header par AI Formula Sheet', () => {
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: /AI Formula Sheet/ }));
    expect(state.launchAIFormulaSheet).toHaveBeenCalledWith('JEE Main');
  });

  it('har card par AI quiz aur sheet me Practice with Connect AI', () => {
    render(<StudyHub />);
    fireEvent.click(screen.getByRole('button', { name: 'AI se padho: Definite Integration Strategy Guide' }));
    expect(state.triggerAIQuickPrompt).toHaveBeenCalledWith(
      expect.stringContaining('Definite Integration Strategy Guide'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Definite Integration Strategy Guide' }));
    fireEvent.click(screen.getByRole('button', { name: /Practice with Connect AI/ }));
    expect(state.triggerAIQuickPrompt).toHaveBeenCalledTimes(2);
    expect(state.triggerAIQuickPrompt.mock.calls[1][0]).toMatch(/practice questions/i);
  });
});

describe('Library aur Book Store se live link', () => {
  it('Library ka upload Study me turant dikhta hai (ek hi store)', () => {
    state.marketplaceItems = [
      {
        id: 'lib_1',
        title: 'Teacher ka Notes: Thermodynamics',
        tag: 'Class 11 • Physics',
        price: 'Free',
        downloads: 0,
        rating: 0,
        authorName: 'Ravi Sir',
        authorId: 'tea-1',
        createdAt: '2026-09-10T00:00:00.000Z',
        contentType: 'Notes',
        subject: 'Physics',
        classLevel: 'Class 11',
        chapter: 'Thermodynamics',
        audience: 'global',
        sections: [{ heading: 'Ideal gas recap', points: ['PV = nRT'] }],
      },
    ];
    render(<StudyHub />);
    expect(screen.getByText('Teacher ka Notes: Thermodynamics')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
    expect(screen.getByText('Teacher ka Notes: Thermodynamics')).toBeTruthy();
  });

  it('dusre school ka private material Study me bhi nahi dikhta', () => {
    state.marketplaceItems = [
      {
        id: 'other_school',
        title: 'Dusre school ka paper',
        tag: 'Class 12',
        price: 'Free',
        downloads: 0,
        rating: 0,
        authorName: 'Other Sir',
        authorId: 'tea-9',
        createdAt: '2026-09-10T00:00:00.000Z',
        contentType: 'Revision Paper',
        subject: 'Physics',
        classLevel: 'Class 12',
        audience: 'school',
        schoolId: 'sch-9',
      },
    ];
    render(<StudyHub />);
    expect(screen.queryByText('Dusre school ka paper')).toBeNull();
  });

  it('Book Store ki paid book par PAID badge dikhta hai', () => {
    state.marketplaceItems = [
      {
        id: 'bk_1',
        title: 'Organic Chemistry Deep Dive',
        tag: 'Class 12 • Chemistry',
        price: '₹299',
        downloads: 0,
        rating: 4.5,
        authorName: 'Ravi Sir',
        authorId: 'tea-1',
        createdAt: '2026-09-10T00:00:00.000Z',
        contentType: 'Book',
        subject: 'Chemistry',
        classLevel: 'Class 12',
        url: 'https://example.com/book.pdf',
        storeVisible: true,
        approvalStatus: 'approved',
        audience: 'global',
      },
    ];
    render(<StudyHub />);
    expect(screen.getByText('PAID · ₹299')).toBeTruthy();
  });
});
