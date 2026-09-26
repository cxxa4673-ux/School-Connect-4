import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { visibleLibraryItems, itemsForClass, libraryClassesFor } from '../../lib/libraryScope';
import { listedStoreItems } from '../../lib/storeScope';
import { loadOrders, entitledItemIds } from '../../services/storeService';
import { ArrowRight, BookOpen, Library, Store, Sparkles } from 'lucide-react';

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

  const tiles = [
    {
      id: 'ncert' as const,
      label: 'Library',
      value: `${libraryCount} material`,
      hint: 'NCERT books + apni class ka material',
      icon: <Library className="w-4 h-4 text-emerald-300" aria-hidden="true" />,
      accent: 'border-emerald-500/30 bg-emerald-500/5',
    },
    {
      id: 'book-store' as const,
      label: 'Book Store',
      value: `${storeCount} books`,
      hint: 'Free ya paid — kharido aur padho',
      icon: <Store className="w-4 h-4 text-amber-300" aria-hidden="true" />,
      accent: 'border-amber-500/30 bg-amber-500/5',
    },
    {
      id: 'study' as const,
      label: 'Meri Study',
      value: `${myStudyCount} apke paas`,
      hint: 'Guides, notes + AI practice',
      icon: <BookOpen className="w-4 h-4 text-blue-300" aria-hidden="true" />,
      accent: 'border-blue-500/30 bg-blue-500/5',
    },
  ];

  return (
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-white uppercase tracking-wide">Padhai ka saara saamaan</h2>
        </div>
        <button
          type="button"
          onClick={() => setCurrentView('ncert')}
          className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
        >
          <span>Library kholo</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => setCurrentView(tile.id)}
            className={`text-left p-3 rounded-lg border ${tile.accent} hover:brightness-125 transition`}
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              {tile.icon}
              {tile.label}
            </span>
            <span className="mt-1 block text-sm font-bold text-white">{tile.value}</span>
            <span className="mt-0.5 block text-[11px] text-slate-400">{tile.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default LibraryQuickCard;
