import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("UI Error caught by boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center text-white z-[9999] p-8">
          <ShieldAlert className="w-16 h-16 text-red-500 mb-4 animate-bounce" />
          <h1 className="text-2xl font-bold font-mono tracking-widest text-red-400 mb-2">SYSTEM FAILURE DETECTED</h1>
          <p className="text-sm text-slate-400 font-mono max-w-lg text-center mb-6">
            The DroneX visual interface encountered an unexpected graphics fault. 
            Please refresh the application or reset the simulation.
          </p>
          <div className="bg-red-950/40 border border-red-900/50 p-4 rounded-xl text-xs font-mono text-red-300 w-full max-w-lg overflow-auto">
            {this.state.error?.message}
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="mt-6 px-6 py-2 bg-red-600 hover:bg-red-500 text-white font-bold font-mono rounded-lg transition-colors"
          >
            REBOOT SYSTEM
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
