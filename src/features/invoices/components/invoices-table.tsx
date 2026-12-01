import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, FileText } from "lucide-react";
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
import { InvoiceStatusBadge } from "@/features/invoices/components/invoice-status-badge";
import type {
  InvoiceListFilters,
  InvoiceListItem,
} from "@/features/invoices/queries";
import { INVOICES_PAGE_SIZE } from "@/features/invoices/schemas";
import { formatCurrency, formatDate } from "@/lib/utils/format";

interface InvoicesTableProps {
  invoices: InvoiceListItem[];
  currency: string;
  filters: InvoiceListFilters;
  totalCount: number;
  currentPage: number;
  totalPages: number;
}

function buildPageHref(filters: InvoiceListFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.dateFrom) params.set("from", filters.dateFrom);
  if (filters.dateTo) params.set("to", filters.dateTo);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/invoices?${qs}` : "/invoices";
}

export function InvoicesTable({
  invoices,
  currency,
  filters,
  totalCount,
  currentPage,
  totalPages,
}: InvoicesTableProps) {
  const hasFilters =
    Boolean(filters.query) ||
    filters.status !== "all" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  if (invoices.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" aria-hidden="true" />}
        title={hasFilters ? "No matching invoices" : "No invoices created yet"}
        description={
          hasFilters
            ? "Try adjusting your invoice search, status, or issue date filters."
            : "Generate your first invoice from any active order to track due dates and payments."
        }
        action={
          hasFilters ? (
            <Link
              href="/invoices"
              className="inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Reset filters
            </Link>
          ) : (
            <Link
              href="/invoices/new"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Create invoice
            </Link>
          )
        }
      />
    );
  }

  const startItem = (currentPage - 1) * INVOICES_PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * INVOICES_PAGE_SIZE, totalCount);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Invoice #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead className="hidden md:table-cell">Order</TableHead>
              <TableHead className="hidden sm:table-cell">Issue / Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="hidden text-right lg:table-cell">
                Paid
              </TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead className="text-right">View</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="font-mono text-xs font-semibold">
                  <Link
                    href={`/invoices/${invoice.id}`}
                    className="text-primary hover:underline"
                  >
                    {invoice.invoiceNumber}
                  </Link>
                </TableCell>
                <TableCell>
                  {invoice.customerId && invoice.customerName ? (
                    <Link
                      href={`/customers/${invoice.customerId}`}
                      className="text-sm font-medium text-foreground hover:text-primary"
                    >
                      {invoice.customerName}
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      Walk-in customer
                    </span>
                  )}
                </TableCell>
                <TableCell className="hidden font-mono text-xs md:table-cell">
                  <Link
                    href={`/orders/${invoice.orderId}`}
                    className="text-muted-foreground hover:text-primary"
                  >
                    {invoice.orderNumber}
                  </Link>
                </TableCell>
                <TableCell className="hidden whitespace-nowrap text-xs text-muted-foreground sm:table-cell">
                  <div className="tabular-nums">
                    {formatDate(`${invoice.issueDate}T00:00:00Z`)}
                  </div>
                  {invoice.dueDate ? (
                    <div
                      className={`tabular-nums text-[11px] ${
                        invoice.effectiveStatus === "overdue"
                          ? "font-medium text-danger"
                          : "text-muted-foreground"
                      }`}
                    >
                      Due {formatDate(`${invoice.dueDate}T00:00:00Z`)}
                    </div>
                  ) : null}
                </TableCell>
                <TableCell>
                  <InvoiceStatusBadge status={invoice.effectiveStatus} />
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums text-foreground">
                  {formatCurrency(invoice.totalAmount, currency)}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums text-muted-foreground lg:table-cell">
                  {formatCurrency(invoice.amountPaid, currency)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums text-foreground">
                  {invoice.effectiveStatus === "void"
                    ? "—"
                    : formatCurrency(invoice.balanceDue, currency)}
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    href={`/invoices/${invoice.id}`}
                    aria-label={`View ${invoice.invoiceNumber}`}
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
            invoices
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
