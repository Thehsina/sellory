import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, ShoppingBag } from "lucide-react";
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
  formatOrderChannel,
  OrderPaymentBadge,
  OrderStatusBadge,
} from "@/features/orders/components/order-badges";
import type {
  OrderListFilters,
  OrderListItem,
} from "@/features/orders/queries";
import { ORDERS_PAGE_SIZE } from "@/features/orders/schemas";
import { formatCurrency, formatDate } from "@/lib/utils/format";

interface OrdersTableProps {
  orders: OrderListItem[];
  currency: string;
  filters: OrderListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
}

function buildPageHref(filters: OrderListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.dateFrom) params.set("from", filters.dateFrom);
  if (filters.dateTo) params.set("to", filters.dateTo);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/orders?${qs}` : "/orders";
}

export function OrdersTable({
  orders,
  currency,
  filters,
  totalCount,
  currentPage,
  totalPages,
}: OrdersTableProps) {
  const hasFilters =
    Boolean(filters.query) ||
    filters.status !== "all" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />}
        title={hasFilters ? "No matching orders" : "No orders recorded yet"}
        description={
          hasFilters
            ? "Try adjusting your order search, status, or date range filters."
            : "Create your first order to automatically calculate totals, deduct stock, and track fulfillment."
        }
        action={
          hasFilters ? (
            <Link
              href="/orders"
              className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Reset filters
            </Link>
          ) : (
            <Link
              href="/orders/new"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Create order
            </Link>
          )
        }
      />
    );
  }

  const startItem = (currentPage - 1) * ORDERS_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * ORDERS_PAGE_SIZE, totalCount);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="hidden md:table-cell">Channel</TableHead>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden lg:table-cell">Payment</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <Link
                    href={`/orders/${order.id}`}
                    className="font-mono text-xs font-semibold text-primary hover:underline"
                  >
                    {order.orderNumber}
                  </Link>
                </TableCell>

                <TableCell>
                  {order.customerId && order.customerName ? (
                    <Link
                      href={`/customers/${order.customerId}`}
                      className="font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {order.customerName}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">
                      Walk-in / Direct
                    </span>
                  )}
                </TableCell>

                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {formatOrderChannel(order.channel)}
                </TableCell>

                <TableCell className="hidden whitespace-nowrap tabular-nums text-xs text-muted-foreground sm:table-cell">
                  {formatDate(order.orderedAt)}
                </TableCell>

                <TableCell>
                  <OrderStatusBadge status={order.status} />
                </TableCell>

                <TableCell className="hidden lg:table-cell">
                  <OrderPaymentBadge paymentStatus={order.paymentStatus} />
                </TableCell>

                <TableCell className="text-right font-semibold tabular-nums">
                  {formatCurrency(order.totalAmount, currency)}
                </TableCell>

                <TableCell className="text-right">
                  <Link
                    href={`/orders/${order.id}`}
                    aria-label={`View ${order.orderNumber}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 text-xs text-muted-foreground sm:flex-row">
          <p className="tabular-nums">
            Showing{" "}
            <span className="font-medium text-foreground">{startItem}</span>–
            <span className="font-medium text-foreground">{endItem}</span> of{" "}
            <span className="font-medium text-foreground">{totalCount}</span>{" "}
            orders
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
