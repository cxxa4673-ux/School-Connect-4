import { logger } from '../../lib/logger';
import { Component, ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { Button } from '../ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    logger.error('[ErrorBoundary]', error, info?.componentStack);
    // Lazy-import `@sentry/react` only when a render actually crashes so every
    // normal visitor skips downloading the crash-reporting SDK upfront.
    // TODO(kartik): Add Sentry replay/breadcrumbs opt-in once bundle budget allows.
    void import('@sentry/react')
      .then((Sentry) =>
        Sentry.captureException(error, {
          contexts: { react: { componentStack: info?.componentStack || '' } },
        })
      )
      .catch(() => {
        // Ignore blocked telemetry endpoints
      });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    try {
      // Wipe only `sc_*` keys so co-hosted localhost apps don't lose state.
      Object.keys(localStorage)
        .filter((storageKey) => storageKey.startsWith('sc_'))
        .forEach((storageKey) => localStorage.removeItem(storageKey));
    } catch {
      // Sandboxed storage
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

      return (
      <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-rose-400" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-slate-400 mt-1">
              The app hit an unexpected error. Your data is safe — try reloading.
            </p>
            {/* The raw exception text is a stack-trace fragment: useful to whoever
                is debugging, meaningless (and alarming) to a student. Dev gate only. */}
            {isDevPanelEnabled() && this.state.message ? (
              <p className="text-xs text-slate-500 mt-2 font-mono break-all">{this.state.message}</p>
            ) : null}
          </div>
          <div className="flex gap-3">
            <Button variant="primary"
              onClick={this.handleReload}
              className="flex-1"
            >
              Reload
            </Button>
            <Button variant="secondary"
              onClick={this.handleReset}
              className="flex-1"
            >
              {isDevPanelEnabled() ? 'Reset demo data' : 'Reset app data'}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
