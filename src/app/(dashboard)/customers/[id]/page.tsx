import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  CreditCard,
  FileText,
  Pencil,
  ShoppingBag,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteCustomerDialog } from "@/features/customers/components/delete-customer-dialog";
import { getCustomerDetailById } from "@/features/customers/queries";
import { InvoiceStatusBadge } from "@/features/invoices/components/invoice-status-badge";
import {
  formatPaymentMethod,
  PaymentRecordStatusBadge,
} from "@/features/payments/components/payment-badges";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import type { OrderPaymentStatus, OrderStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Customer Details",
};

const ORDER_STATUS_BADGES: Record<
  OrderStatus,
  "neutral" | "primary" | "warning" | "success" | "danger"
> = {
  pending: "warning",
  confirmed: "primary",
  processing: "primary",
  shipped: "primary",
  delivered: "success",
  cancelled: "danger",
};

const PAYMENT_STATUS_BADGES: Record<
  OrderPaymentStatus,
  "neutral" | "warning" | "success" | "danger"
> = {
  unpaid: "danger",
  partially_paid: "warning",
  paid: "success",
  refunded: "neutral",
};

async function CustomerDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ business, role }, { id }] = await Promise.all([
    requireBusinessContext(),
    params,
  ]);

  const customer = await getCustomerDetailById(business.id, id);
  if (!customer) {
    notFound();
  }

  const canDelete = hasRequiredRole(role, ["owner", "admin"]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={customer.name}
        description={`Customer since ${formatDate(customer.createdAt)}`}
        actions={
          <>
            <Link
              href="/customers"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Customers
            </Link>
            <Link
              href={`/customers/${customer.id}/edit`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </Link>
            {canDelete ? (
              <DeleteCustomerDialog
                customerId={customer.id}
                customerName={customer.name}
                redirectAfter
                triggerVariant="outline"
                triggerSize="md"
                triggerLabel="Delete"
              />
            ) : null}
          </>
        }
      />

      <section
        aria-label="Customer order summary"
        className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(23,32,51,0.04)] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Orders
          </p>
          <p className="mt-1.5 font-heading text-2xl font-bold tabular-nums text-foreground">
            {customer.totalOrders}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Recorded in {business.name}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Lifetime Spend
          </p>
          <p className="mt-1.5 font-heading text-2xl font-bold tabular-nums text-foreground">
            {formatCurrency(customer.lifetimeSpend, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Excludes cancelled orders
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Collected / Balance
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-success">
            {formatCurrency(customer.totalCollected, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {customer.outstandingInvoicesTotal > 0
              ? `${formatCurrency(customer.outstandingInvoicesTotal, business.currency)} open balance`
              : `Since ${formatDate(customer.createdAt)}`}
          </p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Contact & Address</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="w-32 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Phone
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {customer.phone ?? "Not provided"}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    WhatsApp
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {customer.whatsappNumber ?? "Not provided"}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Email
                  </TableCell>
                  <TableCell className="break-all">
                    {customer.email ?? "Not provided"}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Instagram
                  </TableCell>
                  <TableCell>
                    {customer.instagramHandle
                      ? `@${customer.instagramHandle}`
                      : "Not provided"}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Address
                  </TableCell>
                  <TableCell className="whitespace-pre-line text-muted-foreground">
                    {customer.address ?? "No address on file."}
                  </TableCell>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableCell className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Notes
                  </TableCell>
                  <TableCell className="whitespace-pre-line text-muted-foreground">
                    {customer.notes ?? "No internal notes."}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader>
            <CardTitle>Order History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {customer.recentOrders.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={
                    <ShoppingBag
                      className="h-5 w-5"
                      aria-hidden="true"
                    />
                  }
                  title="No orders recorded yet"
                  description="Orders placed for this customer will appear here with status, payment state, and totals."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Order</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="hidden sm:table-cell">
                      Channel
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customer.recentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        <Link
                          href={`/orders/${order.id}`}
                          className="text-primary hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                        {formatDate(order.orderedAt)}
                      </TableCell>
                      <TableCell className="hidden capitalize text-muted-foreground sm:table-cell">
                        {order.channel.replace("_", " ")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={ORDER_STATUS_BADGES[order.status]}
                          className="capitalize"
                        >
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={PAYMENT_STATUS_BADGES[order.paymentStatus]}
                          className="capitalize"
                        >
                          {order.paymentStatus.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatCurrency(order.totalAmount, business.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              Invoices ({customer.recentInvoices.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {customer.recentInvoices.length === 0 ? (
              <div className="px-5 py-6 text-sm text-muted-foreground">
                No invoices issued for this customer yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Invoice</TableHead>
                    <TableHead>Issue Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Balance Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customer.recentInvoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="text-primary hover:underline"
                        >
                          {inv.invoiceNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                        {formatDate(`${inv.issueDate}T00:00:00Z`)}
                      </TableCell>
                      <TableCell>
                        <InvoiceStatusBadge status={inv.effectiveStatus} />
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {inv.effectiveStatus === "void"
                          ? "—"
                          : formatCurrency(inv.balanceDue, business.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              Payment History ({customer.recentPayments.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {customer.recentPayments.length === 0 ? (
              <div className="px-5 py-6 text-sm text-muted-foreground">
                No payments recorded for this customer yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customer.recentPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                        <Link
                          href={`/orders/${payment.orderId}`}
                          className="hover:text-primary"
                        >
                          {formatDate(payment.paidAt)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-foreground">
                        {formatPaymentMethod(payment.method)}
                      </TableCell>
                      <TableCell>
                        <PaymentRecordStatusBadge status={payment.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatCurrency(payment.amount, business.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
          <Skeleton className="h-72 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <CustomerDetailContent params={params} />
    </Suspense>
  );
}
