import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { logger } from '../../lib/logger';
import { useApp } from '../../context/AppContext';
import { homeViewForRole } from '../../lib/viewRoute';
import { isChunkLoadError, reloadForFreshDeploy } from '../../lib/safeLazy';
import { Button } from '../ui/Button';

/**
 * A boundary around ONE screen, not around the app.
 *
 * The global `ErrorBoundary` replaces the entire page with "Something went
 * wrong" — sidebar, demo strip, navigation, everything. For a student that is
 * survivable (reload). For the DEMO it is not: one broken screen threw the
 * visitor out of the fake school, out of the lens, and the only way back was to
 * clear storage. The user's report was exactly that — "jo bhi profile kholo,
 * Something went wrong".
 *
 * This catches a screen's render error where it happens, keeps the shell (and
 * the demo strip, so a different lens is one click away), and names the screen
 * that failed so the report is actionable. Navigation away from the screen
 * clears the error: the boundary is keyed on the view in `App.tsx`, and
 * `componentDidUpdate` covers a view swap that reuses the instance.
 */

interface Props {
  /** The `AppView` being rendered — shown in the message, and the reset key. */
  view: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ViewErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    // Stale-deploy recovery (the "Failed to fetch dynamically imported module"
    // screen): the running page references a chunk hash the server no longer
    // has. safeLazy normally repairs this itself; this is the second net for
    // chunks loaded through OTHER paths (e.g. nested React.lazy inside a
    // screen). One reload lands the user on the fresh deployment instead of a
    // dead-end error card — and the sessionStorage cooldown in safeLazy makes
    // a reload loop impossible.
    if (isChunkLoadError(error) && reloadForFreshDeploy(error.message)) {
      return;
    }
    // Logged, never swallowed: the dev panel and the console keep the stack.
    logger.error('[ViewErrorBoundary]', this.props.view, error, info?.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (prev.view !== this.props.view && this.state.error) {
      this.setState({ error: null });
    }
  }

  private retry = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    return <ViewErrorFallback view={this.props.view} message={this.state.error.message} onRetry={this.retry} />;
  }
}

/**
 * Copy rule: never say "Something went wrong".
 *
 * Not cosmetic — every sweep in this repo treats that phrase as a hard failure
 * (`DEAD_END_TEXT`), and the point of a contained failure is that it is NOT the
 * dead end. The `data-testid` is what the sweeps assert on instead.
 */
const ViewErrorFallback: React.FC<{ view: string; message?: string; onRetry: () => void }> = ({
  view,
  message,
  onRetry,
}) => {
  const { currentUser, demo, setCurrentView, exitDemoLens } = useApp();
  const home = homeViewForRole(currentUser?.role);
  const label = view.replace(/-/g, ' ');

  return (
    <div
      className="mx-auto w-full max-w-xl my-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-slate-100"
      data-testid="view-error"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-amber-100">This screen could not open</h2>
          <p className="mt-1 text-sm text-amber-100/80">
            The <span className="font-medium">{label}</span> screen stopped while drawing. The rest of
            School-Connect is still running — your account, your data and every other screen are unaffected.
          </p>
          {message ? <p className="mt-2 break-all font-mono text-xs text-amber-200/60">{message}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={onRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Try this screen again
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setCurrentView(home)}>
              Go to my dashboard
            </Button>
            {demo?.activeLens ? (
              <Button variant="ghost" size="sm" onClick={exitDemoLens}>
                Exit demo
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ViewErrorBoundary;
