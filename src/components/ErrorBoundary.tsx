import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Portal ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7] p-6">
          <div className="max-w-md w-full bg-white border border-[#e5eae6] rounded-xl p-6 text-center shadow-sm">
            <h1 className="text-lg font-extrabold text-[#172c40] m-0 mb-2">
              Something went wrong
            </h1>
            <p className="text-xs text-[#64748b] m-0 mb-5 leading-relaxed">
              We encountered an error while loading this view. Please reload the page to try
              again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-[#008e49] hover:bg-[#00783d] text-white rounded-[7px] px-4 py-2.5 text-xs font-extrabold transition-colors"
            >
              Reload ArzePak
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
