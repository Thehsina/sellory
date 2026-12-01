import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { PaymentFilters } from "@/features/payments/components/payment-filters";
import { PaymentsTable } from "@/features/payments/components/payments-table";
import { RecordPaymentDialog } from "@/features/payments/components/record-payment-dialog";
import {
  getPayableTargets,
  getPaymentsPageData,
  normalizePaymentFilters,
} from "@/features/payments/queries";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Payments",
};

interface PaymentsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function PaymentsLoadingSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-36" />
      </div>
      <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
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

async function PaymentsPageContent({ searchParams }: PaymentsPageProps) {
  const [{ business, role }, rawSearchParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizePaymentFilters(rawSearchParams);
  const canSettle = hasRequiredRole(role, ["owner", "admin", "staff"]);
  const canRefund = hasRequiredRole(role, ["owner", "admin"]);

  const [{ payments, summary, totalCount, totalPages, currentPage, error }, targets] =
    await Promise.all([
      getPaymentsPageData(business.id, filters),
      canSettle ? getPayableTargets(business.id) : Promise.resolve([]),
    ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments"
        description="Record payments, settle pending transfers, and synchronize order & invoice balances."
        actions={
          canSettle ? (
            <RecordPaymentDialog
              currency={business.currency}
              targets={targets}
              triggerVariant="primary"
              triggerSize="md"
            />
          ) : null
        }
      />

      <section
        aria-label="Payment summary"
        className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(23,32,51,0.04)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Collected
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-success">
            {formatCurrency(summary.totalCollected, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Completed payments
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pending Settlement
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-warning">
            {formatCurrency(summary.pendingAmount, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Reserved balance
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pending Items
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
            {summary.pendingCount}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Awaiting confirmation
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Refunded Total
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
            {formatCurrency(summary.refundedTotal, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Full payment refunds
          </p>
        </div>
      </section>

      <PaymentFilters
        key={`${filters.query}:${filters.method}:${filters.status}:${filters.dateFrom}:${filters.dateTo}`}
        filters={filters}
      />

      {error ? <AuthAlert variant="error" message={error} /> : null}

      <PaymentsTable
        payments={payments}
        currency={business.currency}
        filters={filters}
        totalCount={totalCount}
        currentPage={currentPage}
        totalPages={totalPages}
        canSettle={canSettle}
        canRefund={canRefund}
      />
    </div>
  );
}

export default function PaymentsPage({ searchParams }: PaymentsPageProps) {
  return (
    <Suspense fallback={<PaymentsLoadingSkeleton />}>
      <PaymentsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
