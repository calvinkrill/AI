/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ReactNode } from 'react';
import { JarvisUI } from './components/JarvisUI';

export default function App() {
  return (
    <main className="min-h-screen">
      <ErrorBoundary>
        <JarvisUI />
      </ErrorBoundary>
    </main>
  );
}

class ErrorBoundary extends Component<{ children?: ReactNode }, { hasError: boolean; message?: string }> {
  constructor(props: { children?: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: undefined };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, message: String(error?.message || 'Unknown error') };
  }
  componentDidCatch(error: any, info: any) {
    console.error('An error occurred in the <JarvisUI> component.', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-jarvis-dark text-white flex items-center justify-center p-6">
          <div className="glass-panel max-w-md w-full p-6 text-center">
            <h1 className="font-display text-lg uppercase tracking-widest text-jarvis-blue mb-2">System Fault</h1>
            <p className="text-[11px] font-mono text-white/60 mb-4">
              {this.state.message}
            </p>
            <button
              className="w-full py-2 rounded bg-jarvis-blue/10 border border-jarvis-blue/30 text-[10px] font-display text-jarvis-blue uppercase tracking-widest hover:bg-jarvis-blue/20 transition-colors"
              onClick={() => {
                this.setState({ hasError: false, message: undefined });
                location.reload();
              }}
            >
              Reload Interface
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
