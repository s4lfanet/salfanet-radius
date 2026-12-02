'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface CyberCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'glass' | 'neon' | 'hologram';
  neonColor?: 'cyan' | 'magenta' | 'purple' | 'blue' | 'green';
  hoverEffect?: boolean;
  glowIntensity?: 'none' | 'low' | 'medium' | 'high';
}

const CyberCard = React.forwardRef<HTMLDivElement, CyberCardProps>(
  ({ className, variant = 'default', neonColor = 'cyan', hoverEffect = true, glowIntensity = 'low', children, ...props }, ref) => {
    const neonColorMap = {
      cyan: {
        border: 'border-brand-500/30',
        hoverBorder: 'hover:border-brand-500/60',
        glow: 'shadow-md shadow-brand-500/10',
        hoverGlow: 'hover:shadow-lg hover:shadow-brand-500/20',
        gradient: 'from-brand-500/10 to-transparent',
      },
      magenta: {
        border: 'border-pink-500/30',
        hoverBorder: 'hover:border-pink-400/60',
        glow: 'shadow-md shadow-pink-500/20',
        hoverGlow: 'hover:shadow-md shadow-pink-500/20',
        gradient: 'from-pink-500/10 to-transparent',
      },
      purple: {
        border: 'border-border',
        hoverBorder: 'hover:border-border',
        glow: 'shadow-md shadow-violet-500/20',
        hoverGlow: 'hover:shadow-md shadow-violet-500/20',
        gradient: 'from-primary/10 to-transparent',
      },
      blue: {
        border: 'border-blue-500/30',
        hoverBorder: 'hover:border-blue-400/60',
        glow: 'shadow-md shadow-blue-500/20',
        hoverGlow: 'hover:shadow-md shadow-blue-500/20',
        gradient: 'from-blue-500/10 to-transparent',
      },
      green: {
        border: 'border-green-500/30',
        hoverBorder: 'hover:border-green-400/60',
        glow: 'shadow-md shadow-green-500/20',
        hoverGlow: 'hover:shadow-md shadow-green-500/20',
        gradient: 'from-green-500/10 to-transparent',
      },
    };

    // Every variant renders the Azure Ocean surface; the old neon colours
    // only tint the hover border now. Props stay for compatibility.
    const tint = {
      cyan: 'hover:border-primary/35',
      magenta: 'hover:border-violet-500/35',
      purple: 'hover:border-violet-500/35',
      blue: 'hover:border-sky-500/35',
      green: 'hover:border-emerald-500/35',
    }[neonColor];
    void neonColorMap; void glowIntensity;
    const base = 'bg-card text-card-foreground border border-border rounded-2xl shadow-[var(--ao-shadow-sm)]';
    const variantStyles = {
      default: cn(base, hoverEffect && tint),
      glass: cn(base, hoverEffect && tint),
      neon: cn(base, 'relative overflow-hidden', hoverEffect && tint),
      hologram: cn(base, 'ao-stat ao-tone-blue', hoverEffect && tint),
    };

    return (
      <div
        ref={ref}
        className={cn(
          'transition-[border-color,box-shadow] duration-200',
          variantStyles[variant],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CyberCard.displayName = 'CyberCard';

// Card Header
const CyberCardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col gap-1.5 p-5 pb-0', className)}
    {...props}
  />
));
CyberCardHeader.displayName = 'CyberCardHeader';

// Card Title
const CyberCardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, children, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      'text-lg font-bold tracking-wide text-foreground',
      className
    )}
    {...props}
  >
    {children}
  </h3>
));
CyberCardTitle.displayName = 'CyberCardTitle';

// Card Description
const CyberCardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
));
CyberCardDescription.displayName = 'CyberCardDescription';

// Card Content
const CyberCardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-5', className)} {...props} />
));
CyberCardContent.displayName = 'CyberCardContent';

// Card Footer
const CyberCardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'flex items-center gap-3 p-5 pt-0 border-t border-border/50 mt-4',
      className
    )}
    {...props}
  />
));
CyberCardFooter.displayName = 'CyberCardFooter';

// Stats Card Component
interface CyberStatsCardProps {
  title: string;
  value: string | number;
  icon?: React.ReactNode;
  change?: { value: number; type: 'increase' | 'decrease' };
  neonColor?: 'cyan' | 'magenta' | 'purple' | 'green';
  className?: string;
}

function CyberStatsCard({
  title,
  value,
  icon,
  change,
  neonColor = 'cyan',
  className,
}: CyberStatsCardProps) {
  const toneClass = {
    cyan: 'ao-tone-blue',
    magenta: 'ao-tone-violet',
    purple: 'ao-tone-violet',
    green: 'ao-tone-emerald',
  };

  return (
    <CyberCard neonColor={neonColor} className={cn('p-4 ao-stat', toneClass[neonColor], className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            {title}
          </p>
          <p className="text-2xl font-bold text-foreground tabular-nums">
            {value}
          </p>
          {change && (
            <p className={cn(
              'text-xs mt-1 font-medium',
              change.type === 'increase' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            )}>
              {change.type === 'increase' ? '↑' : '↓'} {Math.abs(change.value)}%
            </p>
          )}
        </div>
        {icon && (
          <div className={cn('p-2.5 rounded-xl ao-tone-icon', toneClass[neonColor])}>
            <div>{icon}</div>
          </div>
        )}
      </div>
    </CyberCard>
  );
}

export {
  CyberCard,
  CyberCardHeader,
  CyberCardTitle,
  CyberCardDescription,
  CyberCardContent,
  CyberCardFooter,
  CyberStatsCard,
};
