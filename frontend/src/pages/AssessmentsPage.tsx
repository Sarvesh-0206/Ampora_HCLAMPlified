import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Assessment, AssessmentSubmitResult } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { QuizModal } from '../components/QuizModal';
import { AICoachDrawer } from '../components/AICoachDrawer';
import { CheckCircle2, Award, ArrowRight, HelpCircle, Sparkles } from 'lucide-react';

export const AssessmentsPage: React.FC = () => {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    loadAssessments();
    api.getProfile().then(setUserProfile).catch(() => {});
  }, []);

  const loadAssessments = async () => {
    try {
      setLoading(true);
      const data = await api.getAssessments();
      setAssessments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleQuizCompleted = (result: AssessmentSubmitResult) => {
    loadAssessments();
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
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Skill Diagnostic Assessments
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Validate your proficiencies with structured diagnostic quizzes to unlock downstream roadmap milestones.
              </p>
            </div>
          </div>

          {/* Grid */}
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {assessments.map(ass => (
                <div
                  key={ass.id}
                  className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4 hover:border-slate-300 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                        {ass.skill_id}
                      </span>
                      <span className="text-xs text-slate-500">
                        Pass Mark: <strong className="text-slate-900">{ass.passing_score}%</strong>
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900 tracking-tight">{ass.title}</h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{ass.description}</p>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <HelpCircle className="h-4 w-4 text-blue-600" />
                      <span>{ass.question_count || 5} Questions with deep explanations</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-medium">~15 mins</span>
                    <button
                      onClick={() => setActiveQuizId(ass.id)}
                      className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
                    >
                      <span>Take Diagnostic Quiz</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

        </main>
      </div>

      {activeQuizId && (
        <QuizModal
          assessmentId={activeQuizId}
          onClose={() => setActiveQuizId(null)}
          onAssessmentCompleted={handleQuizCompleted}
        />
      )}

      <AICoachDrawer
        isOpen={isAICoachOpen}
        onClose={() => setIsAICoachOpen(false)}
      />
    </div>
  );
};
