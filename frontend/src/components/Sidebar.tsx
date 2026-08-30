import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Map,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  GitCompare,
  Bot,
  User
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/roadmap', label: 'Roadmap (DAG)', icon: Map },
    { to: '/skills', label: 'Skill Matrix', icon: BarChart3 },
    { to: '/courses', label: 'Curated Courses', icon: BookOpen },
    { to: '/projects', label: 'Portfolio Projects', icon: Briefcase },
    { to: '/assessments', label: 'Skill Diagnostics', icon: CheckCircle2 },
    { to: '/what-if', label: 'What-If Simulator', icon: GitCompare },
    { to: '/ai-coach', label: 'AI Learning Mentor', icon: Bot },
    { to: '/profile', label: 'Profile Settings', icon: User },
  ];

  return (
    <aside className="w-64 shrink-0 hidden md:block bg-white border-r border-slate-200/80 p-4 min-h-[calc(100vh-4rem)]">
      <div className="space-y-1">
        <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Navigation
        </div>
        {navItems.map(item => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200/80 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </aside>
  );
};
