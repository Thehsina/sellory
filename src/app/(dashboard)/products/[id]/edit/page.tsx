import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductForm } from "@/features/products/components/product-form";
import {
  getCategoryOptions,
  getProductById,
} from "@/features/products/queries";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Edit Product",
};

async function EditProductContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ business }, { id }] = await Promise.all([
    requireBusinessContext(),
    params,
  ]);

  const [product, categories] = await Promise.all([
    getProductById(business.id, id),
    getCategoryOptions(business.id),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div>
      <PageHeader
        title={`Edit ${product.name}`}
        description={`Update pricing, category, status, or image for ${business.name}.`}
        actions={
          <Link
            href={`/products/${product.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to details
          </Link>
        }
      />

      <ProductForm
        mode="edit"
        categories={categories}
        currency={business.currency}
        product={product}
      />
    </div>
  );
}

export default function EditProductPage({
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
      <EditProductContent params={params} />
    </Suspense>
  );
}
