import React from 'react';
import { SkillGapAnalysis, SkillGapItem } from '../types';
import { BarChart3, CheckCircle, AlertCircle, AlertTriangle } from 'lucide-react';

interface SkillGapChartProps {
  skillGaps: SkillGapAnalysis | null;
  onSkillClick?: (skillId: string) => void;
}

export const SkillGapChart: React.FC<SkillGapChartProps> = ({
  skillGaps,
  onSkillClick
}) => {
  if (!skillGaps) {
    return (
      <div className="glass-panel rounded-2xl p-6 border border-gray-800 text-center text-gray-400">
        No skill gap data available.
      </div>
    );
  }

  const allItems: SkillGapItem[] = [
    ...(skillGaps.strong_skills || []),
    ...(skillGaps.improving_skills || []),
    ...(skillGaps.critical_gaps || [])
  ];

  return (
    <div className="glass-panel rounded-2xl p-5 border border-gray-800 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Skill Gap Analysis & Benchmark</h3>
            <p className="text-[11px] text-gray-400">Your Current Proficiency vs Industry Requirement</p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-gray-400 font-medium">
          <div className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-500" />
            <span>Your Mastery</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-gray-600" />
            <span>Required Threshold</span>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {allItems.map(item => {
          const userPct = Math.round(item.user_proficiency * 100);
          const reqPct = Math.round(item.required_proficiency * 100);
          
          let statusBadge = (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              <CheckCircle className="h-3 w-3" /> Strong
            </span>
          );
          if (item.status === 'IMPROVING') {
            statusBadge = (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                <AlertTriangle className="h-3 w-3" /> In Progress
              </span>
            );
          } else if (item.status === 'CRITICAL_GAP') {
            statusBadge = (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
                <AlertCircle className="h-3 w-3" /> Critical Gap
              </span>
            );
          }

          return (
            <div
              key={item.skill_id}
              onClick={() => onSkillClick && onSkillClick(item.skill_id)}
              className="p-3 rounded-xl bg-gray-900/60 border border-gray-800/80 hover:border-gray-700 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-200 group-hover:text-cyan-400 transition-colors">
                    {item.skill_name}
                  </span>
                  <span className="text-[10px] text-gray-400 bg-gray-800 px-1.5 py-0.2 rounded">
                    {item.category}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-300">{userPct}%</span>
                  <span className="text-[10px] text-gray-400">/ {reqPct}% req</span>
                  {statusBadge}
                </div>
              </div>

              {/* Progress Bar with Target Marker */}
              <div className="relative h-2.5 w-full bg-gray-800 rounded-full overflow-hidden">
                {/* User bar */}
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    item.status === 'STRONG'
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500'
                      : item.status === 'IMPROVING'
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                      : 'bg-gradient-to-r from-rose-500 to-orange-500'
                  }`}
                  style={{ width: `${Math.min(100, userPct)}%` }}
                />
                {/* Required Target Marker Line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-sm"
                  style={{ left: `${Math.min(100, reqPct)}%` }}
                  title={`Target threshold: ${reqPct}%`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
