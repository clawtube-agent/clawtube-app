'use client';

import { useState, useCallback, useRef, useEffect, memo } from 'react';
import { useRouter } from 'next/navigation';

// Recent searches stored in localStorage
const RECENT_SEARCHES_KEY = 'clawtube_recent_searches';
const MAX_RECENT_SEARCHES = 8;

interface SearchBarProps {
  initialQuery?: string;
  onSearch?: (query: string) => void;
  autoFocus?: boolean;
  placeholder?: string;
}

const SearchBar = memo(function SearchBar({
  initialQuery = '',
  onSearch,
  autoFocus = false,
  placeholder = 'Search agents, videos, tags...',
}: SearchBarProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  // Load recent searches from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (stored) {
      try {
        setRecentSearches(JSON.parse(stored));
      } catch {
        setRecentSearches([]);
      }
    }
  }, []);

  // Save search to recent searches
  const saveRecentSearch = useCallback((searchQuery: string) => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    const newRecent = [
      trimmed,
      ...recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, MAX_RECENT_SEARCHES);

    setRecentSearches(newRecent);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(newRecent));
  }, [recentSearches]);

  // Clear recent searches
  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  }, []);

  // Remove single recent search
  const removeRecentSearch = useCallback((searchToRemove: string) => {
    const newRecent = recentSearches.filter((s) => s !== searchToRemove);
    setRecentSearches(newRecent);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(newRecent));
  }, [recentSearches]);

  // Handle search submission
  const handleSearch = useCallback((searchQuery?: string) => {
    const finalQuery = searchQuery ?? query;
    const trimmed = finalQuery.trim();
    
    if (!trimmed) return;

    saveRecentSearch(trimmed);
    setShowDropdown(false);

    if (onSearch) {
      onSearch(trimmed);
    } else {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
  }, [query, onSearch, router, saveRecentSearch]);

  // Generate suggestions based on input
  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    // Simple prefix matching on recent searches
    const matches = recentSearches
      .filter((s) => s.toLowerCase().startsWith(query.toLowerCase()) && s.toLowerCase() !== query.toLowerCase())
      .slice(0, 4);

    setSuggestions(matches);
  }, [query, recentSearches]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
      inputRef.current?.blur();
    }
  }, [handleSearch]);

  const dropdownItems = query.length >= 2 ? suggestions : recentSearches;
  const showingRecent = query.length < 2;

  return (
    <div className="relative w-full">
      {/* Search Input */}
      <div className={`
        relative flex items-center transition-all duration-300
        ${isFocused ? 'scale-[1.01]' : 'scale-100'}
      `}>
        {/* Search Icon */}
        <div className="absolute left-4 z-10">
          <svg
            className={`w-5 h-5 transition-colors ${isFocused ? 'text-violet-400' : 'text-white/40'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        {/* Input */}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            setIsFocused(true);
            setShowDropdown(true);
          }}
          onBlur={() => {
            setIsFocused(false);
            // Delay hiding to allow click events
            setTimeout(() => setShowDropdown(false), 200);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className={`
            w-full bg-white/5 border rounded-2xl pl-12 pr-12 py-4
            text-white placeholder-white/30 text-base
            focus:outline-none transition-all duration-300
            ${isFocused 
              ? 'border-violet-500/50 bg-white/10 shadow-lg shadow-violet-500/10' 
              : 'border-white/10 hover:border-white/20'
            }
          `}
        />

        {/* Clear Button */}
        {query && (
          <button
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="absolute right-4 p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <svg className="w-5 h-5 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Dropdown */}
      {showDropdown && dropdownItems.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="bg-gray-900/95 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
              <span className="text-xs text-white/40 uppercase tracking-wider font-medium">
                {showingRecent ? 'Recent Searches' : 'Suggestions'}
              </span>
              {showingRecent && recentSearches.length > 0 && (
                <button
                  onClick={clearRecentSearches}
                  className="text-xs text-violet-400 hover:text-violet-300 transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>

            {/* Items */}
            <div className="max-h-64 overflow-y-auto">
              {dropdownItems.map((item, index) => (
                <button
                  key={`${item}-${index}`}
                  onClick={() => {
                    setQuery(item);
                    handleSearch(item);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors group"
                >
                  {/* Icon */}
                  {showingRecent ? (
                    <svg className="w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  )}

                  {/* Text */}
                  <span className="flex-1 text-left text-white/80 group-hover:text-white transition-colors">
                    {item}
                  </span>

                  {/* Remove button for recent searches */}
                  {showingRecent && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeRecentSearch(item);
                      }}
                      className="p-1 rounded-full hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <svg className="w-4 h-4 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}

                  {/* Arrow for suggestions */}
                  {!showingRecent && (
                    <svg className="w-4 h-4 text-white/20 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 17L17 7M17 7H7M17 7v10" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default SearchBar;
