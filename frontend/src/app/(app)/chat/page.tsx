'use client';
import { useState, useRef, useEffect } from 'react';
import { api } from '@/lib/api';
import { Send, Loader2, Bot, User, Sparkles, Trash2, Mic, MicOff } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  timestamp?: string;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    setLoading(true);

    try {
      const res = await api.chat({ message: text, tool: 'general', session_id: sessionId || undefined });
      if (!sessionId) setSessionId(res.session_id);
      setMessages((prev) => [...prev, {
        role: 'assistant', content: res.reply, model: res.model_used,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }]);
    } catch (err: any) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `⚠️ Error: ${err.message}` }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleVoice = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (listening) {
      setListening(false);
      return;
    }
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript;
      setInput((prev) => prev + ' ' + transcript);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/5">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles size={20} className="text-brand-400" /> AI Chat
          </h1>
          <p className="text-xs text-surface-200/40 mt-0.5">Ask anything about your studies</p>
        </div>
        <button onClick={() => { setMessages([]); setSessionId(''); }}
          className="btn-secondary text-xs flex items-center gap-1.5 px-3 py-2">
          <Trash2 size={14} /> Clear
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-brand-500/10 flex items-center justify-center mb-4">
              <Bot size={32} className="text-brand-400" />
            </div>
            <h2 className="text-lg font-semibold text-white mb-2">Start a conversation</h2>
            <p className="text-surface-200/40 text-sm max-w-md">
              Ask about any subject — programming, CS theory, math, exam prep, or anything else.
            </p>
            <div className="flex flex-wrap gap-2 mt-6 max-w-lg justify-center">
              {['Explain OOP in Java', 'Help me with SQL joins', 'Binary search algorithm', 'Study tips for exams'].map((s) => (
                <button key={s} onClick={() => setInput(s)}
                  className="px-3 py-2 bg-surface-800 text-surface-200/60 text-xs rounded-xl border border-white/5 hover:border-brand-500/30 hover:text-brand-400 transition">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''} animate-slide-up`}>
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot size={16} className="text-white" />
              </div>
            )}
            <div className={`max-w-[75%] ${msg.role === 'user'
              ? 'bg-brand-500/15 border-brand-500/20'
              : 'bg-surface-800/80 border-white/5'
              } border rounded-2xl px-4 py-3`}>
              {msg.role === 'assistant' ? (
                <div className="prose-chat text-sm text-surface-200">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              ) : (
                <p className="text-sm text-surface-200">{msg.content}</p>
              )}
              <div className="flex items-center gap-2 mt-2">
                <span className="text-[10px] text-surface-200/30">{msg.timestamp}</span>
                {msg.model && <span className="text-[10px] text-brand-400/50">{msg.model}</span>}
              </div>
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-xl bg-surface-700 flex items-center justify-center flex-shrink-0 mt-1">
                <User size={16} className="text-surface-200/60" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 animate-slide-up">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
              <Bot size={16} className="text-white" />
            </div>
            <div className="bg-surface-800/80 border border-white/5 rounded-2xl px-4 py-3">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="pt-3 border-t border-white/5">
        <div className="flex gap-2 items-end">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Type your message..."
              rows={1}
              className="input-field pr-12 resize-none min-h-[48px] max-h-32"
              style={{ height: 'auto', overflowY: input.split('\n').length > 3 ? 'auto' : 'hidden' }}
              onInput={(e) => {
                const t = e.target as HTMLTextAreaElement;
                t.style.height = 'auto';
                t.style.height = Math.min(t.scrollHeight, 128) + 'px';
              }}
            />
            <button onClick={toggleVoice} title="Voice input"
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg transition ${listening ? 'text-red-400 animate-pulse-soft' : 'text-surface-200/30 hover:text-surface-200/60'}`}>
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          </div>
          <button onClick={handleSend} disabled={!input.trim() || loading}
            className="btn-primary !px-4 !py-3 flex-shrink-0">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
