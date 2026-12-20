
'use client';

// Handles unexpected errors in the NutriKitchen application.

import * as React from 'react';
import * as Sentry from '@sentry/nextjs';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Prevent repeated automatic reloads if a deployment chunk is still unavailable.
const CHUNK_RELOAD_KEY = 'nutrikitchen_chunk_reload_attempted';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    // Report the error to Sentry for monitoring and debugging.
    Sentry.captureException(error);

    // Identify common JavaScript chunk-loading errors after deployments.
    const isChunkLoadError =
      error.name === 'ChunkLoadError' ||
      /Loading chunk .* failed|ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
        error.message
      );

    if (isChunkLoadError) {
      try {
        // Reload only once per browser tab to avoid an infinite reload loop.
        if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, 'true');
          window.location.reload();
          return;
        }
      } catch {
        // If session storage is unavailable, leave recovery to the Try Again button.
      }
    }

    // Keep a local console record for debugging.
    console.error('Unhandled route error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4 rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900">
            Something went wrong
          </h2>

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
