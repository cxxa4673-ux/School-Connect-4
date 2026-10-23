import React from 'react';

/**
 * The register pack's small repeated pieces.
 *
 * `Avatar`, `Meter` and the status pill already exist in the template's
 * stylesheet (`.avatar .av-N`, `.meter`, `.status`); these wrappers only keep
 * the markup that uses them identical across the four screens.
 */

export const Avatar: React.FC<{
  name: string;
  tone?: number;
  size?: 'sm' | 'md' | 'lg';
  src?: string;
}> = ({ name, tone = 1, size = 'sm', src }) => {
  const initials = String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  const sizeClass = size === 'sm' ? '' : size === 'md' ? 'avatar-lg' : 'avatar-xl';
  return (
    <span className={`avatar ${sizeClass} av-${tone}`} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initials || '·'}
    </span>
  );
};

export const Meter: React.FC<{
  value: number | null;
  tone?: 'good' | 'ok' | 'low' | 'plain';
  label?: string;
}> = ({ value, tone = 'plain', label }) => {
  const safe = value === null ? 0 : Math.max(0, Math.min(100, value));
  const toneClass = tone === 'good' ? ' meter-good' : tone === 'ok' ? ' meter-ok' : tone === 'low' ? ' meter-low' : '';
  return (
    <span
      className={`meter${toneClass}`}
      role={label ? 'img' : undefined}
      aria-label={label ? `${label}: ${value === null ? 'not recorded' : `${value}%`}` : undefined}
    >
      <span style={{ width: `${safe}%` }} />
    </span>
  );
};

/** Green/amber/red attendance meter, the same thresholds everywhere. */
export const attendanceTone = (value: number | null): 'good' | 'ok' | 'low' | 'plain' => {
  if (value === null) return 'plain';
  if (value >= 95) return 'good';
  if (value >= 90) return 'ok';
  return 'low';
};

export const Delta: React.FC<{ value: number; suffix?: string }> = ({ value, suffix = 'pts' }) => {
  const tone = value > 0 ? 'is-up' : value < 0 ? 'is-down' : 'is-flat';
  const arrow = value > 0 ? '↑' : value < 0 ? '↓' : '→';
  return (
    <span className={`delta ${tone}`}>
      <span aria-hidden="true">{arrow}</span>
      {Math.abs(value)}
      {` ${suffix}`}
    </span>
  );
};

export const StatusPill: React.FC<{ tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; children: React.ReactNode }> = ({
  tone,
  children,
}) => <span className={`status status-${tone}`}>{children}</span>;

export const feePill = (state: 'paid' | 'partial' | 'overdue' | 'pending'): { tone: 'success' | 'warning' | 'danger' | 'info'; label: string } => {
  switch (state) {
    case 'paid':
      return { tone: 'success', label: 'Paid' };
    case 'partial':
      return { tone: 'warning', label: 'Partial' };
    case 'overdue':
      return { tone: 'danger', label: 'Overdue' };
    default:
      return { tone: 'info', label: 'Pending' };
  }
};
