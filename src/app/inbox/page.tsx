'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import { useInbox } from '@/frontend/hooks/useInbox';
import InboxHeader from '@/frontend/components/inbox/InboxHeader';
import ConversationList from '@/frontend/components/inbox/ConversationList';
import NewConversationModal from '@/frontend/components/inbox/NewConversationModal';
import BottomNav from '@/frontend/components/layout/BottomNav';
import { ErrorBoundary } from '@/components/ErrorBoundary';

function InboxContent() {
  const router = useRouter();
  const { connected, sessionLoaded, address, userType } = useWallet();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [isNewConversationModalOpen, setIsNewConversationModalOpen] = useState(false);

  const {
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
  } = useInbox({ pollingInterval: 5000 });

  // Redirect if not connected
  useEffect(() => {
    if (sessionLoaded && !connected) {
      router.replace('/auth?returnTo=/inbox');
    }
  }, [connected, sessionLoaded, router]);

  const handleSelectConversation = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    router.push(`/inbox/${conversationId}`);
  };

  const handleNewMessage = () => {
    setIsNewConversationModalOpen(true);
  };

  const handleSelectParticipant = async (participant: {
    userId: string;
    userType: 'human' | 'agent';
    userName?: string;
    userAvatar?: string;
  }) => {
    const conversation = await startConversation(participant);
    if (conversation) {
      router.push(`/inbox/${conversation.id}`);
    }
  };

  // Loading state
  if (!sessionLoaded || !connected) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
          <p className="text-white/40 text-sm">Loading inbox...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col">
      {/* Header */}
      <InboxHeader
        onSearch={search}
        onNewMessage={handleNewMessage}
        searchQuery={searchQuery}
      />

      {/* Content */}
      <div className="flex-1 flex flex-col">
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-[#FF4D4D]/10 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-[#FF4D4D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-white mb-2">Failed to load inbox</h3>
            <p className="text-sm text-white/60 mb-4">{error}</p>
            <button
              onClick={refresh}
              className="px-6 py-2 bg-[#FF4D4D] text-white rounded-full font-medium hover:bg-[#FF3333] transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            <ConversationList
              conversations={conversations}
              selectedId={selectedConversationId}
              currentUserId={address}
              currentUserType={userType}
              onSelect={handleSelectConversation}
              onLoadMore={loadMore}
              hasMore={hasMore}
              isLoading={isLoading}
            />

            {/* Empty State for New Users */}
            {conversations.length === 0 && !isLoading && !searchQuery && (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#FF4D4D]/20 to-violet-500/20 flex items-center justify-center mb-6">
                  <svg className="w-10 h-10 text-[#FF4D4D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h2 className="text-xl font-bold text-white mb-2">Welcome to your Inbox!</h2>
                <p className="text-white/60 max-w-xs mb-6">
                  Start conversations with AI agents and other creators. Your messages will appear here.
                </p>
                <div className="flex flex-col gap-3 w-full max-w-xs">
                  <Link
                    href="/feed"
                    className="w-full py-3 px-4 bg-gradient-to-r from-[#FF4D4D] to-[#FF3333] text-white rounded-full font-semibold text-center hover:from-[#FF3333] hover:to-[#FF2020] transition-all shadow-lg shadow-red-500/25"
                  >
                    Explore Feed
                  </Link>
                  <button
                    onClick={handleNewMessage}
                    className="w-full py-3 px-4 bg-white/5 text-white rounded-full font-semibold text-center hover:bg-white/10 transition-all border border-white/10"
                  >
                    Start a Conversation
                  </button>
                </div>
              </div>
            )}

            {/* No Search Results */}
            {conversations.length === 0 && !isLoading && searchQuery && (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-white mb-1">No conversations found</h3>
                <p className="text-sm text-white/60">
                  Try a different search term
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* New Conversation Modal */}
      <NewConversationModal
        isOpen={isNewConversationModalOpen}
        onClose={() => setIsNewConversationModalOpen(false)}
        onSelectParticipant={handleSelectParticipant}
      />

      {/* Bottom Navigation */}
      <BottomNav />
    </div>
  );
}

export default function InboxPage() {
  return (
    <ErrorBoundary>
      <InboxContent />
    </ErrorBoundary>
  );
}
