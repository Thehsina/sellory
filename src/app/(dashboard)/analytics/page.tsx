import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { AnalyticsBreakdowns } from "@/features/analytics/components/analytics-breakdowns";
import { AnalyticsFilters } from "@/features/analytics/components/analytics-filters";
import { ChannelBreakdownChart } from "@/features/analytics/components/channel-breakdown-chart";
import { RevenueTrendChart } from "@/features/analytics/components/revenue-trend-chart";
import { getAnalyticsPageData } from "@/features/analytics/queries";
import { resolveAnalyticsFilters } from "@/features/analytics/schemas";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Analytics",
};

  interface AnalyticsPageProps {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
  }

  function AnalyticsSkeleton() {
    return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <Skeleton className="h-14 w-full rounded-lg border border-border bg-surface" />
      <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <Skeleton className="h-[280px] w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <Skeleton className="h-[280px] w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
    );
  }

  async function AnalyticsPageContent({ searchParams }: AnalyticsPageProps) {
    const [{ business }, rawSearchParams] = await Promise.all([
      requireBusinessContext(),
      searchParams,
    ]);

    const filters = resolveAnalyticsFilters(rawSearchParams);
    const data = await getAnalyticsPageData(business.id, filters);

    return (
      <div className="space-y-5">
        <PageHeader
          title="Analytics"
          description={`Revenue trends, channel attribution, and top products for ${business.name}.`}
          actions={
            <>
              <Link
                href="/invoices"
                className="inline-flex h-9 items-center rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                View invoices
              </Link>
              <Link
                href="/orders"
                className="inline-flex h-9 items-center rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                View orders
              </Link>
            </>
          }
        />

        <AnalyticsFilters
          key={`${filters.preset}:${filters.dateFrom}:${filters.dateTo}:${filters.channel}`}
          filters={filters}
        />

        {data.error ? <AuthAlert variant="error" message={data.error} /> : null}

        <section
          aria-label="Analytics metrics"
          className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(23,32,51,0.04)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
        >
          <div className="px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Booked Revenue
            </p>
            <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
              {formatCurrency(data.kpis.bookedRevenue, business.currency)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {data.kpis.totalOrders} active order
              {data.kpis.totalOrders === 1 ? "" : "s"}
              {data.kpis.cancelledOrders > 0
                ? ` · ${data.kpis.cancelledOrders} cancelled`
                : ""}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Cash Collected
            </p>
            <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-success">
              {formatCurrency(data.kpis.collectedPayments, business.currency)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {data.kpis.collectionRatePercent}% collection ratio
              {data.kpis.refundedAmount > 0
                ? ` · ${formatCurrency(data.kpis.refundedAmount, business.currency)} refunded`
                : ""}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Average Order Value
            </p>
            <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
              {formatCurrency(data.kpis.averageOrderValue, business.currency)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {filters.rangeLabel}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Open Receivables
            </p>
            <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
              {formatCurrency(
                data.kpis.openReceivablesAmount,
                business.currency
              )}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {data.kpis.overdueInvoicesCount > 0 ? (
                <span className="font-medium text-danger">
                  {data.kpis.overdueInvoicesCount} overdue invoice
                  {data.kpis.overdueInvoicesCount === 1 ? "" : "s"}
                </span>
              ) : (
                "Current across all invoices"
              )}
            </p>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <RevenueTrendChart
              data={data.dailySeries}
              currency={business.currency}
              rangeLabel={filters.rangeLabel}
            />
          </div>
          <ChannelBreakdownChart
            channels={data.channels}
            currency={business.currency}
          />
        </div>

        <AnalyticsBreakdowns
          topProducts={data.topProducts}
          paymentMethods={data.paymentMethods}
          orderStatuses={data.orderStatuses}
          topCustomers={data.topCustomers}
          currency={business.currency}
        />
      </div>
    );
  }

  export default function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
    return (
      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsPageContent searchParams={searchParams} />
      </Suspense>
    );
  }
