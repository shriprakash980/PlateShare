import React, { useState } from 'react';
import {
  X,
  Star,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  Send,
  Flag
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { feedbacksApi } from '../api/feedbacksApi';

const FeedbackModal = ({ reservation, onClose, onSuccess }) => {
  const { token } = useAuth();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [issueType, setIssueType] = useState('NONE');
  const [issueDescription, setIssueDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError('');
      await feedbacksApi.create(
        {
          reservationId: reservation.id,
          rating,
          comment: comment.trim() || undefined,
          issueType,
          issueDescription: issueType !== 'NONE' ? issueDescription.trim() : undefined
        },
        token
      );
      setSuccess(true);
      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err) {
      setError(err.message || 'Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 transition-all my-8">
        {/* Header */}
        <div className="p-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-100 text-amber-700 rounded-xl">
              <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Food Rescue Feedback</h3>
              <p className="text-xs text-slate-500">Rate your experience & report any issues</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {success ? (
            <div className="text-center py-8 space-y-3">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h4 className="text-lg font-bold text-slate-900">Thank You for Your Feedback!</h4>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Your rating helps maintain high quality and trust across the PlateShare community.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Star Rating Picker */}
              <div className="text-center space-y-2">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                  Overall Experience Rating
                </label>
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 hover:scale-110 transition focus:outline-none"
                    >
                      <Star
                        className={`w-8 h-8 transition ${
                          star <= rating
                            ? 'fill-amber-400 text-amber-400 drop-shadow-sm'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-700 block">
                  {rating === 5
                    ? '⭐ 5 Stars - Outstanding Quality'
                    : rating === 4
                    ? '⭐ 4 Stars - Very Good'
                    : rating === 3
                    ? '⭐ 3 Stars - Average'
                    : rating === 2
                    ? '⭐ 2 Stars - Below Expectations'
                    : '⭐ 1 Star - Poor / Substandard'}
                </span>
              </div>

              {/* Comment Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Comments (Optional)
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share details about the packaging, temperature, and taste..."
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none resize-none transition"
                />
              </div>

              {/* Issue Reporting Section */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Flag className="w-4 h-4 text-amber-600" />
                  <span>Report an Issue (Optional)</span>
                </div>

                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 outline-none focus:border-amber-500 transition"
                >
                  <option value="NONE">No Issue (All good)</option>
                  <option value="FOOD_QUALITY">Food Quality / Spoiled</option>
                  <option value="PACKAGING">Poor Packaging / Spilled</option>
                  <option value="HYGIENE">Hygiene / Sanitation Concerns</option>
                  <option value="INCORRECT_QUANTITY">Incorrect Portion Count</option>
                  <option value="PROVIDER_UNAVAILABLE">Provider Unreachable at Counter</option>
                  <option value="OTHER">Other Reason</option>
                </select>

                {issueType !== 'NONE' && (
                  <textarea
                    value={issueDescription}
                    onChange={(e) => setIssueDescription(e.target.value)}
                    placeholder="Describe the issue in detail so admins and the provider can investigate..."
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs focus:ring-2 focus:ring-amber-500/20 outline-none resize-none transition"
                  />
                )}
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {submitting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>Submit Review</span>
                      <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default FeedbackModal;
