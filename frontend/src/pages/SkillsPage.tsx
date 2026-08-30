import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { SkillGapAnalysis } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { AICoachDrawer } from '../components/AICoachDrawer';
import { BarChart3, CheckCircle, AlertCircle, AlertTriangle, Sparkles } from 'lucide-react';

export const SkillsPage: React.FC = () => {
  const [skillGaps, setSkillGaps] = useState<SkillGapAnalysis | null>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [gaps, profile] = await Promise.all([
        api.getSkillGaps(),
        api.getProfile()
      ]);
      setSkillGaps(gaps);
      setUser(profile);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar
        user={user}
        careerGoal={skillGaps?.goal_title}
        readinessScore={skillGaps?.readiness_score}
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
                  <BarChart3 className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Skill Gap Matrix & Benchmarks
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Comparing your current proficiencies against target requirements for <strong className="text-blue-600">{skillGaps?.goal_title}</strong>.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-white border border-slate-200 px-4 py-2 rounded-2xl text-xs font-bold text-blue-700 shadow-2xs">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>Readiness Match: {skillGaps?.readiness_score}%</span>
            </div>
          </div>

          {/* 3 Columns Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Column 1: Strong Skills */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs">
                  <CheckCircle className="h-4 w-4 text-emerald-600" />
                  <span>Strong & Mastered ({skillGaps?.strong_skills.length || 0})</span>
                </div>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-semibold">
                  ≥ Required
                </span>
              </div>

              <div className="space-y-3">
                {skillGaps?.strong_skills.map(s => (
                  <div key={s.skill_id} className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                      <span>{s.skill_name}</span>
                      <span className="text-emerald-700">{Math.round(s.user_proficiency * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-emerald-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round(s.user_proficiency * 100)}%` }} />
                    </div>
                    <p className="text-[10px] text-slate-500">Target: {Math.round(s.required_proficiency * 100)}% • Category: {s.category}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Column 2: Improving Skills */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-amber-700 font-bold text-xs">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>In Progress ({skillGaps?.improving_skills.length || 0})</span>
                </div>
                <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 font-semibold">
                  Partial Gap
                </span>
              </div>

              <div className="space-y-3">
                {skillGaps?.improving_skills.map(s => (
                  <div key={s.skill_id} className="p-3.5 rounded-xl bg-amber-50/40 border border-amber-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                      <span>{s.skill_name}</span>
                      <span className="text-amber-700">{Math.round(s.user_proficiency * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-amber-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.round(s.user_proficiency * 100)}%` }} />
                    </div>
                    <p className="text-[10px] text-slate-500">Target: {Math.round(s.required_proficiency * 100)}% • Gap: -{Math.round(s.gap * 100)}%</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Column 3: Critical Gaps */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-red-700 font-bold text-xs">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                  <span>Critical Gaps ({skillGaps?.critical_gaps.length || 0})</span>
                </div>
                <span className="text-[10px] text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200 font-semibold">
                  Priority
                </span>
              </div>

              <div className="space-y-3">
                {skillGaps?.critical_gaps.map(s => (
                  <div key={s.skill_id} className="p-3.5 rounded-xl bg-red-50/40 border border-red-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                      <span>{s.skill_name}</span>
                      <span className="text-red-700">{Math.round(s.user_proficiency * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-red-100 rounded-full overflow-hidden">
                      <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round(s.user_proficiency * 100)}%` }} />
                    </div>
                    <p className="text-[10px] text-slate-500">Target: {Math.round(s.required_proficiency * 100)}% • Gap: -{Math.round(s.gap * 100)}%</p>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </main>
      </div>

      <AICoachDrawer
        isOpen={isAICoachOpen}
        onClose={() => setIsAICoachOpen(false)}
        careerGoal={skillGaps?.goal_title}
      />
    </div>
  );
};
