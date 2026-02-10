'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { Comment } from '@/types';

interface CommentsModalProps {
  comments: Comment[];
  newComment: string;
  onNewCommentChange: (value: string) => void;
  onAddComment: () => void;
  onClose: () => void;
  isConnected: boolean;
  isLoading?: boolean;
}

// Comment skeleton component
function CommentSkeleton() {
  return (
    <div className="flex gap-3 animate-pulse">
      <div className="w-9 h-9 rounded-full bg-white/10 flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3 bg-white/10 rounded w-20" />
        <div className="h-3 bg-white/10 rounded w-full" />
        <div className="h-3 bg-white/10 rounded w-2/3" />
      </div>
    </div>
  );
}

export default function CommentsModal({
  comments,
  newComment,
  onNewCommentChange,
  onAddComment,
  onClose,
  isConnected,
  isLoading = false,
}: CommentsModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const commentsListRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartY = useRef(0);

  // Focus trap
  useEffect(() => {
    if (!modalRef.current) return;

    const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleTabKey);
    return () => document.removeEventListener('keydown', handleTabKey);
  }, []);

  // Handle close with animation
  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(onClose, 250);
  }, [onClose]);

  // Touch drag to dismiss
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-drag-handle]')) {
      setIsDragging(true);
      dragStartY.current = e.touches[0].clientY;
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const delta = e.touches[0].clientY - dragStartY.current;
    if (delta > 0) {
      setDragY(delta);
    }
  }, [isDragging]);

  const handleTouchEnd = useCallback(() => {
    if (dragY > 150) {
      handleClose();
    } else {
      setDragY(0);
    }
    setIsDragging(false);
  }, [dragY, handleClose]);

  // Escape to close
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [handleClose]);

  // Auto-focus input when opening
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async () => {
    if (!newComment.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onAddComment();
      // Scroll to top after posting
      commentsListRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[60] pointer-events-none"
      role="dialog"
      aria-modal="true"
    >
      {/* Semi-transparent backdrop - clicking closes */}
      <div 
        className={`absolute inset-0 bg-black/40 pointer-events-auto transition-opacity duration-250 ${
          isClosing ? 'opacity-0' : 'opacity-100'
        }`}
        onClick={handleClose}
      />

      {/* Comments Panel - overlays bottom half of video like TikTok */}
      <div 
        ref={modalRef}
        className={`absolute bottom-0 left-0 right-0 pointer-events-auto transition-transform duration-250 ease-out ${
          isClosing ? 'translate-y-full' : 'translate-y-0'
        }`}
        style={{ 
          transform: isClosing ? 'translateY(100%)' : `translateY(${dragY}px)`,
          maxHeight: '60vh',
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Panel with rounded top corners */}
        <div className="bg-black/90 backdrop-blur-xl rounded-t-[20px] flex flex-col h-full max-h-[60vh]">
          {/* Drag handle */}
          <div 
            className="flex justify-center pt-2 pb-1 cursor-grab active:cursor-grabbing"
            data-drag-handle
          >
            <div className="w-9 h-1 bg-white/30 rounded-full" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-4 pb-3" data-drag-handle>
            <h2 className="text-white font-semibold text-[15px]">
              {isLoading ? 'Comments' : `${comments.length} comment${comments.length !== 1 ? 's' : ''}`}
            </h2>
            <button 
              ref={closeButtonRef}
              onClick={handleClose}
              className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors focus-visible:ring-2 focus-visible:ring-[#FF4D4D]"
              aria-label="Close comments"
            >
              <svg className="w-5 h-5 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Comments list */}
          <div 
            ref={commentsListRef}
            className="flex-1 overflow-y-auto overscroll-contain px-4 space-y-4 min-h-0"
          >
            {isLoading ? (
              <>
                <CommentSkeleton />
                <CommentSkeleton />
                <CommentSkeleton />
                <CommentSkeleton />
              </>
            ) : comments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-3">
                  <svg className="w-7 h-7 text-white/25" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <p className="text-white/50 text-sm font-medium">No comments yet</p>
                <p className="text-white/30 text-xs mt-1">Be the first to comment</p>
              </div>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="flex gap-3">
                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                    {comment.userName.charAt(0).toUpperCase()}
                  </div>
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white/80 text-[13px] font-medium truncate">
                        {comment.userName}
                      </span>
                      {comment.createdAt && (
                        <span className="text-white/30 text-xs">
                          {formatTimeAgo(comment.createdAt)}
                        </span>
                      )}
                    </div>
                    <p className="text-white text-sm leading-[1.4] mt-0.5 break-words">
                      {comment.content}
                    </p>
                  </div>
                </div>
              ))
            )}
            {/* Bottom padding for input */}
            <div className="h-2" />
          </div>

          {/* Input area */}
          <div 
            className="flex-shrink-0 px-4 py-3 border-t border-white/10 bg-black/50"
            style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
          >
            {isConnected ? (
              <div className="flex gap-3 items-center">
                {/* Avatar */}
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500/80 to-fuchsia-500/80 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                  U
                </div>
                {/* Input */}
                <div className="flex-1 flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={newComment}
                    onChange={(e) => onNewCommentChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmit();
                      }
                    }}
                    placeholder="Add comment..."
                    maxLength={500}
                    autoComplete="off"
                    disabled={isSubmitting}
                    className="flex-1 bg-white/10 rounded-full px-4 py-2 text-white text-sm placeholder:text-white/30 outline-none focus:bg-white/15 transition-colors disabled:opacity-50"
                  />
                  <button
                    onClick={handleSubmit}
                    disabled={!newComment.trim() || isSubmitting}
                    className="px-4 py-2 bg-[#FF4D4D] rounded-full text-white text-sm font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#FF3333] active:scale-95 transition-all min-w-[56px] flex items-center justify-center"
                  >
                    {isSubmitting ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      'Post'
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-white/40 text-sm text-center py-1">
                Connect wallet to comment
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper: format time ago
function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'now';
  if (diffMin < 60) return `${diffMin}m`;
  if (diffHour < 24) return `${diffHour}h`;
  if (diffDay < 7) return `${diffDay}d`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)}w`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
