import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  componentStack: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, componentStack: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.setState({ error, componentStack: info.componentStack ?? null });
    console.error('[PadForge ErrorBoundary]', error, info);
  }

  private handleResetStorage = () => {
    try {
      localStorage.removeItem('padforge_profiles_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-2xl border border-rose-500/35 bg-zinc-900 p-6 shadow-2xl space-y-4">
          <div className="space-y-1">
            <h1 className="text-base font-semibold text-rose-300">
              PadForge encountered a UI error
            </h1>
            <p className="text-xs text-zinc-400">
              Your macropad was not harmed. Copy the error details below so we can fix it.
            </p>
          </div>
          <pre className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-rose-200 overflow-x-auto whitespace-pre-wrap break-words max-h-60">
            {this.state.error.message}
            {this.state.error.stack ? `\n\n${this.state.error.stack}` : ''}
            {this.state.componentStack ? `\n\nComponent stack:${this.state.componentStack}` : ''}
          </pre>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleResetStorage}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 cursor-pointer"
            >
              Reset Saved Profiles &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
