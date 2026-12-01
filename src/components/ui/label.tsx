import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type LabelProps = React.LabelHTMLAttributes<HTMLLabelElement>;

/**
 * Accessible form label component.
 */
export function Label({ className, ...props }: LabelProps) {
  return (
    <label
      className={cn(
        "block text-xs font-semibold tracking-wide text-foreground leading-none",
        className
      )}
      {...props}
    />
  );
}
