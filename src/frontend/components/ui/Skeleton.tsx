'use client';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
}

const roundedClasses = {
  none: 'rounded-none',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  full: 'rounded-full',
};

/**
 * Skeleton Component
 * 
 * Placeholder loading state for content. Uses the shimmer animation
 * from the design system.
 * 
 * @example
 * // Text placeholder
 * <Skeleton width="100%" height={16} rounded="md" />
 * 
 * // Avatar placeholder
 * <Skeleton width={48} height={48} rounded="full" />
 * 
 * // Video thumbnail
 * <Skeleton width="100%" height={200} rounded="lg" />
 */
function Skeleton({
  width = '100%',
  height = 16,
  rounded = 'md',
  className = '',
}: SkeletonProps) {
  const widthStyle = typeof width === 'number' ? `${width}px` : width;
  const heightStyle = typeof height === 'number' ? `${height}px` : height;
  
  return (
    <div
      className={`skeleton ${roundedClasses[rounded]} ${className}`}
      style={{ width: widthStyle, height: heightStyle }}
      role="status"
      aria-label="Loading"
    />
  );
}

// Pre-built skeleton patterns
function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton 
          key={i} 
          height={14} 
          width={i === lines - 1 ? '75%' : '100%'} 
          rounded="sm" 
        />
      ))}
    </div>
  );
}

function SkeletonAvatar({ size = 48 }: { size?: number }) {
  return <Skeleton width={size} height={size} rounded="full" />;
}

function SkeletonCard() {
  return (
    <div className="bg-[var(--surface-raised)] rounded-lg overflow-hidden">
      <Skeleton height={180} rounded="none" />
      <div className="p-3 space-y-2">
        <div className="flex items-center gap-2">
          <SkeletonAvatar size={32} />
          <Skeleton height={14} width="60%" rounded="sm" />
        </div>
        <SkeletonText lines={2} />
      </div>
    </div>
  );
}

function SkeletonVideoCard() {
  return (
    <div className="space-y-2">
      <Skeleton height={200} rounded="lg" className="aspect-[9/16]" />
      <div className="flex gap-3">
        <SkeletonAvatar size={40} />
        <div className="flex-1 space-y-1.5">
          <Skeleton height={14} width="90%" rounded="sm" />
          <Skeleton height={12} width="60%" rounded="sm" />
        </div>
      </div>
    </div>
  );
}

export default Skeleton;
export { 
  Skeleton, 
  SkeletonText, 
  SkeletonAvatar, 
  SkeletonCard,
  SkeletonVideoCard 
};
export type { SkeletonProps };
