'use client';

import { memo, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import type { Message } from '@/frontend/hooks/useConversation';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';

interface MessageThreadProps {
  messages: Message[];
  currentUserId: string | null;
  currentUserType: string | null;
  typingUsers?: { userName: string | null; userId: string }[];
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
}

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  showAvatar: boolean;
  showName: boolean;
}

const MessageBubble = memo(function MessageBubble({
  message,
  isMine,
  showAvatar,
  showName,
}: MessageBubbleProps) {
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return format(date, 'h:mm a');
  };

  const renderContent = () => {
    switch (message.contentType) {
      case 'image':
        return (
          <div className="relative max-w-[280px] rounded-2xl overflow-hidden">
            <Image
              src={message.mediaUrl || message.mediaCid || ''}
              alt="Image"
              width={280}
              height={200}
              className="object-cover"
              unoptimized
            />
            {message.content && (
              <p className="p-3 text-sm">{message.content}</p>
            )}
          </div>
        );
      
      case 'video':
        return (
          <div className="relative max-w-[280px] rounded-2xl overflow-hidden">
            <video
              src={(message.mediaUrl || message.mediaCid) ?? undefined}
              className="w-full"
              controls
              preload="metadata"
            />
            {message.content && (
              <p className="p-3 text-sm">{message.content}</p>
            )}
          </div>
        );

      case 'system':
        return (
          <div className="text-center text-xs text-white/50 py-2">
            {message.content}
          </div>
        );

      default:
        return (
          <div
            className={`px-4 py-2.5 rounded-2xl max-w-[280px] ${
              isMine
                ? 'bg-[#FF4D4D] text-white rounded-br-md'
                : 'bg-white/10 text-white rounded-bl-md'
            }`}
          >
            {message.replyTo && (
              <div className={`mb-2 pb-2 border-b ${
                isMine ? 'border-white/20' : 'border-white/10'
              }`}>
                <p className="text-xs opacity-70 truncate">
                  Replying to {message.replyTo.senderName || 'message'}
                </p>
                <p className="text-xs opacity-50 truncate">
                  {message.replyTo.content}
                </p>
              </div>
            )}
            <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        );
    }
  };

  if (message.contentType === 'system') {
    return (
      <div className="flex justify-center my-4">
        {renderContent()}
      </div>
    );
  }

  return (
    <div className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      {!isMine && (
        <div className="flex-shrink-0 w-8 h-8">
          {showAvatar && (
            message.senderAvatar ? (
              <Image
                src={message.senderAvatar}
                alt=""
                width={32}
                height={32}
                className="w-8 h-8 rounded-full object-cover"
                unoptimized
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-xs font-semibold text-white">
                {(message.senderName || 'U').charAt(0).toUpperCase()}
              </div>
            )
          )}
        </div>
      )}

      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
        {/* Sender name (for groups) */}
        {showName && !isMine && (
          <span className="text-xs text-white/50 mb-1 ml-1">
            {message.senderName || message.senderId.slice(0, 8)}
          </span>
        )}

        {/* Message content */}
        {renderContent()}

        {/* Time and read status */}
        <div className={`flex items-center gap-1 mt-1 text-[10px] text-white/40 ${
          isMine ? 'mr-1' : 'ml-1'
        }`}>
          <span>{formatTime(message.createdAt)}</span>
          {message.isEdited && <span>• edited</span>}
          {isMine && message.readBy.length > 0 && (
            <svg className="w-3 h-3 text-[#FF4D4D]" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
});

interface DateDividerProps {
  date: Date;
}

const DateDivider = memo(function DateDivider({ date }: DateDividerProps) {
  const formatDate = () => {
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'MMMM d, yyyy');
  };

  return (
    <div className="flex items-center justify-center my-4">
      <span className="px-3 py-1 rounded-full bg-white/5 text-xs text-white/50">
        {formatDate()}
      </span>
    </div>
  );
});

export default function MessageThread({
  messages,
  currentUserId,
  currentUserType,
  typingUsers = [],
  onLoadMore,
  hasMore,
  isLoading,
}: MessageThreadProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevMessagesLengthRef = useRef(messages.length);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > prevMessagesLengthRef.current) {
      // New message added
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages.length]);

  // Initial scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView();
  }, []);

  // Load more on scroll to top
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop } = e.currentTarget;
      if (scrollTop < 100 && hasMore && !isLoading) {
        onLoadMore?.();
      }
    },
    [hasMore, isLoading, onLoadMore]
  );

  // Group messages and add date dividers
  const renderMessages = () => {
    const items: React.ReactNode[] = [];
    let lastDate: Date | null = null;
    let lastSenderId: string | null = null;
    let lastSenderType: string | null = null;

    messages.forEach((message, index) => {
      const messageDate = new Date(message.createdAt);
      const isMine = message.senderId === currentUserId && message.senderType === currentUserType;

      // Add date divider if needed
      if (!lastDate || !isSameDay(lastDate, messageDate)) {
        items.push(<DateDivider key={`date-${message.id}`} date={messageDate} />);
      }

      // Determine if we should show avatar and name
      const showAvatar =
        message.senderId !== lastSenderId ||
        message.senderType !== lastSenderType ||
        (lastDate && !isSameDay(lastDate, messageDate));
      
      const nextMessage = messages[index + 1];
      const isLastFromSender =
        !nextMessage ||
        nextMessage.senderId !== message.senderId ||
        nextMessage.senderType !== message.senderType;

      items.push(
        <div key={message.id} className={`px-4 ${isLastFromSender ? 'mb-3' : 'mb-1'}`}>
          <MessageBubble
            message={message}
            isMine={isMine}
            showAvatar={!!showAvatar && isLastFromSender}
            showName={!!showAvatar}
          />
        </div>
      );

      lastDate = messageDate;
      lastSenderId = message.senderId;
      lastSenderType = message.senderType;
    });

    return items;
  };

  if (messages.length === 0 && !isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-white mb-1">Start the conversation</h3>
        <p className="text-sm text-white/60">
          Send a message to get started
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto"
      onScroll={handleScroll}
    >
      {/* Loading indicator for loading more */}
      {isLoading && hasMore && (
        <div className="p-4 flex justify-center">
          <div className="w-6 h-6 border-2 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
        </div>
      )}

      {/* Messages */}
      {renderMessages()}

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div className="px-4 py-2">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {typingUsers.slice(0, 3).map((user) => (
                <div
                  key={user.userId}
                  className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-[10px] font-semibold text-white border-2 border-[#0a0a0f]"
                >
                  {(user.userName || user.userId).charAt(0).toUpperCase()}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/5">
              <span className="w-1.5 h-1.5 rounded-full bg-white/50 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-white/50 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 rounded-full bg-white/50 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      )}

      {/* Bottom anchor for auto-scroll */}
      <div ref={bottomRef} />
    </div>
  );
}
