import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, Package, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteProductDialog } from "@/features/products/components/delete-product-dialog";
import {
  PRODUCTS_PAGE_SIZE,
  type ProductListFilters,
  type ProductListItem,
} from "@/features/products/queries";
import { formatCurrency } from "@/lib/utils/format";

interface ProductsTableProps {
  products: ProductListItem[];
  currency: string;
  canDelete: boolean;
  filters: ProductListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
}

function buildPageHref(filters: ProductListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.status !== "all") params.set("status", filters.status);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/products?${qs}` : "/products";
}

export function ProductsTable({
  products,
  currency,
  canDelete,
  filters,
  totalCount,
  currentPage,
  totalPages,
}: ProductsTableProps) {
  const hasFilters =
    Boolean(filters.query) ||
    filters.category !== "all" ||
    filters.status !== "all";

  if (products.length === 0) {
    return (
      <EmptyState
        icon={<Package className="h-5 w-5" aria-hidden="true" />}
        title={hasFilters ? "No matching products" : "No products added yet"}
        description={
          hasFilters
            ? "Try adjusting your search query, category, or status filter."
            : "Add your first product with pricing, SKU, category, and an optional photo."
        }
        action={
          hasFilters ? (
            <Link
              href="/products"
              className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Reset filters
            </Link>
          ) : (
            <Link
              href="/products/new"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Add product
            </Link>
          )
        }
      />
    );
  }

  const startItem = (currentPage - 1) * PRODUCTS_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * PRODUCTS_PAGE_SIZE, totalCount);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Product</TableHead>
              <TableHead className="hidden md:table-cell">Category</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted">
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt={product.name}
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      ) : (
                        <Package
                          className="h-4 w-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/products/${product.id}`}
                        className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {product.name}
                      </Link>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {product.sku ? `SKU: ${product.sku}` : "No SKU"}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {product.categoryName ?? "Uncategorized"}
                </TableCell>

                <TableCell className="text-right font-medium tabular-nums">
                  <div>{formatCurrency(product.price, currency)}</div>
                  {product.costPrice !== null ? (
                    <div className="text-xs font-normal text-muted-foreground">
                      Cost {formatCurrency(product.costPrice, currency)}
                    </div>
                  ) : null}
                </TableCell>

                <TableCell>
                  <Badge variant={product.isActive ? "success" : "neutral"}>
                    {product.isActive ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>

                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/products/${product.id}`}
                      aria-label={`View ${product.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/products/${product.id}/edit`}
                      aria-label={`Edit ${product.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    {canDelete ? (
                      <DeleteProductDialog
                        productId={product.id}
                        productName={product.name}
                      />
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 text-xs text-muted-foreground sm:flex-row">
          <p className="tabular-nums">
            Showing <span className="font-medium text-foreground">{startItem}</span>
            –<span className="font-medium text-foreground">{endItem}</span> of{" "}
            <span className="font-medium text-foreground">{totalCount}</span>{" "}
            products
          </p>

          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildPageHref(filters, currentPage - 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 font-medium text-foreground hover:bg-surface-muted"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 opacity-50">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </span>
            )}

            <span className="px-1 tabular-nums">
              Page {currentPage} of {totalPages}
            </span>

            {currentPage < totalPages ? (
              <Link
                href={buildPageHref(filters, currentPage + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 font-medium text-foreground hover:bg-surface-muted"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 opacity-50">
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
