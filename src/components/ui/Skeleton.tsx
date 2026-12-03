import React from 'react';

/**
 * Skeleton loading screens — the "perceived speed" layer.
 *
 * A spinner tells the user *something* is happening; a skeleton shows them
 * *what* is about to appear, in the shape it will appear. That is why every
 * major product (Facebook, YouTube, LinkedIn, GitHub) ships layout skeletons:
 * the wait feels shorter and the real content never "jumps" the page when it
 * lands.
 *
 * Design rules followed here:
 *  • Shapes mirror the real screens (stat cards + chart for dashboards,
 *    avatar rows for lists, bubbles for chat, a grid for stores/libraries).
 *  • Colours ride the app's slate scale, which `html.light` remaps — so the
 *    same classes work in dark AND light theme with zero extra CSS.
 *  • Pure `animate-pulse` (opacity only): GPU-cheap, and safe for users with
 *    vestibular sensitivities (no movement, just a soft breath).
 *  • `role="status"` + an sr-only label so screen readers hear "Loading" once
 *    instead of chasing every grey block.
 */

/** One grey block — the atom every skeleton is built from. */
export const Skeleton: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className = '', style }) => (
  <div className={`animate-pulse rounded-2xl bg-slate-800/70 ${className}`} style={style} aria-hidden="true" />
);

/** A text-line stand-in (rounded pill, fixed height). */
export const SkeletonLine: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className = '', style }) => (
  <div className={`animate-pulse rounded-full bg-slate-800/70 ${className}`} style={style} aria-hidden="true" />
);

/** A circular stand-in (avatar / icon chip). */
export const SkeletonCircle: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-full bg-slate-800/70 ${className}`} aria-hidden="true" />
);

/* ------------------------------------------------------------------ */
/* Layout variants — each mirrors one family of real screens.          */
/* ------------------------------------------------------------------ */

/** Dashboards & portals: greeting, stat cards, a chart, then rows. */
export const DashboardSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6" aria-hidden="true">
    <div className="space-y-2">
      <SkeletonLine className="h-7 w-64 max-w-full" />
      <SkeletonLine className="h-4 w-96 max-w-full" />
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-3">
            <SkeletonCircle className="h-9 w-9 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonLine className="h-3 w-3/4" />
              <SkeletonLine className="h-5 w-1/2" />
            </div>
          </div>
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <SkeletonLine className="h-4 w-40" />
      <div className="mt-4 flex h-40 items-end gap-2 sm:gap-3">
        {[45, 70, 55, 90, 65, 80, 50, 75, 60, 85, 40, 70].map((h, i) => (
          <div key={i} className="animate-pulse flex-1 rounded-t-lg bg-slate-800/70" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
    <div className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <SkeletonCircle className="h-10 w-10 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonLine className="h-3.5 w-2/3" />
            <SkeletonLine className="h-3 w-1/3" />
          </div>
          <SkeletonLine className="h-8 w-20 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  </div>
);

/** Chat / messenger: header, alternating bubbles, composer. */
export const ChatSkeleton: React.FC = () => (
  <div className="flex h-full w-full flex-col" aria-hidden="true">
    <div className="flex items-center gap-3 border-b border-slate-800 p-3">
      <SkeletonCircle className="h-10 w-10 shrink-0" />
      <div className="space-y-2">
        <SkeletonLine className="h-3.5 w-36" />
        <SkeletonLine className="h-3 w-24" />
      </div>
    </div>
    <div className="flex-1 space-y-4 overflow-hidden p-4">
      {[88, 64, 76, 52, 82].map((w, i) => (
        <div key={i} className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}>
          <div className={`flex max-w-[75%] items-end gap-2 ${i % 2 === 0 ? '' : 'flex-row-reverse'}`}>
            <SkeletonCircle className="h-7 w-7 shrink-0" />
            <div className={`space-y-1.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 ${i % 2 === 0 ? 'rounded-bl-md' : 'rounded-br-md'}`}>
              <div className="h-3 animate-pulse rounded-full bg-slate-800/70" style={{ width: `${w}%`, minWidth: 60 }} />
              <div className="h-3 animate-pulse rounded-full bg-slate-800/70" style={{ width: `${w * 0.6}%`, minWidth: 40 }} />
            </div>
          </div>
        </div>
      ))}
    </div>
    <div className="border-t border-slate-800 p-3">
      <div className="flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-2">
        <SkeletonCircle className="h-8 w-8 shrink-0" />
        <SkeletonLine className="h-4 flex-1" />
        <SkeletonCircle className="h-8 w-8 shrink-0" />
      </div>
    </div>
  </div>
);

/** Social lists (friends, groups, forum, history, bookmarks): avatar rows. */
export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6" aria-hidden="true">
    <div className="space-y-2">
      <SkeletonLine className="h-7 w-52 max-w-full" />
      <SkeletonLine className="h-4 w-80 max-w-full" />
    </div>
    <div className="flex gap-2">
      {[64, 88, 72].map((w, i) => (
        <SkeletonLine key={i} className="h-8 rounded-lg" style={{ width: w }} />
      ))}
    </div>
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <SkeletonCircle className="h-11 w-11 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonLine className="h-3.5 w-1/2" />
            <SkeletonLine className="h-3 w-3/4" />
          </div>
          <SkeletonLine className="h-8 w-24 shrink-0 rounded-lg" />
        </div>
      ))}
    </div>
  </div>
);

/** Card grids (store, library, PYQ banks, institutes): tiles + filters. */
export const CardGridSkeleton: React.FC<{ cards?: number }> = ({ cards = 8 }) => (
  <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6" aria-hidden="true">
    <div className="space-y-2">
      <SkeletonLine className="h-7 w-56 max-w-full" />
      <SkeletonLine className="h-4 w-96 max-w-full" />
    </div>
    <div className="flex flex-wrap gap-2">
      {[72, 96, 64, 88, 80].map((w, i) => (
        <SkeletonLine key={i} className="h-8 rounded-lg" style={{ width: w }} />
      ))}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
          <Skeleton className="h-28 w-full rounded-none" />
          <div className="space-y-2 p-3">
            <SkeletonLine className="h-3.5 w-4/5" />
            <SkeletonLine className="h-3 w-3/5" />
            <SkeletonLine className="h-6 w-1/3 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/** Analytics: chart cards + a trend table. */
export const AnalyticsSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6" aria-hidden="true">
    <div className="space-y-2">
      <SkeletonLine className="h-7 w-60 max-w-full" />
      <SkeletonLine className="h-4 w-80 max-w-full" />
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      {[0, 1].map((i) => (
        <div key={i} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <SkeletonLine className="h-4 w-32" />
          <div className="mt-4 flex h-36 items-end gap-2">
            {[60, 40, 80, 55, 70, 45, 90, 65].map((h, j) => (
              <div key={j} className="animate-pulse flex-1 rounded-t-lg bg-slate-800/70" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <SkeletonLine className="h-4 w-40" />
      <div className="mt-3 space-y-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <SkeletonLine key={i} className="h-3.5 w-full" />
        ))}
      </div>
    </div>
  </div>
);

/** Long-form pages (legal, help): heading + paragraphs. */
export const ArticleSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6" aria-hidden="true">
    <SkeletonLine className="h-8 w-2/3" />
    <SkeletonLine className="h-4 w-40" />
    <div className="space-y-2.5 pt-2">
      {[100, 96, 92, 70].map((w, i) => (
        <SkeletonLine key={i} className="h-3.5" style={{ width: `${w}%` }} />
      ))}
    </div>
    <SkeletonLine className="h-5 w-1/2 pt-2" />
    <div className="space-y-2.5">
      {[100, 88, 94, 60].map((w, i) => (
        <SkeletonLine key={i} className="h-3.5" style={{ width: `${w}%` }} />
      ))}
    </div>
  </div>
);

/** Everything else: a neutral page skeleton. */
export const GenericSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6" aria-hidden="true">
    <div className="space-y-2">
      <SkeletonLine className="h-7 w-56 max-w-full" />
      <SkeletonLine className="h-4 w-96 max-w-full" />
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <SkeletonCircle className="h-9 w-9" />
          <div className="mt-3 space-y-2">
            <SkeletonLine className="h-3.5 w-3/4" />
            <SkeletonLine className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <SkeletonLine className="h-4 w-44" />
      <div className="mt-3 space-y-2.5">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonLine key={i} className="h-3.5 w-full" />
        ))}
      </div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* The router-level selector.                                          */
/* ------------------------------------------------------------------ */

const VARIANT_BY_VIEW: Record<string, React.FC<{ rows?: number; cards?: number }>> = {
  // Dashboards & role portals
  dashboard: DashboardSkeleton,
  'parent-mirror': DashboardSkeleton,
  'parent-reports': DashboardSkeleton,
  'parent-tests': DashboardSkeleton,
  'parent-link': DashboardSkeleton,
  'teacher-portal': DashboardSkeleton,
  'teacher-batches': DashboardSkeleton,
  'teacher-create-test': DashboardSkeleton,
  'teacher-create-question': DashboardSkeleton,
  'institution-portal': DashboardSkeleton,
  'institution-batches': DashboardSkeleton,
  'institution-students': DashboardSkeleton,
  'institution-faculty': DashboardSkeleton,
  'institution-tests': DashboardSkeleton,
  'institution-attendance': DashboardSkeleton,
  'institution-timetable': DashboardSkeleton,
  'institution-settings': DashboardSkeleton,
  'institution-payments': DashboardSkeleton,
  'institution-join-requests': DashboardSkeleton,
  'institution-public-profile': DashboardSkeleton,
  'admin-console': DashboardSkeleton,
  // Messenger
  chat: ChatSkeleton,
  'doubt-chat': ChatSkeleton,
  'teacher-doubts': ChatSkeleton,
  // People & community lists
  friends: ListSkeleton,
  'study-groups': ListSkeleton,
  forum: ListSkeleton,
  history: ListSkeleton,
  bookmarks: ListSkeleton,
  'test-series': ListSkeleton,
  // Catalogue grids
  institutes: CardGridSkeleton,
  'institute-profile': CardGridSkeleton,
  'book-store': CardGridSkeleton,
  'seller-panel': CardGridSkeleton,
  ncert: CardGridSkeleton,
  pyq: CardGridSkeleton,
  // Data-heavy
  analytics: AnalyticsSkeleton,
  'study-analytics': AnalyticsSkeleton,
  // Long-form
  tos: ArticleSkeleton,
  privacy: ArticleSkeleton,
  contact: ArticleSkeleton,
  refund: ArticleSkeleton,
};

/**
 * The skeleton shown while a lazy screen's chunk downloads. `view` picks a
 * layout that mirrors the real screen, so content lands with (almost) no
 * reflow. Unknown views fall back to the generic page skeleton.
 */
export const ViewSkeleton: React.FC<{ view?: string; fill?: boolean }> = ({ view, fill }) => {
  const Variant = (view && VARIANT_BY_VIEW[view]) || GenericSkeleton;
  return (
    <div
      className={fill ? 'h-full w-full overflow-hidden' : 'w-full'}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading…</span>
      <Variant />
    </div>
  );
};

export default ViewSkeleton;