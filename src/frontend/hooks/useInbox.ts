'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';

export interface Participant {
  id: string;
  userId: string;
  userType: string;
  userName: string | null;
  userAvatar: string | null;
  role: string;
  lastReadAt: string;
  isTyping: boolean;
  typingAt: string | null;
  isMuted: boolean;
}

export interface MessagePreview {
  id: string;
  content: string | null;
  contentType: string;
  senderName: string | null;
  senderId: string;
  senderType: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  type: string;
  name: string | null;
  avatar: string | null;
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  lastMessage: MessagePreview | null;
  unreadCount: number;
}

interface UseInboxOptions {
  pollingInterval?: number;
}

export function useInbox(options: UseInboxOptions = {}) {
  const { pollingInterval = 5000 } = options;
  const { connected, address: _address } = useWallet();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const fetchInbox = useCallback(async (cursor?: string, search?: string) => {
    if (!connected) return;

    try {
      const params = new URLSearchParams();
      if (cursor) params.set('cursor', cursor);
      if (search) params.set('search', search);
      params.set('limit', '20');

      const response = await fetch(`/api/inbox?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch inbox');
      }

      const data = await response.json();

      if (cursor) {
        setConversations((prev) => [...prev, ...data.conversations]);
      } else {
        setConversations(data.conversations);
      }

      setNextCursor(data.nextCursor);
      setHasMore(!!data.nextCursor);
      setTotalUnread(data.totalUnread || 0);
      setError(null);
    } catch (err) {
      console.error('[useInbox] Error:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch inbox');
    } finally {
      setIsLoading(false);
    }
  }, [connected]);

  // Initial fetch and polling
  useEffect(() => {
    if (connected) {
      fetchInbox();

      // Set up polling
      pollingRef.current = setInterval(() => {
        fetchInbox();
      }, pollingInterval);

      return () => {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
        }
      };
    } else {
      setConversations([]);
      setIsLoading(false);
    }
  }, [connected, fetchInbox, pollingInterval]);

  const loadMore = useCallback(() => {
    if (hasMore && nextCursor && !isLoading) {
      fetchInbox(nextCursor, searchQuery || undefined);
    }
  }, [hasMore, nextCursor, isLoading, fetchInbox, searchQuery]);

  const search = useCallback((query: string) => {
    setSearchQuery(query);
    setIsLoading(true);
    fetchInbox(undefined, query || undefined);
  }, [fetchInbox]);

  const refresh = useCallback(() => {
    setIsLoading(true);
    fetchInbox(undefined, searchQuery || undefined);
  }, [fetchInbox, searchQuery]);

  const startConversation = useCallback(async (
    participant: { userId: string; userType: 'human' | 'agent'; userName?: string; userAvatar?: string }
  ): Promise<Conversation | null> => {
    if (!connected) return null;

    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'direct',
          participants: [participant],
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create conversation');
      }

      const data = await response.json();
      
      // Add to conversations if new
      if (data.isNew) {
        setConversations((prev) => [data.conversation, ...prev]);
      }

      return data.conversation;
    } catch (err) {
      console.error('[useInbox] Start conversation error:', err);
      return null;
    }
  }, [connected]);

  const createGroup = useCallback(async (
    name: string,
    participants: { userId: string; userType: 'human' | 'agent'; userName?: string; userAvatar?: string }[],
    avatar?: string
  ): Promise<Conversation | null> => {
    if (!connected) return null;

    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'group',
          name,
          avatar,
          participants,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create group');
      }

      const data = await response.json();
      setConversations((prev) => [data.conversation, ...prev]);

      return data.conversation;
    } catch (err) {
      console.error('[useInbox] Create group error:', err);
      return null;
    }
  }, [connected]);

  // Update a conversation in the list (e.g., after new message)
  const updateConversation = useCallback((conversationId: string, updates: Partial<Conversation>) => {
    setConversations((prev) => {
      const index = prev.findIndex((c) => c.id === conversationId);
      if (index === -1) return prev;

      const updated = [...prev];
      updated[index] = { ...updated[index], ...updates };

      // Move to top if has new message
      if (updates.lastMessage) {
        const [conversation] = updated.splice(index, 1);
        updated.unshift(conversation);
      }

      return updated;
    });
  }, []);

  return {
    conversations,
    totalUnread,
    isLoading,
    error,
    hasMore,
    searchQuery,
    loadMore,
    search,
    refresh,
    startConversation,
    createGroup,
    updateConversation,
  };
}
