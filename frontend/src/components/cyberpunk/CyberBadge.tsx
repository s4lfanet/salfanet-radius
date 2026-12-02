'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const cyberBadgeVariants = cva(
  // Base styles
  'inline-flex items-center justify-center font-semibold whitespace-nowrap transition-colors duration-150',
  {
    variants: {
      variant: {
        default: 'bg-primary/10 text-primary border border-primary/20 dark:bg-primary/15 dark:text-[#a5b4fc] dark:border-primary/30',
        magenta: 'bg-violet-500/10 text-violet-700 border border-violet-500/20 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
        purple: 'bg-violet-500/10 text-violet-700 border border-violet-500/20 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
        success: 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
        destructive: 'bg-red-500/10 text-red-700 border border-red-500/20 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
        warning: 'bg-amber-500/10 text-amber-700 border border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
        info: 'bg-sky-500/10 text-sky-700 border border-sky-500/20 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
        'solid-cyan': 'ao-gradient-primary text-white border border-transparent',
        'solid-magenta': 'bg-violet-500 text-white border border-transparent',
        'solid-success': 'bg-emerald-500 text-white border border-transparent',
        'solid-destructive': 'bg-red-500 text-white border border-transparent',
        outline: 'bg-transparent text-foreground border border-border hover:border-primary/40 hover:text-primary',
        glass: 'bg-muted text-muted-foreground border border-border',
      },
      size: {
        sm: 'px-2 py-0.5 text-[11px] rounded-full',
        default: 'px-2.5 py-0.5 text-xs rounded-full',
        lg: 'px-3 py-1 text-xs rounded-full',
      },
      animated: {
        true: '',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      animated: false,
    },
  }
);

interface CyberBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof cyberBadgeVariants> {
  icon?: React.ReactNode;
  dot?: boolean;
  pulse?: boolean;
}

const CyberBadge = React.forwardRef<HTMLSpanElement, CyberBadgeProps>(
  ({ className, variant, size, animated, icon, dot, pulse, children, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(cyberBadgeVariants({ variant, size, animated }), className)}
        {...props}
      >
        {dot && (
          <span className={cn(
            'w-1.5 h-1.5 rounded-full mr-1.5',
            'bg-current',
            pulse && 'animate-pulse'
          )} />
        )}
        {icon && <span className="mr-1">{icon}</span>}
        {children}
      </span>
    );
  }
);

CyberBadge.displayName = 'CyberBadge';

// Status badge with specific status styling
interface CyberStatusBadgeProps {
  status: 'online' | 'offline' | 'pending' | 'active' | 'inactive' | 'error' | 'warning' | 'success';
  label?: string;
  size?: 'sm' | 'default' | 'lg';
  showDot?: boolean;
  className?: string;
}

function CyberStatusBadge({
  status,
  label,
  size = 'default',
  showDot = true,
  className,
}: CyberStatusBadgeProps) {
  const statusConfig = {
    online: { variant: 'success' as const, label: 'Online' },
    offline: { variant: 'destructive' as const, label: 'Offline' },
    pending: { variant: 'warning' as const, label: 'Pending' },
    active: { variant: 'default' as const, label: 'Active' },
    inactive: { variant: 'glass' as const, label: 'Inactive' },
    error: { variant: 'destructive' as const, label: 'Error' },
    warning: { variant: 'warning' as const, label: 'Warning' },
    success: { variant: 'success' as const, label: 'Success' },
  };

  const config = statusConfig[status];

  return (
    <CyberBadge
      variant={config.variant}
      size={size}
      dot={showDot}
      pulse={status === 'online' || status === 'pending'}
      className={className}
    >
      {label || config.label}
    </CyberBadge>
  );
}

// Counter badge (for notifications, etc.)
interface CyberCounterBadgeProps {
  count: number;
  maxCount?: number;
  variant?: 'default' | 'magenta' | 'destructive';
  size?: 'sm' | 'default' | 'lg';
  className?: string;
}

function CyberCounterBadge({
  count,
  maxCount = 99,
  variant = 'default',
  size = 'default',
  className,
}: CyberCounterBadgeProps) {
  const displayCount = count > maxCount ? `${maxCount}+` : count.toString();

  if (count <= 0) return null;

  return (
    <CyberBadge
      variant={variant}
      size={size}
      className={cn('min-w-[20px] text-center', className)}
    >
      {displayCount}
    </CyberBadge>
  );
}

export { CyberBadge, cyberBadgeVariants, CyberStatusBadge, CyberCounterBadge };
