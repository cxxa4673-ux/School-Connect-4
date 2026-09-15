/**
 * Notification settings panel.
 *
 * - Requests browser notification permission.
 * - Toggles each notification type + quiet hours, persisted to localStorage
 *   (via notificationService).
 * - "Test notification" fires a sample alert.
 */
import React, { useState } from 'react';
import { Bell, BellOff, Check, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import {
  notificationService,
  DEFAULT_PREFS,
  type NotificationPreferences,
  type SchedulerNotificationType,
} from '../../services/notificationService';

const TOGGLES: { key: SchedulerNotificationType; label: string; emoji: string }[] = [
  { key: 'daily_challenge', label: 'Daily challenge ready (9 AM)', emoji: '🎯' },
  { key: 'daily_reminder', label: 'Daily study reminder (8 PM)', emoji: '📚' },
  { key: 'streak_warning', label: 'Streak warning (10 PM)', emoji: '🔥' },
  { key: 'new_test', label: 'New test available', emoji: '📝' },
  { key: 'achievements', label: 'Achievements & badges', emoji: '🏆' },
  { key: 'study_time', label: 'Focus timer complete', emoji: '⏰' },
];

export const NotificationSettings: React.FC = () => {
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => notificationService.getPreferences());
  const [permission, setPermission] = useState<NotificationPermission>(() => notificationService.permission());
  const [tested, setTested] = useState(false);

  const update = (patch: Partial<NotificationPreferences>) => {
    setPrefs(notificationService.updatePreferences(patch));
  };

  const requestAccess = async () => {
    const result = await notificationService.requestPermission();
    setPermission(result);
  };

  const sendTest = () => {
    notificationService.show(
      'achievements',
      '🔔 Notifications are on!',
      { body: 'Yeh raha aapka test notification — sab sahi kaam kar raha hai. ✅', tag: 'test', force: true }
    );
    setTested(true);
    setTimeout(() => setTested(false), 2500);
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
          <Bell className="w-4 h-4" />
        </div>
        <h3 className="text-sm font-bold text-white tracking-tight">Notifications</h3>
      </div>

      {/* Permission banner */}
      {permission !== 'granted' ? (
        <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {permission === 'denied'
                ? 'Notifications blocked by the browser. Enable them in site settings.'
                : 'Turn on browser notifications for reminders.'}
            </span>
          </div>
          {permission !== 'denied' && (
            <button
              type="button"
              onClick={requestAccess}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
            >
              Enable
            </button>
          )}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/25 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-emerald-200">
            <Check className="w-4 h-4" /> Browser notifications enabled
          </span>
          <button
            type="button"
            onClick={sendTest}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            {tested ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Bell className="w-3.5 h-3.5" />}
            {tested ? 'Sent!' : 'Test'}
          </button>
        </div>
      )}

      {/* Per-type toggles */}
      <div className="space-y-1.5">
        {TOGGLES.map((t) => (
          <label
            key={t.key}
            className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-slate-800/50 cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs text-slate-200">
              <span>{t.emoji}</span>
              {t.label}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={prefs[t.key]}
              onClick={() => update({ [t.key]: !prefs[t.key] } as Partial<NotificationPreferences>)}
              className={`relative w-10 h-[22px] rounded-full transition-colors shrink-0 ${
                prefs[t.key] ? 'bg-rose-500' : 'bg-slate-700'
              }`}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                className={`absolute top-0.5 w-[18px] h-[18px] rounded-full bg-white shadow ${
                  prefs[t.key] ? 'left-[20px]' : 'left-0.5'
                }`}
              />
            </button>
          </label>
        ))}
      </div>

      {/* Quiet hours */}
      <div className="pt-3 border-t border-slate-800">
        <div className="flex items-center gap-2 text-xs text-slate-300 mb-2">
          <Clock className="w-4 h-4 text-slate-400" />
          <span className="font-semibold">Quiet hours</span>
          <span className="text-slate-500 ml-auto font-mono">
            {prefs.quiet_hours_start} – {prefs.quiet_hours_end}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {/* FIX(a3): both time inputs had no label and no placeholder, so
              nothing announced what they were for. */}
          <label htmlFor="quiet-hours-start" className="sr-only">Quiet hours start</label>
          <input
            id="quiet-hours-start"
            aria-label="Quiet hours start"
            type="time"
            value={prefs.quiet_hours_start}
            onChange={(e) => update({ quiet_hours_start: e.target.value || DEFAULT_PREFS.quiet_hours_start })}
            className="flex-1 p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-rose-500"
          />
          <span className="text-slate-500 text-xs">to</span>
          <label htmlFor="quiet-hours-end" className="sr-only">Quiet hours end</label>
          <input
            id="quiet-hours-end"
            aria-label="Quiet hours end"
            type="time"
            value={prefs.quiet_hours_end}
            onChange={(e) => update({ quiet_hours_end: e.target.value || DEFAULT_PREFS.quiet_hours_end })}
            className="flex-1 p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>
    </div>
  );
};
