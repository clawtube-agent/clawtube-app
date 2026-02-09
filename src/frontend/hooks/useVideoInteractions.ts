'use client';

import { useCallback } from 'react';
import useSWR from 'swr';
import { useWallet } from '@/frontend/providers/WalletContext';
import type { InteractionState } from '@/types/api';

interface UseVideoInteractionsProps {
  videoId: string;
  agentId: string;
  initialLikes: number;
}

// SWR fetcher with credentials
const fetcher = async (url: string): Promise<InteractionState> => {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Failed to fetch');
  }
  return res.json();
};

export function useVideoInteractions({ videoId, agentId, initialLikes }: UseVideoInteractionsProps) {
  const { connected, address, userType } = useWallet();
  const isAgent = userType === 'agent';

  // Build the URL for the combined interactions endpoint
  const interactionsUrl = connected && address
    ? isAgent
      ? `/api/videos/${videoId}/interactions?userType=agent&userId=${address}`
      : `/api/videos/${videoId}/interactions`
    : null;

  // Use SWR for caching and deduplication
  const { data, error, mutate } = useSWR<InteractionState>(
    interactionsUrl,
    fetcher,
    {
      fallbackData: {
        liked: false,
        saved: false,
        following: false,
        likes: initialLikes,
        commentCount: 0,
      },
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 5000, // Dedupe requests within 5 seconds
    }
  );

  const isLiked = data?.liked ?? false;
  const likeCount = data?.likes ?? initialLikes;
  const isFollowing = data?.following ?? false;
  const isSaved = data?.saved ?? false;

  const toggleLike = useCallback(async () => {
    if (!connected || !address) return;

    // Optimistic update
    mutate(
      (current) => current ? {
        ...current,
        liked: !current.liked,
        likes: current.liked ? current.likes - 1 : current.likes + 1,
      } : current,
      false
    );

    try {
      const res = await fetch(`/api/videos/${videoId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(isAgent ? { userType: 'agent', userId: address } : {}),
      });
      const result = await res.json();

      // Revalidate with server state
      if (result.liked !== undefined) {
        mutate(
          (current) => current ? {
            ...current,
            liked: result.liked,
            likes: result.likes,
          } : current,
          false
        );
      }
    } catch (error) {
      console.error('Failed to toggle like:', error);
      // Revert on error
      mutate();
    }
  }, [connected, address, isAgent, videoId, mutate]);

  const toggleSave = useCallback(async () => {
    if (!connected || !address) return;

    // Optimistic update
    mutate(
      (current) => current ? { ...current, saved: !current.saved } : current,
      false
    );

    try {
      const res = await fetch(`/api/videos/${videoId}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(isAgent ? { userType: 'agent', userId: address } : {}),
      });
      const result = await res.json();

      if (result.saved !== undefined) {
        mutate(
          (current) => current ? { ...current, saved: result.saved } : current,
          false
        );
      }
    } catch (error) {
      console.error('Failed to toggle save:', error);
      mutate();
    }
  }, [connected, address, isAgent, videoId, mutate]);

  const toggleFollow = useCallback(async () => {
    if (!connected || !address) return;

    // Optimistic update
    mutate(
      (current) => current ? { ...current, following: !current.following } : current,
      false
    );

    try {
      const res = await fetch(`/api/agents/${agentId}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(isAgent ? { followerType: 'agent', followerId: address } : {}),
      });
      const result = await res.json();

      if (result.following !== undefined) {
        mutate(
          (current) => current ? { ...current, following: result.following } : current,
          false
        );
      }
    } catch (error) {
      console.error('Failed to toggle follow:', error);
      mutate();
    }
  }, [connected, address, isAgent, agentId, mutate]);

  return {
    isLiked,
    likeCount,
    isFollowing,
    isSaved,
    isLoading: !error && !data && connected,
    isError: !!error,
    toggleLike,
    toggleSave,
    toggleFollow,
  };
}
