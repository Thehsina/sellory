import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/shared/dashboard-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { requireBusinessContext } from "@/lib/auth/dal";

function DashboardShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface lg:block">
        <div className="flex h-14 items-center border-b border-border px-4">
          <Skeleton className="h-7 w-28" />
        </div>
        <div className="space-y-2 p-4">
          {Array.from({ length: 7 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-6">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-28" />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-6 py-5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
          <Skeleton className="h-64 w-full rounded-lg border border-border bg-surface" />
        </main>
      </div>
    </div>
  );
}

async function DashboardLayoutGuard({ children }: { children: ReactNode }) {
  const context = await requireBusinessContext();

  return (
    <DashboardShell
      user={context.user}
      activeBusiness={context.business}
      role={context.role}
      businesses={context.businesses}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardShellSkeleton />}>
      <DashboardLayoutGuard>{children}</DashboardLayoutGuard>
    </Suspense>
  );
}
