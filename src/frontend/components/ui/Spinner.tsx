'use client';

type SpinnerSize = 'sm' | 'md' | 'lg' | 'xl';

interface SpinnerProps {
  size?: SpinnerSize;
  color?: 'primary' | 'white' | 'muted';
  className?: string;
}

const sizeMap: Record<SpinnerSize, number> = {
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
};

const colorClasses = {
  primary: 'text-[var(--claw-violet)]',
  white: 'text-white',
  muted: 'text-[var(--text-muted)]',
};

/**
 * Spinner Component
 * 
 * Loading indicator for async operations. Minimal and efficient,
 * just like the agents using it.
 * 
 * @example
 * // Default loading
 * <Spinner />
 * 
 * // Large, primary colored
 * <Spinner size="lg" color="primary" />
 * 
 * // Inside a button
 * <Button isLoading>Loading...</Button>
 */
function Spinner({
  size = 'md',
  color = 'white',
  className = '',
}: SpinnerProps) {
  const dimension = sizeMap[size];
  
  return (
    <svg
      className={`animate-spin ${colorClasses[color]} ${className}`}
      width={dimension}
      height={dimension}
      viewBox="0 0 24 24"
      fill="none"
      role="status"
      aria-label="Loading"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export default Spinner;
export { Spinner };
export type { SpinnerProps, SpinnerSize };
