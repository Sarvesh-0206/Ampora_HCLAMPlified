import React from 'react';
import { RoadmapItem } from '../types';
import { CheckCircle2, PlayCircle, Unlock, Lock, Clock, ArrowRight } from 'lucide-react';

interface RoadmapDAGProps {
  items: RoadmapItem[];
  onNodeClick: (item: RoadmapItem) => void;
  selectedItemId?: string;
}

export const RoadmapDAG: React.FC<RoadmapDAGProps> = ({
  items,
  onNodeClick,
  selectedItemId
}) => {
  return (
    <div className="space-y-4 py-2">
      <div className="grid grid-cols-1 gap-3.5">
        {items.map((item, index) => {
          const isCompleted = item.status === 'COMPLETED';
          const isCurrent = item.status === 'CURRENT';
          const isUnlocked = item.status === 'UNLOCKED';
          const isLocked = item.status === 'LOCKED';
          const isSelected = selectedItemId === item.id;

          let badgeBg = 'bg-slate-100 text-slate-600 border-slate-200';
          let badgeText = 'Unlocked';
          let cardBorder = 'border-slate-200 bg-white hover:border-slate-300';

          if (isCompleted) {
            badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            badgeText = 'Completed';
            cardBorder = 'border-emerald-200 bg-emerald-50/30 hover:border-emerald-300';
          } else if (isCurrent) {
            badgeBg = 'bg-blue-600 text-white border-blue-600';
            badgeText = 'Active Focus';
            cardBorder = 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20';
          } else if (isLocked) {
            badgeBg = 'bg-slate-100 text-slate-400 border-slate-200';
            badgeText = 'Locked';
            cardBorder = 'border-slate-200 bg-slate-50/60 opacity-80';
          }

          return (
            <div
              key={item.id || index}
              onClick={() => onNodeClick(item)}
              className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer shadow-2xs ${cardBorder} ${
                isSelected ? 'ring-2 ring-blue-600' : ''
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                
                {/* Left: Step Number, Title, Category */}
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className={`h-8 w-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                    isCompleted ? 'bg-emerald-600 text-white' : isCurrent ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900 tracking-tight">
                        {item.title}
                      </h4>
                      <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {item.description}
                    </p>
                  </div>
                </div>

                {/* Right: Badge & Duration */}
                <div className="flex items-center gap-3 self-end sm:self-center">
                  <div className="flex items-center gap-1 text-xs text-slate-500 font-medium">
                    <Clock className="h-3.5 w-3.5" />
                    <span>~{item.estimated_hours}h</span>
                  </div>

                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${badgeBg}`}>
                    {isCompleted && <CheckCircle2 className="h-3 w-3" />}
                    {isCurrent && <PlayCircle className="h-3 w-3" />}
                    {isUnlocked && <Unlock className="h-3 w-3" />}
                    {isLocked && <Lock className="h-3 w-3" />}
                    <span>{badgeText}</span>
                  </span>

                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </div>

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
