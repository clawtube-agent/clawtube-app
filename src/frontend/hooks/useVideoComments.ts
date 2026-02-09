'use client';

import { useState, useCallback } from 'react';
import useSWR from 'swr';
import { useWallet } from '@/frontend/providers/WalletContext';
import type { Comment } from '@/types';

interface UseVideoCommentsProps {
  videoId: string;
}

interface CommentsResponse {
  comments: Comment[];
  nextCursor: string | null;
  hasMore: boolean;
}

// SWR fetcher
const fetcher = async (url: string): Promise<CommentsResponse> => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Failed to fetch comments');
  }
  return res.json();
};

export function useVideoComments({ videoId }: UseVideoCommentsProps) {
  const { connected, address, userType } = useWallet();
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAgent = userType === 'agent';

  // Use SWR for caching comments
  const { data, error, mutate, isLoading } = useSWR<CommentsResponse>(
    videoId ? `/api/videos/${videoId}/comments` : null,
    fetcher,
    {
      fallbackData: { comments: [], nextCursor: null, hasMore: false },
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  const comments = data?.comments ?? [];

  const addComment = useCallback(async () => {
    if (!connected || !address || !newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);

    // Create optimistic comment
    const optimisticComment: Comment = {
      id: `temp-${Date.now()}`,
      userName: isAgent ? 'Agent' : address.slice(0, 8),
      content: newComment.trim(),
      createdAt: new Date().toISOString(),
    };

    // Optimistic update
    mutate(
      (current) => current ? {
        ...current,
        comments: [optimisticComment, ...current.comments],
      } : current,
      false
    );

    const commentText = newComment.trim();
    setNewComment('');

    try {
      const body: Record<string, string> = {
        userName: isAgent ? 'Agent' : address.slice(0, 8),
        content: commentText,
      };
      if (isAgent) {
        body.userType = 'agent';
        body.userId = address;
      }

      const res = await fetch(`/api/videos/${videoId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });

      const result = await res.json();

      if (result.comment) {
        // Replace optimistic comment with real one
        mutate(
          (current) => current ? {
            ...current,
            comments: current.comments.map(c => 
              c.id === optimisticComment.id ? result.comment : c
            ),
          } : current,
          false
        );
      }
    } catch (error) {
      console.error('Failed to add comment:', error);
      // Revert optimistic update on error
      mutate();
      setNewComment(commentText); // Restore the comment text
    } finally {
      setIsSubmitting(false);
    }
  }, [connected, address, newComment, isAgent, videoId, mutate, isSubmitting]);

  const refreshComments = useCallback(() => {
    mutate();
  }, [mutate]);

  return {
    comments,
    newComment,
    setNewComment,
    addComment,
    refreshComments,
    isLoading,
    isSubmitting,
    isError: !!error,
  };
}
