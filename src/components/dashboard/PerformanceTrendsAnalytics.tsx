import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  TrendingUp,
  Award,
  Target,
  BarChart2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Zap,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { fetchCollection, getCollectionError } from '../../services/dataService';
import { getScopedQueryFilter, filterScopedAttempts } from '../../lib/userScope';
import { TestAttempt } from '../../types';
import { isDevPanelEnabled } from '../../lib/devPanel';

type MetricMode = 'score' | 'accuracy' | 'percentile' | 'subject';

export const PerformanceTrendsAnalytics: React.FC = () => {
  const { testAttempts, currentUser, currentExam, viewAttemptResult, setCurrentView } = useApp();
  const themeCtx = useOptionalTheme();
  const isLight =
    themeCtx?.theme === 'light' ||
    (typeof document !== 'undefined' && document.documentElement.classList.contains('light'));
  const chartColors = {
    grid: isLight ? '#d2dce8' : '#1e293b',
    axis: isLight ? '#94a3b8' : '#334155',
    tick: isLight ? '#47566b' : '#64748b',
    polarTick: isLight ? '#334155' : '#94a3b8',
    dotStroke: isLight ? '#ffffff' : '#1e293b',
    tooltipBg: isLight ? '#ffffff' : '#0f172a',
    tooltipBorder: isLight ? '1px solid #b4c3d5' : '1px solid #334155',
  };
  const [metricMode, setMetricMode] = useState<MetricMode>('score');
  const [timeRange, setTimeRange] = useState<'all' | 'recent5' | 'recent10'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [remoteAttempts, setRemoteAttempts] = useState<TestAttempt[] | null>(null);

  const refreshController = useRef<AbortController | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  useEffect(() => {
    setRemoteAttempts(null);
    setRefreshError(null);
    setIsRefreshing(false);
    return () => { refreshController.current?.abort(); refreshController.current = null; };
  }, [currentUser.id]);

  // Manual refresh is bounded and cannot update a different account.
  const handleRefreshData = async () => {
    refreshController.current?.abort();
    const controller = new AbortController();
    refreshController.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 8000);
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const attemptFilter = getScopedQueryFilter('testAttempts', currentUser);
      const rawDb = await fetchCollection<TestAttempt>('testAttempts', attemptFilter, controller.signal);
      if (refreshController.current !== controller) return;
      if (getCollectionError('test_attempts')) throw new Error('Could not refresh results. Showing saved attempts; please retry.');
      if (rawDb && rawDb.length > 0) {
        const scoped = filterScopedAttempts(rawDb, currentUser);
        setRemoteAttempts(scoped);
      }
    } catch (err) {
      if (refreshController.current === controller) setRefreshError('Could not refresh results. Showing saved attempts; please retry.');
    } finally {
      window.clearTimeout(timer);
      if (refreshController.current === controller) setIsRefreshing(false);
    }
  };

  // Merge refreshed records with shared state, retaining attempts submitted after the refresh.
  const activeAttempts = useMemo(() => {
    const merged = new Map((remoteAttempts || []).map((row) => [row.id, row]));
    for (const row of testAttempts) merged.set(row.id, row);
    const source = [...merged.values()];
    // Sort chronologically ascending (oldest to newest) for trends visualization
    return [...source].sort(
      (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
    );
  }, [remoteAttempts, testAttempts]);

  // Apply time range filter
  const filteredAttempts = useMemo(() => {
    if (timeRange === 'recent5') return activeAttempts.slice(-5);
    if (timeRange === 'recent10') return activeAttempts.slice(-10);
    return activeAttempts;
  }, [activeAttempts, timeRange]);

  // Transform data for Recharts
  const chartData = useMemo(() => {
    return filteredAttempts.map((att, idx) => {
      const dateObj = new Date(att.completedAt);
      const formattedDate = isNaN(dateObj.getTime())
        ? `Test ${idx + 1}`
        : dateObj.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });

      /**
       * `null`, not 0, for a subject this paper did not contain.
       *
       * A NEET mock has no Mathematics section, so `?? 0` printed "Mathematics:
       * 0 pts" under the tooltip and drew a zero-height bar — a measured claim
       * that the student scored nothing in a subject that was never asked. Null
       * makes the tooltip say "—" and Recharts skip that bar.
       */
      const subjectScore = (name: 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology'): number | null => {
        const entry = att.subjectScores?.[name];
        const score = entry?.score;
        return typeof score === 'number' && Number.isFinite(score) ? score : null;
      };
      const physicsScore = subjectScore('Physics');
      const chemistryScore = subjectScore('Chemistry');
      const mathScore = subjectScore('Mathematics');
      const biologyScore = subjectScore('Biology');

      return {
        id: att.id,
        name: att.testTitle.length > 18 ? `${att.testTitle.slice(0, 16)}...` : att.testTitle,
        fullTitle: att.testTitle,
        date: formattedDate,
        fullDate: isNaN(dateObj.getTime()) ? 'Recent' : dateObj.toLocaleDateString(),
        score: att.score,
        maxScore: att.maxScore,
        scorePercentage: att.maxScore > 0 ? Math.round((att.score / att.maxScore) * 100) : 0,
        accuracy: att.accuracy,
        percentile: att.percentile ?? 0,
        correct: att.correctAnswers,
        incorrect: att.incorrectAnswers,
        timeSpentMin: Math.round((att.timeSpentSeconds || 0) / 60),
        physicsScore,
        chemistryScore,
        mathScore,
        biologyScore,
        rawAttempt: att,
      };
    });
  }, [filteredAttempts]);

  // High-level aggregates
  const aggregateStats = useMemo(() => {
    if (filteredAttempts.length === 0) {
      return {
        avgScore: 0,
        avgAccuracy: 0,
        bestScore: 0,
        bestPercentile: 0,
        growthRate: 0,
        totalTests: 0,
      };
    }
    const totalScore = filteredAttempts.reduce((acc, curr) => acc + curr.score, 0);
    const totalAccuracy = filteredAttempts.reduce((acc, curr) => acc + curr.accuracy, 0);
    const bestScore = Math.max(...filteredAttempts.map((t) => t.score));
    const bestPercentile = Math.max(...filteredAttempts.map((t) => t.percentile || 0));

    // Growth calculation (compare first vs last attempt in this window)
    let growthRate = 0;
    if (filteredAttempts.length >= 2) {
      const firstScore = filteredAttempts[0].score;
      const lastScore = filteredAttempts[filteredAttempts.length - 1].score;
      if (firstScore > 0) {
        growthRate = Math.round(((lastScore - firstScore) / firstScore) * 100);
      } else if (lastScore > 0) {
        growthRate = 100;
      }
    }

    return {
      avgScore: Math.round(totalScore / filteredAttempts.length),
      avgAccuracy: Math.round(totalAccuracy / filteredAttempts.length),
      bestScore,
      bestPercentile,
      growthRate,
      totalTests: filteredAttempts.length,
    };
  }, [filteredAttempts]);

  // Subject mastery: average accuracy per subject across all attempts (0–100),
  // derived from the REAL subjectScores on each attempt. Powers the radar chart.
  const subjectMastery = useMemo(() => {
    const subjects = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
    return subjects
      .map((subject) => {
        let correct = 0;
        let attempted = 0;
        for (const att of activeAttempts) {
          const s = att.subjectScores?.[subject as keyof typeof att.subjectScores] as
            | { correct?: number; attempted?: number }
            | undefined;
          if (s && (s.attempted || 0) > 0) {
            correct += s.correct || 0;
            attempted += s.attempted || 0;
          }
        }
        return {
          subject,
          accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
          hasData: attempted > 0,
        };
      })
      .filter((s) => s.hasData);
  }, [activeAttempts]);

  // Smart, data-driven insights (only from real numbers — no invented advice).
  const insights = useMemo(() => {
    const list: { tone: 'good' | 'warn' | 'info'; text: string }[] = [];
    if (filteredAttempts.length === 0) return list;

    const acc = aggregateStats.avgAccuracy;
    if (aggregateStats.growthRate >= 10) {
      list.push({ tone: 'good', text: `Strong upward trend — your score grew ${aggregateStats.growthRate}% across this window. Keep the same revision rhythm.` });
    } else if (aggregateStats.growthRate <= -10) {
      list.push({ tone: 'warn', text: `Score dipped ${Math.abs(aggregateStats.growthRate)}% recently. Review your last test's mistakes before the next mock.` });
    } else {
      list.push({ tone: 'info', text: 'Performance is holding steady. Push for a breakthrough with timed booster drills on your weakest subject.' });
    }

    if (subjectMastery.length > 0) {
      const weakest = [...subjectMastery].sort((a, b) => a.accuracy - b.accuracy)[0];
      const strongest = [...subjectMastery].sort((a, b) => b.accuracy - a.accuracy)[0];
      if (weakest && weakest.accuracy < 65) {
        list.push({ tone: 'warn', text: `${weakest.subject} is your weakest subject at ${weakest.accuracy}% accuracy. Prioritise it in this week's plan.` });
      }
      if (strongest && strongest.accuracy >= 75) {
        list.push({ tone: 'good', text: `${strongest.subject} is your strength at ${strongest.accuracy}% — maintain it with light, spaced revision.` });
      }
    }

    if (acc > 0 && acc < 50) {
      list.push({ tone: 'warn', text: `Average accuracy is ${acc}%. Focus on concept clarity over attempting more questions.` });
    }
    return list;
  }, [filteredAttempts.length, aggregateStats, subjectMastery]);

  // Custom high-contrast tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900/95 border border-slate-700/80 rounded-xl p-3.5 shadow-2xl backdrop-blur-md text-xs space-y-2 min-w-[200px]">
          <div className="border-b border-slate-800 pb-1.5">
            <p className="font-bold text-white text-sm leading-tight">{data.fullTitle}</p>
            <span className="text-xs text-slate-400 font-mono flex items-center gap-1 mt-0.5">
              <Calendar className="w-3 h-3 text-slate-500" />
              {data.fullDate}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-slate-300">
            <div>
              <span className="text-xs text-slate-400 block">Score</span>
              <span className="font-mono font-bold text-blue-400 text-sm">
                {data.score} <span className="text-xs text-slate-500">/ {data.maxScore}</span>
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block">Accuracy</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                {data.accuracy}%
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block">Percentile</span>
              <span className="font-mono font-bold text-purple-400 text-sm">
                {data.percentile ? `${data.percentile} %ile` : 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block">Time Spent</span>
              <span className="font-mono font-bold text-amber-300 text-sm">
                {data.timeSpentMin} min
              </span>
            </div>
          </div>

          {metricMode === 'subject' && (
            <div className="pt-1.5 border-t border-slate-800/80 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-cyan-400">Physics:</span>
                <span className="font-mono font-bold text-white">{data.physicsScore === null ? '—' : `${data.physicsScore} pts`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-400">Chemistry:</span>
                <span className="font-mono font-bold text-white">{data.chemistryScore === null ? '—' : `${data.chemistryScore} pts`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-purple-400">Mathematics:</span>
                <span className="font-mono font-bold text-white">{data.mathScore === null ? '—' : `${data.mathScore} pts`}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-lime-400">Biology:</span>
                <span className="font-mono font-bold text-white">{data.biologyScore === null ? '—' : `${data.biologyScore} pts`}</span>
              </div>
            </div>
          )}

          <div className="pt-1 text-xs text-slate-500 text-center italic">
            Click data point to inspect scorecard
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950 border border-slate-800 shadow-xl space-y-5">
      {/* Header section with title & controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-black text-white tracking-tight flex items-center gap-2">
              <span>Test Performance Trends</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/30 font-semibold font-mono">
                {currentExam} Analytics
              </span>
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Real-time visual trajectory of your test scores, percentile climb, and subject mastery over time.
          </p>
        </div>

        {/* Action buttons & data sync */}
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            onClick={handleRefreshData}
            loading={isRefreshing}
            title={isDevPanelEnabled() ? 'Pull latest attempt logs from Supabase' : 'Refresh with your latest test attempts'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-400' : ''}`} aria-hidden="true" />
            <span className="hidden xs:inline">{isRefreshing ? 'Syncing...' : 'Sync Data'}</span>
          </Button>
          {refreshError && <p role="alert" className="text-xs text-rose-300">{refreshError}</p>}

          {/* Time range selector */}
          <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 text-xs font-medium">
            <Chip
              selected={timeRange === 'recent5'}
              onClick={() => setTimeRange('recent5')}
            >
              Last 5
            </Chip>
            <Chip
              selected={timeRange === 'recent10'}
              onClick={() => setTimeRange('recent10')}
            >
              Last 10
            </Chip>
            <Chip
              selected={timeRange === 'all'}
              onClick={() => setTimeRange('all')}
            >
              All
            </Chip>
          </div>
        </div>
      </div>

      {/* Aggregate KPI ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Average Score</span>
          <div className="flex items-baseline gap-1 mt-1">
            {/* No attempts → no average. "0 pts" on a brand-new account reads
                as a failed paper rather than "nothing measured yet". */}
            <span className="text-lg font-black text-blue-400 font-mono">
              {aggregateStats.totalTests > 0 ? aggregateStats.avgScore : '—'}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              {aggregateStats.totalTests > 0 ? 'pts' : 'no attempts yet'}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Avg Accuracy</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-lg font-black text-emerald-400 font-mono">
              {aggregateStats.totalTests > 0 ? `${aggregateStats.avgAccuracy}%` : '—'}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              {aggregateStats.totalTests > 0 ? 'correct' : 'no attempts yet'}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Peak Percentile</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-lg font-black text-purple-400 font-mono">
              {aggregateStats.bestPercentile > 0 ? `${aggregateStats.bestPercentile}` : '--'}
            </span>
            <span className="text-xs text-slate-500 font-mono">%ile</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Growth Rate</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-lg font-black font-mono ${
                aggregateStats.growthRate >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {aggregateStats.growthRate >= 0 ? `+${aggregateStats.growthRate}%` : `${aggregateStats.growthRate}%`}
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-slate-800/40 border border-slate-800/80 flex flex-col justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Completed Tests</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-lg font-black text-white font-mono">{aggregateStats.totalTests}</span>
            <span className="text-xs text-slate-400">sessions recorded</span>
          </div>
        </div>
      </div>

      {/* Mode switcher tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-slate-800">
        <Chip selected={metricMode === 'score'} onClick={() => setMetricMode('score')}>
          <Award className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
          <span>Total Score Trajectory</span>
        </Chip>

        <Chip selected={metricMode === 'accuracy'} onClick={() => setMetricMode('accuracy')}>
          <Target className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          <span>Accuracy Trend (%)</span>
        </Chip>

        <Chip selected={metricMode === 'percentile'} onClick={() => setMetricMode('percentile')}>
          <Zap className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />
          <span>Percentile Climb</span>
        </Chip>

        <Chip selected={metricMode === 'subject'} onClick={() => setMetricMode('subject')}>
          <BarChart2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>Subject Breakdown</span>
        </Chip>
      </div>

      {/* Main Recharts Container */}
      <div className="w-full h-72 sm:h-80 pt-2">
        {chartData.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-800 rounded-xl bg-slate-900/40 space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-500">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">No Test Attempts Logged Yet</p>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                Take your first CBT mock test to activate real-time performance curves, accuracy analytics, and percentile growth tracking.
              </p>
            </div>
            <Button variant="primary" onClick={() => setCurrentView('test-series')}>
              Explore CBT Test Series
            </Button>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {metricMode === 'score' ? (
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(e: any) => {
                  if (e?.activePayload?.[0]?.payload?.rawAttempt) {
                    viewAttemptResult(e.activePayload[0].payload.rawAttempt);
                  }
                }}
              >
                <defs>
                  <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                />
                <YAxis
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#scoreGradient)"
                  dot={{ r: 4, fill: '#3b82f6', stroke: chartColors.dotStroke, strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#60a5fa', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : metricMode === 'accuracy' ? (
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(e: any) => {
                  if (e?.activePayload?.[0]?.payload?.rawAttempt) {
                    viewAttemptResult(e.activePayload[0].payload.rawAttempt);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#10b981', stroke: chartColors.dotStroke, strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#34d399', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </LineChart>
            ) : metricMode === 'percentile' ? (
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(e: any) => {
                  if (e?.activePayload?.[0]?.payload?.rawAttempt) {
                    viewAttemptResult(e.activePayload[0].payload.rawAttempt);
                  }
                }}
              >
                <defs>
                  <linearGradient id="percentileGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                />
                <YAxis
                  domain={[50, 100]}
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="percentile"
                  stroke="#a855f7"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#percentileGradient)"
                  dot={{ r: 4, fill: '#a855f7', stroke: chartColors.dotStroke, strokeWidth: 2 }}
                  activeDot={{ r: 7, fill: '#c084fc', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : (
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                onClick={(e: any) => {
                  if (e?.activePayload?.[0]?.payload?.rawAttempt) {
                    viewAttemptResult(e.activePayload[0].payload.rawAttempt);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                />
                <YAxis
                  stroke={chartColors.tick}
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: chartColors.axis }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  iconType="circle"
                />
                <Bar dataKey="physicsScore" name="Physics" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="chemistryScore" name="Chemistry" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mathScore" name="Mathematics" fill="#a855f7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="biologyScore" name="Biology" fill="#84cc16" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* Subject mastery radar + AI insights (only when there is real data) */}
      {chartData.length > 0 && subjectMastery.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          {/* Radar: per-subject accuracy */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div className="flex items-center gap-2 mb-1">
              <Award className="w-4 h-4 text-cyan-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                Subject Mastery
              </h3>
            </div>
            <p className="text-xs text-slate-400 mb-1">Average accuracy by subject across your tests.</p>
            <div className="w-full h-56">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={subjectMastery} outerRadius="72%">
                  <PolarGrid stroke={chartColors.axis} />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: chartColors.polarTick, fontSize: 12 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar
                    name="Accuracy %"
                    dataKey="accuracy"
                    stroke="#06b6d4"
                    fill="#06b6d4"
                    fillOpacity={0.35}
                    strokeWidth={2}
                  />
                  <Tooltip
                    contentStyle={{
                      background: chartColors.tooltipBg,
                      border: chartColors.tooltipBorder,
                      // 12px = the design system's tile radius (see --radius-xl
                      // in src/index.css). The chart tooltip used to hardcode a
                      // one-off 10px, which the radius audit counted.
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    formatter={(v: any) => [`${v}%`, 'Accuracy']}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Smart insights */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                Smart Insights
              </h3>
            </div>
            <div className="space-y-2.5">
              {insights.map((ins, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs leading-relaxed ${
                    ins.tone === 'good'
                      ? 'bg-emerald-950/30 border-emerald-500/25 text-emerald-200'
                      : ins.tone === 'warn'
                      ? 'bg-amber-950/30 border-amber-500/25 text-amber-200'
                      : 'bg-blue-950/30 border-blue-500/25 text-blue-200'
                  }`}
                >
                  {ins.tone === 'good' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : ins.tone === 'warn' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Zap className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{ins.text}</span>
                </div>
              ))}
              {insights.length === 0 && (
                <p className="text-xs text-slate-400">Take a couple more tests to unlock tailored insights.</p>
              )}

              {/* Quick consistency stats */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                <div className="text-center">
                  <div className="text-sm font-black text-cyan-300 font-mono">{chartData.length}</div>
                  <div className="text-xs text-slate-500 uppercase">tests</div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-black text-emerald-300 font-mono">
                    {chartData.reduce((s, d) => s + d.correct, 0)}
                  </div>
                  <div className="text-xs text-slate-500 uppercase">correct</div>
                </div>
                <div className="text-center">
                  <div className="text-sm font-black text-amber-300 font-mono">
                    {Math.round(chartData.reduce((s, d) => s + d.timeSpentMin, 0) / Math.max(1, chartData.length))}
                  </div>
                  <div className="text-xs text-slate-500 uppercase">avg min/test</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer hint & quick actions */}
      {chartData.length > 0 && (
        <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Tip: Click any data point on the chart to review the complete answer key and AI diagnostics.
            </span>
          </div>

          <Button variant="ghost" onClick={() => setCurrentView('history')}>
            <span>View Complete Test History</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
};
