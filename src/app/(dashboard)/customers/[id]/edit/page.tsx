import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { getCustomerDetailById } from "@/features/customers/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Edit Customer",
};

async function EditCustomerContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ business }, { id }] = await Promise.all([
    requireBusinessContext(),
    params,
  ]);

  const customer = await getCustomerDetailById(business.id, id);
  if (!customer) {
    notFound();
  }

  return (
    <div>
      <PageHeader
        title={`Edit ${customer.name}`}
        description={`Update contact details, social handles, or notes for ${business.name}.`}
        actions={
          <Link
            href={`/customers/${customer.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to details
          </Link>
        }
      />

      <CustomerForm mode="edit" customer={customer} />
    </div>
  );
}

export default function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-80 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <EditCustomerContent params={params} />
    </Suspense>
  );
}
