'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Terminal, Bug, Play, Loader2, Code2, Wand2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const SNIPPETS: Record<string, string> = {
  'Hello World': "print('Hello, World!')\nprint(2 ** 10)",
  'Fibonacci': "def fib(n):\n    a, b = 0, 1\n    for _ in range(n):\n        print(a, end=' ')\n        a, b = b, a+b\nfib(12)",
  'Class Example': "class Student:\n    def __init__(self, name, grade):\n        self.name = name\n        self.grade = grade\n    def __repr__(self):\n        return f'Student({self.name}, grade={self.grade})'\n\ns = Student('Alice', 'A')\nprint(s)",
};

export default function CodePage() {
  const [tab, setTab] = useState<'run' | 'help'>('run');

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-4 pb-4 border-b border-white/5">
        <h1 className="text-xl font-bold text-white flex items-center gap-2"><Terminal size={20} className="text-cyan-400" /> Code</h1>
        <div className="flex bg-surface-800 rounded-xl p-1">
          <button onClick={() => setTab('run')} className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${tab === 'run' ? 'bg-cyan-500/20 text-cyan-400' : 'text-surface-200/50'}`}>
            <Terminal size={14} className="inline mr-1" /> Runner
          </button>
          <button onClick={() => setTab('help')} className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${tab === 'help' ? 'bg-purple-500/20 text-purple-400' : 'text-surface-200/50'}`}>
            <Bug size={14} className="inline mr-1" /> Helper
          </button>
        </div>
      </div>
      {tab === 'run' ? <RunnerTab /> : <HelperTab />}
    </div>
  );
}

function RunnerTab() {
  const [code, setCode] = useState("# Write your code here\nprint('Hello, World!')");
  const [lang, setLang] = useState('python');
  const [stdin, setStdin] = useState('');
  const [output, setOutput] = useState<{ stdout: string; stderr: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    setOutput(null);
    try {
      const res = await api.runCode({ code, language: lang, stdin, timeout: 10 });
      setOutput(res);
    } catch (err: any) {
      setOutput({ stdout: '', stderr: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="space-y-3">
        <div className="flex gap-2 items-center">
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="input-field !w-auto !py-2 text-xs">
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
            <option value="cpp">C++</option>
          </select>
          <select onChange={(e) => { if (SNIPPETS[e.target.value]) setCode(SNIPPETS[e.target.value]); }} className="input-field !w-auto !py-2 text-xs">
            <option value="">Load snippet...</option>
            {Object.keys(SNIPPETS).map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </div>
        <textarea value={code} onChange={(e) => setCode(e.target.value)}
          className="input-field font-mono text-sm !min-h-[300px] resize-y" spellCheck={false} />
        <div>
          <label className="text-xs text-surface-200/40 mb-1 block">Input (stdin)</label>
          <textarea value={stdin} onChange={(e) => setStdin(e.target.value)}
            className="input-field font-mono text-sm !min-h-[60px]" placeholder="Optional input..." />
        </div>
        <button onClick={run} disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />} Run Code
        </button>
      </div>
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-surface-200/70">Output</h3>
        <div className="glass-card p-4 min-h-[300px] font-mono text-sm">
          {output ? (
            <>
              {output.stdout && <pre className="text-emerald-400 whitespace-pre-wrap">{output.stdout}</pre>}
              {output.stderr && <pre className="text-red-400 whitespace-pre-wrap mt-2">{output.stderr}</pre>}
              {!output.stdout && !output.stderr && <p className="text-surface-200/40">Code ran with no output.</p>}
            </>
          ) : (
            <p className="text-surface-200/30">Run code to see output...</p>
          )}
        </div>
      </div>
    </div>
  );
}

function HelperTab() {
  const [code, setCode] = useState('');
  const [action, setAction] = useState('debug');
  const [lang, setLang] = useState('python');
  const [error, setError] = useState('');
  const [desc, setDesc] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const actions = [
    { value: 'debug', label: 'Debug & Fix', icon: Bug },
    { value: 'explain', label: 'Explain', icon: Code2 },
    { value: 'optimize', label: 'Optimize', icon: Wand2 },
    { value: 'write', label: 'Write Code', icon: Terminal },
  ];

  const handleHelp = async () => {
    setLoading(true);
    try {
      const res = await api.codeHelp({ code: action === 'write' ? '' : code, action, language: lang, error_message: error, description: desc || code });
      setResult(res.result);
    } catch (err: any) {
      setResult(`⚠️ ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {actions.map((a) => (
          <button key={a.value} onClick={() => setAction(a.value)}
            className={`px-3 py-2 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${action === a.value
              ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
              : 'bg-surface-800 text-surface-200/50 border border-white/5'}`}>
            <a.icon size={14} /> {a.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-3">
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="input-field !w-auto !py-2 text-xs">
            <option value="python">Python</option><option value="javascript">JavaScript</option>
            <option value="java">Java</option><option value="cpp">C++</option><option value="sql">SQL</option>
          </select>
          {action === 'write' ? (
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)}
              placeholder="Describe what the code should do..." className="input-field font-mono text-sm !min-h-[200px]" />
          ) : (
            <>
              <textarea value={code} onChange={(e) => setCode(e.target.value)}
                placeholder="Paste your code here..." className="input-field font-mono text-sm !min-h-[200px]" spellCheck={false} />
              {action === 'debug' && (
                <input value={error} onChange={(e) => setError(e.target.value)}
                  placeholder="Error message (optional)" className="input-field text-sm" />
              )}
            </>
          )}
          <button onClick={handleHelp} disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />} Analyze
          </button>
        </div>
        <div className="glass-card p-5 overflow-y-auto max-h-[500px]">
          {result ? (
            <div className="prose-chat text-sm"><ReactMarkdown>{result}</ReactMarkdown></div>
          ) : (
            <p className="text-surface-200/30 text-sm">Results will appear here...</p>
          )}
        </div>
      </div>
    </div>
  );
}
