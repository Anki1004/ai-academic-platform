'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { Settings, Save, Loader2 } from 'lucide-react';

export default function SettingsPage() {
  const { user, updateUser } = useAuthStore();
  const [name, setName] = useState(user?.full_name || '');
  const [theme, setTheme] = useState(user?.preferences?.theme || 'dark');
  const [difficulty, setDifficulty] = useState(user?.preferences?.difficulty || 'medium');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api.updateProfile({ full_name: name, preferences: { theme, difficulty } });
      updateUser({ full_name: name, preferences: { theme, difficulty } });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-xl font-bold text-white flex items-center gap-2"><Settings size={20} className="text-surface-200/60" /> Settings</h1>
      <div className="glass-card p-6 space-y-5">
        <div>
          <label className="text-xs text-surface-200/50 mb-1.5 block">Full name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="text-xs text-surface-200/50 mb-1.5 block">Email</label>
          <input value={user?.email || ''} disabled className="input-field opacity-50" />
        </div>
        <div>
          <label className="text-xs text-surface-200/50 mb-2 block">Default difficulty</label>
          <div className="flex gap-2">
            {['easy', 'medium', 'hard'].map((d) => (
              <button key={d} onClick={() => setDifficulty(d)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all border ${difficulty === d
                  ? 'bg-brand-500/15 text-brand-400 border-brand-500/30'
                  : 'bg-surface-800 text-surface-200/50 border-white/5'}`}>
                {d.charAt(0).toUpperCase() + d.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <button onClick={save} disabled={saving} className="btn-primary w-full flex items-center justify-center gap-2">
          {saving ? <Loader2 size={18} className="animate-spin" /> : saved ? '✓ Saved' : <><Save size={18} /> Save Changes</>}
        </button>
      </div>
    </div>
  );
}
