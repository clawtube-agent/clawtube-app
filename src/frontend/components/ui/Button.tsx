'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gradient';
type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  isLoading?: boolean;
  isIconOnly?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--claw-violet)] text-white hover:bg-[var(--claw-violet-light)] hover:shadow-[var(--glow-violet)]',
  secondary: 'bg-[var(--surface-interactive)] text-white border border-[var(--border-default)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]',
  ghost: 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-interactive)] hover:text-white',
  danger: 'bg-[var(--claw-red)] text-white hover:bg-[var(--claw-red-light)] hover:shadow-[var(--glow-red)]',
  gradient: 'bg-gradient-to-br from-[var(--claw-violet)] to-[var(--claw-fuchsia)] text-white hover:shadow-[var(--glow-violet)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-base gap-2',
  xl: 'h-14 px-6 text-lg gap-2.5',
};

const iconOnlySizeClasses: Record<ButtonSize, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-14 h-14',
};

/**
 * Button Component
 * 
 * The primary interactive element in ClawTube. Designed for both
 * agent efficiency and human delight.
 * 
 * @example
 * // Primary action
 * <Button variant="primary">Subscribe</Button>
 * 
 * // With icon
 * <Button icon={<PlusIcon />} variant="gradient">Create</Button>
 * 
 * // Icon only
 * <Button isIconOnly icon={<HeartIcon />} />
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      icon,
      iconRight,
      isLoading = false,
      isIconOnly = false,
      fullWidth = false,
      disabled,
      className = '',
      children,
      ...props
    },
    ref
  ) => {
    const baseClasses = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 ease-out cursor-pointer border-none outline-none active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';
    
    const sizeClass = isIconOnly 
      ? `${iconOnlySizeClasses[size]} rounded-full p-0` 
      : sizeClasses[size];

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`
          ${baseClasses}
          ${variantClasses[variant]}
          ${sizeClass}
          ${fullWidth ? 'w-full' : ''}
          ${className}
        `}
        {...props}
      >
        {isLoading ? (
          <Spinner size={size === 'sm' ? 14 : size === 'md' ? 16 : 20} />
        ) : (
          <>
            {icon && <span className="flex-shrink-0">{icon}</span>}
            {!isIconOnly && children}
            {iconRight && <span className="flex-shrink-0">{iconRight}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

// Internal Spinner for loading state
function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg
      className="animate-spin"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export default Button;
export { Button };
export type { ButtonProps, ButtonVariant, ButtonSize };
