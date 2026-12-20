// src/components/shared/feedback-widget.tsx
'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { MessageSquarePlus, X, CheckCircle2, Star } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useRole } from '@/lib/auth/roles';
import { logProductEvent } from '@/lib/analytics';
import { Button } from '@/components/ui/button';

type FeedbackCategory = 'bug' | 'feature' | 'usability' | 'general';

export function FeedbackWidget() {
  const pathname = usePathname() || '/';
  const { activeRole } = useRole();

  const [open, setOpen] = React.useState(false);
  const [category, setCategory] = React.useState<FeedbackCategory>('usability');
  const [rating, setRating] = React.useState<number>(5);
  const [message, setMessage] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError('Please write at least 5 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await apiClient('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          category,
          rating,
          message: trimmed,
          pagePath: pathname,
          role: activeRole,
        }),
      });
      void logProductEvent('feedback_submitted', {
        role: activeRole,
        path: pathname,
        meta: { category, rating },
      });
      setSubmitted(true);
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not send feedback right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSubmitted(false);
          setError('');
          setOpen(true);
        }}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-900/25 transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 motion-reduce:transition-none"
      >
        <MessageSquarePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Feedback</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!submitting) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="nk-feedback-title"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 id="nk-feedback-title" className="text-base font-bold text-slate-900">
                Share Feedback
              </h2>
              <button
                type="button"
                aria-label="Close feedback modal"
                onClick={() => setOpen(false)}
                disabled={submitting}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {submitted ? (
              <div className="space-y-3 p-6 text-center">
                <CheckCircle2
                  className="mx-auto h-10 w-10 text-emerald-600"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-900">
                  Thanks — your feedback has been saved.
                </p>
                <Button type="button" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 p-5">
                {error && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
                  >
                    {error}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="nk-fb-category"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Category
                  </label>
                  <select
                    id="nk-fb-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="usability">Usability</option>
                    <option value="bug">Bug report</option>
                    <option value="feature">Feature request</option>
                    <option value="general">General</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-700">
                    Experience Rating
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`Rate ${value} out of 5`}
                        aria-pressed={rating === value}
                        onClick={() => setRating(value)}
                        className={`rounded-xl border p-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 motion-reduce:transition-none ${
                          value <= rating
                            ? 'border-amber-300 bg-amber-50 text-amber-500'
                            : 'border-slate-200 text-slate-300 hover:text-slate-400'
                        }`}
                      >
                        <Star
                          className="h-4 w-4"
                          fill={value <= rating ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="nk-fb-message"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Message
                  </label>
                  <textarea
                    id="nk-fb-message"
                    rows={4}
                    maxLength={1000}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="What worked well or needs fixing on this page?"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Sending...' : 'Send Feedback'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
