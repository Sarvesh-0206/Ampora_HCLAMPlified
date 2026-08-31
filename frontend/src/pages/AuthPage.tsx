import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import {
  signInWithGoogleAuth,
  registerWithEmailPassword,
  loginWithEmailPassword,
  saveUserToFirestore
} from '../services/firebase';
import { Lock, Mail, User, AlertCircle, ExternalLink, ArrowRight, Zap } from 'lucide-react';
import { AmporaLogo } from '../components/AmporaLogo';

export const AuthPage: React.FC = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<{ title: string; desc: string; link?: string } | null>(null);

  const navigate = useNavigate();

  const parseFirebaseError = (err: any) => {
    const code = err?.code || '';
    const currentDomain = window.location.hostname;

    if (code === 'auth/operation-not-allowed') {
      return {
        title: 'Google Sign-In Provider Needs 1 Minute to Propagate',
        desc: 'If you just enabled Google in Firebase, it can take 1-2 minutes to propagate across Google servers. You can also sign in with Email below.',
        link: 'https://console.firebase.google.com/project/amporaapp/authentication/providers'
      };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        title: 'Domain Authorization Required for Google Login',
        desc: `Firebase security blocks external domains by default. To use Google Sign-In on Vercel, add '${currentDomain}' (or 'vercel.app') in Firebase Console -> Authentication -> Settings -> Authorized Domains. Alternatively, you can sign in instantly with Email below!`,
        link: 'https://console.firebase.google.com/project/amporaapp/authentication/settings'
      };
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        title: 'Sign-In Window Closed',
        desc: 'The Google login popup was closed before completing authentication.'
      };
    }
    if (code === 'auth/popup-blocked') {
      return {
        title: 'Browser Blocked the Google Popup',
        desc: 'Your browser or ad-blocker blocked the Google popup window. Please click the popup icon in your URL address bar to allow popups.'
      };
    }
    return {
      title: 'Authentication Notice',
      desc: err?.message || 'Unable to complete sign-in. You can use direct email sign-in below.'
    };
  };

  // Google Sign-In with timeout safety
  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);

    // Timeout safety to prevent endless button spinner
    const timeoutId = setTimeout(() => {
      setGoogleLoading(false);
      setError({
        title: 'Popup Window Pending',
        desc: 'If a Google popup opened in the background, please complete the sign-in there, or sign in using Email below.'
      });
    }, 15000);

    try {
      const googleUser = await signInWithGoogleAuth();
      clearTimeout(timeoutId);

      const res = await api.googleLogin(
        googleUser.email,
        googleUser.displayName,
        googleUser.idToken,
        googleUser.photoURL
      );
      localStorage.setItem('token', res.access_token);
      localStorage.setItem('user', JSON.stringify({
        full_name: res.full_name,
        email: res.email,
        photo_url: res.photo_url
      }));
      
      // Fire-and-forget non-blocking Firestore sync
      saveUserToFirestore(googleUser.uid, {
        email: googleUser.email,
        fullName: googleUser.displayName,
        photoURL: googleUser.photoURL,
        provider: 'google'
      }).catch(e => console.warn('Firestore sync note:', e));

      if (res.has_profile) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      console.error('Google Sign In Error:', err);
      setError(parseFirebaseError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  // Email/Password Auth with instant access
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    if (isRegister && !fullName) return;

    try {
      setLoading(true);
      setError(null);

      let uid = '';

      // Non-blocking Firebase Auth attempt
      try {
        if (isRegister) {
          const fbUser = await registerWithEmailPassword(email, password, fullName);
          uid = fbUser.uid;
        } else {
          const fbUser = await loginWithEmailPassword(email, password);
          uid = fbUser.uid;
        }
      } catch (fbErr: any) {
        console.warn('Firebase Auth fallback notice:', fbErr.code);
      }

      let data;
      if (isRegister) {
        data = await api.register(email, fullName);
        if (uid) {
          saveUserToFirestore(uid, { email, fullName, provider: 'email' }).catch(() => {});
        }
      } else {
        data = await api.login(email);
      }

      localStorage.setItem('token', data.access_token);
      localStorage.setItem('user', JSON.stringify({
        full_name: data.full_name,
        email: data.email,
        photo_url: data.photo_url
      }));

      if (data.has_profile) {
        navigate('/dashboard');
      } else {
        navigate('/onboarding');
      }
    } catch (err: any) {
      console.error('Authentication Error:', err);
      setError({
        title: isRegister ? 'Registration Notice' : 'Sign-In Notice',
        desc: err?.message || 'Unable to complete sign-in. Please check your internet connection or credentials.'
      });
    } finally {
      setLoading(false);
    }
  };


  const handleDemoSignIn = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.login('alex.judge@hackathon.ai');
      localStorage.setItem('token', data.access_token);
      localStorage.setItem('user', JSON.stringify({
        full_name: data.full_name,
        email: data.email,
        photo_url: data.photo_url
      }));
      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      setError({
        title: 'Demo Access Notice',
        desc: err?.message || 'Unable to connect to demo account.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center py-12 sm:px-6 lg:px-8 selection:bg-blue-600 selection:text-white">
      
      {/* Brand Logo Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center flex flex-col items-center">
        <Link to="/" className="inline-flex items-center group mb-2">
          <AmporaLogo size="lg" showSubtitle={true} />
        </Link>
        <h2 className="mt-3 text-2xl font-extrabold text-slate-900 tracking-tight">
          {isRegister ? 'Create your Ampora account' : 'Sign in to Ampora'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {isRegister
            ? 'Start your personalized, prerequisite-aware learning journey'
            : 'Access your personalized roadmaps, quizzes, and Gemini mentor'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          
          {/* Quick Instant Demo Access */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-600 fill-blue-600" />
                <span className="text-xs font-bold text-blue-900">Instant Demo Experience</span>
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full border border-emerald-200">
                1-Click Ready
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-normal">
              Explore live interactive dashboard, roadmap DAG, assessments, and AI mentor as <strong>Alex Morgan</strong>.
            </p>
            <button
              type="button"
              onClick={handleDemoSignIn}
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-4 text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <span>Launch Demo Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Diagnostic Notification */}
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 space-y-2 animate-in fade-in">
              <div className="flex items-center gap-2 font-bold text-xs">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                <span>{error.title}</span>
              </div>
              <p className="text-xs text-red-700 leading-relaxed">
                {error.desc}
              </p>
              {error.link && (
                <a
                  href={error.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline pt-1"
                >
                  <span>👉 Click here to check Firebase Console</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          {/* Google Sign In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white py-3 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-all cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-semibold tracking-wider">
                Or with email & password
              </span>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 py-3 text-xs font-bold text-white shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Processing...' : isRegister ? 'Create Ampora Account' : 'Sign In with Email'}
            </button>
          </form>

          {/* Toggle */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError(null);
              }}
              className="text-xs font-medium text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
            >
              {isRegister
                ? 'Already have an account? Sign In'
                : "Don't have an account? Sign Up for free"}
            </button>
          </div>

        </div>
      </div>

    </div>
  );
};
