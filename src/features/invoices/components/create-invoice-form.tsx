"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FileText, Loader2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  createInvoiceAction,
  type InvoiceActionState,
} from "@/features/invoices/actions";
import type { EligibleInvoiceOrderOption } from "@/features/invoices/queries";
import { getTodayIsoDate } from "@/features/invoices/schemas";
import { formatCurrency, formatDate } from "@/lib/utils/format";

interface CreateInvoiceFormProps {
  orders: EligibleInvoiceOrderOption[];
  currency: string;
  initialOrderId?: string;
}

const initialState: InvoiceActionState = { status: "idle" };

export function CreateInvoiceForm({
  orders,
  currency,
  initialOrderId,
}: CreateInvoiceFormProps) {
  const defaultOrder =
    orders.find((o) => o.id === initialOrderId) ?? orders[0] ?? null;

  const [selectedOrderId, setSelectedOrderId] = useState(
    defaultOrder?.id ?? ""
  );
  const [issueDate, setIssueDate] = useState(() => getTodayIsoDate());
  const [dueDate, setDueDate] = useState("");
  const [issueMode, setIssueMode] = useState<"issued" | "draft">("issued");
  const [notes, setNotes] = useState("");

  const [state, formAction, isPending] = useActionState(
    createInvoiceAction,
    initialState
  );

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />}
        title="No eligible orders available"
        description="Every non-cancelled order already has an active invoice, or no orders have been created yet."
        action={
          <Link
            href="/orders/new"
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            Create an order
          </Link>
        }
      />
    );
  }

  const selectedOrder =
    orders.find((o) => o.id === selectedOrderId) ?? orders[0];

  const hasPriorPayments =
    selectedOrder.completedPaymentsTotal > 0 ||
    selectedOrder.pendingPaymentsTotal > 0;
  const effectiveIssueImmediately =
    hasPriorPayments || issueMode === "issued";

  return (
    <form action={formAction} className="grid gap-5 lg:grid-cols-3">
      <input
        type="hidden"
        name="issueImmediately"
        value={effectiveIssueImmediately ? "true" : "false"}
      />

      <div className="space-y-5 lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              Invoice Source Order
            </CardTitle>
            <CardDescription>
              Totals and line items are locked to the selected order in your
              database.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {state.status === "error" && state.message ? (
              <AuthAlert variant="error" message={state.message} />
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="invoice-order-id">Eligible order</Label>
              <Select
                id="invoice-order-id"
                name="orderId"
                value={selectedOrder.id}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                required
              >
                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.orderNumber} —{" "}
                    {order.customerName ?? "Walk-in customer"} (
                    {formatCurrency(order.totalAmount, currency)})
                  </option>
                ))}
              </Select>
              {state.fieldErrors?.orderId ? (
                <p className="text-xs text-danger">
                  {state.fieldErrors.orderId}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="invoice-issue-date">Issue date</Label>
                <Input
                  id="invoice-issue-date"
                  name="issueDate"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  required
                />
                {state.fieldErrors?.issueDate ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.issueDate}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="invoice-due-date">Due date (optional)</Label>
                <Input
                  id="invoice-due-date"
                  name="dueDate"
                  type="date"
                  min={issueDate || undefined}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                {state.fieldErrors?.dueDate ? (
                  <p className="text-xs text-danger">
                    {state.fieldErrors.dueDate}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="invoice-issue-mode">Initial invoice status</Label>
              <Select
                id="invoice-issue-mode"
                value={effectiveIssueImmediately ? "issued" : "draft"}
                disabled={hasPriorPayments}
                onChange={(e) =>
                  setIssueMode(e.target.value as "issued" | "draft")
                }
              >
                <option value="issued">Issue immediately</option>
                <option value="draft">Save as draft</option>
              </Select>
              {hasPriorPayments ? (
                <p className="text-xs text-muted-foreground">
                  This order already has recorded or pending payments, so the
                  invoice must be issued immediately to link them.
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="invoice-notes">Invoice notes (optional)</Label>
              <Textarea
                id="invoice-notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Payment instructions, bank details, or delivery notes"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-base">
              Order Line Items ({selectedOrder.items.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Line Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedOrder.items.map((item) => (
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
                      {formatCurrency(item.unitPrice, currency)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-foreground">
                      {formatCurrency(item.lineTotal, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Authoritative Totals</CardTitle>
            <CardDescription>
              Ordered {formatDate(selectedOrder.orderedAt)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-muted-foreground">
                <dt>Customer</dt>
                <dd className="font-medium text-foreground">
                  {selectedOrder.customerName ?? "Walk-in customer"}
                </dd>
              </div>
              <div className="flex items-center justify-between text-muted-foreground">
                <dt>Subtotal</dt>
                <dd className="tabular-nums text-foreground">
                  {formatCurrency(selectedOrder.subtotal, currency)}
                </dd>
              </div>
              {selectedOrder.discountAmount > 0 ? (
                <div className="flex items-center justify-between text-muted-foreground">
                  <dt>Discount</dt>
                  <dd className="tabular-nums text-success">
                    -{formatCurrency(selectedOrder.discountAmount, currency)}
                  </dd>
                </div>
              ) : null}
              {selectedOrder.taxAmount > 0 ? (
                <div className="flex items-center justify-between text-muted-foreground">
                  <dt>Tax</dt>
                  <dd className="tabular-nums text-foreground">
                    {formatCurrency(selectedOrder.taxAmount, currency)}
                  </dd>
                </div>
              ) : null}
              {selectedOrder.shippingFee > 0 ? (
                <div className="flex items-center justify-between text-muted-foreground">
                  <dt>Shipping</dt>
                  <dd className="tabular-nums text-foreground">
                    {formatCurrency(selectedOrder.shippingFee, currency)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-border pt-2 font-semibold text-foreground">
                <dt>Invoice Total</dt>
                <dd className="text-base tabular-nums">
                  {formatCurrency(selectedOrder.totalAmount, currency)}
                </dd>
              </div>
              {selectedOrder.completedPaymentsTotal > 0 ? (
                <div className="flex items-center justify-between text-xs text-success">
                  <dt>Already collected</dt>
                  <dd className="font-medium tabular-nums">
                    {formatCurrency(
                      selectedOrder.completedPaymentsTotal,
                      currency
                    )}
                  </dd>
                </div>
              ) : null}
              {selectedOrder.pendingPaymentsTotal > 0 ? (
                <div className="flex items-center justify-between text-xs text-warning">
                  <dt>Pending payments</dt>
                  <dd className="font-medium tabular-nums">
                    {formatCurrency(
                      selectedOrder.pendingPaymentsTotal,
                      currency
                    )}
                  </dd>
                </div>
              ) : null}
            </dl>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating invoice...
                </>
              ) : effectiveIssueImmediately ? (
                "Generate & Issue Invoice"
              ) : (
                "Save Draft Invoice"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
