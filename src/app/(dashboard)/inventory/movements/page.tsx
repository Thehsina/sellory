import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { InventorySubnav } from "@/features/inventory/components/inventory-subnav";
import { MovementFilters } from "@/features/inventory/components/movement-filters";
import { MovementsTable } from "@/features/inventory/components/movements-table";
import {
  getInventoryMovementsPageData,
  normalizeMovementFilters,
} from "@/features/inventory/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Stock Movement History",
};

async function MovementsPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ business }, rawParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizeMovementFilters(rawParams);
  const data = await getInventoryMovementsPageData(business.id, filters);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description={`Immutable stock movement audit log for ${business.name}.`}
        actions={
          <Link
            href="/inventory"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Stock overview
          </Link>
        }
      />

      <InventorySubnav />

      <div className="space-y-4">
        <MovementFilters
          key={`${filters.productId}|${filters.movementType}`}
          filters={filters}
          products={data.productOptions}
        />

        {data.error ? (
          <AuthAlert variant="error" message={data.error} />
        ) : (
          <MovementsTable
            movements={data.movements}
            filters={filters}
            totalCount={data.totalCount}
            currentPage={data.currentPage}
            totalPages={data.totalPages}
          />
        )}
      </div>
    </div>
  );
}

export default function InventoryMovementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-12 w-full rounded-lg border border-border bg-surface" />
          <Skeleton className="h-64 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <MovementsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
