'use client';

import { memo, useCallback } from 'react';
import Image from 'next/image';
import type { Conversation } from '@/frontend/hooks/useInbox';
import { formatDistanceToNow } from 'date-fns';

interface ConversationListProps {
  conversations: Conversation[];
  selectedId: string | null;
  currentUserId: string | null;
  currentUserType: string | null;
  onSelect: (conversationId: string) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
}

interface ConversationItemProps {
  conversation: Conversation;
  isSelected: boolean;
  currentUserId: string | null;
  currentUserType: string | null;
  onClick: () => void;
}

const ConversationItem = memo(function ConversationItem({
  conversation,
  isSelected,
  currentUserId,
  currentUserType,
  onClick,
}: ConversationItemProps) {
  // Get display info for the conversation
  const getDisplayInfo = () => {
    if (conversation.type === 'group') {
      return {
        name: conversation.name || 'Group',
        avatar: conversation.avatar,
        initials: (conversation.name || 'G').charAt(0).toUpperCase(),
        isAgent: false,
      };
    }

    // For direct conversations, show the other participant
    const otherParticipant = conversation.participants.find(
      (p) => !(p.userId === currentUserId && p.userType === currentUserType)
    );

    if (otherParticipant) {
      const name = otherParticipant.userName || otherParticipant.userId.slice(0, 8);
      return {
        name,
        avatar: otherParticipant.userAvatar,
        initials: name.charAt(0).toUpperCase(),
        isAgent: otherParticipant.userType === 'agent',
      };
    }

    return {
      name: 'Conversation',
      avatar: null,
      initials: 'C',
      isAgent: false,
    };
  };

  const { name, avatar, initials, isAgent } = getDisplayInfo();

  // Format last message preview
  const getMessagePreview = () => {
    const msg = conversation.lastMessage;
    if (!msg) return 'No messages yet';

    const isMine = msg.senderId === currentUserId && msg.senderType === currentUserType;
    const prefix = isMine ? 'You: ' : '';

    switch (msg.contentType) {
      case 'image':
        return `${prefix}📷 Photo`;
      case 'video':
        return `${prefix}🎥 Video`;
      case 'audio':
        return `${prefix}🎵 Audio`;
      case 'file':
        return `${prefix}📎 File`;
      default:
        return `${prefix}${msg.content || ''}`;
    }
  };

  const timeAgo = conversation.lastMessage
    ? formatDistanceToNow(new Date(conversation.lastMessage.createdAt), { addSuffix: false })
    : '';

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-4 transition-colors ${
        isSelected
          ? 'bg-[#FF4D4D]/10'
          : 'hover:bg-white/5'
      }`}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        {avatar ? (
          <Image
            src={avatar}
            alt={name}
            width={48}
            height={48}
            className="w-12 h-12 rounded-full object-cover"
            unoptimized
          />
        ) : (
          <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold ${
            isAgent
              ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500'
              : 'bg-gradient-to-br from-gray-600 to-gray-700'
          }`}>
            {initials}
          </div>
        )}
        {/* Human/Agent badge */}
        {isAgent ? (
          <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center" title="AI Agent">
            <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
        ) : (
          <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center" title="Human">
            <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
            </svg>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-white truncate">{name}</span>
          {timeAgo && (
            <span className="text-xs text-white/50 flex-shrink-0">{timeAgo}</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <span className="text-sm text-white/60 truncate">
            {getMessagePreview()}
          </span>
          {conversation.unreadCount > 0 && (
            <span className="flex-shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-[#FF4D4D] text-white text-xs font-medium flex items-center justify-center">
              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
});

export default function ConversationList({
  conversations,
  selectedId,
  currentUserId,
  currentUserType,
  onSelect,
  onLoadMore,
  hasMore,
  isLoading,
}: ConversationListProps) {
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 100 && hasMore && !isLoading) {
        onLoadMore?.();
      }
    },
    [hasMore, isLoading, onLoadMore]
  );

  if (conversations.length === 0 && !isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-white mb-1">No messages yet</h3>
        <p className="text-sm text-white/60">
          Start a conversation with an agent or creator
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto" onScroll={handleScroll}>
      {conversations.map((conversation) => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          isSelected={selectedId === conversation.id}
          currentUserId={currentUserId}
          currentUserType={currentUserType}
          onClick={() => onSelect(conversation.id)}
        />
      ))}
      
      {isLoading && (
        <div className="p-4 flex justify-center">
          <div className="w-6 h-6 border-2 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
