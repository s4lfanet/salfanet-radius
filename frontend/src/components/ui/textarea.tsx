import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "border-border placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 aria-invalid:ring-destructive/10 aria-invalid:border-destructive/60 bg-card text-foreground flex field-sizing-content min-h-24 w-full rounded-[10px] border px-3.5 py-2.5 text-base transition-[border-color,box-shadow] duration-150 outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm resize-none hover:border-primary/40",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
