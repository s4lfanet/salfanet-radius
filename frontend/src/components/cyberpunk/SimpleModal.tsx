'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NumberInput } from '@/components/ui/number-input';

/**
 * SimpleModal - A lightweight cyberpunk-themed modal component
 * Compatible with existing isOpen/onClose patterns used throughout admin pages
 */

interface SimpleModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
    showClose?: boolean;
    className?: string;
}

interface ModalHeaderProps {
    children: React.ReactNode;
    onClose?: () => void;
    className?: string;
}

interface ModalBodyProps {
    children: React.ReactNode;
    className?: string;
}

interface ModalFooterProps {
    children: React.ReactNode;
    className?: string;
}

const sizeClasses = {
    xs: 'max-w-xs',
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    full: 'max-w-[95vw] h-[90vh]',
};

export function SimpleModal({
    isOpen,
    onClose,
    children,
    size = 'md',
    showClose = true,
    className
}: SimpleModalProps) {
    // Stable ref for onClose - prevents useEffect churn when consumers pass inline arrows.
    // Without this, every parent re-render (e.g. notification polling every 30s,
    // or setFormData on each keystroke) creates a new onClose reference, causing the
    // Escape-key effect to teardown/setup on EVERY render. On mobile this rapid
    // event-listener churn interferes with virtual-keyboard focus → keyboard dismisses.
    const onCloseRef = React.useRef(onClose);
    React.useLayoutEffect(() => { onCloseRef.current = onClose; });

    // Track where pointer-down started so we only close on intentional backdrop clicks,
    // not when the user drags from inside the modal to outside (common on mobile).
    const pointerDownTarget = React.useRef<EventTarget | null>(null);
    const contentRef = React.useRef<HTMLDivElement>(null);

    // Handle escape key - depends only on isOpen (not onClose)
    React.useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onCloseRef.current();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isOpen]);

    // Prevent body scroll when modal is open
    React.useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    // Backdrop click handler: close only if both pointer-down and pointer-up
    // happened outside the modal content. This prevents accidental closes from
    // drag interactions and is reliable across desktop and mobile browsers.
    const handlePointerDown = React.useCallback((e: React.PointerEvent) => {
        pointerDownTarget.current = e.target;
    }, []);

    const handleClick = React.useCallback((e: React.MouseEvent) => {
        // Only close if both the mousedown/touchstart AND the click landed
        // outside the modal content panel
        if (
            contentRef.current &&
            !contentRef.current.contains(e.target as Node) &&
            !contentRef.current.contains(pointerDownTarget.current as Node)
        ) {
            onCloseRef.current();
        }
        pointerDownTarget.current = null;
    }, []);

    if (!isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
            onPointerDown={handlePointerDown}
            onClick={handleClick}
        >
            {/* Backdrop with blur and subtle grid */}
            <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm animate-in fade-in-0 duration-200" />

            {/* Modal Container */}
            <div
                ref={contentRef}
                className={cn(
                    'relative w-full modal-content max-h-[90vh] flex flex-col',
                    sizeClasses[size],
                    // Animation
                    'animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-4 duration-200',
                    // Base styles - theme aware
                    'bg-card text-card-foreground rounded-[20px] overflow-hidden',
                    // Border with glow
                    'border border-border',
                    // Shadow glow effect
                    'shadow-[0_24px_60px_-20px_rgb(15_23_42/0.35)]',
                    className
                )}
                onClick={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
            >

                {/* Close button */}
                {showClose && (
                    <button
                        onClick={(e) => { e.stopPropagation(); onCloseRef.current(); }}
                        className={cn(
                            'absolute right-3 top-3 z-10 rounded-lg p-2',
                            'text-muted-foreground hover:text-primary',
                            'bg-transparent hover:bg-muted',
                            'border border-transparent',
                            'transition duration-200',
                            'focus:outline-none focus:ring-2 focus:ring-primary/50'
                        )}
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}

                {children}
            </div>
        </div>,
        document.body
    );
}

export function ModalHeader({ children, onClose: _onClose, className }: ModalHeaderProps) {
    return (
        <div className={cn(
            'px-5 py-4 border-b border-border dark:border-border',
            'bg-slate-100 dark:bg-muted',
            className
        )}>
            {children}
        </div>
    );
}

export function ModalTitle({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <h2 className={cn(
            'text-lg font-bold modal-title-override',
            className
        )}>
            {children}
        </h2>
    );
}

export function ModalDescription({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <p className={cn('text-xs text-muted-foreground mt-1', className)}>
            {children}
        </p>
    );
}

export function ModalBody({ children, className }: ModalBodyProps) {
    return (
        <div className={cn(
            'px-5 py-4 max-h-[70vh] overflow-y-auto flex-1 min-h-0',
            // Custom scrollbar for cyberpunk theme
            'scrollbar-thin scrollbar-thumb-violet-500/40 scrollbar-track-transparent',
            className
        )}>
            {children}
        </div>
    );
}

export function ModalFooter({ children, className }: ModalFooterProps) {
    return (
        <div className={cn(
            'px-5 py-4 border-t border-border dark:border-border',
            'bg-slate-50 dark:bg-muted',
            'flex items-center justify-end gap-3',
            className
        )}>
            {children}
        </div>
    );
}

// Cyberpunk styled form input for modals
export function ModalInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
    // Number fields must be clearable while typing; see NumberInput.
    const Field = props.type === 'number' ? NumberInput : 'input';
    return (
        <Field
            className={cn(
                'w-full px-3 py-2 text-sm',
                'bg-card border border-border rounded-[10px]',
                'text-foreground placeholder-muted-foreground',
                'focus:border-primary focus:ring-4 focus:ring-primary/15',
                
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'transition outline-none',
                className
            )}
            {...props}
        />
    );
}

export function ModalSelect({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select
            className={cn(
                'w-full px-3 py-2 text-sm',
                'bg-card border border-border rounded-[10px]',
                'text-foreground',
                'focus:border-primary focus:ring-4 focus:ring-primary/15',
                'transition outline-none appearance-none cursor-pointer',
                className
            )}
            {...props}
        >
            {children}
        </select>
    );
}

export function ModalTextarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
    return (
        <textarea
            className={cn(
                'w-full px-3 py-2 text-sm',
                'bg-card border border-border rounded-[10px]',
                'text-foreground placeholder-muted-foreground',
                'focus:border-primary focus:ring-4 focus:ring-primary/15',
                
                'transition outline-none resize-none',
                className
            )}
            {...props}
        />
    );
}

export function ModalLabel({ children, className, required }: { children: React.ReactNode; className?: string; required?: boolean }) {
    return (
        <label className={cn('block text-xs font-medium text-foreground dark:text-muted-foreground mb-1.5', className)}>
            {children}
            {required && <span className="text-destructive ml-0.5">*</span>}
        </label>
    );
}

// Button variants for modal
export function ModalButton({
    variant = 'primary',
    className,
    children,
    ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'success' }) {
    const variants = {
        primary: 'ao-gradient-primary text-white font-semibold shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] hover:brightness-110',
        secondary: 'bg-card border border-border text-foreground hover:border-primary/40 hover:text-primary',
        danger: 'bg-destructive text-white font-semibold hover:bg-destructive/90',
        success: 'bg-emerald-600 text-white font-semibold hover:bg-emerald-700',
    };

    return (
        <button
            className={cn(
                'px-4 py-2 text-sm rounded-lg',
                'transition duration-200',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                variants[variant],
                className
            )}
            {...props}
        >
            {children}
        </button>
    );
}
