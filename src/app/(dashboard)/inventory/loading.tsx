import { Skeleton } from "@/components/ui/skeleton";

export default function InventoryLoading() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-9 w-36" />
      </div>
      <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
      <Skeleton className="h-12 w-full rounded-lg border border-border bg-surface" />
      <Skeleton className="h-72 w-full rounded-lg border border-border bg-surface" />
    </div>
  );
}
