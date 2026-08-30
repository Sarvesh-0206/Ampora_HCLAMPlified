import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { User, Mail, Compass, Clock, Laptop, Key, Sparkles, CheckCircle2, ExternalLink } from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [savedKeySuccess, setSavedKeySuccess] = useState(false);

  useEffect(() => {
    loadProfile();
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) setGeminiKeyInput(savedKey);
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

  const handleSaveGeminiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (geminiKeyInput.trim()) {
      await api.saveGeminiKey(geminiKeyInput.trim());
      setSavedKeySuccess(true);
      setTimeout(() => setSavedKeySuccess(false), 3000);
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
      <Navbar user={profile} careerGoal={profile?.career_goal_title} />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar />

        <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-hidden">
          
          <div className="pb-2 border-b border-slate-200">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Learner Profile & Settings</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">Manage your account credentials, target track, and AI configurations.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Account Details */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Account Information</h3>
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
                    <Compass className="h-4 w-4 text-indigo-600" /> Target Career Role
                  </span>
                  <span className="font-bold text-blue-600">{profile?.career_goal_title}</span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-indigo-600" /> Daily Study Commitment
                  </span>
                  <span className="font-bold text-slate-900">{profile?.available_hours_per_day || 2.0} Hours / Day</span>
                </div>
              </div>
            </div>

            {/* Google Gemini AI Configuration */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  Google Gemini LLM Integration
                </h3>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  {profile?.has_gemini_key || geminiKeyInput ? 'Active' : 'Optional'}
                </span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Connect your free <strong>Google Gemini API Key</strong> to activate live, unbounded reasoning for the AI Mentor.
              </p>

              <form onSubmit={handleSaveGeminiKey} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    API Key
                  </label>
                  <input
                    type="password"
                    placeholder="Enter your API key"
                    value={geminiKeyInput}
                    onChange={e => setGeminiKeyInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>

                {savedKeySuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Gemini API Key saved successfully!</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 text-xs">
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    <span>Get a Free Key at Google AI Studio</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 text-xs transition-all shadow-2xs cursor-pointer"
                  >
                    Save Key
                  </button>
                </div>
              </form>
            </div>

          </div>

        </main>
      </div>
    </div>
  );
};
