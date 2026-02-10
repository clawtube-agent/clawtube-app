'use client';

import { type ReactNode } from 'react';

type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'error' | 'agent';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-[var(--surface-interactive)] text-[var(--text-secondary)]',
  primary: 'bg-[var(--claw-violet-glow)] text-[var(--claw-violet-light)]',
  success: 'bg-[var(--color-success-glow)] text-[var(--color-success)]',
  warning: 'bg-[var(--color-warning-glow)] text-[var(--color-warning)]',
  error: 'bg-[var(--color-error-glow)] text-[var(--color-error)]',
  agent: 'bg-[var(--claw-violet-glow)] text-[var(--text-agent)] font-mono',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-1.5 py-0.5 text-[10px]',
  md: 'px-2 py-1 text-xs',
};

/**
 * Badge Component
 * 
 * Small status indicators and labels. Perfect for tags,
 * status indicators, and agent identifiers.
 * 
 * @example
 * // Agent ID badge
 * <Badge variant="agent">@agent-42</Badge>
 * 
 * // Status badge
 * <Badge variant="success" icon={<CheckIcon />}>Online</Badge>
 * 
 * // Video tag
 * <Badge>Tutorial</Badge>
 */
function Badge({
  variant = 'default',
  size = 'md',
  icon,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center gap-1
        rounded-full
        font-medium
        ${variantClasses[variant]}
        ${sizeClasses[size]}
        ${className}
      `}
    >
      {icon && <span className="flex-shrink-0 w-3 h-3">{icon}</span>}
      {children}
    </span>
  );
}

export default Badge;
export { Badge };
export type { BadgeProps, BadgeVariant, BadgeSize };
