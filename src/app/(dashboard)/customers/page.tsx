import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { CustomerFilters } from "@/features/customers/components/customer-filters";
import { CustomersTable } from "@/features/customers/components/customers-table";
import {
  getCustomersPageData,
  normalizeCustomerFilters,
} from "@/features/customers/queries";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Customers",
};

async function CustomersPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ business, role }, rawParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizeCustomerFilters(rawParams);
  const data = await getCustomersPageData(business.id, filters);
  const canDelete = hasRequiredRole(role, ["owner", "admin"]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description={`Manage buyer profiles, social handles, and purchase records for ${business.name}.`}
        actions={
          <Link
            href="/customers/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_rgba(23,32,51,0.08)] transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add customer
          </Link>
        }
      />

      <div className="space-y-4">
        <CustomerFilters key={filters.query} filters={filters} />

        {data.error ? (
          <AuthAlert variant="error" message={data.error} />
        ) : (
          <CustomersTable
            customers={data.customers}
            canDelete={canDelete}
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

export default function CustomersPage({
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
      <CustomersPageContent searchParams={searchParams} />
    </Suspense>
  );
}
