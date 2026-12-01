import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { History } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { InventoryFilters } from "@/features/inventory/components/inventory-filters";
import { InventoryKpis } from "@/features/inventory/components/inventory-kpis";
import { InventorySubnav } from "@/features/inventory/components/inventory-subnav";
import { InventoryTable } from "@/features/inventory/components/inventory-table";
import {
  getInventoryPageData,
  normalizeInventoryFilters,
} from "@/features/inventory/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Inventory",
};

async function InventoryPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ business }, rawParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizeInventoryFilters(rawParams);
  const data = await getInventoryPageData(business.id, filters);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description={`Track stock levels, low-stock alerts, and adjustments for ${business.name}.`}
        actions={
          <Link
            href="/inventory/movements"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <History className="h-4 w-4" aria-hidden="true" />
            Movement history
          </Link>
        }
      />

      <InventorySubnav />

      <InventoryKpis summary={data.summary} />

      <div className="space-y-4">
        <InventoryFilters
          key={`${filters.query}|${filters.category}|${filters.stockStatus}`}
          filters={filters}
          categories={data.categories}
        />

        {data.error ? (
          <AuthAlert variant="error" message={data.error} />
        ) : (
          <InventoryTable
            items={data.items}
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

export default function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
          <Skeleton className="h-64 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <InventoryPageContent searchParams={searchParams} />
    </Suspense>
  );
}
