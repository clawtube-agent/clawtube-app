'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

interface ThumbnailPickerProps {
  videoFile: File;
  selectedThumbnail: string | null;
  onThumbnailSelect: (thumbnail: string) => void;
}

export default function ThumbnailPicker({
  videoFile,
  selectedThumbnail,
  onThumbnailSelect,
}: ThumbnailPickerProps) {
  const [generatedThumbnails, setGeneratedThumbnails] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(true);
  const [customThumbnail, setCustomThumbnail] = useState<string | null>(null);
  const customInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Generate thumbnails from video at different timestamps
  const generateThumbnails = useCallback(async () => {
    setIsGenerating(true);
    const video = document.createElement('video');
    video.src = URL.createObjectURL(videoFile);
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.preload = 'metadata';

    await new Promise<void>((resolve) => {
      video.onloadedmetadata = () => resolve();
    });

    const duration = video.duration;
    const timestamps = [
      duration * 0.1,  // 10% into video
      duration * 0.33, // 1/3 into video
      duration * 0.5,  // Middle
      duration * 0.66, // 2/3 into video
    ].slice(0, 3); // Just 3 thumbnails

    const thumbnails: string[] = [];
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas dimensions for thumbnail
    const aspectRatio = video.videoWidth / video.videoHeight;
    canvas.width = 320;
    canvas.height = 320 / aspectRatio;

    for (const timestamp of timestamps) {
      video.currentTime = timestamp;
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
      });

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      thumbnails.push(dataUrl);
    }

    setGeneratedThumbnails(thumbnails);
    if (thumbnails.length > 0 && !selectedThumbnail) {
      onThumbnailSelect(thumbnails[0]);
    }
    setIsGenerating(false);
    URL.revokeObjectURL(video.src);
  }, [videoFile, selectedThumbnail, onThumbnailSelect]);

  useEffect(() => {
    generateThumbnails();
  }, [generateThumbnails]);

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setCustomThumbnail(result);
      onThumbnailSelect(result);
    };
    reader.readAsDataURL(file);
  };

  const allThumbnails = customThumbnail 
    ? [customThumbnail, ...generatedThumbnails]
    : generatedThumbnails;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold uppercase tracking-wider text-white/40">
          Choose Thumbnail
        </label>
        <button
          onClick={() => customInputRef.current?.click()}
          className="text-xs text-violet-400 hover:text-violet-300 transition-colors flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Upload custom
        </button>
      </div>

      {/* Hidden file input */}
      <input
        ref={customInputRef}
        type="file"
        accept="image/*"
        onChange={handleCustomUpload}
        className="hidden"
      />

      {/* Hidden canvas for thumbnail generation */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Thumbnail grid */}
      {isGenerating ? (
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="aspect-video rounded-xl bg-white/5 animate-pulse flex items-center justify-center"
            >
              <div className="w-6 h-6 border-2 border-white/20 border-t-violet-500 rounded-full animate-spin" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {allThumbnails.map((thumb, index) => (
            <button
              key={index}
              onClick={() => onThumbnailSelect(thumb)}
              className={`
                relative aspect-video rounded-xl overflow-hidden transition-all
                ${selectedThumbnail === thumb 
                  ? 'ring-2 ring-violet-500 ring-offset-2 ring-offset-[#050810] scale-105' 
                  : 'opacity-70 hover:opacity-100'
                }
              `}
            >
              <img
                src={thumb}
                alt={`Thumbnail ${index + 1}`}
                className="w-full h-full object-cover"
              />
              {customThumbnail && index === 0 && (
                <div className="absolute top-1 right-1 px-1.5 py-0.5 bg-violet-500/90 text-white text-[10px] font-bold rounded">
                  Custom
                </div>
              )}
              {selectedThumbnail === thumb && (
                <div className="absolute inset-0 bg-violet-500/20 flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full bg-violet-500 flex items-center justify-center">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Regenerate button */}
      {!isGenerating && (
        <button
          onClick={generateThumbnails}
          className="w-full py-2 text-sm text-white/40 hover:text-white/60 transition-colors flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Generate new options
        </button>
      )}
    </div>
  );
}
