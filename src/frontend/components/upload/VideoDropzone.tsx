'use client';

import { useState, useCallback, useRef } from 'react';

interface VideoDropzoneProps {
  onFileSelect: (file: File) => void;
  maxSizeMB?: number;
  acceptedFormats?: string[];
}

const DEFAULT_FORMATS = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];

export default function VideoDropzone({
  onFileSelect,
  maxSizeMB = 100,
  acceptedFormats = DEFAULT_FORMATS,
}: VideoDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback((file: File): boolean => {
    setError(null);

    if (!acceptedFormats.some(format => file.type.startsWith(format.split('/')[0]) || file.type === format)) {
      setError(`Invalid format. Accepted: MP4, WebM, MOV`);
      return false;
    }

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`File too large. Max size: ${maxSizeMB}MB`);
      return false;
    }

    return true;
  }, [acceptedFormats, maxSizeMB]);

  const handleFile = useCallback((file: File) => {
    if (validateFile(file)) {
      onFileSelect(file);
    }
  }, [validateFile, onFileSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleClick = () => inputRef.current?.click();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="relative">
      {/* Main dropzone */}
      <div
        onClick={handleClick}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`
          relative aspect-[9/14] max-h-[65vh] w-full cursor-pointer
          rounded-3xl border-2 border-dashed transition-all duration-300
          flex flex-col items-center justify-center overflow-hidden
          group
          ${isDragging 
            ? 'border-violet-500 bg-violet-500/10 scale-[1.02]' 
            : 'border-white/20 bg-white/5 hover:border-violet-500/50 hover:bg-violet-500/5'
          }
        `}
      >
        {/* Animated background gradient */}
        <div className={`
          absolute inset-0 opacity-0 transition-opacity duration-500
          bg-gradient-to-br from-violet-600/20 via-fuchsia-500/10 to-transparent
          ${isDragging ? 'opacity-100' : 'group-hover:opacity-50'}
        `} />

        {/* Floating particles effect */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-violet-500/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/3 right-1/4 w-24 h-24 bg-fuchsia-500/10 rounded-full blur-3xl animate-pulse delay-700" />
        </div>

        {/* Icon */}
        <div className={`
          relative z-10 w-20 h-20 rounded-2xl flex items-center justify-center mb-6
          transition-all duration-300
          ${isDragging 
            ? 'bg-violet-500 scale-110 shadow-lg shadow-violet-500/50' 
            : 'bg-white/10 group-hover:bg-violet-500/20 group-hover:scale-105'
          }
        `}>
          <svg 
            className={`w-10 h-10 transition-colors duration-300 ${isDragging ? 'text-white' : 'text-white/50 group-hover:text-violet-400'}`}
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={1.5} 
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" 
            />
          </svg>
        </div>

        {/* Text */}
        <div className="relative z-10 text-center px-6">
          <h3 className={`
            text-xl font-semibold mb-2 transition-colors duration-300
            ${isDragging ? 'text-violet-400' : 'text-white'}
          `}>
            {isDragging ? 'Drop to upload' : 'Select your video'}
          </h3>
          <p className="text-white/40 text-sm mb-4">
            Drag & drop or tap to browse
          </p>
          
          {/* File specs */}
          <div className="flex items-center justify-center gap-4 text-xs text-white/30">
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              MP4, WebM, MOV
            </span>
            <span className="w-1 h-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
              </svg>
              Max {maxSizeMB}MB
            </span>
          </div>
        </div>

        {/* Hidden input */}
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          onChange={handleInputChange}
          className="hidden"
        />
      </div>

      {/* Error message */}
      {error && (
        <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl animate-shake">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
              <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-red-400 text-sm font-medium">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
