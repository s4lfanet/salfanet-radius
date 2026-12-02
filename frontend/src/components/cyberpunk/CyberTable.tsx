'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

// Table Container
interface CyberTableProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'neon' | 'glass';
}

const CyberTable = React.forwardRef<HTMLDivElement, CyberTableProps>(
  ({ className, variant = 'default', children, ...props }, ref) => {
    const variantStyles = {
      default: cn(
        'border border-border rounded-2xl overflow-hidden shadow-[var(--ao-shadow-sm)]',
        'shadow-md shadow-brand-500/10',
        'bg-card ao-table'
      ),
      neon: cn(
        'border border-border rounded-2xl overflow-hidden shadow-[var(--ao-shadow-sm)]',
        'shadow-lg shadow-brand-500/15',
        'bg-card ao-table'
      ),
      glass: cn(
        'border border-border rounded-2xl overflow-hidden',
        'shadow-md',
        'bg-card ao-table'
      ),
    };

    return (
      <div
        ref={ref}
        className={cn(
          'relative w-full overflow-x-auto',
          variantStyles[variant],
          className
        )}
        {...props}
      >
        <table className="w-full caption-bottom text-sm">{children}</table>
      </div>
    );
  }
);
CyberTable.displayName = 'CyberTable';

// Table Header
const CyberTableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn(
      'bg-muted/80',
      'border-b border-border',
      '[&_tr]:border-b-0',
      className
    )}
    {...props}
  />
));
CyberTableHeader.displayName = 'CyberTableHeader';

// Table Body
const CyberTableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn('[&_tr:last-child]:border-0', className)}
    {...props}
  />
));
CyberTableBody.displayName = 'CyberTableBody';

// Table Footer
const CyberTableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn(
      'border-t border-border bg-muted/60',
      'font-medium',
      className
    )}
    {...props}
  />
));
CyberTableFooter.displayName = 'CyberTableFooter';

// Table Row
interface CyberTableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  selected?: boolean;
}

const CyberTableRow = React.forwardRef<HTMLTableRowElement, CyberTableRowProps>(
  ({ className, selected, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn(
        'border-b border-border/70 transition-colors duration-150',
        'hover:bg-primary/[0.04]',
        'hover:shadow-sm',
        selected && [
          'bg-primary/[0.08]',
          'shadow-sm',
        ],
        className
      )}
      {...props}
    />
  )
);
CyberTableRow.displayName = 'CyberTableRow';

// Table Head Cell
const CyberTableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      'h-11 px-4 text-left align-middle whitespace-nowrap',
      'font-semibold text-xs',
      'text-muted-foreground',
      'whitespace-nowrap',
      '[&:has([role=checkbox])]:pr-0',
      className
    )}
    {...props}
  />
));
CyberTableHead.displayName = 'CyberTableHead';

// Table Cell
const CyberTableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      'px-4 py-3 align-middle text-foreground',
      '[&:has([role=checkbox])]:pr-0',
      className
    )}
    {...props}
  />
));
CyberTableCell.displayName = 'CyberTableCell';

// Table Caption
const CyberTableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn(
      'mt-4 text-sm text-muted-foreground',
      className
    )}
    {...props}
  />
));
CyberTableCaption.displayName = 'CyberTableCaption';

// Empty State Component
interface CyberTableEmptyProps {
  icon?: React.ReactNode;
  title?: string;
  description?: string;
  action?: React.ReactNode;
}

function CyberTableEmpty({
  icon,
  title = 'No data found',
  description = 'There are no records to display.',
  action,
}: CyberTableEmptyProps) {
  return (
    <CyberTableRow>
      <CyberTableCell colSpan={100} className="h-48">
        <div className="flex flex-col items-center justify-center text-center">
          {icon && (
            <div className="mb-4 p-4 rounded-2xl bg-primary/10 text-primary">
              {icon}
            </div>
          )}
          <h3 className="text-base font-semibold text-foreground mb-1">{title}</h3>
          <p className="text-sm text-muted-foreground mb-4">{description}</p>
          {action}
        </div>
      </CyberTableCell>
    </CyberTableRow>
  );
}

// Skeleton Row for Loading
function CyberTableSkeleton({ columns = 5 }: { columns?: number }) {
  return (
    <>
      {Array.from({ length: 5 }).map((_, rowIndex) => (
        <CyberTableRow key={rowIndex} className="animate-pulse">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <CyberTableCell key={colIndex}>
              <div className="h-4 bg-muted rounded w-full max-w-[150px]" />
            </CyberTableCell>
          ))}
        </CyberTableRow>
      ))}
    </>
  );
}

export {
  CyberTable,
  CyberTableHeader,
  CyberTableBody,
  CyberTableFooter,
  CyberTableRow,
  CyberTableHead,
  CyberTableCell,
  CyberTableCaption,
  CyberTableEmpty,
  CyberTableSkeleton,
};
