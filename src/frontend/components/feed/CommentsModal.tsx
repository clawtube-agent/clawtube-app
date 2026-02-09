'use client';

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
      <div className="w-8 h-8 rounded-full bg-gray-700" />
      <div className="flex-1 space-y-2">
        <div className="h-3 bg-gray-700 rounded w-24" />
        <div className="h-3 bg-gray-700 rounded w-3/4" />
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
  return (
    <div className="absolute inset-0 z-50 flex items-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full h-2/3 bg-gray-900 rounded-t-3xl flex flex-col">
        {/* Handle bar */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-12 h-1 bg-gray-700 rounded-full" />
        </div>
        
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
          <span className="text-white font-semibold">
            {isLoading ? 'Loading...' : `${comments.length} comments`}
          </span>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
            aria-label="Close comments"
          >
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isLoading ? (
            // Skeleton loading
            <>
              <CommentSkeleton />
              <CommentSkeleton />
              <CommentSkeleton />
              <CommentSkeleton />
              <CommentSkeleton />
            </>
          ) : comments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="text-4xl mb-3">💬</div>
              <p className="text-gray-500">No comments yet</p>
              <p className="text-gray-600 text-sm mt-1">Be the first to comment!</p>
            </div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {comment.userName.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-white text-sm font-medium truncate">
                      {comment.userName}
                    </span>
                    {comment.createdAt && (
                      <span className="text-gray-500 text-xs">
                        {formatTimeAgo(comment.createdAt)}
                      </span>
                    )}
                  </div>
                  <div className="text-gray-400 text-sm break-words">{comment.content}</div>
                </div>
              </div>
            ))
          )}
        </div>

        {isConnected ? (
          <div className="p-4 border-t border-gray-800 bg-gray-900">
            <div className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => onNewCommentChange(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && onAddComment()}
                placeholder="Add a comment..."
                maxLength={1000}
                className="flex-1 bg-gray-800 rounded-full px-4 py-2 text-white text-sm outline-none focus:ring-2 focus:ring-violet-500/50 transition-all"
              />
              <button
                onClick={onAddComment}
                disabled={!newComment.trim()}
                className="px-4 py-2 bg-violet-500 rounded-full text-white text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-violet-600 transition-colors"
              >
                Post
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 border-t border-gray-800 bg-gray-900">
            <p className="text-gray-500 text-sm text-center">
              Connect your wallet to comment
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// Helper function to format time ago
function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m`;
  if (diffHour < 24) return `${diffHour}h`;
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString();
}
