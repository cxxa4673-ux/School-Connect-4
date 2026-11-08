import React from 'react';
import { Inbox, type LucideIcon } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export interface EmptyStateCardProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

// PERF: Memoizing because parent filter/search views re-render on every keystroke.
export const EmptyStateCard: React.FC<EmptyStateCardProps> = React.memo(function EmptyStateCard({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80">
        <Icon className="h-6 w-6 text-blue-400" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-white">{title}</h3>
        <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
      </div>
      {actionLabel && onAction ? (
        <div className="pt-1">
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
});
