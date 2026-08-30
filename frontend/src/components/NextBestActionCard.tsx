import React from 'react';
import { NextBestAction } from '../types';
import { PlayCircle, Award, ArrowRight, Sparkles, Clock, CheckCircle } from 'lucide-react';

interface NextBestActionCardProps {
  action: NextBestAction | null | undefined;
  onTakeQuiz: (assessmentId: string) => void;
  onWhyClick: () => void;
}

export const NextBestActionCard: React.FC<NextBestActionCardProps> = ({
  action,
  onTakeQuiz,
  onWhyClick
}) => {
  if (!action) return null;

  const isAssessment = action.action_type === 'TAKE_ASSESSMENT';

  return (
    <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/80 via-white to-indigo-50/40 p-6 sm:p-7 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-0.5 text-[11px] font-bold text-white uppercase tracking-wider shadow-xs">
              <Sparkles className="h-3 w-3" />
              Active Priority
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Target Milestone: <strong className="text-slate-900">{action.skill_name}</strong>
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {action.title}
          </h2>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {action.reason}
          </p>

          <div className="flex items-center gap-4 text-xs font-medium text-slate-500 pt-1">
            <span className="flex items-center gap-1.5 text-slate-700">
              <Clock className="h-4 w-4 text-blue-600" />
              Est. Duration: <strong>~{action.estimated_minutes} mins</strong>
            </span>
            <span>•</span>
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
              Unlocks: {action.unlock_target}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
          {isAssessment && action.assessment_id ? (
            <button
              onClick={() => onTakeQuiz(action.assessment_id!)}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:shadow-md transition-all cursor-pointer"
            >
              <Award className="h-4 w-4" />
              <span>Take 5-Min Diagnostic Quiz</span>
            </button>
          ) : action.resource_url ? (
            <a
              href={action.resource_url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:shadow-md transition-all"
            >
              <PlayCircle className="h-4 w-4" />
              <span>Start Course</span>
            </a>
          ) : null}

          <button
            onClick={onWhyClick}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-all cursor-pointer"
          >
            <span>View Milestone Details</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

      </div>
    </div>
  );
};
