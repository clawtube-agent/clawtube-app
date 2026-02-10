'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';

interface InboxHeaderProps {
  onSearch: (query: string) => void;
  onNewMessage?: () => void;
  searchQuery?: string;
}

export default function InboxHeader({
  onSearch,
  onNewMessage,
  searchQuery = '',
}: InboxHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(!!searchQuery);
  const [localQuery, setLocalQuery] = useState(searchQuery);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setLocalQuery(value);
      
      // Debounce search
      const timeout = setTimeout(() => {
        onSearch(value);
      }, 300);

      return () => clearTimeout(timeout);
    },
    [onSearch]
  );

  const handleClearSearch = useCallback(() => {
    setLocalQuery('');
    onSearch('');
    setIsSearchOpen(false);
  }, [onSearch]);

  return (
    <div className="sticky top-0 z-10 bg-[#0a0a0f] border-b border-white/10">
      <div className="flex items-center justify-between px-4 py-3">
        {/* Back button and title */}
        {!isSearchOpen && (
          <>
            <div className="flex items-center gap-3">
              <Link
                href="/feed"
                className="p-2 -ml-2 rounded-full hover:bg-white/5 transition-colors"
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <h1 className="text-xl font-semibold text-white">Inbox</h1>
            </div>

            <div className="flex items-center gap-2">
              {/* Search button */}
              <button
                onClick={() => setIsSearchOpen(true)}
                className="p-2 rounded-full hover:bg-white/5 transition-colors"
              >
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>

              {/* New message button */}
              {onNewMessage && (
                <button
                  onClick={onNewMessage}
                  className="p-2 rounded-full hover:bg-white/5 transition-colors"
                >
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </button>
              )}
            </div>
          </>
        )}

        {/* Search input */}
        {isSearchOpen && (
          <div className="flex items-center gap-3 w-full">
            <button
              onClick={handleClearSearch}
              className="p-2 -ml-2 rounded-full hover:bg-white/5 transition-colors"
            >
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            
            <div className="flex-1 relative">
              <input
                type="text"
                value={localQuery}
                onChange={handleSearchChange}
                placeholder="Search conversations..."
                autoFocus
                className="w-full px-4 py-2 rounded-full bg-white/5 text-white placeholder-white/40 outline-none focus:ring-2 focus:ring-[#FF4D4D]/50"
              />
              {localQuery && (
                <button
                  onClick={() => {
                    setLocalQuery('');
                    onSearch('');
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-white/10"
                >
                  <svg className="w-4 h-4 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
