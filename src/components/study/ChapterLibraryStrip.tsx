import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ResourceItem, SubjectName } from '../../types';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { visibleLibraryItems } from '../../lib/libraryScope';
import { setLibraryFocus } from '../../lib/libraryFocus';
import { contentUrlFor } from '../../services/storeService';
import { BookOpen, ExternalLink, Library } from 'lucide-react';
import { Button } from '../ui/Button';

const TYPE_CHIP: Record<string, string> = {
  Book: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Guide: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Notes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Concept Map': 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  'Formula Sheet': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  'Practice Set': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  'Test Series': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  'Revision Paper': 'bg-teal-500/15 text-teal-300 border-teal-500/30',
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
    <div className="border-t border-slate-800 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
          <Library className="w-3.5 h-3.5" aria-hidden="true" />
          Library material
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {forChapter.slice(0, 4).map((item: ResourceItem) => (
            <Button variant="ghost"
              key={item.id}
              type="button"
              // Paid/school material ka link listing me nahi hota (RLS-protected
              // table me hai) — link resolve karke kholte hain; haq na ho to
              // Library me le jate hain (wahan poori detail dikhti hai).
              onClick={() => void openItem(item)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-semibold transition hover:brightness-125 ${
                TYPE_CHIP[item.contentType] ||
                'bg-slate-800 text-slate-300 border-slate-700'
              }`} stateful>
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              {item.title}
              {(item.url || item.contentType === 'Book') && (
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              )}
            </Button>
          ))}
        </div>
        <Button variant="ghost"
          type="button"
          onClick={openLibrary}
          className="ml-auto text-xs font-semibold text-emerald-300 hover:text-emerald-200 transition"
        >
          Library me kholo ↗
        </Button>
      </div>
    </div>
  );
};
