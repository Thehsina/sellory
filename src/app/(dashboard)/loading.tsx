import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-5">
      <div className="space-y-2 border-b border-border pb-4">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-lg border border-border bg-surface lg:col-span-2" />
        <Skeleton className="h-72 rounded-lg border border-border bg-surface" />
      </div>
    </div>
  );
}
