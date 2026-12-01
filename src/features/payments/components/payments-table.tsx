import Link from "next/link";
import { ChevronLeft, ChevronRight, CreditCard } from "lucide-react";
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
  formatPaymentMethod,
  PaymentRecordStatusBadge,
} from "@/features/payments/components/payment-badges";
import { PaymentRowActions } from "@/features/payments/components/payment-row-actions";
import type {
  PaymentListFilters,
  PaymentListItem,
} from "@/features/payments/queries";
import { PAYMENTS_PAGE_SIZE } from "@/features/payments/schemas";
import { formatCurrency, formatDate } from "@/lib/utils/format";

interface PaymentsTableProps {
  payments: PaymentListItem[];
  currency: string;
  filters: PaymentListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
  canSettle: boolean;
  canRefund: boolean;
}

function buildPageHref(filters: PaymentListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.method !== "all") params.set("method", filters.method);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.dateFrom) params.set("from", filters.dateFrom);
  if (filters.dateTo) params.set("to", filters.dateTo);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/payments?${qs}` : "/payments";
}

export function PaymentsTable({
  payments,
  currency,
  filters,
  totalCount,
  currentPage,
  totalPages,
  canSettle,
  canRefund,
}: PaymentsTableProps) {
  const hasFilters =
    Boolean(filters.query) ||
    filters.method !== "all" ||
    filters.status !== "all" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  if (payments.length === 0) {
    return (
      <EmptyState
        icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
        title={hasFilters ? "No matching payments" : "No payments recorded yet"}
        description={
          hasFilters
            ? "Try adjusting your search, payment method, status, or date filters."
            : "Record payments against orders and issued invoices to synchronize balances automatically."
        }
        action={
          hasFilters ? (
            <Link
              href="/payments"
              className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Reset filters
            </Link>
          ) : undefined
        }
      />
    );
  }

  const startItem = (currentPage - 1) * PAYMENTS_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * PAYMENTS_PAGE_SIZE, totalCount);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Paid Date</TableHead>
              <TableHead>Order / Invoice</TableHead>
              <TableHead className="hidden md:table-cell">Customer</TableHead>
              <TableHead className="hidden sm:table-cell">Method</TableHead>
              <TableHead className="hidden lg:table-cell">Reference</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                  {formatDate(payment.paidAt, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-0.5">
                    <Link
                      href={`/orders/${payment.orderId}`}
                      className="font-mono text-xs font-semibold text-foreground hover:text-primary"
                    >
                      {payment.orderNumber}
                    </Link>
                    {payment.invoiceId && payment.invoiceNumber ? (
                      <Link
                        href={`/invoices/${payment.invoiceId}`}
                        className="font-mono text-[11px] text-primary hover:underline"
                      >
                        {payment.invoiceNumber}
                      </Link>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        Order payment
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {payment.customerId && payment.customerName ? (
                    <Link
                      href={`/customers/${payment.customerId}`}
                      className="text-sm text-foreground hover:text-primary"
                    >
                      {payment.customerName}
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      Walk-in customer
                    </span>
                  )}
                </TableCell>
                <TableCell className="hidden text-xs text-foreground sm:table-cell">
                  {formatPaymentMethod(payment.method)}
                </TableCell>
                <TableCell className="hidden max-w-[160px] truncate font-mono text-xs text-muted-foreground lg:table-cell">
                  {payment.reference ?? "—"}
                </TableCell>
                <TableCell>
                  <PaymentRecordStatusBadge status={payment.status} />
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums text-foreground">
                  {formatCurrency(payment.amount, currency)}
                </TableCell>
                <TableCell className="text-right">
                  <PaymentRowActions
                    paymentId={payment.id}
                    amount={payment.amount}
                    currency={currency}
                    status={payment.status}
                    canSettle={canSettle}
                    canRefund={canRefund}
                  />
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
            payments
          </p>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildPageHref(filters, currentPage - 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 text-xs text-muted-foreground opacity-60">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </span>
            )}
            <span className="tabular-nums">
              Page {currentPage} of {totalPages}
            </span>
            {currentPage < totalPages ? (
              <Link
                href={buildPageHref(filters, currentPage + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-muted px-2.5 text-xs text-muted-foreground opacity-60">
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
