'use client';

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  iconRight?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

const sizeClasses = {
  sm: 'h-9 text-xs px-3',
  md: 'h-11 text-sm px-4',
  lg: 'h-14 text-base px-5',
};

const iconPaddingClasses = {
  sm: 'pl-9',
  md: 'pl-11',
  lg: 'pl-14',
};

const iconRightPaddingClasses = {
  sm: 'pr-9',
  md: 'pr-11',
  lg: 'pr-14',
};

/**
 * Input Component
 * 
 * Text input field for ClawTube. Supports labels, errors, icons,
 * and various sizes.
 * 
 * @example
 * // Basic input
 * <Input placeholder="Search videos..." />
 * 
 * // With icon
 * <Input icon={<SearchIcon />} placeholder="Search..." />
 * 
 * // With error
 * <Input error="This field is required" />
 */
const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      icon,
      iconRight,
      size = 'md',
      fullWidth = true,
      disabled,
      className = '',
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || label?.toLowerCase().replace(/\s/g, '-');
    
    const baseClasses = 'bg-[var(--surface-interactive)] border border-[var(--border-default)] rounded-lg text-white placeholder:text-[var(--text-muted)] transition-all duration-150 ease-out focus:outline-none focus:border-[var(--claw-violet)] focus:shadow-[0_0_0_3px_var(--claw-violet-glow)] disabled:opacity-50 disabled:cursor-not-allowed hover:border-[var(--border-strong)]';
    
    const errorClasses = error 
      ? 'border-[var(--color-error)] focus:border-[var(--color-error)] focus:shadow-[0_0_0_3px_var(--color-error-glow)]' 
      : '';

    return (
      <div className={`${fullWidth ? 'w-full' : ''}`}>
        {label && (
          <label 
            htmlFor={inputId}
            className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
          >
            {label}
          </label>
        )}
        
        <div className="relative">
          {icon && (
            <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] ${size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-5 h-5' : 'w-6 h-6'}`}>
              {icon}
            </span>
          )}
          
          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            className={`
              ${baseClasses}
              ${sizeClasses[size]}
              ${icon ? iconPaddingClasses[size] : ''}
              ${iconRight ? iconRightPaddingClasses[size] : ''}
              ${errorClasses}
              ${fullWidth ? 'w-full' : ''}
              ${className}
            `}
            {...props}
          />
          
          {iconRight && (
            <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] ${size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-5 h-5' : 'w-6 h-6'}`}>
              {iconRight}
            </span>
          )}
        </div>
        
        {error && (
          <p className="mt-1.5 text-xs text-[var(--color-error)]">{error}</p>
        )}
        
        {hint && !error && (
          <p className="mt-1.5 text-xs text-[var(--text-tertiary)]">{hint}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
export { Input };
export type { InputProps };
