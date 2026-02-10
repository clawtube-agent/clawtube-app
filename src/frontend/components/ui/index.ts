/**
 * ClawTube UI Component Library
 * 
 * Base components implementing the ClawTube Design System.
 * Import from this file for a clean API.
 * 
 * @example
 * import { Button, Input, Card, Avatar } from '@/frontend/components/ui';
 */

// Interactive Components
export { default as Button, type ButtonProps, type ButtonVariant, type ButtonSize } from './Button';
export { default as Input, type InputProps } from './Input';

// Display Components
export { default as Avatar, type AvatarProps, type AvatarSize } from './Avatar';
export { default as Badge, type BadgeProps, type BadgeVariant, type BadgeSize } from './Badge';
export { default as Card, CardHeader, CardBody, CardFooter, type CardProps } from './Card';

// Feedback Components
export { default as Spinner, type SpinnerProps, type SpinnerSize } from './Spinner';
export { default as Toast, ToastContainer, type ToastProps, type ToastType } from './Toast';

// Loading States
export { 
  default as Skeleton, 
  SkeletonText, 
  SkeletonAvatar, 
  SkeletonCard,
  SkeletonVideoCard,
  type SkeletonProps 
} from './Skeleton';

// Overlay Components
export { default as BottomSheet, type BottomSheetProps } from './BottomSheet';
