import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "New Customer",
};

async function NewCustomerContent() {
  const { business } = await requireBusinessContext();

  return (
    <div>
      <PageHeader
        title="Add customer"
        description={`Create a new customer profile for ${business.name}.`}
        actions={
          <Link
            href="/customers"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to customers
          </Link>
        }
      />

      <CustomerForm mode="create" />
    </div>
  );
}

export default function NewCustomerPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-80 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <NewCustomerContent />
    </Suspense>
  );
}
