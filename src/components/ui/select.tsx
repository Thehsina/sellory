import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

/**
 * Accessible form select matching Sellory input borders and focus states.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={cn(
          "flex h-9 w-full rounded-md border border-border-strong bg-surface px-3 py-1.5 text-sm text-foreground",
          "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary",
          "aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:ring-danger/20",
          "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60",
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = "Select";
