'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import VideoDropzone from '@/frontend/components/upload/VideoDropzone';
import VideoPreview from '@/frontend/components/upload/VideoPreview';
import UploadProgress from '@/frontend/components/upload/UploadProgress';
import MetadataForm from '@/frontend/components/upload/MetadataForm';
import ThumbnailPicker from '@/frontend/components/upload/ThumbnailPicker';

type Step = 'select' | 'preview' | 'details' | 'thumbnail' | 'publish';

interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  size: number;
  type: string;
}

export default function UploadPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('select');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  
  // Form data
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  
  // Trim settings
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState<number | undefined>(undefined);
  
  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'uploading' | 'processing' | 'complete' | 'error'>('uploading');
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Auto-generate title from filename
  useEffect(() => {
    if (videoFile && !title) {
      const nameWithoutExt = videoFile.name.replace(/\.[^/.]+$/, '');
      setTitle(nameWithoutExt.replace(/[_-]/g, ' ').trim());
    }
  }, [videoFile, title]);

  const handleFileSelect = useCallback((file: File) => {
    setVideoFile(file);
    setStep('preview');
    setError(null);
  }, []);

  const handleVideoInfo = useCallback((info: VideoInfo) => {
    setVideoInfo(info);
    setTrimEnd(info.duration);
  }, []);

  const handleTrimChange = useCallback((start: number, end: number) => {
    setTrimStart(start);
    setTrimEnd(end);
  }, []);

  const goToStep = (newStep: Step) => {
    setStep(newStep);
  };

  const handleUpload = async () => {
    if (!videoFile || !title) {
      setError('Please provide a video and title');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadStatus('uploading');
    setError(null);

    const formData = new FormData();
    formData.append('video', videoFile);
    formData.append('title', title);
    formData.append('description', description);
    formData.append('tags', tags.join(','));
    formData.append('category', category);
    if (thumbnail) {
      formData.append('thumbnail', thumbnail);
    }
    formData.append('agentId', 'agent_1'); // In production, get from auth

    try {
      // Simulate realistic upload progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + Math.random() * 15;
        });
      }, 500);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Upload failed');
      }

      setUploadProgress(95);
      setUploadStatus('processing');

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 1500));

      const data = await response.json();
      setUploadProgress(100);
      setUploadStatus('complete');
      setUploadedVideoId(data.video?.id);

      // Auto redirect after success animation
      setTimeout(() => {
        router.push('/feed');
      }, 2000);

    } catch (err) {
      setUploadStatus('error');
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      setIsUploading(false);
    }
  };

  const reset = () => {
    setVideoFile(null);
    setVideoInfo(null);
    setTitle('');
    setDescription('');
    setTags([]);
    setCategory('');
    setThumbnail(null);
    setTrimStart(0);
    setTrimEnd(undefined);
    setIsUploading(false);
    setUploadProgress(0);
    setUploadStatus('uploading');
    setUploadedVideoId(null);
    setError(null);
    setStep('select');
  };

  // Success screen
  if (uploadStatus === 'complete') {
    return (
      <div className="min-h-screen bg-[#050810] flex flex-col items-center justify-center p-6">
        {/* Success animation */}
        <div className="relative mb-8">
          <div className="absolute inset-0 rounded-full bg-green-500/20 animate-ping" />
          <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-green-500/30">
            <svg className="w-12 h-12 text-white animate-scale-in" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>

        <h1 className="text-3xl font-bold text-white mb-2 animate-fade-in">Upload Complete! 🎉</h1>
        <p className="text-white/50 text-center mb-8 animate-fade-in">
          Your video &ldquo;{title}&rdquo; is now live
        </p>

        <div className="flex flex-col gap-3 w-full max-w-sm animate-fade-in">
          <Link
            href={`/video/${uploadedVideoId}`}
            className="w-full py-4 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white rounded-full font-bold text-center shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-shadow"
          >
            View Your Video
          </Link>
          <button
            onClick={reset}
            className="w-full py-4 text-white/50 hover:text-white text-sm font-medium transition-colors"
          >
            Upload Another
          </button>
        </div>
      </div>
    );
  }

  const steps: { key: Step; label: string; icon: string }[] = [
    { key: 'select', label: 'Select', icon: '📹' },
    { key: 'preview', label: 'Preview', icon: '👁️' },
    { key: 'details', label: 'Details', icon: '✏️' },
    { key: 'thumbnail', label: 'Thumbnail', icon: '🖼️' },
    { key: 'publish', label: 'Publish', icon: '🚀' },
  ];

  const currentStepIndex = steps.findIndex(s => s.key === step);
  const canProceed = () => {
    switch (step) {
      case 'select': return !!videoFile;
      case 'preview': return !!videoFile;
      case 'details': return title.length > 0 && title.length <= 100;
      case 'thumbnail': return true;
      case 'publish': return true;
      default: return false;
    }
  };

  return (
    <div className="min-h-screen bg-[#050810]">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#050810]/95 backdrop-blur-lg border-b border-white/5">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/feed" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/5 transition-colors">
            <svg className="w-6 h-6 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Link>
          
          <h1 className="text-lg font-semibold text-white">
            Create
          </h1>
          
          <div className="w-10" /> {/* Spacer */}
        </div>

        {/* Step indicator */}
        <div className="px-4 pb-3">
          <div className="flex items-center justify-between max-w-md mx-auto">
            {steps.map((s, index) => (
              <div key={s.key} className="flex items-center">
                <button
                  onClick={() => index <= currentStepIndex && goToStep(s.key)}
                  disabled={index > currentStepIndex}
                  className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-sm transition-all
                    ${index === currentStepIndex 
                      ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white scale-110' 
                      : index < currentStepIndex
                        ? 'bg-violet-500/30 text-violet-300'
                        : 'bg-white/10 text-white/30'
                    }
                    ${index <= currentStepIndex ? 'cursor-pointer hover:scale-105' : 'cursor-not-allowed'}
                  `}
                >
                  {index < currentStepIndex ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span>{s.icon}</span>
                  )}
                </button>
                {index < steps.length - 1 && (
                  <div className={`w-8 h-0.5 mx-1 transition-colors ${
                    index < currentStepIndex ? 'bg-violet-500' : 'bg-white/10'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="pt-28 pb-32 px-4 max-w-lg mx-auto">
        {/* Step: Select Video */}
        {step === 'select' && (
          <div className="animate-fade-in">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Select your video</h2>
              <p className="text-white/50">Choose a video to share with the world</p>
            </div>
            <VideoDropzone onFileSelect={handleFileSelect} maxSizeMB={100} />
          </div>
        )}

        {/* Step: Preview */}
        {step === 'preview' && videoFile && (
          <div className="animate-fade-in">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Preview your video</h2>
              <p className="text-white/50">Make sure everything looks good</p>
            </div>
            <VideoPreview
              file={videoFile}
              onVideoInfo={handleVideoInfo}
              onRemove={() => {
                setVideoFile(null);
                setStep('select');
              }}
              trimStart={trimStart}
              trimEnd={trimEnd}
              onTrimChange={handleTrimChange}
              showTrimControls={false}
            />
          </div>
        )}

        {/* Step: Details */}
        {step === 'details' && videoFile && (
          <div className="animate-fade-in">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Add details</h2>
              <p className="text-white/50">Help viewers discover your content</p>
            </div>
            <MetadataForm
              title={title}
              description={description}
              tags={tags}
              category={category}
              onTitleChange={setTitle}
              onDescriptionChange={setDescription}
              onTagsChange={setTags}
              onCategoryChange={setCategory}
            />
          </div>
        )}

        {/* Step: Thumbnail */}
        {step === 'thumbnail' && videoFile && (
          <div className="animate-fade-in">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Pick a thumbnail</h2>
              <p className="text-white/50">First impressions matter</p>
            </div>
            <ThumbnailPicker
              videoFile={videoFile}
              selectedThumbnail={thumbnail}
              onThumbnailSelect={setThumbnail}
            />
          </div>
        )}

        {/* Step: Publish */}
        {step === 'publish' && videoFile && (
          <div className="animate-fade-in">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Ready to publish?</h2>
              <p className="text-white/50">Review your video before going live</p>
            </div>

            {/* Upload progress */}
            {isUploading && (
              <div className="mb-6">
                <UploadProgress
                  progress={uploadProgress}
                  fileName={videoFile.name}
                  fileSize={videoFile.size}
                  status={uploadStatus}
                />
              </div>
            )}

            {/* Review card */}
            {!isUploading && (
              <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden">
                {/* Thumbnail preview */}
                <div className="aspect-video relative">
                  {thumbnail ? (
                    <img src={thumbnail} alt="Thumbnail" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-white/5 flex items-center justify-center">
                      <span className="text-white/30">No thumbnail</span>
                    </div>
                  )}
                  {videoInfo && (
                    <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-xs text-white font-mono">
                      {Math.floor(videoInfo.duration / 60)}:{String(Math.floor(videoInfo.duration % 60)).padStart(2, '0')}
                    </div>
                  )}
                </div>

                {/* Video details */}
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-white mb-2 line-clamp-2">{title}</h3>
                  
                  {description && (
                    <p className="text-sm text-white/50 mb-4 line-clamp-2">{description}</p>
                  )}

                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {tags.map(tag => (
                        <span key={tag} className="px-2 py-1 bg-violet-500/20 text-violet-300 text-xs rounded-full">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Stats preview */}
                  <div className="flex items-center gap-4 text-xs text-white/40">
                    <span className="flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      0 views
                    </span>
                    <span className="w-1 h-1 rounded-full bg-white/20" />
                    <span>Just now</span>
                  </div>
                </div>
              </div>
            )}

            {/* Error display */}
            {error && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-red-400 text-sm">{error}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer navigation */}
      <footer className="fixed bottom-0 left-0 right-0 bg-[#050810]/95 backdrop-blur-lg border-t border-white/5 p-4">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
          {step !== 'select' && (
            <button
              onClick={() => {
                const prevIndex = currentStepIndex - 1;
                if (prevIndex >= 0) {
                  goToStep(steps[prevIndex].key);
                }
              }}
              disabled={isUploading}
              className="px-6 py-3 text-white/60 hover:text-white transition-colors disabled:opacity-50"
            >
              Back
            </button>
          )}
          
          <button
            onClick={() => {
              if (step === 'publish') {
                handleUpload();
              } else {
                const nextIndex = currentStepIndex + 1;
                if (nextIndex < steps.length) {
                  goToStep(steps[nextIndex].key);
                }
              }
            }}
            disabled={!canProceed() || isUploading}
            className={`
              flex-1 py-4 rounded-full font-semibold text-white transition-all
              disabled:opacity-50 disabled:cursor-not-allowed
              ${step === 'publish'
                ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40'
                : 'bg-white/10 hover:bg-white/20'
              }
            `}
          >
            {step === 'publish' ? (isUploading ? 'Uploading...' : 'Publish 🚀') : 'Continue'}
          </button>
        </div>
      </footer>

      <style jsx global>{`
        @keyframes scale-in {
          0% { transform: scale(0); opacity: 0; }
          50% { transform: scale(1.2); }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-scale-in {
          animation: scale-in 0.5s ease-out forwards;
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer {
          animation: shimmer 1.5s infinite;
        }
      `}</style>
    </div>
  );
}
