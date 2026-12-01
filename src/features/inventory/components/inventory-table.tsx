"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  History,
  Package,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { AdjustStockDialog } from "@/features/inventory/components/adjust-stock-dialog";
import { EditThresholdDialog } from "@/features/inventory/components/edit-threshold-dialog";
import {
  type InventoryItem,
  type InventoryListFilters,
} from "@/features/inventory/queries";
import { INVENTORY_PAGE_SIZE, type StockStatus } from "@/features/inventory/schemas";
import { formatDate } from "@/lib/utils/format";

interface InventoryTableProps {
  items: InventoryItem[];
  filters: InventoryListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
}

const STATUS_META: Record<
  StockStatus,
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  in_stock: { label: "In stock", variant: "success" },
  low_stock: { label: "Low stock", variant: "warning" },
  out_of_stock: { label: "Out of stock", variant: "danger" },
};

function buildPageHref(filters: InventoryListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.stockStatus !== "all") params.set("status", filters.stockStatus);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/inventory?${qs}` : "/inventory";
}

export function InventoryTable({
  items,
  filters,
  totalCount,
  currentPage,
  totalPages,
}: InventoryTableProps) {
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(
    null
  );
  const [thresholdItem, setThresholdItem] = useState<InventoryItem | null>(
    null
  );

  const hasFilters =
    Boolean(filters.query) ||
    filters.category !== "all" ||
    filters.stockStatus !== "all";

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Boxes className="h-5 w-5" aria-hidden="true" />}
        title={hasFilters ? "No matching inventory" : "No products to track yet"}
        description={
          hasFilters
            ? "Try clearing or adjusting your search, category, or stock level filters."
            : "Add products in the catalog first, then manage their stock quantities and thresholds here."
        }
        action={
          hasFilters ? (
            <Link
              href="/inventory"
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

  const startItem = (currentPage - 1) * INVENTORY_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * INVENTORY_PAGE_SIZE, totalCount);

  return (
    <>
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Product</TableHead>
                <TableHead className="hidden lg:table-cell">Category</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="hidden text-right sm:table-cell">
                  Threshold
                </TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const statusMeta = STATUS_META[item.stockStatus];
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted">
                          {item.imageUrl ? (
                            <Image
                              src={item.imageUrl}
                              alt={item.name}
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
                            href={`/products/${item.id}`}
                            className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {item.name}
                          </Link>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {item.sku ? `SKU: ${item.sku}` : "No SKU"}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {item.categoryName ?? "Uncategorized"}
                    </TableCell>

                    <TableCell className="text-right font-semibold tabular-nums">
                      {item.stockQuantity}
                    </TableCell>

                    <TableCell className="hidden text-right tabular-nums sm:table-cell">
                      <button
                        type="button"
                        onClick={() => setThresholdItem(item)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground cursor-pointer"
                        title="Edit low-stock threshold"
                      >
                        <span>min {item.lowStockThreshold}</span>
                      </button>
                    </TableCell>

                    <TableCell>
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </TableCell>

                    <TableCell className="hidden tabular-nums text-xs text-muted-foreground md:table-cell">
                      {formatDate(item.updatedAt)}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setAdjustingItem(item)}
                        >
                          <SlidersHorizontal
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Adjust
                        </Button>
                        <Link
                          href={`/inventory/movements?product=${item.id}`}
                          aria-label={`Movement history for ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <p className="tabular-nums">
              Showing{" "}
              <span className="font-medium text-foreground">{startItem}</span>–
              <span className="font-medium text-foreground">{endItem}</span> of{" "}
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

      {adjustingItem ? (
        <AdjustStockDialog
          key={adjustingItem.id}
          item={adjustingItem}
          onClose={() => setAdjustingItem(null)}
        />
      ) : null}

      {thresholdItem ? (
        <EditThresholdDialog
          key={thresholdItem.id}
          item={thresholdItem}
          onClose={() => setThresholdItem(null)}
        />
      ) : null}
    </>
  );
}
