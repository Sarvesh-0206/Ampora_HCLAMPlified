import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { CareerGoal, WhatIfAnalysis } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { AICoachDrawer } from '../components/AICoachDrawer';
import { GitCompare, Sparkles, CheckCircle2, PlusCircle } from 'lucide-react';

export const WhatIfPage: React.FC = () => {
  const [careerGoals, setCareerGoals] = useState<CareerGoal[]>([]);
  const [selectedAltGoal, setSelectedAltGoal] = useState('data_scientist');
  const [analysis, setAnalysis] = useState<WhatIfAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    loadGoals();
    api.getProfile().then(setUserProfile).catch(() => {});
  }, []);

  const loadGoals = async () => {
    try {
      const goals = await api.getCareerGoals();
      setCareerGoals(goals);
      runSimulation('data_scientist');
    } catch (e) {
      console.error(e);
    }
  };

  const runSimulation = async (goalId: string) => {
    setSelectedAltGoal(goalId);
    try {
      setLoading(true);
      const res = await api.submitWhatIf(goalId);
      setAnalysis(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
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
                  <GitCompare className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  What-If Career Path Simulator
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Explore how your current skills transfer to other industry roles without altering your active roadmap.
              </p>
            </div>
          </div>

          {/* Goal Selector */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-3">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Select an Alternate Career Target to Simulate:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {careerGoals.map(g => {
                const isSelected = selectedAltGoal === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() => runSimulation(g.id)}
                    className={`p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-left ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600 font-bold'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {g.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Output */}
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
            </div>
          ) : analysis ? (
            <div className="space-y-6">
              
              {/* Comparison Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Current */}
                <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Role</span>
                  <h3 className="text-lg font-bold text-slate-900">{analysis.current_goal_title}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-blue-600">{analysis.current_readiness_score}%</span>
                    <span className="text-xs text-slate-500 font-medium">Readiness Match</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${analysis.current_readiness_score}%` }} />
                  </div>
                </div>

                {/* Simulated Alternate */}
                <div className="bg-gradient-to-br from-indigo-50/60 to-purple-50/40 rounded-2xl p-6 border border-indigo-200 shadow-2xs space-y-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Simulated Target</span>
                  <h3 className="text-lg font-bold text-slate-900">{analysis.alternate_goal_title}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-indigo-600">{analysis.alternate_readiness_score}%</span>
                    <span className="text-xs text-slate-500 font-medium">Readiness Match</span>
                  </div>
                  <div className="h-2 w-full bg-indigo-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${analysis.alternate_readiness_score}%` }} />
                  </div>
                </div>

              </div>

              {/* Skills Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Transferable */}
                <div className="bg-white rounded-2xl p-5 border border-emerald-200 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>Transferable Skills You Already Possess ({analysis.transferable_skills.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {analysis.transferable_skills.map((s, idx) => (
                      <span key={idx} className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
                        ✓ {s}
                      </span>
                    ))}
                  </div>
                </div>

                {/* New Required */}
                <div className="bg-white rounded-2xl p-5 border border-amber-200 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                    <PlusCircle className="h-4 w-4 text-amber-600" />
                    <span>New Skills Required to Learn ({analysis.new_skills_required.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {analysis.new_skills_required.map((s, idx) => (
                      <span key={idx} className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800">
                        + {s}
                      </span>
                    ))}
                  </div>
                </div>

              </div>

              {/* Projected Sequence */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Projected Prerequisite Sequence:</h3>
                <div className="space-y-2">
                  {analysis.projected_roadmap_items.map((item, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-slate-400">#{idx + 1}</span>
                        <span className="font-semibold text-slate-900">{item.skill_name}</span>
                        <span className="text-[10px] text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md font-medium">{item.category}</span>
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        item.status === 'COMPLETED' ? 'text-emerald-700 bg-emerald-100' : 'text-slate-600 bg-white border border-slate-200'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ) : null}

        </main>
      </div>

      <AICoachDrawer
        isOpen={isAICoachOpen}
        onClose={() => setIsAICoachOpen(false)}
      />
    </div>
  );
};
