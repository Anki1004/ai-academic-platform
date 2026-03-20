'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/store';
import {
  Home, MessageSquare, FileText, NotebookPen, PenTool, CheckSquare,
  Calendar, ClipboardList, Terminal, GraduationCap, BarChart3,
  Brain, Bug, LogOut, ChevronLeft, ChevronRight, Flame
} from 'lucide-react';

const NAV = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/chat', label: 'AI Chat', icon: MessageSquare },
  { href: '/pdf', label: 'PDF Study Chat', icon: FileText },
  { href: '/notes', label: 'Notes Summarizer', icon: NotebookPen },
  { href: '/assignments', label: 'Assignments', icon: PenTool },
  { href: '/quiz', label: 'Quiz', icon: Brain },
  { href: '/planner', label: 'Study Planner', icon: Calendar },
  { href: '/exam', label: 'Exam Paper', icon: ClipboardList },
  { href: '/code', label: 'Code Runner', icon: Terminal },
  { href: '/code?tab=help', label: 'Code Helper', icon: Bug },
  { href: '/recommender', label: 'Recommender', icon: GraduationCap },
  { href: '/dashboard?tab=stats', label: 'Analytics', icon: BarChart3 },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, sidebarCollapsed: collapsed, toggleSidebar } = useAuthStore();

  const handleLogout = () => {
    logout();
    router.push('/auth');
  };

  return (
    <aside className={`${collapsed ? 'w-[72px]' : 'w-64'} h-screen bg-surface-800/60 backdrop-blur-md border-r border-white/5 flex flex-col transition-all duration-300 fixed left-0 top-0 z-40`}>
      {/* Header */}
      <div className="px-4 py-5 flex items-center gap-3 border-b border-white/5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-blue-600 flex items-center justify-center flex-shrink-0">
          <GraduationCap size={20} className="text-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white truncate">AI Academic</h1>
            <p className="text-[10px] text-surface-200/50 uppercase tracking-widest">Platform</p>
          </div>
        )}
        <button onClick={toggleSidebar} className="ml-auto text-surface-200/40 hover:text-surface-200 transition p-1">
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {NAV.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href.split('?')[0]));
          const Icon = item.icon;
          return (
            <button
              key={item.href + item.label}
              onClick={() => router.push(item.href)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all group
                ${isActive
                  ? 'bg-brand-500/15 text-brand-400 font-medium'
                  : 'text-surface-200/60 hover:text-surface-200 hover:bg-white/5'}`}
            >
              <Icon size={18} className={`flex-shrink-0 ${isActive ? 'text-brand-400' : 'text-surface-200/40 group-hover:text-surface-200/70'}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-white/5 p-3">
        {user && !collapsed && (
          <div className="flex items-center gap-2 px-2 mb-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
              {user.full_name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-surface-200 truncate">{user.full_name}</p>
              <div className="flex items-center gap-1 text-[10px] text-amber-400">
                <Flame size={10} /> {user.streak_count || 0} day streak
              </div>
            </div>
          </div>
        )}
        <button onClick={handleLogout} title="Log out"
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-surface-200/50 hover:text-red-400 hover:bg-red-500/10 transition-all`}>
          <LogOut size={18} />
          {!collapsed && <span>Log out</span>}
        </button>
      </div>
    </aside>
  );
}
