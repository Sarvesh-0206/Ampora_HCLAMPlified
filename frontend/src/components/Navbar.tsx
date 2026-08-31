import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, LogOut } from 'lucide-react';
import { signOutUser } from '../services/firebase';
import { api } from '../services/api';
import { AmporaLogo } from './AmporaLogo';

interface NavbarProps {
  user?: {
    full_name?: string;
    email?: string;
    photo_url?: string;
  } | null;
  careerGoal?: string;
  readinessScore?: number;
  onOpenAICoach?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user: initialUser,
  careerGoal: initialCareerGoal,
  readinessScore: initialReadinessScore,
  onOpenAICoach
}) => {
  const navigate = useNavigate();

  const getStoredUser = () => {
    try {
      const stored = localStorage.getItem('user');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.warn('Error reading stored user:', e);
    }
    return null;
  };

  const [currentUser, setCurrentUser] = useState<any>(initialUser || getStoredUser());
  const [activeGoal, setActiveGoal] = useState<string | undefined>(initialCareerGoal);
  const [activeScore, setActiveScore] = useState<number | undefined>(initialReadinessScore);

  useEffect(() => {
    if (initialUser) {
      setCurrentUser(initialUser);
      try {
        localStorage.setItem('user', JSON.stringify(initialUser));
      } catch (e) {}
    } else {
      const stored = getStoredUser();
      if (stored) {
        setCurrentUser(stored);
      }
      
      // If token exists, load profile asynchronously to ensure fresh data
      const token = localStorage.getItem('token');
      if (token) {
        api.getProfile()
          .then(data => {
            if (data) {
              const u = {
                full_name: data.full_name,
                email: data.email,
                photo_url: data.photo_url
              };
              setCurrentUser(u);
              try {
                localStorage.setItem('user', JSON.stringify(u));
              } catch (e) {}
              if (!initialCareerGoal && data.career_goal_title) {
                setActiveGoal(data.career_goal_title);
              }
              if (initialReadinessScore === undefined && data.readiness_score !== undefined) {
                setActiveScore(data.readiness_score);
              }
            }
          })
          .catch(() => {});
      }
    }
  }, [initialUser]);

  useEffect(() => {
    if (initialCareerGoal !== undefined) {
      setActiveGoal(initialCareerGoal);
    }
  }, [initialCareerGoal]);

  useEffect(() => {
    if (initialReadinessScore !== undefined) {
      setActiveScore(initialReadinessScore);
    }
  }, [initialReadinessScore]);

  const handleSignOut = async () => {
    await signOutUser();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setCurrentUser(null);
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
          {activeGoal && (
            <div className="hidden md:flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-1.5 text-xs text-slate-700">
              <span className="text-slate-400 font-medium">Target:</span>
              <span className="font-semibold text-slate-900">{activeGoal}</span>
              {activeScore !== undefined && (
                <span className="ml-1.5 rounded-md bg-blue-50 text-blue-700 font-bold px-2 py-0.5 border border-blue-200">
                  {activeScore}% Match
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
          {currentUser ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="flex items-center gap-2.5">
                {currentUser.photo_url ? (
                  <img
                    src={currentUser.photo_url}
                    alt={currentUser.full_name || 'User'}
                    className="h-8 w-8 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white font-bold text-xs shadow-2xs">
                    {currentUser.full_name?.charAt(0).toUpperCase() || currentUser.email?.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}
                <span className="hidden lg:inline text-xs font-semibold text-slate-800">
                  {currentUser.full_name || currentUser.email}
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
