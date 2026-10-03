import { Component, ReactNode } from 'react';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { Button } from '../ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Global React error boundary.
 *
 * Catches any runtime render error and shows a friendly recovery screen instead
 * of a blank white page. A "Reload" button resets the app; a "Reset demo data"
 * button clears localStorage so corrupted persisted state can't keep crashing it.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
    // Error reporting is deliberately loaded only on the exceptional path.
    // Shipping the whole monitoring SDK in the first-screen bundle made every
    // visitor pay for recovery code they almost never use.
    void import('@sentry/react')
      .then((Sentry) =>
        Sentry.captureException(error, {
          contexts: { react: { componentStack: info?.componentStack || '' } },
        })
      )
      .catch(() => {
        // ignore Sentry/network failures — never let tracking break recovery
      });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    try {
      // Remove only the app's own keys, leaving unrelated localStorage intact.
      Object.keys(localStorage)
        .filter((k) => k.startsWith('sc_'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-600/20 border border-rose-500/40 flex items-center justify-center">
            <span className="text-2xl">⚠️</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-slate-400 mt-1">
              The app hit an unexpected error. Your data is safe — try reloading.
            </p>
            {/* The raw exception text is a stack-trace fragment: useful to whoever
                is debugging, meaningless (and alarming) to a student. Dev gate only. */}
            {isDevPanelEnabled() && this.state.message ? (
              <p className="text-[11px] text-slate-500 mt-2 font-mono break-all">{this.state.message}</p>
            ) : null}
          </div>
          <div className="flex gap-3">
            <Button variant="ghost"
              onClick={this.handleReload}
              className="flex-1 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm"
            >
              Reload
            </Button>
            <Button variant="ghost"
              onClick={this.handleReset}
              className="flex-1 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-sm"
            >
              {isDevPanelEnabled() ? 'Reset demo data' : 'Reset app data'}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
