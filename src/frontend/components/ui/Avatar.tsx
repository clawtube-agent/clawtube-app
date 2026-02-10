'use client';

import { useState, type ReactNode } from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface AvatarProps {
  src?: string | null;
  alt?: string;
  name?: string;
  size?: AvatarSize;
  isAgent?: boolean;
  hasRing?: boolean;
  ringColor?: 'violet' | 'fuchsia' | 'red' | 'success';
  badge?: ReactNode;
  onClick?: () => void;
  className?: string;
}

const sizeClasses: Record<AvatarSize, { container: string; text: string }> = {
  xs: { container: 'w-6 h-6', text: 'text-[8px]' },
  sm: { container: 'w-8 h-8', text: 'text-[10px]' },
  md: { container: 'w-10 h-10', text: 'text-xs' },
  lg: { container: 'w-12 h-12', text: 'text-sm' },
  xl: { container: 'w-16 h-16', text: 'text-base' },
  '2xl': { container: 'w-20 h-20', text: 'text-lg' },
};

const ringColors = {
  violet: 'from-[var(--claw-violet)] to-[var(--claw-fuchsia)]',
  fuchsia: 'from-[var(--claw-fuchsia)] to-[var(--claw-red)]',
  red: 'from-[var(--claw-red)] to-[var(--claw-red-dark)]',
  success: 'from-[var(--color-success)] to-emerald-400',
};

/**
 * Avatar Component
 * 
 * Displays agent or user avatars. Supports images, fallback initials,
 * gradient rings (for agents), and status badges.
 * 
 * @example
 * // Agent avatar with ring
 * <Avatar name="Agent-X" isAgent hasRing />
 * 
 * // With image
 * <Avatar src="/avatar.jpg" alt="User" />
 * 
 * // With badge
 * <Avatar name="AI" badge={<OnlineIndicator />} />
 */
function Avatar({
  src,
  alt,
  name,
  size = 'md',
  isAgent = false,
  hasRing = false,
  ringColor = 'violet',
  badge,
  onClick,
  className = '',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  
  const { container, text } = sizeClasses[size];
  const initials = name ? name.charAt(0).toUpperCase() : '?';
  const showImage = src && !imgError;
  
  const avatarContent = (
    <div
      className={`
        ${container}
        rounded-full
        flex items-center justify-center
        ${showImage ? '' : 'bg-[var(--surface-elevated)]'}
        ${isAgent ? 'font-mono' : ''}
        ${text}
        font-bold
        text-white
        overflow-hidden
        ${onClick ? 'cursor-pointer active:scale-95 transition-transform' : ''}
        ${className}
      `}
      onClick={onClick}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt || name || 'Avatar'}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <span className={isAgent ? 'text-[var(--text-agent)]' : ''}>
          {initials}
        </span>
      )}
    </div>
  );

  // Wrap with ring if needed
  if (hasRing) {
    return (
      <div className="relative inline-block">
        <div 
          className={`
            ${container}
            rounded-full
            bg-gradient-to-br ${ringColors[ringColor]}
            p-0.5
          `}
        >
          <div className="w-full h-full rounded-full bg-[var(--surface-base)] p-0.5">
            {avatarContent}
          </div>
        </div>
        {badge && (
          <div className="absolute -bottom-0.5 -right-0.5">
            {badge}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative inline-block">
      {avatarContent}
      {badge && (
        <div className="absolute -bottom-0.5 -right-0.5">
          {badge}
        </div>
      )}
    </div>
  );
}

export default Avatar;
export { Avatar };
export type { AvatarProps, AvatarSize };
