import { Button } from '../../ui/Button';
import React from 'react';
import '../teacherMobilePortal.css';

/**
 * The faculty desk's phone chrome — the supplied teacher designs' top bar.
 *
 * `TeacherDesk.tsx` puts a compact top bar (batch switcher + search/bell/avatar)
 * over a scrolling desk and keeps the rest of the destinations in a drawer.
 * On a phone the drawer is the wrong idiom, so the same destinations become a
 * thumb-reachable bottom bar. Screens own their content; the shell owns the
 * frame, which keeps every faculty phone screen visually identical.
 */

export interface TeacherNavEntry {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number | string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

interface TeacherMobileShellProps {
  title: string;
  subtitle?: string;
  /** Batch/scope switcher label, e.g. "All 4 batches". */
  scopeLabel?: string;
  onScopeClick?: () => void;
  /** Right-hand cluster (search, bell, avatar). */
  actions?: React.ReactNode;
  items?: TeacherNavEntry[];
  activeKey?: string;
  onNavigate?: (key: string) => void;
  /** Back affordance for a pushed screen (hides the title/scope row's left slot). */
  onBack?: () => void;
  hideNav?: boolean;
  children: React.ReactNode;
}

export function TeacherMobileShell({
  title,
  subtitle,
  scopeLabel,
  onScopeClick,
  actions,
  items,
  activeKey,
  onNavigate,
  onBack,
  hideNav,
  children,
}: TeacherMobileShellProps) {
  return (
    <div className="tch flex min-h-dvh w-full flex-col" data-tch-mobile>
      <header className="tch-topbar">
        {onBack ? (
          <Button
            type="button"
            variant="ghost"
            className="tch-iconbtn"
            aria-label="Back"
            onClick={onBack}
          >
            <span aria-hidden="true">←</span>
          </Button>
        ) : (
          scopeLabel && (
            <Button
              type="button"
              variant="ghost"
              className="tch-pill tch-pill--muted shrink-0 px-3 py-1 text-xs font-semibold"
              onClick={onScopeClick}
              aria-label={`Scope: ${scopeLabel}`}
            >
              {scopeLabel}
            </Button>
          )
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-tch">{title}</h1>
          {subtitle && <p className="truncate text-xs text-tch-ink4">{subtitle}</p>}
        </div>
        {actions}
      </header>

      <div className={`tch-page flex-1${hideNav ? ' tch-page--flush' : ''}`}>{children}</div>

      {!hideNav && items && items.length > 0 && (
        <nav className="tch-nav" aria-label="Faculty">
          {items.map(({ key, label, icon: Icon }) => (
            <Button
              key={key}
              type="button"
              variant="ghost"
              className="tch-navitem"
              aria-current={activeKey === key ? 'page' : undefined}
              aria-label={label}
              onClick={() => onNavigate?.(key)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </Button>
          ))}
        </nav>
      )}
    </div>
  );
}
