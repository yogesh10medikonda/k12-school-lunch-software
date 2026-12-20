// src/app/error.tsx
'use client';

import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    // Wire Sentry.captureException(error) here once Sentry DSN is added
    console.error('Unhandled route error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">Something went wrong</h2>
          <p className="text-sm text-slate-600">
            An unexpected error occurred while loading this view.
            {error.digest ? ` Reference: ${error.digest}` : ''}
          </p>
        </div>
        <Button
          type="button"
          onClick={reset}
          leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
          className="bg-emerald-700 text-white hover:bg-emerald-800"
        >
          Try Again
        </Button>
      </div>
    </div>
  );
}
