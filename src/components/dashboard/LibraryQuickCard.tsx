import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { visibleLibraryItems, itemsForClass, libraryClassesFor } from '../../lib/libraryScope';
import { listedStoreItems } from '../../lib/storeScope';
import { loadOrders, entitledItemIds } from '../../services/storeService';
import { ArrowRight, BookOpen, Library, Store, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Dashboard ka chhota "Library & Store" card.
 *
 * Yahi wo jagah hai jahan se student ek tap me apni class ka material, NCERT
 * books aur Book Store tak pahunchta hai — teeno ek hi base (Library) se
 * aate hain, isliye count hamesha sach hota hai.
 */
export const LibraryQuickCard: React.FC = () => {
  const { currentUser, marketplaceItems, setCurrentView } = useApp();

  const libraryCount = useMemo(() => {
    const authored = Array.isArray(marketplaceItems) ? marketplaceItems : [];
    const authoredIds = new Set(authored.map((i) => i.id));
    const all = [
      ...STUDY_REPOSITORY_ITEMS.filter((i) => !authoredIds.has(i.id)),
      ...authored,
    ];
    const mine = visibleLibraryItems(all, currentUser || {});
    const classOptions = libraryClassesFor(currentUser || {});
    const ownClass = classOptions[0]?.value;
    return ownClass ? itemsForClass(mine, ownClass).length : mine.length;
  }, [marketplaceItems, currentUser]);

  const storeCount = useMemo(() => {
    const authored = Array.isArray(marketplaceItems) ? marketplaceItems : [];
    const authoredIds = new Set(authored.map((i) => i.id));
    const all = [
      ...STUDY_REPOSITORY_ITEMS.filter((i) => !authoredIds.has(i.id)),
      ...authored,
    ];
    return listedStoreItems(all).length;
  }, [marketplaceItems]);

  const myStudyCount = useMemo(() => {
    const orders = loadOrders(currentUser?.id || 'guest');
    return new Set([...(currentUser?.purchasedItems || []), ...entitledItemIds(orders)]).size;
  }, [currentUser?.id, currentUser?.purchasedItems]);

  // Audit issue 3: the tiles used to carry three different accent fills +
  // borders (emerald / amber / blue), i.e. three more one-off button styles.
  // The accent now lives on the icon only, so all three tiles share the single
  // `secondary` treatment while still being distinguishable at a glance.
  const tiles = [
    {
      id: 'ncert' as const,
      label: 'Library',
      value: `${libraryCount} material`,
      hint: 'NCERT books + apni class ka material',
      icon: <Library className="w-4 h-4 text-emerald-300" aria-hidden="true" />,
    },
    {
      id: 'book-store' as const,
      label: 'Book Store',
      value: `${storeCount} books`,
      hint: 'Free ya paid — kharido aur padho',
      icon: <Store className="w-4 h-4 text-amber-300" aria-hidden="true" />,
    },
    {
      id: 'study' as const,
      label: 'Meri Study',
      value: `${myStudyCount} apke paas`,
      hint: 'Guides, notes + AI practice',
      icon: <BookOpen className="w-4 h-4 text-blue-300" aria-hidden="true" />,
    },
  ];

  return (
    <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0 flex items-start gap-2">
          <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
          {/* Audit issue 10: this 23-character Hinglish headline was rendered
              in ALL CAPS ("PADHAI KA SAARA SAAMAAN"). All-caps is reserved for
              short labels, so the heading now reads in its natural sentence
              case. (The library test asserts the text, which is unchanged.) */}
          <h2 className="text-sm font-bold leading-snug text-white">Padhai ka saara saamaan</h2>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={() => setCurrentView('ncert')}
        >
          <span className="text-emerald-400">Library kholo</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <Button
            key={tile.id}
            variant="secondary"
            fullWidth
            align="left"
            wrap
            onClick={() => setCurrentView(tile.id)}
            className="h-full min-h-28 flex-col items-start gap-1"
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              {tile.icon}
              {tile.label}
            </span>
            <span className="block text-sm font-bold text-white">{tile.value}</span>
            {/* Audit issue 11: this hint was text-[11px] — below the 12px floor. */}
            <span className="block text-xs text-slate-400">{tile.hint}</span>
          </Button>
        ))}
      </div>
    </div>
  );
};

export default LibraryQuickCard;
