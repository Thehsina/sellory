import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { ProductFilters } from "@/features/products/components/product-filters";
import { ProductsSubnav } from "@/features/products/components/products-subnav";
import { ProductsTable } from "@/features/products/components/products-table";
import {
  getProductsPageData,
  normalizeProductFilters,
} from "@/features/products/queries";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Products",
};

async function ProductsPageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ business, role }, rawParams] = await Promise.all([
    requireBusinessContext(),
    searchParams,
  ]);

  const filters = normalizeProductFilters(rawParams);
  const data = await getProductsPageData(business.id, filters);
  const canDelete = hasRequiredRole(role, ["owner", "admin"]);

  return (
    <div>
      <PageHeader
        title="Products"
        description={`Manage your catalog, pricing, categories, and product photos for ${business.name}.`}
        actions={
          <Link
            href="/products/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_rgba(23,32,51,0.08)] transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add product
          </Link>
        }
      />

      <ProductsSubnav />

      <div className="space-y-4">
        <ProductFilters
          key={`${filters.query}|${filters.category}|${filters.status}`}
          filters={filters}
          categories={data.categories}
        />

        {data.error ? (
          <AuthAlert variant="error" message={data.error} />
        ) : (
          <ProductsTable
            products={data.products}
            currency={business.currency}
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

export default function ProductsPage({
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
      <ProductsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
