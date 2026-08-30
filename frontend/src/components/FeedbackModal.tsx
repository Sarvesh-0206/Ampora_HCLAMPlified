import React, { useState } from 'react';
import { api } from '../services/api';
import { X, ThumbsDown, CheckCircle2 } from 'lucide-react';

interface FeedbackModalProps {
  resourceId: string;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ resourceId, onClose }) => {
  const [reason, setReason] = useState('Too difficult');
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const reasons = [
    'Too difficult',
    'Already know this',
    'Not interested in this format',
    'Too time-consuming',
    'Not relevant to my career goal'
  ];

  const handleSubmit = async () => {
    try {
      await api.submitFeedback(resourceId, 'course', false, reason, comment);
      setSubmitted(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (e) {
      console.error(e);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="glass-panel rounded-2xl max-w-md w-full border border-gray-800 p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-800">
          <div className="flex items-center gap-2 text-rose-400">
            <ThumbsDown className="h-5 w-5" />
            <h3 className="text-sm font-bold text-white">How can we improve recommendations?</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="text-center py-6 space-y-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto animate-bounce" />
            <h4 className="text-base font-bold text-white">Thank you for your feedback!</h4>
            <p className="text-xs text-gray-400">Our recommendation engine has adjusted weights for future suggestions.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-gray-300">
              Why was this recommendation unhelpful for you?
            </p>

            <div className="space-y-2">
              {reasons.map((r, idx) => (
                <label
                  key={idx}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                    reason === r ? 'bg-rose-500/15 border-rose-500/40 text-white' : 'bg-gray-900 border-gray-800 text-gray-300 hover:bg-gray-850'
                  }`}
                >
                  <input
                    type="radio"
                    name="feedback-reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="accent-rose-500"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>

            <div>
              <label className="text-[11px] font-semibold text-gray-400 mb-1 block">Additional details (optional):</label>
              <textarea
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Tell us what you'd prefer instead..."
                rows={2}
                className="w-full rounded-xl bg-gray-900 border border-gray-800 p-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-800">
              <button
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                className="rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-1.5 text-xs font-bold text-white shadow"
              >
                Submit Feedback
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
