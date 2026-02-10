'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import type { Conversation } from './useInbox';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderType: string;
  senderName: string | null;
  senderAvatar: string | null;
  content: string | null;
  contentType: string;
  mediaUrl: string | null;
  mediaCid: string | null;
  mediaMimeType: string | null;
  mediaSize: number | null;
  replyToId: string | null;
  replyTo: Message | null;
  metadata: string | null;
  isEdited: boolean;
  editedAt: string | null;
  isDeleted: boolean;
  createdAt: string;
  readBy: { userId: string; userType: string; readAt: string }[];
}

interface UseConversationOptions {
  pollingInterval?: number;
}

export function useConversation(conversationId: string | null, options: UseConversationOptions = {}) {
  const { pollingInterval = 3000 } = options;
  const { connected, address, userType } = useWallet();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastMessageIdRef = useRef<string | null>(null);

  // Fetch conversation details
  const fetchConversation = useCallback(async () => {
    if (!connected || !conversationId) return;

    try {
      const response = await fetch(`/api/conversations/${conversationId}`);
      if (!response.ok) throw new Error('Failed to fetch conversation');

      const data = await response.json();
      setConversation(data.conversation);
    } catch (err) {
      console.error('[useConversation] Fetch error:', err);
    }
  }, [connected, conversationId]);

  // Fetch messages
  const fetchMessages = useCallback(async (before?: string) => {
    if (!connected || !conversationId) return;

    try {
      const params = new URLSearchParams();
      if (before) params.set('before', before);
      params.set('limit', '50');

      const response = await fetch(`/api/conversations/${conversationId}/messages?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch messages');

      const data = await response.json();

      if (before) {
        setMessages((prev) => [...data.messages, ...prev]);
      } else {
        setMessages(data.messages);
        // Track last message for polling
        if (data.messages.length > 0) {
          lastMessageIdRef.current = data.messages[data.messages.length - 1].id;
        }
      }

      setHasMore(data.hasMore);
      setError(null);
    } catch (err) {
      console.error('[useConversation] Messages error:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch messages');
    } finally {
      setIsLoading(false);
    }
  }, [connected, conversationId]);

  // Poll for new messages
  const pollNewMessages = useCallback(async () => {
    if (!connected || !conversationId || !lastMessageIdRef.current) return;

    try {
      const params = new URLSearchParams();
      params.set('after', lastMessageIdRef.current);
      params.set('limit', '50');

      const response = await fetch(`/api/conversations/${conversationId}/messages?${params.toString()}`);
      if (!response.ok) return;

      const data = await response.json();

      if (data.messages.length > 0) {
        setMessages((prev) => [...prev, ...data.messages]);
        lastMessageIdRef.current = data.messages[data.messages.length - 1].id;
        
        // Mark as read
        markAsRead();
      }
    } catch (err) {
      console.error('[useConversation] Poll error:', err);
    }
  }, [connected, conversationId]);

  // Initial fetch
  useEffect(() => {
    if (conversationId && connected) {
      setIsLoading(true);
      fetchConversation();
      fetchMessages();

      // Set up polling
      pollingRef.current = setInterval(() => {
        pollNewMessages();
        fetchConversation(); // Also refresh typing indicators
      }, pollingInterval);

      return () => {
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
        }
      };
    } else {
      setConversation(null);
      setMessages([]);
      setIsLoading(false);
    }
  }, [conversationId, connected, fetchConversation, fetchMessages, pollNewMessages, pollingInterval]);

  // Load more messages
  const loadMore = useCallback(() => {
    if (hasMore && messages.length > 0 && !isLoading) {
      fetchMessages(messages[0].id);
    }
  }, [hasMore, messages, isLoading, fetchMessages]);

  // Send message
  const sendMessage = useCallback(async (
    content: string,
    options: {
      contentType?: string;
      mediaUrl?: string;
      mediaCid?: string;
      mediaMimeType?: string;
      mediaSize?: number;
      replyToId?: string;
      metadata?: Record<string, unknown>;
    } = {}
  ): Promise<Message | null> => {
    if (!connected || !conversationId) return null;

    setIsSending(true);

    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          ...options,
        }),
      });

      if (!response.ok) throw new Error('Failed to send message');

      const data = await response.json();
      
      // Add to messages
      setMessages((prev) => [...prev, data.message]);
      lastMessageIdRef.current = data.message.id;

      return data.message;
    } catch (err) {
      console.error('[useConversation] Send error:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
      return null;
    } finally {
      setIsSending(false);
    }
  }, [connected, conversationId]);

  // Mark as read
  const markAsRead = useCallback(async () => {
    if (!connected || !conversationId) return;

    try {
      await fetch(`/api/conversations/${conversationId}/read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } catch (err) {
      console.error('[useConversation] Mark read error:', err);
    }
  }, [connected, conversationId]);

  // Update typing indicator
  const setTyping = useCallback(async (isTyping: boolean) => {
    if (!connected || !conversationId) return;

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    try {
      await fetch(`/api/conversations/${conversationId}/typing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isTyping }),
      });

      // Auto-clear typing after 5 seconds
      if (isTyping) {
        typingTimeoutRef.current = setTimeout(() => {
          setTyping(false);
        }, 5000);
      }
    } catch (err) {
      console.error('[useConversation] Typing error:', err);
    }
  }, [connected, conversationId]);

  // Cleanup typing timeout
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  // Get other participants (not current user)
  const otherParticipants = useMemo(() => {
    if (!conversation || !address) return [];
    return conversation.participants.filter(
      (p) => !(p.userId === address && p.userType === userType)
    );
  }, [conversation, address, userType]);

  // Get typing users
  const typingUsers = useMemo(() => {
    if (!conversation || !address) return [];
    return conversation.participants.filter(
      (p) => p.isTyping && !(p.userId === address && p.userType === userType)
    );
  }, [conversation, address, userType]);

  // Get display name for conversation
  const displayName = useMemo(() => {
    if (!conversation) return '';
    if (conversation.type === 'group') return conversation.name || 'Group';
    if (otherParticipants.length > 0) {
      return otherParticipants[0].userName || otherParticipants[0].userId.slice(0, 8);
    }
    return 'Conversation';
  }, [conversation, otherParticipants]);

  // Get display avatar for conversation
  const displayAvatar = useMemo(() => {
    if (!conversation) return null;
    if (conversation.type === 'group') return conversation.avatar;
    if (otherParticipants.length > 0) {
      return otherParticipants[0].userAvatar;
    }
    return null;
  }, [conversation, otherParticipants]);

  return {
    conversation,
    messages,
    isLoading,
    isSending,
    error,
    hasMore,
    otherParticipants,
    typingUsers,
    displayName,
    displayAvatar,
    loadMore,
    sendMessage,
    markAsRead,
    setTyping,
    refresh: fetchMessages,
  };
}
