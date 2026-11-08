import React, { useEffect } from 'react';
import { AlertTriangle, RotateCcw, House } from 'lucide-react';
import { Button } from '../ui/Button';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { logger } from '../../lib/logger';

export interface ServerErrorViewProps {
  error?: Error | string | null;
  onRetry?: () => void;
  onResetAppData?: () => void;
  onGoHome?: () => void;
}

export const ServerErrorView: React.FC<ServerErrorViewProps> = ({
  error,
  onRetry,
  onResetAppData,
  onGoHome,
}) => {
  const errorSummary = typeof error === 'string' ? error : error?.message || '';

  useEffect(() => {
    if (!error) return;
    logger.error('[ServerErrorView] unhandled 500 view rendered', errorSummary);

    // TODO(kartik): Attach current AppView + institution_id tag to Sentry scope
    // here once view-level router breadcrumbs land.
    void import('@sentry/react')
      .then((Sentry) => {
        if (error instanceof Error) Sentry.captureException(error);
        else Sentry.captureMessage(String(error), 'error');
      })
      .catch(() => {
        // Never block recovery UI if ad-blockers drop Sentry ingestion
      });
  }, [error, errorSummary]);

  function handleRetryAction() {
    if (onRetry) onRetry();
    else window.location.reload();
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-5 shadow-2xl">
        <div className="w-12 h-12 mx-auto rounded-xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-rose-400" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white">500 · Something went wrong</h1>
          <p className="text-sm text-slate-400 mt-1">
            We hit an unexpected error while processing this page. Your study progress is safe — please try again.
          </p>
          {isDevPanelEnabled() && errorSummary ? (
            <p className="text-xs text-slate-500 mt-2 font-mono break-all">{errorSummary}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3 justify-center">
          <Button variant="primary" onClick={handleRetryAction} className="flex-1">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try Again</span>
          </Button>
          {onGoHome ? (
            <Button variant="secondary" onClick={onGoHome} className="flex-1">
              <House className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </Button>
          ) : null}
          {onResetAppData ? (
            <Button variant="secondary" onClick={onResetAppData} className="flex-1">
              {isDevPanelEnabled() ? 'Reset demo data' : 'Reset app data'}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
