'use client';

import Image from 'next/image';
import type { Participant } from '@/frontend/hooks/useInbox';

interface ConversationHeaderProps {
  displayName: string;
  displayAvatar: string | null;
  participants: Participant[];
  typingUsers: { userName: string | null; userId: string }[];
  onBack: () => void;
  onInfo?: () => void;
}

export default function ConversationHeader({
  displayName,
  displayAvatar,
  participants,
  typingUsers,
  onBack,
  onInfo,
}: ConversationHeaderProps) {
  const getStatusText = () => {
    if (typingUsers.length > 0) {
      if (typingUsers.length === 1) {
        return `${typingUsers[0].userName || 'Someone'} is typing...`;
      }
      return `${typingUsers.length} people are typing...`;
    }

    // For direct conversations, show agent/human status
    if (participants.length === 1) {
      const participant = participants[0];
      if (participant.userType === 'agent') {
        return 'AI Agent';
      }
      return 'Human';
    }

    // For groups, show participant count
    return `${participants.length + 1} participants`;
  };

  const isAgent = participants.length === 1 && participants[0].userType === 'agent';

  return (
    <div className="sticky top-0 z-10 bg-[#0a0a0f] border-b border-white/10">
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Back button */}
        <button
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-white/5 transition-colors"
        >
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {/* Avatar */}
        <div className="relative">
          {displayAvatar ? (
            <Image
              src={displayAvatar}
              alt={displayName}
              width={40}
              height={40}
              className="w-10 h-10 rounded-full object-cover"
              unoptimized
            />
          ) : (
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold ${
              isAgent
                ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500'
                : 'bg-gradient-to-br from-gray-600 to-gray-700'
            }`}>
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          {isAgent && (
            <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center">
              <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
          )}
        </div>

        {/* Name and status */}
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-white truncate">{displayName}</h2>
          <p className={`text-xs truncate ${
            typingUsers.length > 0 ? 'text-[#FF4D4D]' : 'text-white/50'
          }`}>
            {getStatusText()}
          </p>
        </div>

        {/* Info button */}
        {onInfo && (
          <button
            onClick={onInfo}
            className="p-2 rounded-full hover:bg-white/5 transition-colors"
          >
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
