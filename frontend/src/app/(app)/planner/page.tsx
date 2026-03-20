'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Calendar, Loader2, Sparkles, BookOpen } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function PlannerPage() {
  const [subjects, setSubjects] = useState('');
  const [examDate, setExamDate] = useState('');
  const [hours, setHours] = useState(4);
  const [aiTips, setAiTips] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    const subjectList = subjects.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!subjectList.length || !examDate) return;
    setLoading(true);
    try {
      const res = await api.generatePlan({ subjects: subjectList, exam_date: examDate, hours_per_day: hours, include_ai_tips: aiTips });
      setResult(res);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-xl font-bold text-white flex items-center gap-2"><Calendar size={20} className="text-indigo-400" /> Study Planner</h1>

      <div className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-surface-200/50 mb-1.5 block">Exam date</label>
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]} className="input-field text-sm" />
          </div>
          <div>
            <label className="text-xs text-surface-200/50 mb-1.5 block">Hours per day: {hours}</label>
            <input type="range" min={1} max={10} step={0.5} value={hours} onChange={(e) => setHours(+e.target.value)} className="w-full accent-indigo-500" />
          </div>
        </div>
        <div>
          <label className="text-xs text-surface-200/50 mb-1.5 block">Subjects (one per line)</label>
          <textarea value={subjects} onChange={(e) => setSubjects(e.target.value)}
            placeholder="Python Programming&#10;DBMS&#10;Operating Systems&#10;Computer Networks"
            className="input-field text-sm !min-h-[120px]" />
        </div>
        <label className="flex items-center gap-2 text-sm text-surface-200/70 cursor-pointer">
          <input type="checkbox" checked={aiTips} onChange={(e) => setAiTips(e.target.checked)} className="accent-indigo-500 rounded" />
          <Sparkles size={14} className="text-indigo-400" /> Add AI study tips
        </label>
        <button onClick={generate} disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Calendar size={18} />} Generate Plan
        </button>
      </div>

      {result && (
        <div className="space-y-3">
          <div className="glass-card p-4 bg-gradient-to-r from-indigo-500/10 to-purple-500/10">
            <p className="text-sm text-white font-medium">📅 {result.days_left}-day plan • {result.plan?.length || 0} days • ~{result.total_hours}h total</p>
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2">
            {(result.plan || []).map((entry: any, i: number) => (
              <div key={i} className={`glass-card p-3 border-l-4 ${entry.is_revision ? 'border-l-red-500' : 'border-l-emerald-500'}`}>
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-sm font-medium text-white">{entry.date_display}</span>
                    <span className="text-sm text-surface-200/60 ml-3">{entry.subject}</span>
                  </div>
                  <span className="text-xs text-surface-200/40">{entry.hours}h</span>
                </div>
              </div>
            ))}
          </div>

          {result.ai_tips && (
            <div className="glass-card p-5 border-l-4 border-l-indigo-500">
              <h3 className="text-sm font-semibold text-indigo-400 mb-3 flex items-center gap-1.5"><Sparkles size={14} /> AI Study Tips</h3>
              <div className="prose-chat text-sm"><ReactMarkdown>{result.ai_tips}</ReactMarkdown></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
