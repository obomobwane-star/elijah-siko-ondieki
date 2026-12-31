import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100svh] bg-[#F1F2F4] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E7EB] rounded-2xl p-8 shadow-apple-md">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B42318] mb-2">
              Portal Notice
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827] mb-3">
              Unable to render this view
            </h1>
            <p className="text-sm text-[#6B7280] leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#111827] text-white text-sm font-medium rounded-full hover:bg-[#3156A6] transition-colors"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
