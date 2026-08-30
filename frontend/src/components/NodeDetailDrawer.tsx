import React from 'react';
import { RoadmapItem } from '../types';
import {
  X,
  BookOpen,
  Briefcase,
  Award,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  Lock,
  PlayCircle,
  Clock,
  Sparkles,
  Info
} from 'lucide-react';

interface NodeDetailDrawerProps {
  item: RoadmapItem | null;
  onClose: () => void;
  onTakeQuiz: (assessmentId: string) => void;
  onFeedback: (resourceId: string, isHelpful: boolean) => void;
}

export const NodeDetailDrawer: React.FC<NodeDetailDrawerProps> = ({
  item,
  onClose,
  onTakeQuiz,
  onFeedback
}) => {
  if (!item) return null;

  const isCompleted = item.status === 'COMPLETED';
  const isCurrent = item.status === 'CURRENT';
  const isLocked = item.status === 'LOCKED';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-200 flex items-start justify-between bg-slate-50/50">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isCompleted
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isCurrent
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}>
                {item.status}
              </span>
              <span className="text-xs font-semibold text-slate-500">{item.category}</span>
            </div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">{item.title}</h2>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Why Recommended / Rationale */}
          <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>AI Recommendation Logic</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {item.reason}
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Module Overview</h4>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {item.description}
            </p>
          </div>

          {/* Prerequisites */}
          {item.prerequisites && item.prerequisites.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Prerequisite Skills</h4>
              <div className="flex flex-wrap gap-2">
                {item.prerequisites.map((p, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                    <span>{p}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Course Details Card */}
          {item.course && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-blue-600" />
                  Primary Learning Resource
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  ~{item.course.duration_hours} hrs • {item.course.source}
                </span>
              </div>

              <div>
                <h5 className="text-sm font-bold text-slate-900">{item.course.title}</h5>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.course.description}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <a
                  href={item.course.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all"
                >
                  <span>Open Course</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                {/* Feedback */}
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Helpful?</span>
                  <button
                    onClick={() => onFeedback(item.course!.id, true)}
                    className="p-1 rounded-md hover:text-emerald-600 transition-colors"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => onFeedback(item.course!.id, false)}
                    className="p-1 rounded-md hover:text-red-600 transition-colors"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Project Details Card */}
          {item.project && (
            <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-indigo-600" />
                  Portfolio Capstone Project
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  ~{item.project.estimated_hours} hrs • {item.project.difficulty}
                </span>
              </div>

              <div>
                <h5 className="text-sm font-bold text-slate-900">{item.project.title}</h5>
                <p className="text-xs text-slate-500 mt-1">{item.project.description}</p>
              </div>

              {item.project.deliverables && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 uppercase">Deliverables:</span>
                  <ul className="text-xs text-slate-600 list-disc pl-4 space-y-0.5">
                    {item.project.deliverables.map((d: string, i: number) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Diagnostic Quiz Card */}
          {item.assessment && (
            <div className="p-5 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900 flex items-center gap-2">
                  <Award className="h-4 w-4 text-blue-600" />
                  Diagnostic Verification Quiz
                </span>
                <span className="text-[11px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                  Pass Mark: {item.assessment.passing_score}%
                </span>
              </div>

              <p className="text-xs text-slate-600">
                Score ≥ {item.assessment.passing_score}% to verify mastery and automatically unlock downstream milestones in real-time.
              </p>

              <button
                onClick={() => onTakeQuiz(item.assessment!.id)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 py-3 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
              >
                <Award className="h-4 w-4" />
                <span>Launch Diagnostic Quiz</span>
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
