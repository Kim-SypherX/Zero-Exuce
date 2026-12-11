import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Erreur inattendue' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-white flex items-center justify-center p-6">
          <div className="max-w-sm w-full rounded-3xl bg-[#111115] border border-zinc-800 p-6 text-center space-y-4">
            <h1 className="font-display text-2xl font-extrabold uppercase text-amber-400">
              ZERO EXCUSE
            </h1>
            <p className="text-xs text-zinc-400">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

