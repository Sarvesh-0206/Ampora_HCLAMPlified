import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { api } from '../services/api';
import { Course, CareerGoal } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import { FeedbackModal } from '../components/FeedbackModal';
import { AICoachDrawer } from '../components/AICoachDrawer';
import {
  BookOpen,
  Search,
  Sparkles,
  Star,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  Filter,
  CheckCircle2,
  Clock,
  Infinity,
  ShieldCheck,
  Award,
  PlayCircle,
  Check,
  TrendingUp,
  Plus
} from 'lucide-react';

export const CoursesPage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [careerGoals, setCareerGoals] = useState<CareerGoal[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED' | 'NOT_STARTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedbackCourseId, setFeedbackCourseId] = useState<string | null>(null);
  const [isAICoachOpen, setIsAICoachOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    loadCourses(searchQuery);
  }, [difficultyFilter, selectedTrack]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const [goalsData, profileData] = await Promise.all([
        api.getCareerGoals(),
        api.getProfile().catch(() => null)
      ]);
      setCareerGoals(goalsData);
      setUserProfile(profileData);
      const defaultGoal = profileData?.career_goal_id || '';
      setSelectedTrack(defaultGoal);
      
      const coursesData = await api.getCourses(
        undefined,
        undefined,
        difficultyFilter || undefined,
        defaultGoal || undefined
      );
      setCourses(coursesData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadCourses = async (query?: string) => {
    try {
      setLoading(true);
      const data = await api.getCourses(
        query || undefined,
        undefined,
        difficultyFilter || undefined,
        selectedTrack || undefined
      );
      setCourses(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadCourses(searchQuery);
  };

  const handleUpdateProgress = async (course: Course, newPct: number) => {
    try {
      const isFinishing = newPct >= 100;
      const res = await api.updateCourseProgress(course.id, newPct, isFinishing ? 'COMPLETED' : newPct > 0 ? 'IN_PROGRESS' : 'NOT_STARTED');

      // Update state locally for instantaneous responsive UI
      setCourses(prev => prev.map(c => {
        if (c.id === course.id) {
          return {
            ...c,
            user_progress: {
              courseId: course.id,
              status: isFinishing ? 'COMPLETED' : newPct > 0 ? 'IN_PROGRESS' : 'NOT_STARTED',
              progressPct: newPct,
              lastStudiedAt: new Date().toISOString()
            }
          };
        }
        return c;
      }));

      if (isFinishing) {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 }
        });
        showToast(`🎉 Congratulations! You completed '${course.title}'! Your Career Readiness increased by +${res.readiness_score_change || 5}%!`);
      } else {
        showToast(`📈 Progress updated to ${newPct}% for '${course.title}'`);
      }
    } catch (e) {
      console.error('Failed to update progress', e);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  const handleFeedback = (courseId: string, isHelpful: boolean) => {
    if (!isHelpful) {
      setFeedbackCourseId(courseId);
    } else {
      api.submitFeedback(courseId, 'course', true);
    }
  };

  // Filter courses by status tab
  const filteredCourses = courses.filter(c => {
    const status = c.user_progress?.status || 'NOT_STARTED';
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'IN_PROGRESS') return status === 'IN_PROGRESS';
    if (statusFilter === 'COMPLETED') return status === 'COMPLETED';
    if (statusFilter === 'NOT_STARTED') return status === 'NOT_STARTED';
    return true;
  });

  const inProgressCount = courses.filter(c => c.user_progress?.status === 'IN_PROGRESS').length;
  const completedCount = courses.filter(c => c.user_progress?.status === 'COMPLETED').length;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar
        user={userProfile}
        careerGoal={userProfile?.career_goal_title}
        readinessScore={userProfile?.readiness_score}
        onOpenAICoach={() => setIsAICoachOpen(true)}
      />

      {/* Floating Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl border border-slate-700 animate-in fade-in slide-in-from-bottom-3 flex items-center gap-2 max-w-md">
          <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar />

        <main className="flex-1 p-6 lg:p-8 space-y-6 overflow-x-hidden">
          
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Free Career Courses & Progress Tracking
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Interactive hands-on curricula with <strong>real-time progress tracking</strong> and lifetime self-paced access.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>{completedCount} Completed</span>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-800">
                <Clock className="h-4 w-4 text-blue-600" />
                <span>{inProgressCount} In Progress</span>
              </div>
            </div>
          </div>

          {/* Career Path Selector Tabs */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Filter by Target Career Track:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedTrack('')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedTrack === ''
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Career Tracks
              </button>
              {careerGoals.map(goal => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setSelectedTrack(goal.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedTrack === goal.id
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {goal.title}
                </button>
              ))}
            </div>
          </div>

          {/* Status Filter + Search Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-3">
            
            {/* Status Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 overflow-x-auto">
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === 'ALL'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All ({courses.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('IN_PROGRESS')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === 'IN_PROGRESS'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                In Progress ({inProgressCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('COMPLETED')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === 'COMPLETED'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Completed ({completedCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('NOT_STARTED')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === 'NOT_STARTED'
                    ? 'bg-slate-600 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Not Started ({courses.length - inProgressCount - completedCount})
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <form onSubmit={handleSearch} className="relative flex-1 w-full">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search interactive courses (e.g. 'CS50 Python', 'Transformers', 'Linear Algebra')..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-600"
                />
              </form>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={difficultyFilter}
                  onChange={e => setDifficultyFilter(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-blue-600 cursor-pointer"
                >
                  <option value="">All Difficulties</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </div>
          </div>

          {/* Courses Grid */}
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 p-8 space-y-2">
              <BookOpen className="h-8 w-8 text-slate-400 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">No courses match this filter</h3>
              <p className="text-xs text-slate-500">Try changing your search keywords or status filter tabs.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredCourses.map(course => {
                const progressPct = course.user_progress?.progressPct || 0;
                const status = course.user_progress?.status || 'NOT_STARTED';

                return (
                  <div
                    key={course.id}
                    className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-5 hover:border-slate-300 hover:shadow-xs transition-all"
                  >
                    <div className="space-y-3">
                      
                      {/* Badges Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            100% Free
                          </span>
                          <span className="text-[10px] font-bold text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 flex items-center gap-1">
                            <Infinity className="h-3 w-3 text-blue-600" />
                            Self-Paced
                          </span>
                        </div>

                        {/* Status Pill */}
                        {status === 'COMPLETED' ? (
                          <span className="text-[10px] font-extrabold text-white bg-emerald-600 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                            <Check className="h-3 w-3" />
                            Completed
                          </span>
                        ) : status === 'IN_PROGRESS' ? (
                          <span className="text-[10px] font-extrabold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {progressPct}% Done
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                            Not Started
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">{course.title}</h3>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{course.description}</p>
                      </div>

                      {/* Metadata */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
                        <span className="font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                          {course.source}
                        </span>
                        <span>•</span>
                        <span>{course.difficulty}</span>
                        <span>•</span>
                        <span>~{course.duration_hours} hrs</span>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-amber-600 font-bold">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          {course.rating}
                        </span>
                      </div>

                      {/* Course Completion Progress Tracker */}
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-700 flex items-center gap-1.5">
                            <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
                            Your Completion Progress
                          </span>
                          <span className="font-extrabold text-blue-600">{progressPct}%</span>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${
                              progressPct >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>

                        {/* Quick Progress Buttons */}
                        <div className="flex items-center gap-2 pt-1 flex-wrap">
                          {progressPct < 25 && (
                            <button
                              type="button"
                              onClick={() => handleUpdateProgress(course, 25)}
                              className="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-white border border-blue-200 hover:border-blue-300 px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            >
                              <PlayCircle className="h-3 w-3" />
                              <span>Start (25%)</span>
                            </button>
                          )}
                          {progressPct >= 25 && progressPct < 100 && (
                            <button
                              type="button"
                              onClick={() => handleUpdateProgress(course, Math.min(100, progressPct + 25))}
                              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-white border border-indigo-200 hover:border-indigo-300 px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            >
                              <Plus className="h-3 w-3" />
                              <span>+25% Progress</span>
                            </button>
                          )}
                          {progressPct < 100 ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateProgress(course, 100)}
                              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 border border-emerald-200 hover:border-emerald-300 px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                            >
                              <Check className="h-3 w-3" />
                              <span>Mark 100% Completed</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUpdateProgress(course, 0)}
                              className="text-[11px] font-medium text-slate-400 hover:text-slate-600 hover:underline transition-all cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                        </div>

                      </div>

                    </div>

                    {/* Footer Action */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span>Helpful?</span>
                        <button
                          onClick={() => handleFeedback(course.id, true)}
                          className="p-1 rounded hover:text-emerald-600 transition-colors"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleFeedback(course.id, false)}
                          className="p-1 rounded hover:text-red-600 transition-colors"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <a
                        href={course.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => {
                          if (progressPct === 0) {
                            handleUpdateProgress(course, 25);
                          }
                        }}
                        className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:shadow-sm transition-all"
                      >
                        <span>{progressPct >= 100 ? 'Review Material' : progressPct > 0 ? 'Continue Course' : 'Start Free Course'}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </main>
      </div>

      {feedbackCourseId && (
        <FeedbackModal
          resourceId={feedbackCourseId}
          onClose={() => setFeedbackCourseId(null)}
        />
      )}

      <AICoachDrawer
        isOpen={isAICoachOpen}
        onClose={() => setIsAICoachOpen(false)}
      />

    </div>
  );
};
