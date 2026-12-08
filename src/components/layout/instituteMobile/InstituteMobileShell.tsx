import { Button } from '../../ui/Button';
import React from 'react';
import '../instituteMobilePortal.css';
import '../teacherMobilePortal.css';

/**
 * The campus office on a phone.
 *
 * Same frame as the faculty desk's (`TeacherMobileShell`) — one top bar, one
 * bottom bar — with the campus palette from the supplied institute designs
 * (`design-references/institute/`: #F4F7F5 canvas, #146348 green). Sharing the
 * primitives is deliberate: the two staff roles should not look like two apps.
 */

export interface InstituteNavEntry {
  key: string;
  label: string;
  icon: React.ComponentType<{ size?: number | string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

interface InstituteMobileShellProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  items?: InstituteNavEntry[];
  activeKey?: string;
  onNavigate?: (key: string) => void;
  hideNav?: boolean;
  children: React.ReactNode;
}

export function InstituteMobileShell({
  title,
  subtitle,
  eyebrow,
  onBack,
  actions,
  items,
  activeKey,
  onNavigate,
  hideNav,
  children,
}: InstituteMobileShellProps) {
  return (
    <div className="inst tch flex min-h-dvh w-full flex-col" data-inst-mobile>
      <header className="tch-topbar">
        {onBack && (
          <Button type="button" variant="ghost" className="tch-iconbtn" aria-label="Back" onClick={onBack}>
            <span aria-hidden="true">←</span>
          </Button>
        )}
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="tch-eyebrow">{eyebrow}</p>}
          <h1 className="truncate text-sm font-bold text-tch">{title}</h1>
          {subtitle && <p className="truncate text-xs text-tch-ink4">{subtitle}</p>}
        </div>
        {actions}
      </header>

      <div className={`tch-page flex-1${hideNav ? ' tch-page--flush' : ''}`}>{children}</div>

      {!hideNav && items && items.length > 0 && (
        <nav className="tch-nav" aria-label="Campus">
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
