'use client';

import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'interactive' | 'glow';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const variantClasses = {
  default: 'bg-[var(--surface-raised)] border border-[var(--border-subtle)]',
  elevated: 'bg-[var(--surface-elevated)] border border-[var(--border-default)] shadow-lg',
  interactive: 'bg-[var(--surface-raised)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] hover:-translate-y-0.5 hover:shadow-lg transition-all duration-150 cursor-pointer',
  glow: 'bg-[var(--surface-raised)] border border-[var(--border-subtle)] hover:border-[var(--claw-violet)] hover:shadow-[var(--glow-violet)] transition-all duration-150 cursor-pointer',
};

const paddingClasses = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

/**
 * Card Component
 * 
 * Container for grouped content. Supports different elevation
 * levels and interactive states.
 * 
 * @example
 * // Basic card
 * <Card padding="md">Content here</Card>
 * 
 * // Interactive card (clickable)
 * <Card variant="interactive" onClick={handleClick}>
 *   Click me
 * </Card>
 * 
 * // Glow effect on hover
 * <Card variant="glow">Special content</Card>
 */
const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      variant = 'default',
      padding = 'md',
      children,
      className = '',
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={`
          rounded-xl
          overflow-hidden
          ${variantClasses[variant]}
          ${paddingClasses[padding]}
          ${className}
        `}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

// Card sub-components
function CardHeader({ 
  children, 
  className = '' 
}: { 
  children: ReactNode; 
  className?: string;
}) {
  return (
    <div className={`pb-3 border-b border-[var(--border-subtle)] ${className}`}>
      {children}
    </div>
  );
}

function CardBody({ 
  children, 
  className = '' 
}: { 
  children: ReactNode; 
  className?: string;
}) {
  return (
    <div className={`py-3 ${className}`}>
      {children}
    </div>
  );
}

function CardFooter({ 
  children, 
  className = '' 
}: { 
  children: ReactNode; 
  className?: string;
}) {
  return (
    <div className={`pt-3 border-t border-[var(--border-subtle)] ${className}`}>
      {children}
    </div>
  );
}

export default Card;
export { Card, CardHeader, CardBody, CardFooter };
export type { CardProps };
