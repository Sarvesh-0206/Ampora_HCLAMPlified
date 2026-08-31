import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import {
  User,
  Mail,
  Compass,
  Clock,
  Laptop,
  Sparkles,
  Flame,
  Award,
  BookOpen,
  Target,
  CheckCircle2
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await api.getProfile();
      setProfile(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar user={profile} careerGoal={profile?.career_goal_title} readinessScore={profile?.readiness_score} />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar />

        <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-hidden">
          
          <div className="pb-2 border-b border-slate-200">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Learner Profile & Settings</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Manage your personal credentials, target track, and customized learning preferences.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Account Details */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <User className="h-4 w-4 text-blue-600" />
                Account Information
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <User className="h-4 w-4 text-blue-600" /> Full Name
                  </span>
                  <span className="font-bold text-slate-900">{profile?.full_name || 'User'}</span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Mail className="h-4 w-4 text-blue-600" /> Email Address
                  </span>
                  <span className="font-bold text-slate-900">{profile?.email}</span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Flame className="h-4 w-4 text-orange-500" /> Learning Streak
                  </span>
                  <span className="font-bold text-orange-600 inline-flex items-center gap-1 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                    🔥 {profile?.streak_days || 1} Day Streak
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600" /> AI Mentor Status
                  </span>
                  <span className="font-bold text-emerald-700 inline-flex items-center gap-1.5 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live & Active
                  </span>
                </div>
              </div>
            </div>

            {/* Learning Track & Preferences */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Target className="h-4 w-4 text-indigo-600" />
                  Target Track & Preferences
                </h3>
                <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                  Personalized
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Compass className="h-4 w-4 text-indigo-600" /> Target Career Role
                  </span>
                  <span className="font-bold text-blue-600">{profile?.career_goal_title || 'Custom Path'}</span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Award className="h-4 w-4 text-purple-600" /> Career Readiness Match
                  </span>
                  <span className="font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                    {profile?.readiness_score || 0}% Match
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-indigo-600" /> Daily Study Commitment
                  </span>
                  <span className="font-bold text-slate-900">{profile?.available_hours_per_day || 2.0} Hours / Day</span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-indigo-600" /> Learning Style
                  </span>
                  <span className="font-bold text-slate-900">{profile?.learning_preference || 'Hands-on Projects'}</span>
                </div>
              </div>
            </div>

          </div>

        </main>
      </div>
    </div>
  );
};
