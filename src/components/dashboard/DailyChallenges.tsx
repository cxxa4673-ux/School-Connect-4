/**
 * Daily Challenges widget — 3 rotating challenges per day with live progress
 * from real activity, and an XP/coins balance. Completing a challenge awards
 * XP/coins once and fires an achievement notification.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Trophy, Coins, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { todaysGoals } from '../../lib/dailyGoals';
import { evaluateChallenges } from '../../lib/dailyChallenges';
import { notificationService } from '../../services/notificationService';
import { localDayKey } from '../../lib/activity';

export const DailyChallenges: React.FC = () => {
  const { dailyGoals, testAttempts, currentUser } = useApp();

  const data = useMemo(() => {
    const goalsDoneToday = todaysGoals(dailyGoals).filter((g) => g.isDone).length;
    const today = localDayKey(new Date());
    const todays = testAttempts.filter((a) => {
      const when = a.completedAt || a.startedAt;
      return when && localDayKey(new Date(when)) === today;
    });
    const testsToday = todays.length;
    const bestAccuracyToday = todays.reduce((m, a) => Math.max(m, a.accuracy || 0), 0);
    const streakDays = (() => {
      const done = new Set(
        dailyGoals.filter((g) => g.isDone && g.date).map((g) => String(g.date).slice(0, 10))
      );
      if (!done.size) return 0;
      // Local day keys everywhere: the goals are stored under `localDayKey`
      // (see DailyGoalsTracker), so a UTC key here counted a goal completed
      // after 5:30 AM IST as belonging to the previous day and broke the run.
      const k = (d: Date) => localDayKey(d);
      let run = 0;
      const c = new Date();
      if (!done.has(k(c))) c.setDate(c.getDate() - 1);
      while (done.has(k(c))) {
        run += 1;
        c.setDate(c.getDate() - 1);
      }
      return run;
    })();

    // userId: XP/coins are this account's, not the device's.
    return evaluateChallenges({ userId: currentUser?.id, goalsDoneToday, testsToday, bestAccuracyToday, streakDays });
  }, [dailyGoals, testAttempts, currentUser?.id]);

  const completedCount = data.challenges.filter((c) => c.isCompleted).length;

  // Fire an achievement notification the first time a challenge transitions to
  // completed in this session (tracked by id so it never repeats).
  const seen = useRef<Set<string>>(new Set());
  useEffect(() => {
    data.challenges.forEach((c) => {
      if (c.isCompleted && !seen.current.has(c.id)) {
        seen.current.add(c.id);
        notificationService.notifyAchievement(`${c.title} (+${c.xp} XP)`);
      }
    });
  }, [data.challenges]);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Trophy className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">Daily Challenges</h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="flex items-center gap-1 text-amber-300">
            <Trophy className="w-3.5 h-3.5" /> {data.totalXp} XP
          </span>
          <span className="flex items-center gap-1 text-yellow-400">
            <Coins className="w-3.5 h-3.5" /> {data.totalCoins}
          </span>
        </div>
      </div>
      <p className="text-[11px] text-slate-400 mb-4">
        {completedCount}/{data.challenges.length} complete today · rewards are earned automatically
      </p>

      <div className="space-y-2.5">
        {data.challenges.map((c, i) => {
          const pct = Math.min(100, Math.round((c.current / c.requirement) * 100));
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
              className={`p-3 rounded-xl border flex items-center gap-3 ${
                c.isCompleted
                  ? 'bg-emerald-950/30 border-emerald-500/30'
                  : 'bg-slate-800/50 border-slate-800'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0 ${
                  c.isCompleted ? 'bg-emerald-500/20' : 'bg-slate-900'
                }`}
              >
                {c.isCompleted ? <Check className="w-5 h-5 text-emerald-400" /> : c.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold truncate ${c.isCompleted ? 'text-emerald-200 line-through' : 'text-white'}`}>
                    {c.title}
                  </span>
                  <span className="text-[10px] text-amber-300 font-mono shrink-0">+{c.xp}XP</span>
                </div>
                <p className="text-[10px] text-slate-400 truncate">{c.description}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${c.isCompleted ? 'bg-emerald-500' : 'bg-amber-500'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                    />
                  </div>
                  <span className="text-[9px] text-slate-400 font-mono shrink-0">
                    {c.current}/{c.requirement}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

/** Fire a one-time achievement notification on the day a challenge completes. */
export function notifyChallengeAchieved(title: string): void {
  notificationService.notifyAchievement(title);
}
