import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ResourceItem, SubjectName } from '../../types';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { visibleLibraryItems } from '../../lib/libraryScope';
import { setLibraryFocus } from '../../lib/libraryFocus';
import { contentUrlFor } from '../../services/storeService';
import { BookOpen, ExternalLink, Library } from 'lucide-react';

const TYPE_CHIP: Record<string, string> = {
  Book: 'chip chip-quiet',
  Guide: 'chip chip-sci',
  Notes: 'chip chip-marking',
  'Concept Map': 'chip chip-chem',
  'Formula Sheet': 'chip chip-quiet',
  'Practice Set': 'chip chip-marking',
  'Test Series': 'chip chip-chem',
  'Revision Paper': 'chip chip-sci',
};

/**
 * Is chapter ka Library material — kahin bhi (PYQ chapter page, syllabus…)
 * lag jaye, wahi Library ka data dikhta hai. Admin/teacher ne Library me kuch
 * bhi badla to yahin turant badal jata hai: koi alag upload nahi.
 */
export const ChapterLibraryStrip: React.FC<{
  subject: SubjectName;
  chapter: string;
}> = ({ subject, chapter }) => {
  const { currentUser, marketplaceItems, setCurrentView } = useApp();

  const items = useMemo(() => {
    // Defensive: context kabhi aadha mock ho (tests) — tab bhi page crash na ho.
    const authoredItems = Array.isArray(marketplaceItems) ? marketplaceItems : [];
    const authored = new Set(authoredItems.map((i) => i.id));
    return [
      ...STUDY_REPOSITORY_ITEMS.filter((i) => !authored.has(i.id)),
      ...authoredItems,
    ];
  }, [marketplaceItems]);

  const forChapter = useMemo(() => {
    const key = chapter.trim().toLowerCase();
    return visibleLibraryItems(items, currentUser || {}).filter(
      (i) => i.subject === subject && (i.chapter || '').trim().toLowerCase() === key,
    );
  }, [items, currentUser, subject, chapter]);

  if (forChapter.length === 0) return null; // kuch ho tabhi dikhao — clutter nahi

  const classLevel = (() => {
    const fromItem = parseInt(
      String(forChapter[0]?.classLevel || '').replace(/\D/g, ''),
      10,
    );
    if (Number.isFinite(fromItem) && fromItem >= 6 && fromItem <= 12) return fromItem;
    const own = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    return Number.isFinite(own) && own >= 6 && own <= 12 ? own : 11;
  })();

  /** Item ka file kholo (link resolve karke), warna Library me le jao. */
  const openItem = async (item: ResourceItem) => {
    let url: string | null = null;
    try {
      url = await contentUrlFor(item);
    } catch {
      /**
       * Resolving a protected link needs a live session. A throw here left the
       * chip doing nothing at all — no tab, no message, no navigation. Send the
       * student to the Library view, which shows the material and its state.
       */
      openLibrary();
      return;
    }
    if (!url) {
      openLibrary();
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openLibrary = () => {
    setLibraryFocus({ classLevel, subject, chapter });
    setCurrentView('ncert' as never);
  };

  return (
    <div className="border-t border-[var(--line-soft)] pt-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="card-eyebrow mb-0 flex items-center gap-2">
          <Library className="ic text-[var(--brand-ink)]" aria-hidden="true" />
          Library material
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {forChapter.slice(0, 4).map((item: ResourceItem) => (
            <button
              type="button"
              key={item.id}
              // Paid/school material ka link listing me nahi hota (RLS-protected
              // table me hai) — link resolve karke kholte hain; haq na ho to
              // Library me le jate hain (wahan poori detail dikhti hai).
              onClick={() => void openItem(item)}
              className={
                TYPE_CHIP[item.contentType] || 'chip chip-quiet'
              }
            >
              <BookOpen className="ic" aria-hidden="true" />
              {item.title}
              {(item.url || item.contentType === 'Book') && (
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
        <button type="button" className="link-more ml-auto" onClick={openLibrary}>
          Library me kholo ↗
        </button>
      </div>
    </div>
  );
};
