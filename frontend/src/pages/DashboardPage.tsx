import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Roadmap, SkillGapAnalysis, RoadmapItem, AssessmentSubmitResult } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { NextBestActionCard } from '../components/NextBestActionCard';
import { RoadmapDAG } from '../components/RoadmapDAG';
import { NodeDetailDrawer } from '../components/NodeDetailDrawer';
import { QuizModal } from '../components/QuizModal';
import { AICoachDrawer } from '../components/AICoachDrawer';
import { FeedbackModal } from '../components/FeedbackModal';
import {
  Compass,
  Map,
  Target,
  Bot,
  CheckCircle2,
  Lock,
  ArrowRight,
  TrendingUp,
  Award,
  Layers,
  Sparkles,
  BookOpen
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Modals & Drawers State
  const [selectedItem, setSelectedItem] = useState<RoadmapItem | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);
  const [feedbackResourceId, setFeedbackResourceId] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const data = await api.getDashboard();
      if (!data?.goal?.id || !data?.roadmap) {
        navigate('/onboarding');
        return;
      }
      setDashboardData(data);
    } catch (e) {
      console.error(e);
      navigate('/onboarding');
    } finally {
      setLoading(false);
    }
  };

  const handleAssessmentCompleted = (result: AssessmentSubmitResult) => {
    loadDashboard();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-blue-600 mx-auto" />
          <p className="text-xs font-semibold text-slate-500">Loading your learning roadmap...</p>
        </div>
      </div>
    );
  }

  const user = dashboardData?.user;
  const goal = dashboardData?.goal;
  const readinessScore = dashboardData?.readiness_score || 0.0;
  const skillGaps = dashboardData?.skill_gaps as SkillGapAnalysis;
  const roadmap = dashboardData?.roadmap as Roadmap;

  const completedCount = roadmap?.completed_milestones || 0;
  const totalCount = roadmap?.total_milestones || 1;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar
        user={user}
        careerGoal={goal?.title || 'Custom Path'}
        readinessScore={readinessScore}
        onOpenAICoach={() => setIsAICoachOpen(true)}
      />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar />

        <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-hidden">
          
          {/* Top Welcome Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Welcome, {user?.full_name || 'Learner'} 👋
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Active Career Path: <strong className="text-blue-600">{goal?.title}</strong>
              </p>
            </div>

            {/* Quick Metrics */}
            <div className="flex items-center gap-3">
              <div className="bg-white border border-slate-200 px-4 py-2 rounded-2xl flex items-center gap-4 shadow-2xs">
                <div className="text-left">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none">Career Readiness</span>
                  <span className="text-sm font-extrabold text-blue-600">{readinessScore}%</span>
                </div>
                <div className="h-6 w-px bg-slate-200" />
                <div className="text-left">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none">Milestones</span>
                  <span className="text-sm font-extrabold text-slate-800">{completedCount}/{totalCount} ({progressPercent}%)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Next Best Action Card */}
          <NextBestActionCard
            action={roadmap?.next_best_action}
            onTakeQuiz={id => setActiveQuizId(id)}
            onWhyClick={() => {
              const current = roadmap?.items?.find(i => i.status === 'CURRENT');
              if (current) setSelectedItem(current);
            }}
          />

          {/* Main Grid: Roadmap & Skills Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left: Simplified Clean Roadmap DAG (8 cols) */}
            <div className="lg:col-span-8 bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Map className="h-5 w-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight">Your Adaptive Learning Path</h3>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {completedCount} Completed • {totalCount - completedCount} Remaining
                </span>
              </div>

              {roadmap?.items ? (
                <RoadmapDAG
                  items={roadmap.items}
                  onNodeClick={item => setSelectedItem(item)}
                  selectedItemId={selectedItem?.id}
                />
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No active roadmap found. Please complete onboarding.
                </div>
              )}
            </div>

            {/* Right: Skills Breakdown & AI Mentor (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Skill Matrix Summary */}
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-indigo-600" />
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Skill Gaps</h3>
                  </div>
                  <span className="text-[11px] text-blue-600 font-semibold">{goal?.title}</span>
                </div>

                <div className="space-y-3">
                  {skillGaps?.critical_gaps?.slice(0, 3).map(s => (
                    <div key={s.skill_id} className="p-3 rounded-xl bg-red-50/50 border border-red-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{s.skill_name}</span>
                        <span className="text-red-700 font-bold">{Math.round(s.user_proficiency * 100)}% (Goal: {Math.round(s.required_proficiency * 100)}%)</span>
                      </div>
                      <div className="h-1.5 w-full bg-red-100 rounded-full overflow-hidden">
                        <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.round(s.user_proficiency * 100)}%` }} />
                      </div>
                    </div>
                  ))}

                  {skillGaps?.improving_skills?.slice(0, 2).map(s => (
                    <div key={s.skill_id} className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{s.skill_name}</span>
                        <span className="text-amber-700 font-bold">{Math.round(s.user_proficiency * 100)}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-amber-100 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.round(s.user_proficiency * 100)}%` }} />
                      </div>
                    </div>
                  ))}

                  {skillGaps?.strong_skills?.slice(0, 2).map(s => (
                    <div key={s.skill_id} className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{s.skill_name}</span>
                        <span className="text-emerald-700 font-bold">✓ {Math.round(s.user_proficiency * 100)}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-emerald-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round(s.user_proficiency * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Mentor Card */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 rounded-2xl p-6 border border-blue-200 shadow-2xs space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-600 text-white shadow-xs">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">AI Learning Mentor</h4>
                    <p className="text-[11px] text-slate-500">Ask any technical question or request guidance</p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Have a question about an algorithm, formula, or why a milestone is locked?
                </p>

                <button
                  onClick={() => setIsAICoachOpen(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 py-2.5 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
                >
                  <span>Chat with AI Mentor</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

            </div>

          </div>

        </main>
      </div>

      {/* Modals & Drawers */}
      {selectedItem && (
        <NodeDetailDrawer
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onTakeQuiz={id => {
            setSelectedItem(null);
            setActiveQuizId(id);
          }}
          onFeedback={(resId, isHelpful) => {
            if (!isHelpful) {
              setFeedbackResourceId(resId);
            } else {
              api.submitFeedback(resId, 'course', true);
            }
          }}
        />
      )}

      {activeQuizId && (
        <QuizModal
          assessmentId={activeQuizId}
          onClose={() => setActiveQuizId(null)}
          onAssessmentCompleted={handleAssessmentCompleted}
        />
      )}

      <AICoachDrawer
        isOpen={isAICoachOpen}
        onClose={() => setIsAICoachOpen(false)}
        careerGoal={goal?.title}
        readinessScore={readinessScore}
      />

      {feedbackResourceId && (
        <FeedbackModal
          resourceId={feedbackResourceId}
          onClose={() => setFeedbackResourceId(null)}
        />
      )}

    </div>
  );
};
