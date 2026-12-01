import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { InvoiceFilters } from "@/features/invoices/components/invoice-filters";
import { InvoicesTable } from "@/features/invoices/components/invoices-table";
import {
  getInvoicesPageData,
  normalizeInvoiceFilters,
} from "@/features/invoices/queries";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Invoices",
};

interface InvoicesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function InvoicesLoadingSkeleton() {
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

async function InvoicesPageContent({ searchParams }: InvoicesPageProps) {
  const [{ business }, rawSearchParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizeInvoiceFilters(rawSearchParams);
  const { invoices, summary, totalCount, totalPages, currentPage, error } =
    await getInvoicesPageData(business.id, filters);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoices"
        description="Generate, issue, and track customer invoices linked to your orders."
        actions={
          <Link
            href="/invoices/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_rgba(23,32,51,0.08)] transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New invoice
          </Link>
        }
      />

      <section
        aria-label="Invoice summary"
        className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(23,32,51,0.04)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Active Invoiced
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
            {formatCurrency(summary.totalInvoiced, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Issued and open invoices
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Collected
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-success">
            {formatCurrency(summary.totalCollected, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Completed payments applied
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Outstanding Balance
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
            {formatCurrency(summary.outstandingBalance, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Remaining receivables
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Overdue Invoices
          </p>
          <p
            className={`mt-1.5 font-heading text-xl font-bold tabular-nums ${
              summary.overdueCount > 0 ? "text-danger" : "text-foreground"
            }`}
          >
            {summary.overdueCount}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Past due date
          </p>
        </div>
      </section>

      <InvoiceFilters
        key={`${filters.query}:${filters.status}:${filters.dateFrom}:${filters.dateTo}`}
        filters={filters}
      />

      {error ? <AuthAlert variant="error" message={error} /> : null}

      <InvoicesTable
        invoices={invoices}
        currency={business.currency}
        filters={filters}
        totalCount={totalCount}
        currentPage={currentPage}
        totalPages={totalPages}
      />
    </div>
  );
}

export default function InvoicesPage({ searchParams }: InvoicesPageProps) {
  return (
    <Suspense fallback={<InvoicesLoadingSkeleton />}>
      <InvoicesPageContent searchParams={searchParams} />
    </Suspense>
  );
}
