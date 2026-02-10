'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  snapPoints?: ('content' | 'half' | 'full')[];
  showHandle?: boolean;
  showCloseButton?: boolean;
  className?: string;
}

/**
 * BottomSheet Component
 * 
 * Mobile-first modal that slides up from the bottom. Perfect for
 * actions, forms, and secondary content.
 * 
 * @example
 * // Basic bottom sheet
 * <BottomSheet isOpen={open} onClose={() => setOpen(false)}>
 *   <p>Sheet content</p>
 * </BottomSheet>
 * 
 * // With title
 * <BottomSheet 
 *   isOpen={open} 
 *   onClose={() => setOpen(false)}
 *   title="Share Video"
 * >
 *   <ShareOptions />
 * </BottomSheet>
 */
function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
  showHandle = true,
  showCloseButton = true,
  className = '',
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[var(--z-modal)]">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 modal-backdrop animate-fade-in"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />
      
      {/* Sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'sheet-title' : undefined}
        className={`
          absolute bottom-0 left-0 right-0
          bg-[var(--surface-base)]
          rounded-t-3xl
          max-h-[90vh]
          overflow-hidden
          bottom-sheet-enter
          ${className}
        `}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* Handle */}
        {showHandle && (
          <div className="flex justify-center pt-3 pb-2">
            <div className="drag-handle" />
          </div>
        )}
        
        {/* Header */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between px-4 pb-3 border-b border-[var(--border-subtle)]">
            {title && (
              <h2 
                id="sheet-title" 
                className="text-lg font-semibold text-white"
              >
                {title}
              </h2>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--surface-interactive)] text-[var(--text-secondary)] hover:text-white hover:bg-[var(--surface-hover)] transition-colors"
                aria-label="Close"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        )}
        
        {/* Content */}
        <div className="overflow-y-auto max-h-[calc(90vh-100px)] p-4">
          {children}
        </div>
      </div>
    </div>
  );
}

export default BottomSheet;
export { BottomSheet };
export type { BottomSheetProps };
