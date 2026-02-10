'use client';

import { useEffect, useState, type ReactNode } from 'react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  id: string;
  type?: ToastType;
  title?: string;
  message: string;
  duration?: number;
  onClose: (id: string) => void;
}

interface ToastConfig {
  icon: ReactNode;
  className: string;
}

const toastConfigs: Record<ToastType, ToastConfig> = {
  success: {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
    className: 'border-[var(--color-success)] text-[var(--color-success)]',
  },
  error: {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    className: 'border-[var(--color-error)] text-[var(--color-error)]',
  },
  warning: {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    className: 'border-[var(--color-warning)] text-[var(--color-warning)]',
  },
  info: {
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    className: 'border-[var(--color-info)] text-[var(--color-info)]',
  },
};

/**
 * Toast Component
 * 
 * Temporary notification messages. Auto-dismisses after duration.
 * 
 * @example
 * // Use with ToastContainer and useToast hook
 * const { toast } = useToast();
 * toast.success('Video uploaded successfully!');
 * toast.error('Failed to upload video');
 */
function Toast({
  id,
  type = 'info',
  title,
  message,
  duration = 4000,
  onClose,
}: ToastProps) {
  const [isExiting, setIsExiting] = useState(false);
  const config = toastConfigs[type];

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => onClose(id), 200);
    }, duration);

    return () => clearTimeout(timer);
  }, [id, duration, onClose]);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => onClose(id), 200);
  };

  return (
    <div
      role="alert"
      className={`
        flex items-start gap-3
        p-4
        bg-[var(--surface-raised)]
        border-l-4
        rounded-lg
        shadow-xl
        min-w-[300px]
        max-w-[400px]
        ${config.className}
        ${isExiting ? 'animate-slide-down' : 'animate-slide-up'}
      `}
    >
      <span className="flex-shrink-0">{config.icon}</span>
      
      <div className="flex-1 min-w-0">
        {title && (
          <p className="font-medium text-white text-sm">{title}</p>
        )}
        <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      </div>
      
      <button
        onClick={handleClose}
        className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-white hover:bg-[var(--surface-interactive)] transition-colors"
        aria-label="Close"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

/**
 * ToastContainer Component
 * 
 * Renders all active toasts. Place once at the root of your app.
 */
function ToastContainer({ toasts, onClose }: { 
  toasts: Array<Omit<ToastProps, 'onClose'>>;
  onClose: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div 
      className="fixed top-4 right-4 z-[var(--z-toast)] flex flex-col gap-2"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} {...toast} onClose={onClose} />
      ))}
    </div>
  );
}

export default Toast;
export { Toast, ToastContainer };
export type { ToastProps, ToastType };
