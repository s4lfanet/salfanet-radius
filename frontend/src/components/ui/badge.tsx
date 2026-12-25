import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1.5 [&>svg]:pointer-events-none focus-visible:ring-2 focus-visible:ring-ring/40 transition-colors duration-150 overflow-hidden",
  {
    variants: {
      variant: {
        default: "bg-primary/10 text-primary border-primary/20 dark:bg-primary/15 dark:text-[#a5b4fc] dark:border-primary/30 [a&]:hover:bg-primary/15",
        secondary: "bg-muted text-muted-foreground border-border [a&]:hover:bg-muted/70",
        destructive: "bg-destructive/10 text-red-600 border-destructive/20 dark:bg-destructive/15 dark:text-red-300 dark:border-destructive/30 [a&]:hover:bg-destructive/15",
        outline: "bg-transparent text-foreground border-border [a&]:hover:border-primary/40 [a&]:hover:text-primary",
        success: "bg-success/10 text-emerald-700 border-success/20 dark:bg-success/15 dark:text-emerald-300 dark:border-success/30 [a&]:hover:bg-success/15",
        warning: "bg-warning/10 text-amber-700 border-warning/25 dark:bg-warning/15 dark:text-amber-300 dark:border-warning/30 [a&]:hover:bg-warning/15",
        info: "bg-info/10 text-sky-700 border-info/20 dark:bg-info/15 dark:text-sky-300 dark:border-info/30 [a&]:hover:bg-info/15",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
