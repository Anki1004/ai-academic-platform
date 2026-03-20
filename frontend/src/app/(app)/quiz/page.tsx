'use client';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Brain, Loader2, CheckCircle2, XCircle, Trophy, BarChart3, Clock } from 'lucide-react';

type Phase = 'setup' | 'taking' | 'results';

export default function QuizPage() {
  const [phase, setPhase] = useState<Phase>('setup');
  const [topic, setTopic] = useState('');
  const [numQ, setNumQ] = useState(5);
  const [diff, setDiff] = useState('medium');
  const [loading, setLoading] = useState(false);
  const [quiz, setQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [result, setResult] = useState<any>(null);
  const [startTime, setStartTime] = useState(0);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => { api.quizHistory().then(setHistory).catch(() => {}); }, []);

  const generate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    try {
      const res = await api.quizGenerate({ topic, num_questions: numQ, difficulty: diff });
      setQuiz(res);
      setAnswers(new Array(res.questions.length).fill(null));
      setPhase('taking');
      setStartTime(Date.now());
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    if (answers.some((a) => a === null)) { alert('Please answer all questions'); return; }
    setLoading(true);
    try {
      const time = Math.round((Date.now() - startTime) / 1000);
      const res = await api.quizSubmit({ quiz_id: quiz.quiz_id, answers: answers as number[], time_taken_s: time });
      setResult(res);
      setPhase('results');
      api.quizHistory().then(setHistory);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setPhase('setup');
    setQuiz(null);
    setAnswers([]);
    setResult(null);
    setTopic('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-xl font-bold text-white flex items-center gap-2"><Brain size={20} className="text-purple-400" /> Quiz Generator</h1>

      {/* Setup Phase */}
      {phase === 'setup' && (
        <div className="space-y-4">
          <div className="glass-card p-6 space-y-4">
            <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Quiz topic (e.g., DBMS, Python OOP, OSI Model)"
              className="input-field" onKeyDown={(e) => e.key === 'Enter' && generate()} />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-surface-200/50 mb-1.5 block">Questions</label>
                <input type="range" min={3} max={15} value={numQ} onChange={(e) => setNumQ(+e.target.value)}
                  className="w-full accent-purple-500" />
                <span className="text-sm text-surface-200/70">{numQ} questions</span>
              </div>
              <div>
                <label className="text-xs text-surface-200/50 mb-1.5 block">Difficulty</label>
                <div className="flex gap-2">
                  {['easy', 'medium', 'hard'].map((d) => (
                    <button key={d} onClick={() => setDiff(d)}
                      className={`flex-1 py-2 rounded-xl text-xs font-medium transition-all ${diff === d
                        ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                        : 'bg-surface-800 text-surface-200/50 border border-white/5 hover:border-white/10'}`}>
                      {d.charAt(0).toUpperCase() + d.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button onClick={generate} disabled={loading || !topic.trim()} className="btn-primary w-full flex items-center justify-center gap-2">
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Brain size={18} />} Generate Quiz
            </button>
          </div>

          {/* History */}
          {history.length > 0 && (
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-surface-200/70 mb-3 flex items-center gap-2"><BarChart3 size={14} /> Recent Quizzes</h3>
              <div className="space-y-2">
                {history.slice(0, 8).map((h, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-surface-900/50">
                    <div>
                      <p className="text-sm text-surface-200/80">{h.subject}</p>
                      <p className="text-[10px] text-surface-200/30">{h.difficulty} • {new Date(h.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className={`text-sm font-bold ${h.score_pct >= 75 ? 'text-emerald-400' : h.score_pct >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                      {h.score_pct}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Taking Phase */}
      {phase === 'taking' && quiz && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-surface-200/60">{quiz.topic} • {quiz.difficulty}</p>
            <div className="flex items-center gap-1.5 text-xs text-surface-200/40"><Clock size={12} /> Timer running</div>
          </div>
          {quiz.questions.map((q: any, qi: number) => (
            <div key={qi} className="glass-card p-5 space-y-3">
              <p className="text-sm font-medium text-white">Q{qi + 1}. {q.question}</p>
              <div className="grid grid-cols-1 gap-2">
                {q.options.map((opt: string, oi: number) => (
                  <button key={oi} onClick={() => {
                    const copy = [...answers];
                    copy[qi] = oi;
                    setAnswers(copy);
                  }}
                    className={`text-left px-4 py-3 rounded-xl text-sm transition-all border ${answers[qi] === oi
                      ? 'bg-purple-500/15 border-purple-500/30 text-purple-300'
                      : 'bg-surface-900/50 border-white/5 text-surface-200/70 hover:border-white/10'}`}>
                    <span className="font-medium mr-2">{String.fromCharCode(65 + oi)}.</span>{opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button onClick={submit} disabled={loading || answers.some((a) => a === null)}
            className="btn-primary w-full flex items-center justify-center gap-2">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />} Submit Quiz
          </button>
        </div>
      )}

      {/* Results Phase */}
      {phase === 'results' && result && (
        <div className="space-y-4">
          <div className={`glass-card p-6 text-center ${result.score_pct >= 75 ? 'bg-gradient-to-r from-emerald-500/10 to-teal-500/10' : result.score_pct >= 50 ? 'bg-gradient-to-r from-amber-500/10 to-orange-500/10' : 'bg-gradient-to-r from-red-500/10 to-rose-500/10'}`}>
            <Trophy size={40} className={`mx-auto mb-3 ${result.score_pct >= 75 ? 'text-emerald-400' : result.score_pct >= 50 ? 'text-amber-400' : 'text-red-400'}`} />
            <p className="text-3xl font-bold text-white">{result.score_pct}%</p>
            <p className="text-sm text-surface-200/60 mt-1">{result.score} / {result.total} correct</p>
          </div>

          {result.results.map((r: any, i: number) => (
            <div key={i} className={`glass-card p-4 border-l-4 ${r.is_correct ? 'border-l-emerald-500' : 'border-l-red-500'}`}>
              <div className="flex items-start gap-2">
                {r.is_correct ? <CheckCircle2 size={18} className="text-emerald-400 mt-0.5 flex-shrink-0" /> : <XCircle size={18} className="text-red-400 mt-0.5 flex-shrink-0" />}
                <div>
                  <p className="text-sm text-white">{r.question}</p>
                  {!r.is_correct && <p className="text-xs text-emerald-400 mt-1">✓ Correct: {r.correct_option}</p>}
                  <p className="text-xs text-surface-200/50 mt-1">{r.explanation}</p>
                </div>
              </div>
            </div>
          ))}
          <button onClick={reset} className="btn-primary w-full">Take Another Quiz</button>
        </div>
      )}
    </div>
  );
}
