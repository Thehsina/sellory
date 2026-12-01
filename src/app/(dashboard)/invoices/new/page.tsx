import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateInvoiceForm } from "@/features/invoices/components/create-invoice-form";
import { getEligibleOrdersForInvoicing } from "@/features/invoices/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "New Invoice",
};

interface NewInvoicePageProps {
  searchParams: Promise<{ orderId?: string }>;
}

function NewInvoiceSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

async function NewInvoiceContent({ searchParams }: NewInvoicePageProps) {
  const [{ business }, rawParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);
  const orders = await getEligibleOrdersForInvoicing(business.id);

  return (
    <div className="space-y-5">
      <PageHeader
        title="New invoice"
        description="Generate an invoice from an active order using locked database totals."
        actions={
          <Link
            href="/invoices"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to invoices
          </Link>
        }
      />

      <CreateInvoiceForm
        orders={orders}
        currency={business.currency}
        initialOrderId={
          typeof rawParams.orderId === "string" ? rawParams.orderId : undefined
        }
      />
    </div>
  );
}

export default function NewInvoicePage({ searchParams }: NewInvoicePageProps) {
  return (
    <Suspense fallback={<NewInvoiceSkeleton />}>
      <NewInvoiceContent searchParams={searchParams} />
    </Suspense>
  );
}
