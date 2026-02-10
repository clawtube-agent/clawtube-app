'use client';

import { useEffect, useState } from 'react';

interface UploadProgressProps {
  progress: number;
  fileName: string;
  fileSize: number;
  status: 'uploading' | 'processing' | 'complete' | 'error';
  onCancel?: () => void;
}

export default function UploadProgress({
  progress,
  fileName,
  fileSize,
  status,
  onCancel,
}: UploadProgressProps) {
  const [displayProgress, setDisplayProgress] = useState(0);

  // Smooth progress animation
  useEffect(() => {
    const timer = setTimeout(() => {
      setDisplayProgress(progress);
    }, 50);
    return () => clearTimeout(timer);
  }, [progress]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getStatusText = () => {
    switch (status) {
      case 'uploading':
        return 'Uploading...';
      case 'processing':
        return 'Processing video...';
      case 'complete':
        return 'Upload complete!';
      case 'error':
        return 'Upload failed';
      default:
        return 'Uploading...';
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'complete':
        return 'text-green-400';
      case 'error':
        return 'text-red-400';
      default:
        return 'text-white/60';
    }
  };

  return (
    <div className="w-full p-5 bg-white/5 border border-white/10 rounded-2xl backdrop-blur-sm">
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className={`
          w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0
          ${status === 'complete' 
            ? 'bg-green-500/20' 
            : status === 'error'
              ? 'bg-red-500/20'
              : 'bg-violet-500/20'
          }
        `}>
          {status === 'complete' ? (
            <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          ) : status === 'error' ? (
            <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : status === 'processing' ? (
            <div className="relative">
              <svg className="w-6 h-6 text-violet-400 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
          ) : (
            <svg className="w-6 h-6 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <p className="text-white font-medium truncate pr-4">{fileName}</p>
            {onCancel && status === 'uploading' && (
              <button
                onClick={onCancel}
                className="text-white/40 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between mb-3">
            <span className={`text-sm ${getStatusColor()}`}>{getStatusText()}</span>
            <span className="text-xs text-white/40">{formatSize(fileSize)}</span>
          </div>

          {/* Progress bar */}
          {status !== 'error' && (
            <div className="relative h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`
                  absolute inset-y-0 left-0 rounded-full transition-all duration-500 ease-out
                  ${status === 'complete' 
                    ? 'bg-green-500' 
                    : 'bg-gradient-to-r from-violet-500 to-fuchsia-500'
                  }
                `}
                style={{ width: `${displayProgress}%` }}
              />
              {status === 'uploading' && (
                <div 
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"
                  style={{ width: `${displayProgress}%` }}
                />
              )}
            </div>
          )}

          {/* Percentage */}
          {status !== 'error' && status !== 'complete' && (
            <div className="mt-2 flex justify-end">
              <span className="text-xs font-mono text-white/50">{Math.round(displayProgress)}%</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
