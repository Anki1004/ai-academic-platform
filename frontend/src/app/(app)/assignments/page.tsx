'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { PenTool, CheckSquare, Loader2, Download, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function AssignmentsPage() {
  const [tab, setTab] = useState<'generate' | 'check'>('generate');
  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-fade-in">
      <div className="flex items-center gap-4 pb-4 border-b border-white/5">
        <h1 className="text-xl font-bold text-white flex items-center gap-2"><PenTool size={20} className="text-amber-400" /> Assignments</h1>
        <div className="flex bg-surface-800 rounded-xl p-1">
          <button onClick={() => setTab('generate')} className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${tab === 'generate' ? 'bg-amber-500/20 text-amber-400' : 'text-surface-200/50'}`}>
            <PenTool size={14} className="inline mr-1" /> Generate
          </button>
          <button onClick={() => setTab('check')} className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${tab === 'check' ? 'bg-blue-500/20 text-blue-400' : 'text-surface-200/50'}`}>
            <CheckSquare size={14} className="inline mr-1" /> Check
          </button>
        </div>
      </div>
      {tab === 'generate' ? <GenerateTab /> : <CheckTab />}
    </div>
  );
}

function GenerateTab() {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('Academic Essay');
  const [wordCount, setWordCount] = useState(1000);
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const res = await api.generateAssignment({ topic, style, word_count: wordCount });
      setResult(res.content);
    } catch (err: any) { setResult(`⚠️ ${err.message}`); }
    finally { setLoading(false); }
  };

  const download = () => {
    const blob = new Blob([result], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `assignment_${topic.slice(0, 25).replace(/\s/g, '_')}.txt`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="glass-card p-5 space-y-4">
        <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Assignment topic" className="input-field" />
        <div className="grid grid-cols-2 gap-4">
          <select value={style} onChange={(e) => setStyle(e.target.value)} className="input-field text-sm">
            <option>Academic Essay</option><option>Technical Report</option><option>Case Study</option><option>Lab Report</option>
          </select>
          <div>
            <input type="range" min={300} max={5000} step={100} value={wordCount} onChange={(e) => setWordCount(+e.target.value)} className="w-full accent-amber-500" />
            <span className="text-xs text-surface-200/50">~{wordCount} words</span>
          </div>
        </div>
        <button onClick={generate} disabled={loading || !topic.trim()} className="btn-primary w-full flex items-center justify-center gap-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />} Generate
        </button>
      </div>
      {result && (
        <div className="glass-card p-5 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-surface-200/70">Result</h3>
            <button onClick={download} className="btn-secondary text-xs flex items-center gap-1"><Download size={12} /> Download</button>
          </div>
          <div className="prose-chat text-sm max-h-[500px] overflow-y-auto"><ReactMarkdown>{result}</ReactMarkdown></div>
        </div>
      )}
    </div>
  );
}

function CheckTab() {
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const check = async () => {
    if (text.trim().length < 50) return;
    setLoading(true);
    try {
      const res = await api.checkAssignment({ text });
      setFeedback(res);
    } catch (err: any) { setFeedback({ feedback: `⚠️ ${err.message}`, stats: null }); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-4">
      <div className="glass-card p-5 space-y-4">
        <textarea value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Paste your assignment text here (min 50 characters)..."
          className="input-field !min-h-[200px] text-sm" />
        <button onClick={check} disabled={loading || text.trim().length < 50} className="btn-primary w-full flex items-center justify-center gap-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <CheckSquare size={18} />} Check Assignment
        </button>
      </div>
      {feedback && (
        <div className="space-y-3">
          {feedback.stats && (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Words', value: feedback.stats.word_count },
                { label: 'Sentences', value: feedback.stats.sentence_count },
                { label: 'Avg Length', value: `${feedback.stats.avg_sentence_length} words` },
              ].map((s) => (
                <div key={s.label} className="glass-card p-3 text-center">
                  <p className="text-xl font-bold text-white">{s.value}</p>
                  <p className="text-xs text-surface-200/40">{s.label}</p>
                </div>
              ))}
            </div>
          )}
          <div className="glass-card p-5">
            <div className="prose-chat text-sm"><ReactMarkdown>{feedback.feedback}</ReactMarkdown></div>
          </div>
        </div>
      )}
    </div>
  );
}
