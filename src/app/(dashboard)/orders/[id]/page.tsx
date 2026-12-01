import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  ExternalLink,
  FilePlus2,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  User,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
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
import { InvoiceStatusBadge } from "@/features/invoices/components/invoice-status-badge";
import {
  formatOrderChannel,
  OrderPaymentBadge,
  OrderStatusBadge,
} from "@/features/orders/components/order-badges";
import { OrderLifecycleControls } from "@/features/orders/components/order-lifecycle-controls";
import { getOrderDetailById } from "@/features/orders/queries";
import {
  formatPaymentMethod,
  PaymentRecordStatusBadge,
} from "@/features/payments/components/payment-badges";
import { PaymentRowActions } from "@/features/payments/components/payment-row-actions";
import { RecordPaymentDialog } from "@/features/payments/components/record-payment-dialog";
import { hasRequiredRole } from "@/lib/auth/business-context";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Order Details",
};

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

const MOVEMENT_BADGE_MAP: Record<
  string,
  { label: string; variant: "primary" | "success" | "warning" | "neutral" | "danger" }
> = {
  sale: { label: "Sale", variant: "primary" },
  return: { label: "Restock", variant: "success" },
  restock: { label: "Restock", variant: "success" },
  adjustment: { label: "Adjustment", variant: "warning" },
  damage: { label: "Damage", variant: "danger" },
  initial: { label: "Initial", variant: "neutral" },
};

function OrderDetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-5 space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
        <div className="space-y-5">
          <Card>
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

async function OrderDetailContent({ params }: OrderDetailPageProps) {
  const [{ business, role }, { id }] = await Promise.all([
    requireBusinessContext(),
    params,
  ]);

  const order = await getOrderDetailById(business.id, id);

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Order ${order.orderNumber}`}
        description={`Placed on ${formatDate(order.orderedAt, {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })} via ${formatOrderChannel(order.channel)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <OrderPaymentBadge paymentStatus={order.paymentStatus} />
            <Link
              href="/orders"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to orders
            </Link>
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <Package
                    className="h-4 w-4 text-text-secondary"
                    aria-hidden="true"
                  />
                  Order items ({order.items.length})
                </span>
                <span className="font-mono text-xs font-normal text-text-secondary">
                  {order.orderNumber}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {order.items.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-text-secondary">
                  No line items recorded for this order.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Unit price</TableHead>
                      <TableHead className="text-right">Line total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            {item.productId ? (
                              <Link
                                href={`/products/${item.productId}`}
                                className="font-medium text-text-primary hover:text-primary"
                              >
                                {item.productName}
                              </Link>
                            ) : (
                              <span className="font-medium text-text-primary">
                                {item.productName}
                              </span>
                            )}
                            {item.sku ? (
                              <span className="font-mono text-xs text-text-secondary">
                                SKU: {item.sku}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {item.quantity}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-text-secondary">
                          {formatCurrency(item.unitPrice, business.currency)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums text-text-primary">
                          {formatCurrency(item.lineTotal, business.currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <div className="border-t border-border bg-background/40 px-5 py-4">
                <dl className="ml-auto max-w-xs space-y-1.5 text-sm">
                  <div className="flex items-center justify-between text-text-secondary">
                    <dt>Subtotal</dt>
                    <dd className="tabular-nums text-text-primary">
                      {formatCurrency(order.subtotal, business.currency)}
                    </dd>
                  </div>
                  {order.discountAmount > 0 ? (
                    <div className="flex items-center justify-between text-text-secondary">
                      <dt>Discount</dt>
                      <dd className="tabular-nums text-success">
                        -{formatCurrency(order.discountAmount, business.currency)}
                      </dd>
                    </div>
                  ) : null}
                  {order.taxAmount > 0 ? (
                    <div className="flex items-center justify-between text-text-secondary">
                      <dt>Tax</dt>
                      <dd className="tabular-nums text-text-primary">
                        {formatCurrency(order.taxAmount, business.currency)}
                      </dd>
                    </div>
                  ) : null}
                  {order.shippingFee > 0 ? (
                    <div className="flex items-center justify-between text-text-secondary">
                      <dt>Shipping</dt>
                      <dd className="tabular-nums text-text-primary">
                        {formatCurrency(order.shippingFee, business.currency)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between border-t border-border pt-2 font-semibold text-text-primary">
                    <dt>Total</dt>
                    <dd className="tabular-nums text-base">
                      {formatCurrency(order.totalAmount, business.currency)}
                    </dd>
                  </div>
                </dl>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-2">
                  <CreditCard
                    className="h-4 w-4 text-text-secondary"
                    aria-hidden="true"
                  />
                  Invoice & Payments ({order.payments.length})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {order.activeInvoice ? (
                    <Link
                      href={`/invoices/${order.activeInvoice.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      {order.activeInvoice.invoiceNumber}
                    </Link>
                  ) : order.status !== "cancelled" &&
                    hasRequiredRole(role, ["owner", "admin", "staff"]) ? (
                    <Link
                      href={`/invoices/new?orderId=${order.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Create invoice
                    </Link>
                  ) : null}

                  {order.status !== "cancelled" &&
                  order.activeInvoice?.status !== "draft" &&
                  order.remainingCollectible > 0 &&
                  hasRequiredRole(role, ["owner", "admin", "staff"]) ? (
                    <RecordPaymentDialog
                      currency={business.currency}
                      fixedTarget={{
                        orderId: order.id,
                        orderNumber: order.orderNumber,
                        invoiceId: order.activeInvoice?.id ?? null,
                        invoiceNumber:
                          order.activeInvoice?.invoiceNumber ?? null,
                        remainingPayable: order.remainingCollectible,
                      }}
                      triggerSize="sm"
                    />
                  ) : null}
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {order.activeInvoice ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/40 px-5 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-foreground">
                      {order.activeInvoice.invoiceNumber}
                    </span>
                    <InvoiceStatusBadge
                      status={order.activeInvoice.effectiveStatus}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 tabular-nums text-muted-foreground">
                    <span>
                      Paid:{" "}
                      <strong className="text-foreground">
                        {formatCurrency(
                          order.completedPaymentsTotal,
                          business.currency
                        )}
                      </strong>
                    </span>
                    {order.pendingPaymentsTotal > 0 ? (
                      <span>
                        Pending:{" "}
                        <strong className="text-warning">
                          {formatCurrency(
                            order.pendingPaymentsTotal,
                            business.currency
                          )}
                        </strong>
                      </span>
                    ) : null}
                    <span>
                      Collectible:{" "}
                      <strong className="text-foreground">
                        {formatCurrency(
                          order.remainingCollectible,
                          business.currency
                        )}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : null}

              {order.payments.length === 0 ? (
                <div className="px-5 py-6 text-sm text-text-secondary">
                  {order.activeInvoice?.status === "draft"
                    ? "Issue the linked draft invoice before recording payments."
                    : "No payments recorded for this order yet."}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="hidden sm:table-cell">
                        Reference
                      </TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell className="whitespace-nowrap tabular-nums text-xs text-text-secondary">
                          {formatDate(payment.paidAt, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="text-xs text-text-primary">
                          {formatPaymentMethod(payment.method)}
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs text-text-secondary sm:table-cell">
                          {payment.reference ?? "—"}
                        </TableCell>
                        <TableCell>
                          <PaymentRecordStatusBadge status={payment.status} />
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums text-text-primary">
                          {formatCurrency(payment.amount, business.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <PaymentRowActions
                            paymentId={payment.id}
                            amount={payment.amount}
                            currency={business.currency}
                            status={payment.status}
                            canSettle={hasRequiredRole(role, [
                              "owner",
                              "admin",
                              "staff",
                            ])}
                            canRefund={hasRequiredRole(role, [
                              "owner",
                              "admin",
                            ])}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-base">
                Inventory movements ({order.movements.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {order.movements.length === 0 ? (
                <div className="px-5 py-6 text-sm text-text-secondary">
                  No stock movements recorded for this order.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Change</TableHead>
                      <TableHead className="text-right">Stock after</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Recorded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {order.movements.map((movement) => {
                      const badgeMeta = MOVEMENT_BADGE_MAP[
                        movement.movementType
                      ] ?? {
                        label: movement.movementType,
                        variant: "neutral" as const,
                      };
                      return (
                        <TableRow key={movement.id}>
                          <TableCell>
                            <Badge variant={badgeMeta.variant}>
                              {badgeMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell
                            className={`text-right font-medium tabular-nums ${
                              movement.quantityChange > 0
                                ? "text-success"
                                : "text-danger"
                            }`}
                          >
                            {movement.quantityChange > 0
                              ? `+${movement.quantityChange}`
                              : movement.quantityChange}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-text-primary">
                            {movement.stockAfter}
                          </TableCell>
                          <TableCell className="max-w-[220px] truncate text-xs text-text-secondary">
                            {movement.notes ?? "—"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-text-secondary">
                            {formatDate(movement.createdAt, {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <OrderLifecycleControls
            orderId={order.id}
            orderNumber={order.orderNumber}
            status={order.status}
            paymentStatus={order.paymentStatus}
            hasActiveInvoice={order.hasActiveInvoice}
            hasBlockingPayment={order.hasBlockingPayment}
            canUpdateStatus={hasRequiredRole(role, ["owner", "admin", "staff"])}
            canCancelByRole={hasRequiredRole(role, ["owner", "admin"])}
          />

          <Card>
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <User
                  className="h-4 w-4 text-text-secondary"
                  aria-hidden="true"
                />
                Customer
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              {order.customer ? (
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">
                      {order.customer.name}
                    </span>
                    <Link
                      href={`/customers/${order.customer.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Profile
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                  {order.customer.phone ? (
                    <p className="flex items-center gap-2 text-text-secondary">
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{order.customer.phone}</span>
                    </p>
                  ) : null}
                  {order.customer.email ? (
                    <p className="flex items-center gap-2 text-text-secondary">
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{order.customer.email}</span>
                    </p>
                  ) : null}
                  {order.customer.instagramHandle ? (
                    <p className="text-xs text-text-secondary">
                      Instagram: {order.customer.instagramHandle}
                    </p>
                  ) : null}
                  {order.customer.address ? (
                    <p className="flex items-start gap-2 text-text-secondary">
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{order.customer.address}</span>
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-text-secondary">Walk-in customer</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar
                  className="h-4 w-4 text-text-secondary"
                  aria-hidden="true"
                />
                Order details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Channel</span>
                <span className="font-medium text-text-primary">
                  {formatOrderChannel(order.channel)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Ordered at</span>
                <span className="text-text-primary">
                  {formatDate(order.orderedAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Created</span>
                <span className="text-text-primary">
                  {formatDate(order.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Last updated</span>
                <span className="text-text-primary">
                  {formatDate(order.updatedAt)}
                </span>
              </div>
              <div className="border-t border-border pt-3">
                <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">
                  {order.notes ? order.notes : "No order notes."}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage({ params }: OrderDetailPageProps) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <OrderDetailContent params={params} />
    </Suspense>
  );
}
