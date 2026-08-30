import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { CareerGoal, Skill } from '../types';
import {
  ArrowRight,
  Sparkles,
  CheckCircle,
  Target,
  Sliders,
  Clock,
  BookOpen,
  Laptop
} from 'lucide-react';
import { AmporaLogo } from '../components/AmporaLogo';

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [careerGoals, setCareerGoals] = useState<CareerGoal[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [selectedGoalId, setSelectedGoalId] = useState('');
  const [customGoal, setCustomGoal] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<Record<string, string>>({});
  const [experience, setExperience] = useState('');
  const [hoursPerDay, setHoursPerDay] = useState(2.0);
  const [learningPreference, setLearningPreference] = useState('Mixed');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [goalsData, skillsData] = await Promise.all([
        api.getCareerGoals(),
        api.getSkills()
      ]);
      setCareerGoals(goalsData);
      setSkills(skillsData);
      if (goalsData.length > 0) {
        setSelectedGoalId(goalsData[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSkillLevelChange = (skillId: string, level: string) => {
    setSelectedSkills(prev => ({
      ...prev,
      [skillId]: level
    }));
  };

  const handleFinishOnboarding = async () => {
    try {
      setSubmitting(true);
      const payload = {
        career_goal_id: selectedGoalId,
        custom_goal: customGoal,
        skills: Object.entries(selectedSkills).map(([skill_id, proficiency_level]) => ({
          skill_id,
          proficiency_level
        })),
        previous_experience: experience,
        available_hours_per_day: hoursPerDay,
        learning_preference: learningPreference
      };

      await api.submitOnboarding(payload);
      navigate('/dashboard');
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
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
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 selection:bg-blue-600 selection:text-white">
      
      <div className="max-w-3xl w-full mx-auto space-y-8">
        
        {/* Header & Step Bar */}
        <div className="text-center space-y-3 flex flex-col items-center">
          <AmporaLogo size="lg" showSubtitle={true} />
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-2">
            Build Your Personalized Learning Roadmap
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
            Answer a few quick questions so Ampora can detect your skill gaps and sequence prerequisites.
          </p>

          <div className="flex items-center justify-center gap-2 pt-2">
            {[1, 2, 3].map(s => (
              <div
                key={s}
                className={`h-2 rounded-full transition-all ${
                  step === s ? 'w-8 bg-blue-600' : step > s ? 'w-8 bg-emerald-600' : 'w-4 bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step 1: Career Target */}
        {step === 1 && (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">1. Select Your Target Tech Role</h3>
              <p className="text-xs text-slate-500">Choose the role you aspire to master.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {careerGoals.map(goal => {
                const isSelected = selectedGoalId === goal.id;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => setSelectedGoalId(goal.id)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900">{goal.title}</h4>
                      {isSelected && <CheckCircle className="h-4 w-4 text-blue-600" />}
                    </div>
                    <p className="text-xs text-slate-500">{goal.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
              >
                <span>Continue to Skill Assessment</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Rate Prior Skills */}
        {step === 2 && (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">2. Benchmark Your Current Skills</h3>
              <p className="text-xs text-slate-500">Rate your experience so Ampora can skip concepts you already know.</p>
            </div>

            <div className="space-y-3.5 max-h-96 overflow-y-auto pr-2">
              {skills.slice(0, 10).map(skill => {
                const currentLevel = selectedSkills[skill.id] || 'none';
                return (
                  <div
                    key={skill.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <h5 className="text-xs font-bold text-slate-900">{skill.name}</h5>
                      <span className="text-[10px] text-slate-500 font-medium">{skill.category}</span>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      {['none', 'beginner', 'intermediate', 'advanced'].map(level => {
                        const active = currentLevel === level;
                        return (
                          <button
                            key={level}
                            type="button"
                            onClick={() => handleSkillLevelChange(skill.id, level)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider capitalize transition-all cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {level}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Back
              </button>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
              >
                <span>Continue to Study Pacing</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Commitment & Pacing */}
        {step === 3 && (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 animate-in fade-in">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">3. Daily Commitment & Preferences</h3>
              <p className="text-xs text-slate-500">Set your daily hours to calculate completion targets.</p>
            </div>

            {/* Daily Hours Slider */}
            <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Available Daily Study Time:</span>
                <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                  {hoursPerDay} Hours / Day
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="6"
                step="0.5"
                value={hoursPerDay}
                onChange={e => setHoursPerDay(parseFloat(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
              />
            </div>

            {/* Format Preference */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                Preferred Learning Format:
              </label>
              <div className="grid grid-cols-3 gap-3">
                {['Mixed', 'Video-first', 'Hands-on Code'].map(pref => {
                  const isSelected = learningPreference === pref;
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => setLearningPreference(pref)}
                      className={`p-3.5 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center ${
                        isSelected
                          ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {pref}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Back
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleFinishOnboarding}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-8 py-3.5 text-xs font-bold text-white shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                <span>{submitting ? 'Generating Ampora Roadmap...' : 'Generate My Ampora Roadmap'}</span>
                <Sparkles className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
