const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  if (res.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    if (typeof window !== 'undefined') window.location.href = '/auth';
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const message = typeof err.detail === 'string'
      ? err.detail
      : typeof err.detail === 'object'
        ? JSON.stringify(err.detail)
        : err.message || res.statusText || 'Request failed';
    throw new Error(message);
  }
  return res.json();
}

function upload(path: string, formData: FormData) {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(`${API}${path}`, { method: 'POST', headers, body: formData }).then(async (res) => {
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const message = typeof err.detail === 'string' ? err.detail : err.message || 'Upload failed';
      throw new Error(message);
    }
    return res.json();
  });
}

// ── Auth ──
export const api = {
  signup: (data: { email: string; password: string; full_name: string }) =>
    request<{ access_token: string; user: any }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: { email: string; password: string }) =>
    request<{ access_token: string; user: any }>('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  getMe: () => request<any>('/api/auth/me'),

  updateProfile: (data: any) =>
    request<any>('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(data) }),

  // ── Chat ──
  chat: (data: { message: string; tool?: string; session_id?: string; context?: any }) =>
    request<{ reply: string; model_used: string; session_id: string; tokens_used: number }>(
      '/api/chat/', { method: 'POST', body: JSON.stringify(data) }
    ),

  chatHistory: (tool = 'all', limit = 50) =>
    request<any[]>(`/api/chat/history?tool=${tool}&limit=${limit}`),

  chatSessions: () => request<any[]>('/api/chat/sessions'),

  // ── PDF ──
  uploadPDF: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return upload('/api/chat/pdf/upload', fd);
  },

  pdfAsk: (data: { question: string; pdf_id: string }) =>
    request<{ reply: string; model_used: string; session_id: string }>('/api/chat/pdf/ask', { method: 'POST', body: JSON.stringify(data) }),

  pdfList: () => request<any[]>('/api/chat/pdf/list'),

  pdfDelete: (id: string) => request<any>(`/api/chat/pdf/${id}`, { method: 'DELETE' }),

  // ── Quiz ──
  quizGenerate: (data: { topic: string; num_questions?: number; difficulty?: string }) =>
    request<{ quiz_id: string; topic: string; difficulty: string; questions: any[] }>(
      '/api/quiz/generate', { method: 'POST', body: JSON.stringify(data) }
    ),

  quizSubmit: (data: { quiz_id: string; answers: number[]; time_taken_s: number }) =>
    request<{ score: number; total: number; score_pct: number; results: any[] }>(
      '/api/quiz/submit', { method: 'POST', body: JSON.stringify(data) }
    ),

  quizHistory: () => request<any[]>('/api/quiz/history'),
  quizPerformance: () => request<any[]>('/api/quiz/performance'),

  // ── Tools ──
  generateAssignment: (data: { topic: string; style?: string; word_count?: number }) =>
    request<any>('/api/assignments/generate', { method: 'POST', body: JSON.stringify(data) }),

  checkAssignment: (data: { text: string }) =>
    request<any>('/api/assignments/check', { method: 'POST', body: JSON.stringify(data) }),

  assignmentsHistory: (limit = 20) =>
    request<any[]>(`/api/assignments/history?limit=${limit}`),

  summarizeNotes: (data: { text: string; length?: string; title?: string }) =>
    request<any>('/api/notes/summarize', { method: 'POST', body: JSON.stringify(data) }),

  notesHistory: (limit = 20) =>
    request<any[]>(`/api/notes/history?limit=${limit}`),

  generatePlan: (data: { subjects: string[]; exam_date: string; hours_per_day?: number; include_ai_tips?: boolean }) =>
    request<any>('/api/planner/generate', { method: 'POST', body: JSON.stringify(data) }),

  generateExam: (data: { subject: string; difficulty?: string; duration?: string; total_marks?: number }) =>
    request<any>('/api/exam/generate', { method: 'POST', body: JSON.stringify(data) }),

  runCode: (data: { code: string; language?: string; stdin?: string; timeout?: number }) =>
    request<{ stdout: string; stderr: string; exit_code: number }>('/api/code/run', { method: 'POST', body: JSON.stringify(data) }),

  codeHelp: (data: { code: string; action?: string; language?: string; error_message?: string; description?: string }) =>
    request<any>('/api/code/help', { method: 'POST', body: JSON.stringify(data) }),

  getRecommendations: (data: { focus_topic?: string }) =>
    request<any>('/api/recommender', { method: 'POST', body: JSON.stringify(data) }),

  getDashboard: () => request<any>('/api/dashboard'),
};
