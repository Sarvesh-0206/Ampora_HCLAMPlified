import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Target,
  Brain,
  Zap,
  CheckCircle2,
  Lock,
  PlayCircle,
  Laptop,
  Shield,
  Layers,
  Sparkles
} from 'lucide-react';
import { api } from '../services/api';
import { signInWithGoogleAuth, saveUserToFirestore } from '../services/firebase';
import { AmporaLogo } from '../components/AmporaLogo';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [googleLoading, setGoogleLoading] = useState(false);

  React.useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      const googleUser = await signInWithGoogleAuth();
      const res = await api.googleLogin(
        googleUser.email,
        googleUser.displayName,
        googleUser.idToken,
        googleUser.photoURL
      );
      localStorage.setItem('token', res.access_token);
      await saveUserToFirestore(googleUser.uid, {
        email: googleUser.email,
        fullName: googleUser.displayName,
        photoURL: googleUser.photoURL,
        provider: 'google'
      });

      if (res.has_profile) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err: any) {
      console.error('Google Sign In Error on Landing Page:', err);
      // Navigate to /login to view the exact error assistance
      navigate('/login');
    } finally {
      setGoogleLoading(false);
    }
  };

  const careerTracks = [
    { title: 'Machine Learning Engineer', icon: Brain, skills: 'Python, Statistics, PyTorch, MLOps' },
    { title: 'Generative AI & LLM Engineer', icon: Sparkles, skills: 'Transformers, RAG, Multi-Agents, LangGraph' },
    { title: 'Full Stack Web Developer', icon: Laptop, skills: 'React, TypeScript, FastAPI, PostgreSQL' },
    { title: 'Cloud & DevOps Architect', icon: Layers, skills: 'Docker, Kubernetes, AWS, CI/CD' },
    { title: 'Cybersecurity Analyst', icon: Shield, skills: 'Network Security, Cryptography, OWASP, Linux' }
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-600 selection:text-white">
      
      {/* Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-8">
          <Link to="/" className="flex items-center">
            <AmporaLogo size="md" showSubtitle={true} />
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 transition-colors"
            >
              Sign In
            </Link>
            <button
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all shadow-xs cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>{googleLoading ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-20 pb-20 px-6 lg:px-8 max-w-7xl mx-auto text-center">
        
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200/80 px-4 py-1.5 text-xs font-bold text-blue-700 mb-8 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-blue-600" />
          <span>Ampora: Prerequisite DAG • Adaptive Diagnostic Quizzes • Gemini LLM Mentor</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black text-slate-900 tracking-tight leading-[1.15] max-w-4xl mx-auto">
          Never Wonder What To Learn Next. <br />
          <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 bg-clip-text text-transparent">
            Let Ampora Guide Your Path.
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Stop getting overwhelmed by thousands of disconnected courses. <strong>Ampora</strong> analyzes your target tech role, detects your exact skill gaps, and builds an adaptive roadmap that evolves as you progress.
        </p>

        {/* Action Buttons */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/login"
            className="w-full sm:w-auto flex items-center justify-center gap-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-8 py-4 text-sm font-bold text-white shadow-sm hover:shadow-md transition-all cursor-pointer"
          >
            <span>Get Started with Ampora</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <button
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full sm:w-auto flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-7 py-4 text-sm font-bold text-slate-700 transition-all cursor-pointer shadow-xs"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>Sign in with Google</span>
          </button>
        </div>

        {/* Live Visual Preview */}
        <div className="mt-16 max-w-4xl mx-auto rounded-2xl bg-white p-6 sm:p-8 border border-slate-200 shadow-lg text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Ampora Adaptive Roadmap Engine</span>
              <h3 className="text-lg font-bold text-slate-900">Track: Machine Learning Engineer</h3>
            </div>
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500">Career Match:</span>
              <span className="text-xs font-extrabold text-blue-600">72%</span>
            </div>
          </div>

          <div className="py-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            {/* Completed */}
            <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Completed</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">1. Python & Pandas</h4>
              <p className="text-[11px] text-slate-500">Foundations verified. Prerequisites cleared.</p>
            </div>

            {/* In Progress */}
            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-500 shadow-xs space-y-2 ring-2 ring-blue-500/20">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-blue-700 bg-blue-100 px-2 py-0.5 rounded animate-pulse">Active Focus</span>
                <PlayCircle className="h-4 w-4 text-blue-600" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">2. Statistics for ML</h4>
              <p className="text-[11px] text-slate-600">Active bottleneck. Pass quiz to unlock Machine Learning.</p>
            </div>

            {/* Locked */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-slate-400">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-slate-500 bg-slate-200 px-2 py-0.5 rounded">Locked</span>
                <Lock className="h-4 w-4 text-slate-400" />
              </div>
              <h4 className="text-sm font-bold text-slate-600">3. Machine Learning Core</h4>
              <p className="text-[11px] text-slate-400">Unlocks automatically upon completing Statistics milestone.</p>
            </div>

          </div>
        </div>

      </section>

      {/* 3-Step Process */}
      <section className="py-20 px-6 lg:px-8 max-w-7xl mx-auto border-t border-slate-200 bg-slate-50/50">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            How Ampora Works
          </h2>
          <p className="mt-3 text-sm text-slate-600">
            A structured, prerequisite-aware way to learn tech without wasted effort.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Target className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">1. Select Your Career Goal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Choose from high-demand industry roles. Ampora maps the complete underlying skill tree.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Brain className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">2. Benchmark Skill Gaps</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              We detect what you already know against industry expectations, eliminating redundant beginner courses.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Zap className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">3. Pass Quizzes & Unlock Live</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Take 5-minute diagnostic quizzes. Passing increases your readiness score and automatically unlocks downstream milestones.
            </p>
          </div>

        </div>
      </section>

      {/* Popular Tracks */}
      <section className="py-16 px-6 lg:px-8 max-w-7xl mx-auto border-t border-slate-200">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Explore Career Tracks
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-500">
            Engineered with strict prerequisite graphs and 100+ verified courses.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {careerTracks.map((track, idx) => {
            const Icon = track.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl p-6 border border-slate-200 hover:border-slate-300 transition-all flex flex-col justify-between space-y-4 shadow-2xs"
              >
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 w-fit text-blue-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{track.title}</h3>
                  <p className="text-xs text-slate-500">Stack: <span className="text-slate-800 font-medium">{track.skills}</span></p>
                </div>
                <Link
                  to="/login"
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                >
                  <span>Build This Roadmap</span>
                  <span>→</span>
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-slate-200 text-center text-xs text-slate-500">
        <p>© 2026 Ampora • Your Path finder</p>
      </footer>

    </div>
  );
};
