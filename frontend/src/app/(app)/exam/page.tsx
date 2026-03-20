'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { ClipboardList, Loader2, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export default function ExamPage() {
  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState('Mixed');
  const [duration, setDuration] = useState('2 Hours');
  const [marks, setMarks] = useState(100);
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    if (!subject.trim()) return;
    setLoading(true);
    try {
      const res = await api.generateExam({ subject, difficulty, duration, total_marks: marks });
      setResult(res.paper);
    } catch (err: any) { setResult(`⚠️ ${err.message}`); }
    finally { setLoading(false); }
  };

  const download = () => {
    const blob = new Blob([result], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `exam_${subject.slice(0, 20).replace(/\s/g, '_')}.txt`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-xl font-bold text-white flex items-center gap-2"><ClipboardList size={20} className="text-rose-400" /> Exam Paper Generator</h1>
      <div className="glass-card p-6 space-y-4">
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (e.g., DBMS, Python, Computer Networks)" className="input-field" />
        <div className="grid grid-cols-3 gap-3">
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="input-field text-sm">
            <option>Easy</option><option>Medium</option><option>Hard</option><option>Mixed</option>
          </select>
          <select value={duration} onChange={(e) => setDuration(e.target.value)} className="input-field text-sm">
            <option>1 Hour</option><option>2 Hours</option><option>3 Hours</option>
          </select>
          <select value={marks} onChange={(e) => setMarks(+e.target.value)} className="input-field text-sm">
            <option value={40}>40 Marks</option><option value={50}>50 Marks</option><option value={75}>75 Marks</option><option value={100}>100 Marks</option>
          </select>
        </div>
        <button onClick={generate} disabled={loading || !subject.trim()} className="btn-primary w-full flex items-center justify-center gap-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <ClipboardList size={18} />} Generate Exam Paper
        </button>
      </div>
      {result && (
        <div className="glass-card p-5 space-y-3">
          <div className="flex justify-between"><h3 className="text-sm font-semibold text-surface-200/70">Exam Paper</h3>
            <button onClick={download} className="btn-secondary text-xs flex items-center gap-1"><Download size={12} /> Download</button></div>
          <div className="prose-chat text-sm max-h-[600px] overflow-y-auto"><ReactMarkdown>{result}</ReactMarkdown></div>
        </div>
      )}
    </div>
  );
}
