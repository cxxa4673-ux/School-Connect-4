import React, { useState, useMemo } from 'react';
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
} from 'recharts';
import {
  TrendingUp,
  Award,
  Clock,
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
import { fetchCollection } from '../../services/dataService';
import { getScopedQueryFilter, filterScopedAttempts } from '../../lib/userScope';
import { TestAttempt } from '../../types';

type MetricMode = 'score' | 'accuracy' | 'percentile' | 'subject';

export const PerformanceTrendsAnalytics: React.FC = () => {
  const { testAttempts, currentUser, currentExam, viewAttemptResult, setCurrentView } = useApp();
  const [metricMode, setMetricMode] = useState<MetricMode>('score');
  const [timeRange, setTimeRange] = useState<'all' | 'recent5' | 'recent10'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [remoteAttempts, setRemoteAttempts] = useState<TestAttempt[] | null>(null);

  // Manual refresh that pulls fresh attempts straight from Supabase
  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      const attemptFilter = getScopedQueryFilter('testAttempts', currentUser);
      const rawDb = await fetchCollection<TestAttempt>('testAttempts', attemptFilter);
      if (rawDb && rawDb.length > 0) {
        const scoped = filterScopedAttempts(rawDb, currentUser);
        setRemoteAttempts(scoped);
      }
    } catch (err) {
      console.warn('[PerformanceTrendsAnalytics] Supabase fetch error:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Active attempts pool: prefer freshly refreshed Supabase records if retrieved, otherwise use context
  const activeAttempts = useMemo(() => {
    const source = remoteAttempts !== null ? remoteAttempts : testAttempts;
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

      const physicsScore = att.subjectScores?.Physics?.score ?? 0;
      const chemistryScore = att.subjectScores?.Chemistry?.score ?? 0;
      const mathScore = att.subjectScores?.Mathematics?.score ?? 0;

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

  // Custom high-contrast tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900/95 border border-slate-700/80 rounded-xl p-3.5 shadow-2xl backdrop-blur-md text-xs space-y-2 min-w-[200px]">
          <div className="border-b border-slate-800 pb-1.5">
            <p className="font-bold text-white text-sm leading-tight">{data.fullTitle}</p>
            <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1 mt-0.5">
              <Calendar className="w-3 h-3 text-slate-500" />
              {data.fullDate}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-slate-300">
            <div>
              <span className="text-[10px] text-slate-400 block">Score</span>
              <span className="font-mono font-bold text-blue-400 text-sm">
                {data.score} <span className="text-[10px] text-slate-500">/ {data.maxScore}</span>
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Accuracy</span>
              <span className="font-mono font-bold text-emerald-400 text-sm">
                {data.accuracy}%
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Percentile</span>
              <span className="font-mono font-bold text-purple-400 text-sm">
                {data.percentile ? `${data.percentile} %ile` : 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Time Spent</span>
              <span className="font-mono font-bold text-amber-300 text-sm">
                {data.timeSpentMin} min
              </span>
            </div>
          </div>

          {metricMode === 'subject' && (
            <div className="pt-1.5 border-t border-slate-800/80 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-cyan-400">Physics:</span>
                <span className="font-mono font-bold text-white">{data.physicsScore} pts</span>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-400">Chemistry:</span>
                <span className="font-mono font-bold text-white">{data.chemistryScore} pts</span>
              </div>
              <div className="flex justify-between">
                <span className="text-purple-400">Mathematics:</span>
                <span className="font-mono font-bold text-white">{data.mathScore} pts</span>
              </div>
            </div>
          )}

          <div className="pt-1 text-[10px] text-slate-500 text-center italic">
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
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/30 font-semibold font-mono">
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
          <button
            onClick={handleRefreshData}
            disabled={isRefreshing}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition disabled:opacity-50"
            title="Pull latest attempt logs from Supabase"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-400' : ''}`} />
            <span className="hidden xs:inline">{isRefreshing ? 'Syncing...' : 'Sync Data'}</span>
          </button>

          {/* Time range selector */}
          <div className="flex items-center bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 text-xs font-medium">
            <button
              onClick={() => setTimeRange('recent5')}
              className={`px-2.5 py-1 rounded-md transition ${
                timeRange === 'recent5'
                  ? 'bg-blue-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Last 5
            </button>
            <button
              onClick={() => setTimeRange('recent10')}
              className={`px-2.5 py-1 rounded-md transition ${
                timeRange === 'recent10'
                  ? 'bg-blue-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Last 10
            </button>
            <button
              onClick={() => setTimeRange('all')}
              className={`px-2.5 py-1 rounded-md transition ${
                timeRange === 'all'
                  ? 'bg-blue-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All
            </button>
          </div>
        </div>
      </div>

      {/* Aggregate KPI ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Average Score</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-lg font-black text-blue-400 font-mono">{aggregateStats.avgScore}</span>
            <span className="text-[10px] text-slate-500 font-mono">pts</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Avg Accuracy</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-lg font-black text-emerald-400 font-mono">{aggregateStats.avgAccuracy}%</span>
            <span className="text-[10px] text-slate-500 font-mono">correct</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Peak Percentile</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-lg font-black text-purple-400 font-mono">
              {aggregateStats.bestPercentile > 0 ? `${aggregateStats.bestPercentile}` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 font-mono">%ile</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-800/40 border border-slate-800/80">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Growth Rate</span>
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
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Completed Tests</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-lg font-black text-white font-mono">{aggregateStats.totalTests}</span>
            <span className="text-[10px] text-slate-400">sessions recorded</span>
          </div>
        </div>
      </div>

      {/* Mode switcher tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-slate-800">
        <button
          onClick={() => setMetricMode('score')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
            metricMode === 'score'
              ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Award className="w-3.5 h-3.5 text-blue-400" />
          <span>Total Score Trajectory</span>
        </button>

        <button
          onClick={() => setMetricMode('accuracy')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
            metricMode === 'accuracy'
              ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Target className="w-3.5 h-3.5 text-emerald-400" />
          <span>Accuracy Trend (%)</span>
        </button>

        <button
          onClick={() => setMetricMode('percentile')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
            metricMode === 'percentile'
              ? 'bg-purple-600/20 text-purple-300 border border-purple-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-purple-400" />
          <span>Percentile Climb</span>
        </button>

        <button
          onClick={() => setMetricMode('subject')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
            metricMode === 'subject'
              ? 'bg-amber-600/20 text-amber-300 border border-amber-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5 text-amber-400" />
          <span>Subject Breakdown</span>
        </button>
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
            <button
              onClick={() => setCurrentView('test-series')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition"
            >
              Explore CBT Test Series
            </button>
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
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#scoreGradient)"
                  dot={{ r: 4, fill: '#3b82f6', stroke: '#1e293b', strokeWidth: 2 }}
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
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="accuracy"
                  stroke="#10b981"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#10b981', stroke: '#1e293b', strokeWidth: 2 }}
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
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  domain={[50, 100]}
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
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
                  dot={{ r: 4, fill: '#a855f7', stroke: '#1e293b', strokeWidth: 2 }}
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
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#334155' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                  iconType="circle"
                />
                <Bar dataKey="physicsScore" name="Physics" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="chemistryScore" name="Chemistry" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mathScore" name="Mathematics" fill="#a855f7" radius={[4, 4, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* Footer hint & quick actions */}
      {chartData.length > 0 && (
        <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Tip: Click any data point on the chart to review the complete answer key and AI diagnostics.
            </span>
          </div>

          <button
            onClick={() => setCurrentView('history')}
            className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 transition"
          >
            <span>View Complete Test History</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
