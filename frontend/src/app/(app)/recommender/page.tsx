'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { GraduationCap, Loader2, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function RecommenderPage() {
  const [topic, setTopic] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const getRecommendations = async () => {
    setLoading(true);
    try {
      const res = await api.getRecommendations({ focus_topic: topic || undefined });
      setResult(res);
    } catch (err: any) {
      setResult({ recommendations: `⚠️ ${err.message}`, topics_studied: [] });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-xl font-bold text-white flex items-center gap-2"><GraduationCap size={20} className="text-violet-400" /> Study Recommender</h1>
      <div className="glass-card p-6 space-y-4">
        <input value={topic} onChange={(e) => setTopic(e.target.value)}
          placeholder="Focus topic (optional, e.g. Data Structures)" className="input-field" />
        <button onClick={getRecommendations} disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />} Get AI Recommendations
        </button>
      </div>
      {result && (
        <div className="space-y-4">
          {result.topics_studied?.length > 0 && (
            <div className="glass-card p-4">
              <p className="text-xs text-surface-200/50 mb-2">Topics you&apos;ve studied</p>
              <div className="flex flex-wrap gap-1.5">
                {result.topics_studied.map((t: string) => (
                  <span key={t} className="px-2.5 py-1 bg-violet-500/10 text-violet-400 text-xs rounded-lg border border-violet-500/20">{t}</span>
                ))}
              </div>
            </div>
          )}
          <div className="glass-card p-5 border-l-4 border-l-violet-500">
            <div className="prose-chat text-sm"><ReactMarkdown>{result.recommendations}</ReactMarkdown></div>
          </div>
        </div>
      )}
    </div>
  );
}
