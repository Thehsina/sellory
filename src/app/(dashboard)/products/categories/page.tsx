import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { CategoriesManager } from "@/features/products/components/categories-manager";
import { ProductsSubnav } from "@/features/products/components/products-subnav";
import { getCategoriesWithCounts } from "@/features/products/queries";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Product Categories",
};

async function CategoriesContent() {
  const { business, role } = await requireBusinessContext();
  const { categories, error } = await getCategoriesWithCounts(business.id);
  const canDelete = hasRequiredRole(role, ["owner", "admin"]);

  return (
    <div>
      <PageHeader
        title="Products"
        description={`Organize product categories for ${business.name}.`}
        actions={
          <Link
            href="/products"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to products
          </Link>
        }
      />

      <ProductsSubnav />

      {error ? (
        <AuthAlert variant="error" message={error} />
      ) : (
        <CategoriesManager categories={categories} canDelete={canDelete} />
      )}
    </div>
  );
}

export default function ProductCategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-64 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <CategoriesContent />
    </Suspense>
  );
}
