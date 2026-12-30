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
        <div className="min-h-screen bg-[#F5F7FC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E9F2] rounded-xl p-8 shadow-sm">
            <p className="text-xs uppercase tracking-[0.18em] text-[#E6007E] font-semibold mb-2">
              Portal Notice
            </p>
            <h1 className="text-3xl font-semibold text-[#071B63] mb-3">
              Unable to render this view
            </h1>
            <p className="text-sm text-[#68738A] leading-relaxed mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1554C7] text-white text-sm font-medium rounded-lg hover:bg-[#071B63] transition-colors"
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
