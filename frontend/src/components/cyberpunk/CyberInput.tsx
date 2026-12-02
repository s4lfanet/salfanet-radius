'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface CyberInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: 'default' | 'neon' | 'glass';
  neonColor?: 'cyan' | 'magenta' | 'purple';
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const CyberInput = React.forwardRef<HTMLInputElement, CyberInputProps>(
  ({ 
    className, 
    type = 'text', 
    variant = 'default', 
    neonColor = 'cyan',
    label,
    error,
    icon,
    iconPosition = 'left',
    ...props 
  }, ref) => {
    const [isFocused, setIsFocused] = React.useState(false);

    const colorMap = {
      cyan: { labelColor: 'text-primary' },
      magenta: { labelColor: 'text-violet-600 dark:text-violet-300' },
      purple: { labelColor: 'text-violet-600 dark:text-violet-300' },
    };
    const field = 'bg-card border-border hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/15';
    const variantStyles = { default: field, neon: field, glass: field };

    return (
      <div className="w-full">
        {label && (
          <label className={cn(
            'block text-xs font-semibold mb-1.5 transition-colors',
            isFocused ? colorMap[neonColor].labelColor : 'text-muted-foreground'
          )}>
            {label}
          </label>
        )}
        <div className="relative">
          {icon && iconPosition === 'left' && (
            <div className={cn(
              'absolute left-3 top-1/2 -translate-y-1/2 transition-colors',
              isFocused ? colorMap[neonColor].labelColor : 'text-muted-foreground'
            )}>
              {icon}
            </div>
          )}
          <input
            type={type}
            ref={ref}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className={cn(
              // Base styles
              'w-full h-11 sm:h-10 px-3.5 rounded-[10px] text-sm text-foreground',
              'placeholder:text-muted-foreground/70',
              'border outline-none',
              'transition-[border-color,box-shadow] duration-150',
              // Disabled state
              'disabled:opacity-50 disabled:cursor-not-allowed',
              // Error state
              error && 'bg-card border-destructive/60 focus:border-destructive focus:ring-4 focus:ring-destructive/10',
              // Icon padding
              icon && iconPosition === 'left' && 'pl-10',
              icon && iconPosition === 'right' && 'pr-10',
              // Variant styles
              !error && variantStyles[variant],
              className
            )}
            {...props}
          />
          {icon && iconPosition === 'right' && (
            <div className={cn(
              'absolute right-3 top-1/2 -translate-y-1/2 transition-colors',
              isFocused ? colorMap[neonColor].labelColor : 'text-muted-foreground'
            )}>
              {icon}
            </div>
          )}
        </div>
        {error && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
            <span className="inline-block w-1 h-1 rounded-full bg-red-400" />
            {error}
          </p>
        )}
      </div>
    );
  }
);

CyberInput.displayName = 'CyberInput';

// Textarea variant
interface CyberTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  variant?: 'default' | 'neon' | 'glass';
  neonColor?: 'cyan' | 'magenta' | 'purple';
  label?: string;
  error?: string;
}

const CyberTextarea = React.forwardRef<HTMLTextAreaElement, CyberTextareaProps>(
  ({ className, variant: _variant = 'default', neonColor = 'cyan', label, error, ...props }, ref) => {
    const [isFocused, setIsFocused] = React.useState(false);

    const colorMap = {
      cyan: { labelColor: 'text-primary' },
      magenta: { labelColor: 'text-violet-600 dark:text-violet-300' },
      purple: { labelColor: 'text-violet-600 dark:text-violet-300' },
    };

    return (
      <div className="w-full">
        {label && (
          <label className={cn(
            'block text-xs font-semibold mb-1.5 transition-colors',
            isFocused ? colorMap[neonColor].labelColor : 'text-muted-foreground'
          )}>
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className={cn(
            'w-full min-h-[100px] px-3.5 py-2.5 rounded-[10px] text-sm text-foreground',
            'placeholder:text-muted-foreground/70',
            'border border-border outline-none',
            'bg-card hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/15',
            'transition-[border-color,box-shadow] duration-150',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            'resize-none',
            error && 'border-destructive/60 focus:border-destructive focus:ring-destructive/10',
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>
    );
  }
);

CyberTextarea.displayName = 'CyberTextarea';

// Select variant
interface CyberSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  variant?: 'default' | 'neon' | 'glass';
  neonColor?: 'cyan' | 'magenta' | 'purple';
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

const CyberSelect = React.forwardRef<HTMLSelectElement, CyberSelectProps>(
  ({ className, variant: _variant = 'default', neonColor = 'cyan', label, error, options, ...props }, ref) => {
    const [isFocused, setIsFocused] = React.useState(false);

    const colorMap = {
      cyan: { labelColor: 'text-primary' },
      magenta: { labelColor: 'text-violet-600 dark:text-violet-300' },
      purple: { labelColor: 'text-violet-600 dark:text-violet-300' },
    };

    return (
      <div className="w-full">
        {label && (
          <label className={cn(
            'block text-xs font-semibold mb-1.5 transition-colors',
            isFocused ? colorMap[neonColor].labelColor : 'text-muted-foreground'
          )}>
            {label}
          </label>
        )}
        <select
          ref={ref}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className={cn(
            'w-full h-11 sm:h-10 pl-3.5 pr-9 rounded-[10px] text-sm text-foreground',
            'border border-border outline-none',
            'bg-card hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/15',
            'transition-[border-color,box-shadow] duration-150',
            'cursor-pointer appearance-none',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            error && 'border-destructive/60',
            className
          )}
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 12px center',
            backgroundSize: '16px',
          }}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value} className="bg-background">
              {option.label}
            </option>
          ))}
        </select>
        {error && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>
    );
  }
);

CyberSelect.displayName = 'CyberSelect';

export { CyberInput, CyberTextarea, CyberSelect };
