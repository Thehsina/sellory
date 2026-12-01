import Link from "next/link";
import { ChevronLeft, ChevronRight, History } from "lucide-react";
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
import {
  type InventoryMovementItem,
  type MovementListFilters,
} from "@/features/inventory/queries";
import { MOVEMENTS_PAGE_SIZE } from "@/features/inventory/schemas";
import { formatDate } from "@/lib/utils/format";
import type { InventoryMovementType } from "@/types/database";

interface MovementsTableProps {
  movements: InventoryMovementItem[];
  filters: MovementListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
}

const MOVEMENT_BADGES: Record<
  InventoryMovementType,
  { label: string; variant: "primary" | "success" | "warning" | "neutral" }
> = {
  restock: { label: "Restock", variant: "success" },
  initial: { label: "Initial", variant: "primary" },
  return: { label: "Return", variant: "primary" },
  adjustment: { label: "Adjustment", variant: "warning" },
  sale: { label: "Sale", variant: "neutral" },
};

function buildPageHref(filters: MovementListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.productId !== "all") params.set("product", filters.productId);
  if (filters.movementType !== "all") params.set("type", filters.movementType);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/inventory/movements?${qs}` : "/inventory/movements";
}

export function MovementsTable({
  movements,
  filters,
  totalCount,
  currentPage,
  totalPages,
}: MovementsTableProps) {
  const hasFilters =
    filters.productId !== "all" || filters.movementType !== "all";

  if (movements.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-5 w-5" aria-hidden="true" />}
        title={
          hasFilters
            ? "No matching stock movements"
            : "No stock movements recorded yet"
        }
        description={
          hasFilters
            ? "Try clearing or changing your product or movement type filter."
            : "Every stock addition, reduction, correction, or order sale will appear here as an immutable audit record."
        }
        action={
          <Link
            href={hasFilters ? "/inventory/movements" : "/inventory"}
            className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            {hasFilters ? "Reset filters" : "Go to Stock Overview"}
          </Link>
        }
      />
    );
  }

  const startItem = (currentPage - 1) * MOVEMENTS_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * MOVEMENTS_PAGE_SIZE, totalCount);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Change</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead className="hidden md:table-cell">Reason</TableHead>
              <TableHead className="hidden lg:table-cell">
                Performed By
              </TableHead>
              <TableHead className="text-right">Timestamp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movements.map((mov) => {
              const badgeMeta = MOVEMENT_BADGES[mov.movementType];
              const isPositive = mov.quantityChange > 0;

              return (
                <TableRow key={mov.id}>
                  <TableCell>
                    <Link
                      href={`/products/${mov.productId}`}
                      className="block font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {mov.productName}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">
                      {mov.productSku ? `SKU: ${mov.productSku}` : "No SKU"}
                    </span>
                  </TableCell>

                  <TableCell>
                    <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
                  </TableCell>

                  <TableCell
                    className={`text-right font-semibold tabular-nums ${
                      isPositive ? "text-success" : "text-danger"
                    }`}
                  >
                    {isPositive
                      ? `+${mov.quantityChange}`
                      : mov.quantityChange}
                  </TableCell>

                  <TableCell className="text-right tabular-nums text-xs text-muted-foreground">
                    <span>{mov.previousStock}</span>
                    <span className="mx-1">→</span>
                    <span className="font-semibold text-foreground">
                      {mov.resultingStock}
                    </span>
                  </TableCell>

                  <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">
                    {mov.notes ?? (mov.referenceType === "order" ? "Order sale" : "—")}
                  </TableCell>

                  <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                    {mov.performedByName}
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-right tabular-nums text-xs text-muted-foreground">
                    {formatDate(mov.createdAt, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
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
            movements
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
