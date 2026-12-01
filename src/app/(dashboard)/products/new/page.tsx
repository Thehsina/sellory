import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductForm } from "@/features/products/components/product-form";
import { getCategoryOptions } from "@/features/products/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "New Product",
};

async function NewProductContent() {
  const { business } = await requireBusinessContext();
  const categories = await getCategoryOptions(business.id);

  return (
    <div>
      <PageHeader
        title="Add product"
        description={`Create a new catalog item for ${business.name}.`}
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

      <ProductForm
        mode="create"
        categories={categories}
        currency={business.currency}
      />
    </div>
  );
}

export default function NewProductPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-80 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <NewProductContent />
    </Suspense>
  );
}
