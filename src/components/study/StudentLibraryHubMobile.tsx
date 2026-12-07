import { Button } from '../ui/Button';
import React from 'react';
import { Bell, BookOpen, ChevronRight, Crown, Library as LibraryIcon, ShoppingBag } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Library hub — the phone entry screen for `?view=ncert`.
 *
 * The route used to hand a phone the DESKTOP hub (`StudentLibrary`'s
 * `.sl-workspace`: a 248px sidebar, a six-column book grid and a search row
 * designed for a laptop). The supplied phone designs start one level deeper —
 * `NcertLibraryMobile` (2×2 book cards) and the School Library shelf — and both
 * were only reachable *through* that desktop page, so on a 390px screen the
 * Library tab opened the desktop layout (the same bug class the PYQ route had).
 *
 * This screen is the missing top level: the four things the desktop hub can do,
 * as the phone frame's own cards. Every tile calls the handler the desktop
 * header calls — NCERT catalog, School Library, Reference Books, Plans,
 * Notifications — so nothing is invented and nothing is left unreachable.
 */

interface StudentLibraryHubMobileProps {
  /** The class whose NCERT catalog is open, e.g. 12. */
  classLevel: number;
  /** NCERT books in scope for this class + exam. */
  bookCount: number;
  subjectCount: number;
  /** Reference books the student owns. */
  referenceCount: number;
  onOpenNcert: () => void;
  onOpenSchool: () => void;
  onOpenReference: () => void;
  onOpenNotifications: () => void;
  onOpenPlans: () => void;
}

export function StudentLibraryHubMobile({
  classLevel,
  bookCount,
  subjectCount,
  referenceCount,
  onOpenNcert,
  onOpenSchool,
  onOpenReference,
  onOpenNotifications,
  onOpenPlans,
}: StudentLibraryHubMobileProps) {
  const tiles = [
    {
      key: 'ncert',
      icon: BookOpen,
      title: 'NCERT Books',
      meta: `Class ${classLevel} · ${bookCount} book${bookCount === 1 ? '' : 's'} · ${subjectCount} subject${subjectCount === 1 ? '' : 's'}`,
      onClick: onOpenNcert,
    },
    {
      key: 'school',
      icon: LibraryIcon,
      title: 'School Library',
      meta: 'Your school & teacher material for this exam',
      onClick: onOpenSchool,
    },
    {
      key: 'reference',
      icon: ShoppingBag,
      title: 'Reference Books',
      meta: referenceCount
        ? `${referenceCount} book${referenceCount === 1 ? '' : 's'} in your library`
        : 'Books you add or buy appear here',
      onClick: onOpenReference,
    },
  ];

  return (
    <StudentNavigationPortal title="Library" active="ncert">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <section className="smp-card smp-card--pad" aria-label="Library summary">
            <p className="smp-eyebrow text-smp-brand">NCERT &amp; school material</p>
            <h1 className="mt-0.5 text-lg font-extrabold leading-tight text-smp-ink">Your library</h1>
            <p className="mt-1 text-xs text-smp-ink3">
              {bookCount} NCERT book{bookCount === 1 ? '' : 's'} for Class {classLevel} · {subjectCount} subject
              {subjectCount === 1 ? '' : 's'}
            </p>
          </section>

          {tiles.map(({ key, icon: Icon, title, meta, onClick }) => (
            <Button
              key={key}
              type="button"
              variant="ghost"
              className="smp-card smp-card--pad smp-card--tap flex w-full items-center gap-3 text-left"
              onClick={onClick}
            >
              <span className="smp-iconbtn smp-iconbtn--outline shrink-0" aria-hidden="true">
                <Icon size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-smp-ink">{title}</span>
                <span className="mt-0.5 block text-xs text-smp-ink3">{meta}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            </Button>
          ))}

          <div className="flex flex-col gap-2">
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={onOpenPlans}>
              <Crown size={15} aria-hidden="true" /> Plans &amp; premium
            </Button>
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={onOpenNotifications}>
              <Bell size={15} aria-hidden="true" /> Notification settings
            </Button>
          </div>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudentLibraryHubMobile;
