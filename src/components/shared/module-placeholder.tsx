import { Suspense, type ReactNode } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { requireBusinessContext } from "@/lib/auth/dal";

interface ModulePlaceholderProps {
  title: string;
  description: string;
  phaseLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  icon: ReactNode;
}

async function VerifiedModuleContent({
  title,
  description,
  phaseLabel,
  emptyTitle,
  emptyDescription,
  icon,
}: ModulePlaceholderProps) {
  const { business, role } = await requireBusinessContext();

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="neutral">{business.name}</Badge>
            <Badge variant="primary" className="capitalize">
              {role}
            </Badge>
          </div>
        }
      />
      <EmptyState
        icon={icon}
        title={emptyTitle}
        description={emptyDescription}
        action={<Badge variant="neutral">Scheduled for {phaseLabel}</Badge>}
      />
    </>
  );
}

/**
 * Shared server-verified placeholder view for dashboard navigation routes
 * before their dedicated CRUD phases are implemented.
 */
export function ModulePlaceholder(props: ModulePlaceholderProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-44 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <VerifiedModuleContent {...props} />
    </Suspense>
  );
}
