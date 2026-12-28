import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Atlas Store UI error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-lg p-6 text-center space-y-4">
            <h1 className="text-xl font-extrabold text-slate-900">
              Atlas Store Ltd
            </h1>
            <p className="text-sm text-slate-600">
              Something went wrong while loading this view. Please reload the page to continue shopping.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs font-mono text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#FF5000] hover:bg-orange-600 text-white text-sm font-bold cursor-pointer transition-colors"
            >
              Reload Store
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
