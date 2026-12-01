import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderForm } from "@/features/orders/components/order-form";
import { getOrderFormOptions } from "@/features/orders/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "New Order",
};

function NewOrderSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

async function NewOrderContent() {
  const { business } = await requireBusinessContext();
  const { products, customers } = await getOrderFormOptions(business.id);

  return (
    <div className="space-y-5">
      <PageHeader
        title="New order"
        description="Select a customer, add products, and deduct stock atomically on creation."
        actions={
          <Link
            href="/orders"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to orders
          </Link>
        }
      />

      <OrderForm
        products={products}
        initialCustomers={customers}
        currency={business.currency}
      />
    </div>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<NewOrderSkeleton />}>
      <NewOrderContent />
    </Suspense>
  );
}
