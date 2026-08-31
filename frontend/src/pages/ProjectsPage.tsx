import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Project } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { AICoachDrawer } from '../components/AICoachDrawer';
import { Briefcase, Search, Clock, CheckCircle2, ArrowRight } from 'lucide-react';

export const ProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    loadProjects();
    api.getProfile().then(setUserProfile).catch(() => {});
  }, []);

  const loadProjects = async (query?: string) => {
    try {
      setLoading(true);
      const data = await api.getProjects(query);
      setProjects(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadProjects(searchQuery);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar
        user={userProfile}
        careerGoal={userProfile?.career_goal_title}
        readinessScore={userProfile?.readiness_score}
        onOpenAICoach={() => setIsAICoachOpen(true)}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar />

        <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-hidden">
          
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <Briefcase className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Portfolio Capstone Projects
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Real-world portfolio deliverables designed to demonstrate verified competency.
              </p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
            <form onSubmit={handleSearch} className="relative w-full">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search capstone projects (e.g. 'RAG Document Search', 'A/B Testing', 'Kubernetes Pipeline')..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-600"
              />
            </form>
          </div>

          {/* Projects Grid */}
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {projects.map(p => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4 hover:border-slate-300 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                        {p.difficulty}
                      </span>
                      <div className="flex items-center gap-1 text-xs text-slate-500 font-medium">
                        <Clock className="h-3.5 w-3.5" />
                        <span>~{p.estimated_hours} hrs</span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900 tracking-tight">{p.title}</h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{p.description}</p>
                    </div>

                    {p.deliverables && p.deliverables.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Key Deliverables:</span>
                        <ul className="text-xs text-slate-700 space-y-1">
                          {p.deliverables.map((d, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
                              <span>{d}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Prerequisites: <strong>{p.prerequisites.join(', ')}</strong></span>
                    <button
                      onClick={() => setIsAICoachOpen(true)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Ask AI for Guidance</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

        </main>
      </div>

      <AICoachDrawer
        isOpen={isAICoachOpen}
        onClose={() => setIsAICoachOpen(false)}
      />
    </div>
  );
};
