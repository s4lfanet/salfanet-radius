import * as React from "react"

import { cn } from "@/lib/utils"
import { NumberInput } from "@/components/ui/number-input"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  // Number fields must be clearable while typing; see NumberInput.
  const Field = type === "number" ? NumberInput : "input"
  return (
    <Field
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground/70 selection:bg-primary/20 selection:text-foreground",
        "h-11 sm:h-10 w-full min-w-0 rounded-[10px] border border-border bg-card px-3.5 py-2 text-base sm:text-sm text-foreground",
        "transition-[border-color,box-shadow] duration-150 outline-none",
        "hover:border-primary/40",
        "focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15",
        "file:inline-flex file:h-8 file:border-0 file:bg-primary/10 file:rounded-lg file:px-3 file:text-sm file:font-medium file:mr-3 file:text-primary",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/40",
        "aria-invalid:border-destructive/60 aria-invalid:ring-4 aria-invalid:ring-destructive/10",
        className
      )}
      {...props}
    />
  )
}

export { Input }
