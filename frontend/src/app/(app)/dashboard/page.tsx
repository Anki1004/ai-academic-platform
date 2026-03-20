'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import {
  MessageSquare, Brain, Clock, Flame, TrendingUp, TrendingDown,
  BarChart3, BookOpen, Zap, Target
} from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboard().then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;

  const kpis = [
    { label: 'Messages', value: stats?.total_messages || 0, icon: MessageSquare, color: 'from-blue-500 to-cyan-500' },
    { label: 'Quizzes Taken', value: stats?.total_quizzes || 0, icon: Brain, color: 'from-purple-500 to-pink-500' },
    { label: 'Avg Quiz Score', value: `${stats?.avg_quiz_score?.toFixed(1) || 0}%`, icon: Target, color: 'from-emerald-500 to-teal-500' },
    { label: 'Study Time', value: `${Math.round((stats?.total_study_mins || 0) / 60)}h`, icon: Clock, color: 'from-amber-500 to-orange-500' },
    { label: 'Day Streak', value: stats?.streak_count || 0, icon: Flame, color: 'from-red-500 to-rose-500' },
    { label: 'Subjects', value: stats?.subjects_covered || 0, icon: BookOpen, color: 'from-indigo-500 to-violet-500' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome */}
      <div className="glass-card p-6 bg-gradient-to-r from-brand-500/10 to-purple-500/10">
        <h1 className="text-2xl font-bold text-white">Welcome back, {user?.full_name?.split(' ')[0] || 'Student'} 👋</h1>
        <p className="text-surface-200/60 mt-1">Here&apos;s your learning progress overview</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="glass-card p-4 group hover:border-white/10 transition-all">
            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${kpi.color} flex items-center justify-center mb-3 shadow-lg`}>
              <kpi.icon size={18} className="text-white" />
            </div>
            <p className="text-2xl font-bold text-white">{kpi.value}</p>
            <p className="text-xs text-surface-200/50 mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Activity Heatmap */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-surface-200/70 mb-4 flex items-center gap-2">
            <BarChart3 size={16} /> 14-Day Activity
          </h3>
          <div className="flex gap-1.5 items-end h-32">
            {(stats?.daily_activity || []).map((d: any, i: number) => {
              const max = Math.max(...(stats?.daily_activity || []).map((x: any) => x.count), 1);
              const height = Math.max(8, (d.count / max) * 100);
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full bg-gradient-to-t from-brand-500 to-brand-400 rounded-t-md transition-all hover:from-brand-400 hover:to-cyan-400"
                    style={{ height: `${height}%` }}
                    title={`${d.date}: ${d.count} actions`}
                  />
                  <span className="text-[9px] text-surface-200/30">{d.date?.slice(8)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Subject Performance */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-surface-200/70 mb-4 flex items-center gap-2">
            <Zap size={16} /> Subject Analysis
          </h3>
          <div className="space-y-3">
            {stats?.strong_subjects?.length > 0 && (
              <div>
                <p className="text-xs text-emerald-400 font-medium flex items-center gap-1 mb-1.5"><TrendingUp size={12} /> Strong</p>
                <div className="flex flex-wrap gap-1.5">
                  {stats.strong_subjects.map((s: string) => (
                    <span key={s} className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 rounded-lg text-xs border border-emerald-500/20">{s}</span>
                  ))}
                </div>
              </div>
            )}
            {stats?.weak_subjects?.length > 0 && (
              <div>
                <p className="text-xs text-amber-400 font-medium flex items-center gap-1 mb-1.5"><TrendingDown size={12} /> Needs Work</p>
                <div className="flex flex-wrap gap-1.5">
                  {stats.weak_subjects.map((s: string) => (
                    <span key={s} className="px-2.5 py-1 bg-amber-500/10 text-amber-400 rounded-lg text-xs border border-amber-500/20">{s}</span>
                  ))}
                </div>
              </div>
            )}
            {!stats?.strong_subjects?.length && !stats?.weak_subjects?.length && (
              <p className="text-surface-200/40 text-sm">Take some quizzes to see your subject analysis!</p>
            )}
          </div>
        </div>

        {/* Feature Usage */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-surface-200/70 mb-4">Feature Usage</h3>
          <div className="space-y-2">
            {Object.entries(stats?.feature_usage || {})
              .sort(([, a]: any, [, b]: any) => b - a)
              .slice(0, 8)
              .map(([feat, count]: [string, any]) => {
                const max = Math.max(...Object.values(stats?.feature_usage || {}).map(Number), 1);
                return (
                  <div key={feat} className="flex items-center gap-3">
                    <span className="text-xs text-surface-200/60 w-28 truncate">{feat}</span>
                    <div className="flex-1 bg-surface-900/50 rounded-full h-2 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-brand-500 to-cyan-500 rounded-full transition-all"
                        style={{ width: `${(count / max) * 100}%` }} />
                    </div>
                    <span className="text-xs text-surface-200/40 w-8 text-right">{count}</span>
                  </div>
                );
              })}
            {Object.keys(stats?.feature_usage || {}).length === 0 && (
              <p className="text-surface-200/40 text-sm">Start using tools to see usage stats!</p>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-surface-200/70 mb-4">Recent Activity</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(stats?.recent_activity || []).map((a: any, i: number) => (
              <div key={i} className="flex gap-3 items-start p-2 rounded-lg hover:bg-white/5 transition">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 text-xs
                  ${a.role === 'user' ? 'bg-brand-500/20 text-brand-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                  {a.role === 'user' ? '→' : '←'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-surface-200/80 truncate">{a.content}</p>
                  <p className="text-[10px] text-surface-200/30 mt-0.5">{a.tool}</p>
                </div>
              </div>
            ))}
            {(stats?.recent_activity || []).length === 0 && (
              <p className="text-surface-200/40 text-sm">No activity yet — start chatting!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-24 bg-surface-800/50 rounded-2xl" />
      <div className="grid grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-28 bg-surface-800/50 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-64 bg-surface-800/50 rounded-2xl" />)}
      </div>
    </div>
  );
}
