import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Roadmap, RoadmapItem, AssessmentSubmitResult } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { RoadmapDAG } from '../components/RoadmapDAG';
import { NodeDetailDrawer } from '../components/NodeDetailDrawer';
import { QuizModal } from '../components/QuizModal';
import { AICoachDrawer } from '../components/AICoachDrawer';
import { FeedbackModal } from '../components/FeedbackModal';
import { Map, Clock, Sliders, Calendar, CheckCircle2 } from 'lucide-react';

export const RoadmapPage: React.FC = () => {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [user, setUser] = useState<any>(null);
  const [paceHours, setPaceHours] = useState(2.0);
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState<RoadmapItem | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);
  const [feedbackResourceId, setFeedbackResourceId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rm, profile] = await Promise.all([
        api.getRoadmap(),
        api.getProfile()
      ]);
      setRoadmap(rm);
      setUser(profile);
      setPaceHours(rm.pace_hours_per_day || 2.0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handlePacingChange = async (newPace: number) => {
    setPaceHours(newPace);
    try {
      const updated = await api.updatePacing(newPace);
      setRoadmap(updated);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAssessmentCompleted = (result: AssessmentSubmitResult) => {
    loadData();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar
        user={user}
        careerGoal={roadmap?.career_goal_title}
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
                  <Map className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Prerequisite Roadmap (DAG)
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Topologically ordered curriculum for <strong className="text-blue-600">{roadmap?.career_goal_title}</strong>.
              </p>
            </div>

            {/* Time Optimizer Banner */}
            <div className="flex items-center gap-3.5 bg-white border border-slate-200 p-4 rounded-2xl shadow-2xs">
              <Calendar className="h-5 w-5 text-blue-600" />
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block leading-none">Projected Pace</span>
                <span className="text-sm font-extrabold text-blue-600">
                  ~{roadmap?.estimated_days_to_complete || 45} Days to Mastery
                </span>
              </div>
            </div>
          </div>

          {/* Daily Study Time Optimizer Slider */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Daily Study Time Pacing Optimizer
                </h3>
              </div>
              <span className="text-xs font-extrabold text-blue-700 bg-blue-50 px-3.5 py-1 rounded-full border border-blue-200">
                {paceHours} Hours / Day
              </span>
            </div>

            <div className="flex items-center gap-4 pt-1">
              <span className="text-xs text-slate-400 font-semibold">1h/day</span>
              <input
                type="range"
                min="0.5"
                max="6"
                step="0.5"
                value={paceHours}
                onChange={e => handlePacingChange(parseFloat(e.target.value))}
                className="flex-1 accent-blue-600 cursor-pointer h-2 bg-slate-100 rounded-lg"
              />
              <span className="text-xs text-slate-400 font-semibold">6h/day</span>
            </div>
            <p className="text-[11px] text-slate-500">
              💡 Adjusting your available daily commitment dynamically recalculates your projected roadmap timeline.
            </p>
          </div>

          {/* Full Interactive DAG Roadmap */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs text-slate-500">
              <span>Total Milestones: <strong className="text-slate-800">{roadmap?.total_milestones}</strong></span>
              <span className="text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                ✓ {roadmap?.completed_milestones} Cleared
              </span>
            </div>

            {roadmap?.items && (
              <RoadmapDAG
                items={roadmap.items}
                onNodeClick={item => setSelectedItem(item)}
                selectedItemId={selectedItem?.id}
              />
            )}
          </div>

        </main>
      </div>

      {/* Modals */}
      {selectedItem && (
        <NodeDetailDrawer
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onTakeQuiz={id => {
            setSelectedItem(null);
            setActiveQuizId(id);
          }}
          onFeedback={(resId, isHelpful) => {
            if (!isHelpful) setFeedbackResourceId(resId);
            else api.submitFeedback(resId, 'course', true);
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
        careerGoal={roadmap?.career_goal_title}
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
