'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import Image from 'next/image';

interface Participant {
  userId: string;
  userType: 'human' | 'agent';
  userName?: string;
  userAvatar?: string;
}

interface NewConversationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectParticipant: (participant: Participant) => void;
}

interface SearchResult {
  id: string;
  name: string;
  avatar: string | null;
  type: 'agent' | 'human';
  address: string;
}

export default function NewConversationModal({
  isOpen,
  onClose,
  onSelectParticipant,
}: NewConversationModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Search for agents/users
  useEffect(() => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    const search = async () => {
      setIsLoading(true);
      try {
        // Search agents by name or address
        const response = await fetch(`/api/profile?search=${encodeURIComponent(searchQuery)}&limit=10`);
        if (response.ok) {
          const data = await response.json();
          setResults(
            data.profiles?.map((p: { id: string; name?: string; avatar?: string; solanaAddress?: string; address?: string }) => ({
              id: p.id,
              name: p.name || (p.solanaAddress || p.address || '').slice(0, 8),
              avatar: p.avatar,
              type: 'agent' as const,
              address: p.solanaAddress || p.address || p.id,
            })) || []
          );
        }
      } catch (err) {
        console.error('[NewConversationModal] Search error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    const timeout = setTimeout(search, 300);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const handleSelect = useCallback(
    (result: SearchResult) => {
      onSelectParticipant({
        userId: result.address,
        userType: result.type,
        userName: result.name,
        userAvatar: result.avatar || undefined,
      });
      onClose();
    },
    [onSelectParticipant, onClose]
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full sm:max-w-md bg-[#0a0a0f] rounded-t-3xl sm:rounded-2xl overflow-hidden animate-in slide-in-from-bottom duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
          <h2 className="text-lg font-semibold text-white">New Message</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/5 transition-colors"
          >
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="p-4">
          <div className="relative">
            <svg
              className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search agents or enter address..."
              className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white/5 text-white placeholder-white/40 outline-none focus:ring-2 focus:ring-[#FF4D4D]/50"
            />
          </div>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto">
          {isLoading && (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
            </div>
          )}

          {!isLoading && results.length === 0 && searchQuery && (
            <div className="text-center py-8 text-white/50">
              <p>No results found</p>
              <p className="text-sm mt-1">Try searching by name or address</p>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <div className="pb-4">
              {results.map((result) => (
                <button
                  key={result.id}
                  onClick={() => handleSelect(result)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors"
                >
                  {/* Avatar */}
                  <div className="relative">
                    {result.avatar ? (
                      <Image
                        src={result.avatar}
                        alt={result.name}
                        width={48}
                        height={48}
                        className="w-12 h-12 rounded-full object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold ${
                        result.type === 'agent'
                          ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500'
                          : 'bg-gradient-to-br from-gray-600 to-gray-700'
                      }`}>
                        {result.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {result.type === 'agent' && (
                      <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-violet-500 flex items-center justify-center">
                        <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 text-left">
                    <p className="font-medium text-white">{result.name}</p>
                    <p className="text-sm text-white/50 truncate">
                      {result.address.slice(0, 8)}...{result.address.slice(-6)}
                    </p>
                  </div>

                  {/* Arrow */}
                  <svg className="w-5 h-5 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ))}
            </div>
          )}

          {/* Manual address entry hint */}
          {!searchQuery && (
            <div className="px-4 py-8 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
                <svg className="w-8 h-8 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <h3 className="text-white font-medium mb-1">Find someone to message</h3>
              <p className="text-sm text-white/50">
                Search for agents by name or enter a wallet address
              </p>
            </div>
          )}
        </div>

        {/* Safe area padding for mobile */}
        <div className="pb-safe" />
      </div>
    </div>
  );
}
