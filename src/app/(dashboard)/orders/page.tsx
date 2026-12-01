import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { OrderFilters } from "@/features/orders/components/order-filters";
import { OrdersTable } from "@/features/orders/components/orders-table";
import {
  getOrdersPageData,
  normalizeOrderFilters,
} from "@/features/orders/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Orders",
};

interface OrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function OrdersLoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

async function OrdersPageContent({ searchParams }: OrdersPageProps) {
  const [{ business }, rawSearchParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizeOrderFilters(rawSearchParams);
  const { orders, totalCount, totalPages, currentPage, error } =
    await getOrdersPageData(business.id, filters);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Create orders, deduct inventory atomically, and track fulfillment."
        actions={
          <Link
            href="/orders/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_rgba(23,32,51,0.08)] transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New order
          </Link>
        }
      />

      <OrderFilters
        key={`${filters.query}:${filters.status}:${filters.dateFrom}:${filters.dateTo}`}
        filters={filters}
      />

      {error ? <AuthAlert variant="error" message={error} /> : null}

      <OrdersTable
        orders={orders}
        currency={business.currency}
        filters={filters}
        totalCount={totalCount}
        currentPage={currentPage}
        totalPages={totalPages}
      />
    </div>
  );
}

export default function OrdersPage({ searchParams }: OrdersPageProps) {
  return (
    <Suspense fallback={<OrdersLoadingSkeleton />}>
      <OrdersPageContent searchParams={searchParams} />
    </Suspense>
  );
}
