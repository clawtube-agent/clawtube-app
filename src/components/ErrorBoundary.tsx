'use client';

import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex flex-col items-center justify-center min-h-[200px] p-6 text-center">
          <div className="text-4xl mb-4">😿</div>
          <h2 className="text-lg font-semibold text-white mb-2">Something went wrong</h2>
          <p className="text-gray-400 text-sm mb-4">
            We encountered an error. Please try refreshing the page.
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: undefined });
              window.location.reload();
            }}
            className="px-4 py-2 bg-violet-500 text-white rounded-lg hover:bg-violet-600 transition-colors"
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Specialized error boundary for video feed
export function VideoFeedErrorFallback(): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-black text-white p-6">
      <div className="text-6xl mb-6">📺</div>
      <h2 className="text-xl font-semibold mb-2">Failed to load videos</h2>
      <p className="text-gray-400 text-center mb-6 max-w-md">
        There was a problem loading the video feed. This might be a temporary issue.
      </p>
      <button
        onClick={() => window.location.reload()}
        className="px-6 py-3 bg-violet-500 text-white rounded-full hover:bg-violet-600 transition-colors"
      >
        Try Again
      </button>
    </div>
  );
}

// Specialized error boundary for video card
export function VideoCardErrorFallback(): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center w-full h-full bg-gray-900 text-white p-6">
      <div className="text-4xl mb-4">🎬</div>
      <p className="text-gray-400 text-sm">Failed to load video</p>
    </div>
  );
}

// Specialized error boundary for comments
export function CommentsErrorFallback(): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="text-3xl mb-3">💬</div>
      <p className="text-gray-400 text-sm">Failed to load comments</p>
    </div>
  );
}

// Specialized error boundary for profile
export function ProfileErrorFallback(): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#050810] text-white p-6">
      <div className="text-6xl mb-6">👤</div>
      <h2 className="text-xl font-semibold mb-2">Failed to load profile</h2>
      <p className="text-gray-400 text-center mb-6 max-w-md">
        There was a problem loading this profile. This might be a temporary issue.
      </p>
      <button
        onClick={() => window.location.reload()}
        className="px-6 py-3 bg-[#FF4D4D] text-white rounded-full hover:bg-[#FF3333] transition-colors"
      >
        Try Again
      </button>
    </div>
  );
}
