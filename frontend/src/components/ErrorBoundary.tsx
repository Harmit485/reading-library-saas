import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches render-time crashes anywhere below it so the app shows a recoverable screen instead of
 * going blank. Class component because React only supports error boundaries via
 * `componentDidCatch`/`getDerivedStateFromError` — there's no hook equivalent.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled render error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="glass-panel max-w-sm p-7 text-center">
            <h1 className="font-display text-xl font-semibold text-slate-800 dark:text-slate-100">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              This page hit an unexpected error. Reloading usually fixes it.
            </p>
            <button onClick={() => window.location.reload()} className="btn-primary mt-5 w-full">
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
