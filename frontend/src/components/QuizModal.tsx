import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Assessment, AssessmentSubmitResult } from '../types';
import confetti from 'canvas-confetti';
import {
  X,
  Award,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  Sparkles,
  Unlock,
  ChevronRight
} from 'lucide-react';

interface QuizModalProps {
  assessmentId: string;
  onClose: () => void;
  onAssessmentCompleted: (result: AssessmentSubmitResult) => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  assessmentId,
  onClose,
  onAssessmentCompleted
}) => {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AssessmentSubmitResult | null>(null);

  useEffect(() => {
    loadAssessment();
  }, [assessmentId]);

  const loadAssessment = async () => {
    try {
      setLoading(true);
      const data = await api.getAssessmentDetail(assessmentId);
      setAssessment(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    if (result) return;
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: optionIdx
    }));
  };

  const handleSubmit = async () => {
    if (!assessment) return;
    try {
      setSubmitting(true);
      const res = await api.submitAssessment(assessment.id, selectedAnswers);
      setResult(res);

      if (res.passed) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      }

      onAssessmentCompleted(res);
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    setResult(null);
    setSelectedAnswers({});
    setCurrentQuestionIdx(0);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl flex items-center gap-3">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
          <span className="text-xs font-semibold text-slate-700">Loading diagnostic questions...</span>
        </div>
      </div>
    );
  }

  if (!assessment) return null;

  const questions = assessment.questions || [];
  const currentQ = questions[currentQuestionIdx];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(selectedAnswers).length;
  const isComplete = answeredCount === totalQuestions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-white max-w-2xl w-full rounded-2xl border border-slate-200 shadow-xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">{assessment.title}</h3>
              <p className="text-xs text-slate-500">
                Passing Mark: {assessment.passing_score}% • {totalQuestions} Questions
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* Results Screen */}
          {result ? (
            <div className="space-y-6 text-center py-4">
              <div className={`h-16 w-16 mx-auto rounded-full flex items-center justify-center ${
                result.passed ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-amber-50 text-amber-600 border border-amber-200'
              }`}>
                {result.passed ? <CheckCircle2 className="h-8 w-8" /> : <AlertCircle className="h-8 w-8" />}
              </div>

              <div className="space-y-2">
                <h4 className="text-2xl font-black text-slate-900 tracking-tight">
                  {result.passed ? 'Assessment Passed! 🎉' : 'Needs Review'}
                </h4>
                <p className="text-sm font-extrabold text-blue-600">
                  Your Score: {result.score}% (Pass threshold: {assessment.passing_score}%)
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {result.recommendation}
                </p>
              </div>

              {/* Unlocked Downstream Milestones */}
              {result.unlocked_skills && result.unlocked_skills.length > 0 && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-left space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                    <Unlock className="h-4 w-4 text-emerald-600" />
                    <span>Downstream Milestones Unlocked:</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {result.unlocked_skills.map((s, idx) => (
                      <span key={idx} className="rounded-xl bg-white border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800 shadow-2xs">
                        🔓 {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Question Breakdown */}
              <div className="space-y-3 text-left pt-2">
                <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Answer Review & Explanations:</h5>
                {result.details.map((d, i) => (
                  <div key={i} className={`p-4 rounded-xl border space-y-1.5 ${
                    d.is_correct ? 'bg-emerald-50/40 border-emerald-200' : 'bg-red-50/40 border-red-200'
                  }`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        {i + 1}. {d.question}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        d.is_correct ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {d.is_correct ? 'Correct' : 'Incorrect'}
                      </span>
                    </div>
                    {d.explanation && (
                      <p className="text-xs text-slate-600 bg-white/80 p-2.5 rounded-lg border border-slate-200/60 mt-1">
                        💡 <strong>Explanation:</strong> {d.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                {!result.passed && (
                  <button
                    onClick={handleRetake}
                    className="flex-1 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 py-3 text-xs font-bold text-amber-800 shadow-xs transition-all cursor-pointer"
                  >
                    Retake Assessment
                  </button>
                )}
                <button
                  onClick={onClose}
                  className={`flex-1 rounded-xl ${result.passed ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'} py-3 text-xs font-bold text-white shadow-xs transition-all cursor-pointer`}
                >
                  {result.passed ? 'Continue Learning' : 'Back to Dashboard'}
                </button>
              </div>
            </div>
          ) : (
            /* Question Screen */
            <div className="space-y-6">
              
              {/* Progress Indicator */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Question {currentQuestionIdx + 1} of {totalQuestions}</span>
                  <span>{answeredCount} of {totalQuestions} answered</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all"
                    style={{ width: `${((currentQuestionIdx + 1) / totalQuestions) * 100}%` }}
                  />
                </div>
              </div>

              {/* Current Question */}
              {currentQ && (
                <div className="space-y-4">
                  <h4 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {currentQuestionIdx + 1}. {currentQ.question}
                  </h4>

                  <div className="space-y-2.5">
                    {currentQ.options.map((opt, optIdx) => {
                      const isSelected = selectedAnswers[currentQ.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleSelectOption(currentQ.id, optIdx)}
                          className={`w-full p-4 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                          }`}
                        >
                          <span>{opt}</span>
                          <div className={`h-5 w-5 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                            isSelected ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 text-slate-400'
                          }`}>
                            {String.fromCharCode(65 + optIdx)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Navigation Controls */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={currentQuestionIdx === 0}
                  onClick={() => setCurrentQuestionIdx(prev => prev - 1)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Previous
                </button>

                {currentQuestionIdx < totalQuestions - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentQuestionIdx(prev => prev + 1)}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!isComplete || submitting}
                    onClick={handleSubmit}
                    className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white shadow-xs transition-all disabled:opacity-40 cursor-pointer"
                  >
                    <span>{submitting ? 'Evaluating...' : 'Submit Assessment'}</span>
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                )}
              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
};
