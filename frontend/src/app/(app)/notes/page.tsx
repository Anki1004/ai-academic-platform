'use client';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { NotebookPen, Loader2, Sparkles, History } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function NotesPage() {
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [length, setLength] = useState('medium');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => { api.notesHistory().then(setHistory).catch(() => {}); }, []);

  const summarize = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setSummary('');
    try {
      const res = await api.summarizeNotes({ text, length, title });
      setSummary(res.summary);
    } catch (err: any) {
      setSummary(`⚠️ ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-xl font-bold text-white flex items-center gap-2"><NotebookPen size={20} className="text-emerald-400" /> Notes Summarizer</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" className="input-field text-sm" />
          <textarea value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Paste your lecture notes, textbook passages, or any text here..."
            className="input-field !min-h-[300px] text-sm resize-y" />
          <div>
            <label className="text-xs text-surface-200/40 mb-2 block">Summary length</label>
            <div className="flex gap-2">
              {['short', 'medium', 'detailed'].map((l) => (
                <button key={l} onClick={() => setLength(l)}
                  className={`flex-1 py-2 rounded-xl text-xs font-medium transition-all border ${length === l
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-surface-800 text-surface-200/50 border-white/5'}`}>
                  {l.charAt(0).toUpperCase() + l.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <button onClick={summarize} disabled={loading || !text.trim()} className="btn-primary w-full flex items-center justify-center gap-2">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />} Summarize
          </button>
        </div>
        <div className="glass-card p-5 overflow-y-auto max-h-[500px]">
          <h3 className="text-sm font-semibold text-surface-200/50 mb-3">Summary</h3>
          {summary ? (
            <div className="prose-chat text-sm"><ReactMarkdown>{summary}</ReactMarkdown></div>
          ) : (
            <p className="text-surface-200/30 text-sm">Paste notes and click Summarize...</p>
          )}
        </div>
      </div>
    </div>
  );
}
