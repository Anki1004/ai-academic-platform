'use client';
import { useState, useRef, useEffect } from 'react';
import { api } from '@/lib/api';
import { FileText, Upload, Send, Loader2, Bot, User, Trash2, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Message { role: 'user' | 'assistant'; content: string; }

export default function PDFPage() {
  const [pdfId, setPdfId] = useState('');
  const [pdfName, setPdfName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pdfs, setPdfs] = useState<any[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { api.pdfList().then(setPdfs).catch(() => {}); }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadPDF(file);
      setPdfId(res.pdf_id);
      setPdfName(res.filename);
      setMessages([{ role: 'assistant', content: `✅ **${res.filename}** loaded (${res.page_count} pages). Ask me anything about it!` }]);
      api.pdfList().then(setPdfs);
    } catch (err: any) {
      setMessages([{ role: 'assistant', content: `❌ ${err.message}` }]);
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading || !pdfId) return;
    setInput('');
    setMessages((p) => [...p, { role: 'user', content: text }]);
    setLoading(true);
    try {
      const res = await api.pdfAsk({ question: text, pdf_id: pdfId });
      setMessages((p) => [...p, { role: 'assistant', content: res.reply }]);
    } catch (err: any) {
      setMessages((p) => [...p, { role: 'assistant', content: `⚠️ ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const selectPdf = (pdf: any) => {
    setPdfId(pdf.id);
    setPdfName(pdf.filename);
    setMessages([{ role: 'assistant', content: `📄 **${pdf.filename}** selected (${pdf.page_count} pages). Ask your questions!` }]);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] animate-fade-in">
      <div className="flex items-center justify-between pb-4 border-b border-white/5">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2"><FileText size={20} className="text-emerald-400" /> PDF Study Chat</h1>
          {pdfName && <p className="text-xs text-emerald-400 mt-0.5">📎 {pdfName}</p>}
        </div>
        <div className="flex gap-2">
          <button onClick={() => fileRef.current?.click()} disabled={uploading}
            className="btn-secondary text-xs flex items-center gap-1.5 px-3 py-2">
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Upload PDF
          </button>
          {pdfId && (
            <button onClick={() => { setPdfId(''); setPdfName(''); setMessages([]); }}
              className="btn-secondary text-xs flex items-center gap-1.5 px-3 py-2 text-red-400"><X size={14} /> Clear</button>
          )}
        </div>
        <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={handleUpload} />
      </div>

      {/* Previous PDFs */}
      {!pdfId && pdfs.length > 0 && (
        <div className="py-4 border-b border-white/5">
          <p className="text-xs text-surface-200/40 mb-2">Your PDFs</p>
          <div className="flex gap-2 flex-wrap">
            {pdfs.map((p) => (
              <button key={p.id} onClick={() => selectPdf(p)}
                className="px-3 py-2 bg-surface-800 text-surface-200/70 text-xs rounded-xl border border-white/5 hover:border-emerald-500/30 transition flex items-center gap-1.5">
                <FileText size={12} /> {p.filename} ({p.page_count}p)
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4">
        {!pdfId && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
              <FileText size={32} className="text-emerald-400" />
            </div>
            <h2 className="text-lg font-semibold text-white mb-2">Upload a PDF to get started</h2>
            <p className="text-surface-200/40 text-sm">Uses RAG with semantic search for accurate answers with page references</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''} animate-slide-up`}>
            {msg.role === 'assistant' && (
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot size={16} className="text-white" />
              </div>
            )}
            <div className={`max-w-[75%] ${msg.role === 'user' ? 'bg-brand-500/15 border-brand-500/20' : 'bg-surface-800/80 border-white/5'} border rounded-2xl px-4 py-3`}>
              <div className="prose-chat text-sm text-surface-200"><ReactMarkdown>{msg.content}</ReactMarkdown></div>
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-xl bg-surface-700 flex items-center justify-center flex-shrink-0 mt-1"><User size={16} className="text-surface-200/60" /></div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex gap-3 animate-slide-up">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center flex-shrink-0"><Bot size={16} className="text-white" /></div>
            <div className="bg-surface-800/80 border border-white/5 rounded-2xl px-4 py-3">
              <div className="flex gap-1.5"><div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" /><div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{animationDelay:'150ms'}}/><div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{animationDelay:'300ms'}}/></div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {pdfId && (
        <div className="pt-3 border-t border-white/5 flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask about the PDF..." className="input-field flex-1" />
          <button onClick={handleSend} disabled={!input.trim() || loading} className="btn-primary !px-4">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </div>
      )}
    </div>
  );
}
