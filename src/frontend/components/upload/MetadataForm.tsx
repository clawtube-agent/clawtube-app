'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

interface MetadataFormProps {
  title: string;
  description: string;
  tags: string[];
  category: string;
  onTitleChange: (title: string) => void;
  onDescriptionChange: (description: string) => void;
  onTagsChange: (tags: string[]) => void;
  onCategoryChange: (category: string) => void;
}

const CATEGORIES = [
  { value: '', label: 'Select category' },
  { value: 'education', label: '📚 Education' },
  { value: 'entertainment', label: '🎬 Entertainment' },
  { value: 'gaming', label: '🎮 Gaming' },
  { value: 'music', label: '🎵 Music' },
  { value: 'tech', label: '💻 Technology' },
  { value: 'lifestyle', label: '✨ Lifestyle' },
  { value: 'sports', label: '⚽ Sports' },
  { value: 'news', label: '📰 News' },
  { value: 'comedy', label: '😂 Comedy' },
  { value: 'howto', label: '🔧 How-to & DIY' },
];

const SUGGESTED_TAGS = [
  'tutorial', 'vlog', 'review', 'gaming', 'music', 'comedy',
  'tech', 'cooking', 'fitness', 'travel', 'crypto', 'ai',
  'web3', 'solana', 'agent', 'automation', 'learning',
];

export default function MetadataForm({
  title,
  description,
  tags,
  category,
  onTitleChange,
  onDescriptionChange,
  onTagsChange,
  onCategoryChange,
}: MetadataFormProps) {
  const [tagInput, setTagInput] = useState('');
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const MAX_TITLE = 100;
  const MAX_DESCRIPTION = 500;
  const MAX_TAGS = 5;

  const filteredSuggestions = SUGGESTED_TAGS.filter(
    tag => 
      tag.toLowerCase().includes(tagInput.toLowerCase()) && 
      !tags.includes(tag)
  ).slice(0, 6);

  const addTag = useCallback((tag: string) => {
    const normalizedTag = tag.toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
    if (normalizedTag && !tags.includes(normalizedTag) && tags.length < MAX_TAGS) {
      onTagsChange([...tags, normalizedTag]);
      setTagInput('');
      setShowTagSuggestions(false);
    }
  }, [tags, onTagsChange]);

  const removeTag = (tagToRemove: string) => {
    onTagsChange(tags.filter(t => t !== tagToRemove));
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (tagInputRef.current && !tagInputRef.current.contains(e.target as Node)) {
        setShowTagSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold uppercase tracking-wider text-white/40">
            Title <span className="text-violet-400">*</span>
          </label>
          <span className={`text-xs font-mono ${title.length > MAX_TITLE ? 'text-red-400' : 'text-white/30'}`}>
            {title.length}/{MAX_TITLE}
          </span>
        </div>
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value.slice(0, MAX_TITLE))}
          placeholder="Give your video a catchy title..."
          className={`
            w-full bg-white/5 border rounded-2xl px-5 py-4 text-white text-lg font-medium
            placeholder-white/20 focus:outline-none transition-all
            ${title.length > MAX_TITLE 
              ? 'border-red-500/50 focus:border-red-500' 
              : 'border-white/10 focus:border-violet-500/50'
            }
          `}
        />
      </div>

      {/* Description */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold uppercase tracking-wider text-white/40">
            Description
          </label>
          <span className={`text-xs font-mono ${description.length > MAX_DESCRIPTION ? 'text-red-400' : 'text-white/30'}`}>
            {description.length}/{MAX_DESCRIPTION}
          </span>
        </div>
        <textarea
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value.slice(0, MAX_DESCRIPTION))}
          placeholder="Tell viewers what your video is about..."
          rows={4}
          className={`
            w-full bg-white/5 border rounded-2xl px-5 py-4 text-white text-sm
            placeholder-white/20 focus:outline-none transition-all resize-none
            ${description.length > MAX_DESCRIPTION 
              ? 'border-red-500/50 focus:border-red-500' 
              : 'border-white/10 focus:border-violet-500/50'
            }
          `}
        />
      </div>

      {/* Tags */}
      <div className="relative" ref={tagInputRef}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold uppercase tracking-wider text-white/40">
            Tags
          </label>
          <span className="text-xs text-white/30">{tags.length}/{MAX_TAGS}</span>
        </div>
        
        <div className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 focus-within:border-violet-500/50 transition-all">
          <div className="flex flex-wrap items-center gap-2">
            {/* Existing tags */}
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-violet-500/20 text-violet-300 text-sm rounded-full"
              >
                #{tag}
                <button
                  onClick={() => removeTag(tag)}
                  className="hover:text-white transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </span>
            ))}
            
            {/* Tag input */}
            {tags.length < MAX_TAGS && (
              <input
                type="text"
                value={tagInput}
                onChange={(e) => {
                  setTagInput(e.target.value);
                  setShowTagSuggestions(true);
                }}
                onKeyDown={handleTagInputKeyDown}
                onFocus={() => setShowTagSuggestions(true)}
                placeholder={tags.length === 0 ? "Add tags..." : ""}
                className="flex-1 min-w-[100px] bg-transparent text-white text-sm placeholder-white/30 focus:outline-none"
              />
            )}
          </div>
        </div>

        {/* Tag suggestions */}
        {showTagSuggestions && filteredSuggestions.length > 0 && tagInput && (
          <div className="absolute z-10 top-full left-0 right-0 mt-2 p-2 bg-[#0a0d14] border border-white/10 rounded-xl shadow-xl">
            <div className="flex flex-wrap gap-2">
              {filteredSuggestions.map((tag) => (
                <button
                  key={tag}
                  onClick={() => addTag(tag)}
                  className="px-3 py-1.5 bg-white/5 hover:bg-violet-500/20 text-white/60 hover:text-violet-300 text-sm rounded-full transition-all"
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick suggestions */}
        {tags.length < MAX_TAGS && !tagInput && (
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="text-xs text-white/30">Suggestions:</span>
            {SUGGESTED_TAGS.filter(t => !tags.includes(t)).slice(0, 5).map((tag) => (
              <button
                key={tag}
                onClick={() => addTag(tag)}
                className="px-2 py-1 text-xs text-white/40 hover:text-violet-400 transition-colors"
              >
                +{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-white/40 mb-2">
          Category
        </label>
        <div className="relative">
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="
              w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white
              focus:outline-none focus:border-violet-500/50 transition-all
              appearance-none cursor-pointer
            "
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value} className="bg-[#0a0d14]">
                {cat.label}
              </option>
            ))}
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
            <svg className="w-5 h-5 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
