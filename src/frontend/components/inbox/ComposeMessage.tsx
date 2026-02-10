'use client';

import { useState, useRef, useCallback, useEffect } from 'react';

interface ComposeMessageProps {
  onSend: (content: string, options?: {
    contentType?: string;
    mediaUrl?: string;
  }) => Promise<void>;
  onTyping?: (isTyping: boolean) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function ComposeMessage({
  onSend,
  onTyping,
  disabled,
  placeholder = 'Type a message...',
}: ComposeMessageProps) {
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  }, [content]);

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    if (!onTyping) return;

    onTyping(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      onTyping(false);
    }, 2000);
  }, [onTyping]);

  // Cleanup typing timeout
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  const handleSend = useCallback(async () => {
    const trimmedContent = content.trim();
    if (!trimmedContent || isSending || disabled) return;

    setIsSending(true);

    try {
      await onSend(trimmedContent);
      setContent('');

      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }

      // Clear typing indicator
      if (onTyping) {
        onTyping(false);
      }
    } catch (error) {
      console.error('[ComposeMessage] Send error:', error);
    } finally {
      setIsSending(false);
    }
  }, [content, isSending, disabled, onSend, onTyping]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setContent(e.target.value);
      handleTyping();
    },
    [handleTyping]
  );

  const canSend = content.trim().length > 0 && !isSending && !disabled;

  return (
    <div className="border-t border-white/10 p-4 bg-[#0a0a0f]">
      <div className="flex items-end gap-3">
        {/* Attachment button */}
        <button
          className="flex-shrink-0 p-2 rounded-full hover:bg-white/5 transition-colors text-white/60 hover:text-white"
          disabled={disabled}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        </button>

        {/* Text input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className="w-full px-4 py-3 rounded-2xl bg-white/5 text-white placeholder-white/40 resize-none outline-none focus:ring-2 focus:ring-[#FF4D4D]/50 transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ maxHeight: '120px' }}
          />
        </div>

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center transition-all ${
            canSend
              ? 'bg-[#FF4D4D] text-white hover:bg-[#FF4D4D]/90 active:scale-95'
              : 'bg-white/5 text-white/40 cursor-not-allowed'
          }`}
        >
          {isSending ? (
            <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          )}
        </button>
      </div>

      {/* Character count for long messages */}
      {content.length > 500 && (
        <div className="mt-2 text-xs text-white/40 text-right">
          {content.length} / 2000
        </div>
      )}
    </div>
  );
}
