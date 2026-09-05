/**
 * Loading skeleton primitives.
 *
 * Shimmer placeholders shown while a section's data/async view is loading, so
 * the layout never pops in. Built on motion/react (a looping shimmer sweep) and
 * styled with the same slate scale as the app, which automatically adapts to
 * both dark and light themes (see index.css slate remap).
 */
import React from 'react';
// ✨ Animation library: motion/react (shimmer sweep)
import { motion } from 'motion/react';

/**
 * ✨ Animation: Skeleton — a single shimmering block. Pass a Tailwind sizing
 * class (e.g. "h-4 w-32", "h-24 rounded-2xl") to match the element it stands in
 * for.
 */
export const Skeleton: React.FC<React.HTMLAttributes<HTMLDivElement> & { rounded?: string }> = ({
  className = '',
  rounded = 'rounded-md',
  ...rest
}) => (
  <div
    className={`relative overflow-hidden bg-slate-800/70 ${rounded} ${className}`}
    aria-hidden="true"
    {...rest}
  >
    {/* ✨ Animation: light sweep travels across the block on a 1.4s loop */}
    <motion.div
      className="absolute inset-0 -translate-x-full"
      style={{
        background:
          'linear-gradient(90deg, transparent 0%, rgba(148,163,184,0.18) 50%, transparent 100%)',
      }}
      animate={{ x: ['-100%', '220%'] }}
      transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }}
    />
  </div>
);

/** ✨ Animation: skeleton for one stats/KPI card. */
export const StatsCardSkeleton: React.FC = () => (
  <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md">
    <div className="flex items-center justify-between">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="h-4 w-4" rounded="rounded" />
    </div>
    <div className="mt-3">
      <Skeleton className="h-7 w-16" rounded="rounded-lg" />
      <Skeleton className="h-2 w-full mt-3" rounded="rounded-full" />
    </div>
  </div>
);

/** ✨ Animation: skeleton for a list (goals / tests / notifications / chats). */
export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-2.5">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center gap-3"
      >
        <Skeleton className="h-6 w-6 shrink-0" rounded="rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-2/3" />
          <Skeleton className="h-2.5 w-1/3" rounded="rounded-full" />
        </div>
        <Skeleton className="h-5 w-14 shrink-0" rounded="rounded-md" />
      </div>
    ))}
  </div>
);

/**
 * ✨ Animation: DashboardSkeleton — matches the StudentDashboard shell:
 * greeting banner, a row of stat cards, an analytics block and a goals list.
 */
export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6 max-w-7xl mx-auto pb-10" aria-label="Loading dashboard" aria-busy="true">
    {/* Banner */}
    <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-24" rounded="rounded-full" />
        <Skeleton className="h-6 w-64" rounded="rounded-lg" />
        <Skeleton className="h-3 w-80 max-w-full" />
      </div>
      <Skeleton className="h-10 w-44 shrink-0" rounded="rounded-lg" />
    </div>

    {/* Stat cards */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {Array.from({ length: 4 }).map((_, i) => (
        <StatsCardSkeleton key={i} />
      ))}
    </div>

    {/* Analytics block */}
    <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-7 w-28" rounded="rounded-lg" />
      </div>
      <Skeleton className="h-64 w-full" rounded="rounded-xl" />
    </div>

    {/* Goals list */}
    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
      <Skeleton className="h-4 w-44 mb-4" />
      <ListSkeleton rows={4} />
    </div>
  </div>
);
