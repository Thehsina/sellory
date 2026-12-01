import type * as React from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Consistent loading placeholder bar aligned with Sellory surface tokens.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-surface-muted", className)}
      {...props}
    />
  );
}
