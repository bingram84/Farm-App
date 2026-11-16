import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';
import { reportError } from '../utils/errorReporting';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught Error in QK Farm Management:', error, errorInfo);
    reportError(error, 'ui', 'react-error-boundary');
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearAndReload = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {}
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090b0e] text-white flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#0d0f14] border border-stone-800 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
              <AlertTriangle className="w-7 h-7 stroke-[2.5]" />
            </div>

            <div>
              <h2 className="text-lg font-black text-white">QK Farm Management</h2>
              <p className="text-xs text-stone-400 mt-1.5 leading-relaxed">
                The application encountered an unexpected startup issue. You can reload the screen or clear local cache to recover instantly.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 bg-stone-900 rounded-xl border border-stone-800 text-left font-mono text-[11px] text-rose-300 break-words max-h-24 overflow-y-auto">
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                onClick={this.handleReload}
                className="flex-1 px-4 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black rounded-xl text-xs transition-all flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload App</span>
              </button>
              <button
                onClick={this.handleClearAndReload}
                className="flex-1 px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 border border-stone-700"
              >
                <Trash2 className="w-4 h-4 text-rose-400" />
                <span>Reset Cache</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
