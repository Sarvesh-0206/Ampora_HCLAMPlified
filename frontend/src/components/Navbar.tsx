import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, LogOut } from 'lucide-react';
import { signOutUser } from '../services/firebase';
import { AmporaLogo } from './AmporaLogo';

interface NavbarProps {
  user?: {
    full_name?: string;
    email?: string;
    photo_url?: string;
  };
  careerGoal?: string;
  readinessScore?: number;
  onOpenAICoach?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  careerGoal,
  readinessScore,
  onOpenAICoach
}) => {
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-8">
        
        {/* Brand with Ampora Innovative Logo */}
        <Link to="/dashboard" className="flex items-center group">
          <AmporaLogo size="md" showSubtitle={true} />
        </Link>

        {/* Center / Right Section */}
        <div className="flex items-center gap-3">
          
          {/* Active Goal Pill */}
          {careerGoal && (
            <div className="hidden md:flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-1.5 text-xs text-slate-700">
              <span className="text-slate-400 font-medium">Target:</span>
              <span className="font-semibold text-slate-900">{careerGoal}</span>
              {readinessScore !== undefined && (
                <span className="ml-1.5 rounded-md bg-blue-50 text-blue-700 font-bold px-2 py-0.5 border border-blue-200">
                  {readinessScore}% Match
                </span>
              )}
            </div>
          )}

          {/* AI Mentor Trigger */}
          {onOpenAICoach && (
            <button
              onClick={onOpenAICoach}
              className="flex items-center gap-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3.5 py-2 text-xs font-semibold text-blue-700 transition-all cursor-pointer shadow-2xs"
            >
              <Bot className="h-4 w-4 text-blue-600" />
              <span className="hidden sm:inline">AI Mentor</span>
            </button>
          )}

          {/* User Profile & Sign Out */}
          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="flex items-center gap-2.5">
                {user.photo_url ? (
                  <img
                    src={user.photo_url}
                    alt={user.full_name}
                    className="h-8 w-8 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-xs shadow-2xs">
                    {user.full_name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}
                <span className="hidden lg:inline text-xs font-semibold text-slate-800">
                  {user.full_name}
                </span>
              </div>

              <button
                onClick={handleSignOut}
                title="Sign Out"
                className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all"
            >
              Sign In
            </Link>
          )}

        </div>
      </div>
    </header>
  );
};
