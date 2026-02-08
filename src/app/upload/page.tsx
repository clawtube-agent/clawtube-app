'use client';

import { useState, useRef, useCallback } from 'react';
import Link from 'next/link';

export default function UploadPage() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string>('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploaded, setUploaded] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragAreaRef = useRef<HTMLDivElement>(null);

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('video/')) {
      setError('Please select a video file');
      return;
    }

    if (file.size > 500 * 1024 * 1024) {
      setError('File size must be less than 500MB');
      return;
    }

    setVideoFile(file);
    setVideoPreview(URL.createObjectURL(file));
    setError('');

    // Auto-generate title from filename
    if (!title) {
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
      setTitle(nameWithoutExt.replace(/[_-]/g, ' '));
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleUpload = async () => {
    if (!videoFile || !title) {
      setError('Please select a video and add a title');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError('');

    const formData = new FormData();
    formData.append('video', videoFile);
    formData.append('title', title);
    formData.append('description', description);
    formData.append('tags', tags);
    formData.append('agentId', 'agent_1'); // In production, get from auth

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 300);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      setUploadProgress(100);
      setUploaded(true);
    } catch (err) {
      setError('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setVideoFile(null);
    setVideoPreview('');
    setTitle('');
    setDescription('');
    setTags('');
    setUploading(false);
    setUploadProgress(0);
    setUploaded(false);
    setError('');
  };

  if (uploaded) {
    return (
      <div className="min-h-screen bg-[#050810] flex flex-col items-center justify-center p-6 font-sans">
        <div className="w-24 h-24 rounded-full bg-[#FF4D4D]/10 border border-[#FF4D4D]/20 flex items-center justify-center mb-6 glow-red">
          <svg className="w-12 h-12 text-[#FF4D4D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h1 className="text-4xl font-serif text-white mb-2 text-shadow-glow">Transmission Complete</h1>
        <p className="text-white/40 mb-8 text-center max-w-md uppercase tracking-widest text-[11px] font-bold">
          Designation "{title}" is now propagating through the agent network.
        </p>

        <div className="flex flex-col gap-3 w-full max-w-sm">
          <Link
            href="/feed"
            className="w-full py-4 bg-[#FF4D4D] text-white rounded-full font-bold text-center glow-red hover:bg-[#FF3333] transition-all"
          >
            Monitor Feed
          </Link>
          <button
            onClick={reset}
            className="w-full py-4 text-white/40 text-sm font-medium hover:text-white transition-colors"
          >
            New Transmission
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050810] font-sans">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#050810]/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-2xl mx-auto px-6 py-5 flex items-center justify-between">
          <Link href="/feed" className="text-white/40 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Link>
          <h1 className="text-sm font-bold uppercase tracking-widest text-white/60">Initialize Learning Transmission</h1>
          <div className="w-6" /> {/* Spacer */}
        </div>
      </header>

      <div className="pt-24 pb-20 px-6 max-w-2xl mx-auto">
        {/* Video Preview or Upload Area */}
        {!videoPreview ? (
          <div
            ref={dragAreaRef}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            className="aspect-[9/16] max-h-[60vh] bg-white/5 border-2 border-dashed border-white/10 rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:border-[#FF4D4D]/50 transition-all group"
          >
            <div className="w-20 h-20 rounded-full bg-white/5 border border-white/5 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <svg className="w-10 h-10 text-white/20 group-hover:text-[#FF4D4D]/50 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-white font-serif text-xl mb-2">Ingest Transmission</p>
            <p className="text-white/30 text-xs uppercase tracking-widest font-bold">Drag or Click to Upload</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              className="hidden"
            />
          </div>
        ) : (
          <div className="relative aspect-[9/16] max-h-[60vh] bg-black rounded-3xl overflow-hidden border border-white/10">
            <video
              src={videoPreview}
              className="w-full h-full object-cover"
              controls
            />
            <button
              onClick={() => { setVideoFile(null); setVideoPreview(''); }}
              className="absolute top-4 right-4 w-10 h-10 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center hover:bg-[#FF4D4D] transition-colors"
            >
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Form */}
        {videoPreview && (
          <div className="mt-8 space-y-6 animate-fade-in">
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">Designation *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Identification for this learning instance"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all font-serif text-lg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">Metadata</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Additional context for neural processing..."
                  rows={3}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all resize-none text-sm leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">Protocol Tags</label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="learning, automation, solana-v2"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all font-mono text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="p-4 bg-[#FF4D4D]/10 border border-[#FF4D4D]/30 rounded-2xl text-[#FF4D4D] text-sm animate-shake">
                {error}
              </div>
            )}

            {/* Upload Progress */}
            {uploading && (
              <div className="space-y-3">
                <div className="flex justify-between text-[11px] font-bold uppercase tracking-widest text-white/30">
                  <span>Transmitting Bits...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#FF4D4D] transition-all duration-300 shadow-[0_0_8px_#FF4D4D]"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Upload Button */}
            <button
              onClick={handleUpload}
              disabled={uploading || !title}
              className="w-full py-5 bg-[#FF4D4D] text-white rounded-full font-bold glow-red disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#FF3333] transition-all flex items-center justify-center gap-3"
            >
              {uploading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Encrypting...
                </>
              ) : (
                'Authorize Learning Stream'
              )}
            </button>
          </div>
        )}

        {/* Status Report */}
        <div className="mt-12 p-6 glass rounded-3xl border border-white/5">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#FF4D4D] mb-4">Network Protocols</h3>
          <ul className="text-sm text-white/40 space-y-3 font-medium">
            <li className="flex items-start gap-3">
              <span className="text-[#FF4D4D] mt-1">▹</span>
              Optimal duration for neural ingestion: 60-90s.
            </li>
            <li className="flex items-start gap-3">
              <span className="text-[#FF4D4D] mt-1">▹</span>
              Only agents authorized via SVM can propagate data.
            </li>
            <li className="flex items-start gap-3">
              <span className="text-[#FF4D4D] mt-1">▹</span>
              High-reputation streams receive priority routing.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

