import React from 'react';
import { Target, CheckCircle, AlertTriangle, XCircle, TrendingUp } from 'lucide-react';
import { SkillGapAnalysis } from '../types';

interface CareerReadinessGaugeProps {
  score: number;
  goalTitle: string;
  skillGaps?: SkillGapAnalysis | null;
}

export const CareerReadinessGauge: React.FC<CareerReadinessGaugeProps> = ({
  score,
  goalTitle,
  skillGaps
}) => {
  const strongCount = skillGaps?.strong_skills.length || 2;
  const improvingCount = skillGaps?.improving_skills.length || 3;
  const criticalCount = skillGaps?.critical_gaps.length || 2;

  // SVG Gauge calculations
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  return (
    <div className="glass-panel rounded-2xl p-5 border border-gray-800 shadow-xl relative overflow-hidden">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Target className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">AI Career Readiness</h3>
            <p className="text-[11px] text-gray-400">Target Role: <span className="text-gray-300 font-medium">{goalTitle}</span></p>
          </div>
        </div>
        <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
          <TrendingUp className="h-3 w-3" />
          Live Adaptive
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        {/* SVG Circular Progress Gauge */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            <svg className="w-36 h-36 transform -rotate-90" viewBox="0 0 160 160">
              {/* Background circle */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                className="stroke-gray-800"
                strokeWidth="12"
                fill="transparent"
              />
              {/* Progress circle */}
              <circle
                cx="80"
                cy="80"
                r={radius}
                stroke="url(#gradient-readiness)"
                strokeWidth="12"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
                className="transition-all duration-1000 ease-out"
              />
              <defs>
                <linearGradient id="gradient-readiness" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="50%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-extrabold text-white tracking-tight">{score}%</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">Match Level</span>
            </div>
          </div>
        </div>

        {/* Skill Gap Breakdown Summary */}
        <div className="sm:col-span-7 space-y-2.5">
          <div className="p-2.5 rounded-xl bg-gray-900/80 border border-gray-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="text-xs font-medium text-gray-300">Strong & Mastered</span>
            </div>
            <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
              {strongCount} skills
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-gray-900/80 border border-gray-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="text-xs font-medium text-gray-300">Skills to Improve</span>
            </div>
            <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
              {improvingCount} skills
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-gray-900/80 border border-gray-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span className="text-xs font-medium text-gray-300">Critical Gaps</span>
            </div>
            <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md">
              {criticalCount} skills
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
