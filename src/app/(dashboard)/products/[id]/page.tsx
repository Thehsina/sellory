import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Package, Pencil } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { DeleteProductDialog } from "@/features/products/components/delete-product-dialog";
import { getProductById } from "@/features/products/queries";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Product Details",
};

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ business, role }, { id }] = await Promise.all([
    requireBusinessContext(),
    params,
  ]);

  const product = await getProductById(business.id, id);
  if (!product) {
    notFound();
  }

  const canDelete = hasRequiredRole(role, ["owner", "admin"]);
  const marginAmount =
    product.costPrice !== null ? product.price - product.costPrice : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={product.name}
        description={
          product.sku ? `SKU: ${product.sku}` : "No SKU assigned"
        }
        actions={
          <>
            <Link
              href="/products"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Products
            </Link>
            <Link
              href={`/products/${product.id}/edit`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </Link>
            {canDelete ? (
              <DeleteProductDialog
                productId={product.id}
                productName={product.name}
                redirectAfter
                triggerVariant="outline"
                triggerSize="md"
                triggerLabel="Delete"
              />
            ) : null}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Catalog Details</CardTitle>
            <Badge variant={product.isActive ? "success" : "neutral"}>
              {product.isActive ? "Active" : "Inactive"}
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="w-44 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Category
                  </TableCell>
                  <TableCell>
                    {product.categoryName ?? "Uncategorized"}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Selling price
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {formatCurrency(product.price, business.currency)}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Cost price
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {product.costPrice !== null
                      ? formatCurrency(product.costPrice, business.currency)
                      : "Not set"}
                  </TableCell>
                </TableRow>
                {marginAmount !== null ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Unit margin
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCurrency(marginAmount, business.currency)}
                    </TableCell>
                  </TableRow>
                ) : null}
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Stock quantity
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {product.stockQuantity} units (managed in Inventory)
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Description
                  </TableCell>
                  <TableCell className="whitespace-pre-line text-muted-foreground">
                    {product.description ?? "No description provided."}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Last updated
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {formatDate(product.updatedAt)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Product Image</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted">
              {product.imageUrl ? (
                <Image
                  src={product.imageUrl}
                  alt={product.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 320px"
                  className="object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <Package className="h-8 w-8" aria-hidden="true" />
                  <span className="text-xs">No image uploaded</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-72 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
