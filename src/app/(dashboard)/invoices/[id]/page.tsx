import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Building2, Calendar, CreditCard, User } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InvoiceLifecycleControls } from "@/features/invoices/components/invoice-lifecycle-controls";
import { InvoiceStatusBadge } from "@/features/invoices/components/invoice-status-badge";
import { getInvoiceDetailById } from "@/features/invoices/queries";
import {
  formatPaymentMethod,
  PaymentRecordStatusBadge,
} from "@/features/payments/components/payment-badges";
import { PaymentRowActions } from "@/features/payments/components/payment-row-actions";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Invoice Details",
};

interface InvoiceDetailPageProps {
  params: Promise<{ id: string }>;
}

function InvoiceDetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

async function InvoiceDetailContent({ params }: InvoiceDetailPageProps) {
  const [{ business, role }, { id }] = await Promise.all([
    requireBusinessContext(),
    params,
  ]);

  const invoice = await getInvoiceDetailById(business.id, id);

  if (!invoice) {
    notFound();
  }

  const canIssueOrPay = hasRequiredRole(role, ["owner", "admin", "staff"]);
  const canVoidOrRefund = hasRequiredRole(role, ["owner", "admin"]);

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <PageHeader
          title={`Invoice ${invoice.invoiceNumber}`}
          description={`Linked to order ${invoice.order.orderNumber} · Issued ${formatDate(
            `${invoice.issueDate}T00:00:00Z`
          )}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <InvoiceStatusBadge status={invoice.effectiveStatus} />
              <Link
                href="/invoices"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to invoices
              </Link>
            </div>
          }
        />
      </div>

      {/* Print-Friendly Invoice Header */}
      <div className="hidden border-b border-border pb-4 print:block">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-foreground">
              {invoice.business.name}
            </h1>
            {invoice.business.email ? (
              <p className="text-xs text-muted-foreground">
                {invoice.business.email}
              </p>
            ) : null}
            {invoice.business.phone ? (
              <p className="text-xs text-muted-foreground">
                {invoice.business.phone}
              </p>
            ) : null}
            {invoice.business.address ? (
              <p className="whitespace-pre-line text-xs text-muted-foreground">
                {invoice.business.address}
              </p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Invoice
            </p>
            <p className="font-mono text-xl font-bold text-foreground">
              {invoice.invoiceNumber}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Order: {invoice.order.orderNumber}
            </p>
            <p className="text-xs text-muted-foreground">
              Issued: {formatDate(`${invoice.issueDate}T00:00:00Z`)}
            </p>
            {invoice.dueDate ? (
              <p className="text-xs text-muted-foreground">
                Due: {formatDate(`${invoice.dueDate}T00:00:00Z`)}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3 print:grid-cols-1">
        <div className="space-y-5 lg:col-span-2">
          <Card className="overflow-hidden print:border-0 print:shadow-none">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span>Billed Line Items ({invoice.items.length})</span>
                <span className="font-mono text-xs font-normal text-muted-foreground">
                  {invoice.invoiceNumber}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Line Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium text-foreground">
                          {item.productName}
                        </div>
                        {item.sku ? (
                          <div className="font-mono text-xs text-muted-foreground">
                            SKU: {item.sku}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatCurrency(item.unitPrice, invoice.business.currency)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums text-foreground">
                        {formatCurrency(item.lineTotal, invoice.business.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="border-t border-border bg-background/40 px-5 py-4 print:bg-transparent">
                <dl className="ml-auto max-w-xs space-y-1.5 text-sm">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Subtotal</dt>
                    <dd className="tabular-nums text-foreground">
                      {formatCurrency(
                        invoice.subtotal,
                        invoice.business.currency
                      )}
                    </dd>
                  </div>
                  {invoice.discountAmount > 0 ? (
                    <div className="flex items-center justify-between text-muted-foreground">
                      <dt>Discount</dt>
                      <dd className="tabular-nums text-success">
                        -
                        {formatCurrency(
                          invoice.discountAmount,
                          invoice.business.currency
                        )}
                      </dd>
                    </div>
                  ) : null}
                  {invoice.taxAmount > 0 ? (
                    <div className="flex items-center justify-between text-muted-foreground">
                      <dt>Tax</dt>
                      <dd className="tabular-nums text-foreground">
                        {formatCurrency(
                          invoice.taxAmount,
                          invoice.business.currency
                        )}
                      </dd>
                    </div>
                  ) : null}
                  {invoice.shippingFee > 0 ? (
                    <div className="flex items-center justify-between text-muted-foreground">
                      <dt>Shipping</dt>
                      <dd className="tabular-nums text-foreground">
                        {formatCurrency(
                          invoice.shippingFee,
                          invoice.business.currency
                        )}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between border-t border-border pt-2 font-semibold text-foreground">
                    <dt>Total</dt>
                    <dd className="text-base tabular-nums">
                      {formatCurrency(
                        invoice.totalAmount,
                        invoice.business.currency
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between text-success">
                    <dt>Amount paid</dt>
                    <dd className="font-medium tabular-nums">
                      {formatCurrency(
                        invoice.amountPaid,
                        invoice.business.currency
                      )}
                    </dd>
                  </div>
                  {invoice.pendingReserved > 0 ? (
                    <div className="flex items-center justify-between text-xs text-warning">
                      <dt>Pending settlement</dt>
                      <dd className="font-medium tabular-nums">
                        {formatCurrency(
                          invoice.pendingReserved,
                          invoice.business.currency
                        )}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between border-t border-border pt-2 font-semibold text-foreground">
                    <dt>Balance due</dt>
                    <dd className="text-base tabular-nums">
                      {invoice.effectiveStatus === "void"
                        ? formatCurrency(0, invoice.business.currency)
                        : formatCurrency(
                            invoice.balanceDue,
                            invoice.business.currency
                          )}
                    </dd>
                  </div>
                </dl>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden print:border-0 print:shadow-none">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                Payment History ({invoice.payments.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {invoice.payments.length === 0 ? (
                <div className="px-5 py-6 text-sm text-muted-foreground">
                  No payments have been recorded for this invoice yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Paid Date</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="hidden sm:table-cell">
                        Reference
                      </TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right print:hidden">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                          {formatDate(payment.paidAt, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="text-xs text-foreground">
                          {formatPaymentMethod(payment.method)}
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                          {payment.reference ?? "—"}
                        </TableCell>
                        <TableCell>
                          <PaymentRecordStatusBadge status={payment.status} />
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums text-foreground">
                          {formatCurrency(
                            payment.amount,
                            invoice.business.currency
                          )}
                        </TableCell>
                        <TableCell className="text-right print:hidden">
                          <PaymentRowActions
                            paymentId={payment.id}
                            amount={payment.amount}
                            currency={invoice.business.currency}
                            status={payment.status}
                            canSettle={canIssueOrPay}
                            canRefund={canVoidOrRefund}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <InvoiceLifecycleControls
            invoiceId={invoice.id}
            invoiceNumber={invoice.invoiceNumber}
            orderId={invoice.order.id}
            orderNumber={invoice.order.orderNumber}
            orderStatus={invoice.order.status}
            status={invoice.effectiveStatus}
            amountPaid={invoice.amountPaid}
            pendingReserved={invoice.pendingReserved}
            remainingCollectible={invoice.remainingCollectible}
            currency={invoice.business.currency}
            canIssueOrPay={canIssueOrPay}
            canVoid={canVoidOrRefund}
          />

          <Card className="print:border-0 print:shadow-none">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <User
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                Bill To
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 text-sm">
              {invoice.customer ? (
                <div className="space-y-1.5">
                  <Link
                    href={`/customers/${invoice.customer.id}`}
                    className="font-semibold text-foreground hover:text-primary print:no-underline"
                  >
                    {invoice.customer.name}
                  </Link>
                  {invoice.customer.phone ? (
                    <p className="text-muted-foreground">
                      {invoice.customer.phone}
                    </p>
                  ) : null}
                  {invoice.customer.email ? (
                    <p className="text-muted-foreground">
                      {invoice.customer.email}
                    </p>
                  ) : null}
                  {invoice.customer.address ? (
                    <p className="whitespace-pre-line text-xs text-muted-foreground">
                      {invoice.customer.address}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-muted-foreground">Walk-in customer</p>
              )}
            </CardContent>
          </Card>

          <Card className="print:hidden">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                From & Metadata
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Business</span>
                <span className="font-medium text-foreground">
                  {invoice.business.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Source order</span>
                <Link
                  href={`/orders/${invoice.order.id}`}
                  className="font-mono text-xs font-semibold text-primary hover:underline"
                >
                  {invoice.order.orderNumber}
                </Link>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Issue date</span>
                <span className="tabular-nums text-foreground">
                  {formatDate(`${invoice.issueDate}T00:00:00Z`)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Due date</span>
                <span
                  className={`tabular-nums ${
                    invoice.effectiveStatus === "overdue"
                      ? "font-medium text-danger"
                      : "text-foreground"
                  }`}
                >
                  {invoice.dueDate
                    ? formatDate(`${invoice.dueDate}T00:00:00Z`)
                    : "No due date"}
                </span>
              </div>
              <div className="border-t border-border pt-3">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                  {invoice.notes || "No invoice notes."}
                </p>
              </div>
            </CardContent>
          </Card>

          {invoice.notes ? (
            <div className="hidden border-t border-border pt-3 text-xs text-muted-foreground print:block">
              <p className="font-semibold text-foreground">Notes</p>
              <p className="mt-1 whitespace-pre-wrap">{invoice.notes}</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function InvoiceDetailPage({ params }: InvoiceDetailPageProps) {
  return (
    <Suspense fallback={<InvoiceDetailSkeleton />}>
      <InvoiceDetailContent params={params} />
    </Suspense>
  );
}
