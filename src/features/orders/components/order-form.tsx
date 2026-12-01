"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Loader2, Plus, Trash2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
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
  createOrderAction,
  quickCreateCustomerAction,
  type OrderActionState,
  type QuickCustomerActionState,
} from "@/features/orders/actions";
import type {
  OrderFormCustomerOption,
  OrderFormProductOption,
} from "@/features/orders/queries";
import {
  calculateOrderTotals,
  ORDER_CHANNELS,
} from "@/features/orders/schemas";
import { formatOrderChannel } from "@/features/orders/components/order-badges";
import { formatCurrency } from "@/lib/utils/format";
import type { OrderChannel } from "@/types/database";

const initialOrderState: OrderActionState = { status: "idle" };
const initialQuickCustomerState: QuickCustomerActionState = { status: "idle" };

interface DraftLineItem {
  rowKey: string;
  productId: string;
  quantity: string;
}

interface OrderFormProps {
  products: OrderFormProductOption[];
  initialCustomers: OrderFormCustomerOption[];
  currency: string;
}

function QuickCustomerDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (customer: OrderFormCustomerOption) => void;
}) {
  const [state, formAction, isPending] = useActionState(
    quickCreateCustomerAction,
    initialQuickCustomerState
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");

  useEffect(() => {
    if (state.status === "success" && state.customer) {
      onCreated(state.customer);
      onClose();
    }
  }, [state.status, state.customer, onCreated, onClose]);

  return (
    <Dialog
      open={open}
      onClose={() => !isPending && onClose()}
      title="Quick add customer"
      description="Create a customer record and select them immediately on this order."
    >
      <form action={formAction} className="space-y-4" noValidate>
        {state.status === "error" && state.message ? (
          <AuthAlert variant="error" message={state.message} />
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="quick-customer-name">
            Customer name <span className="text-danger">*</span>
          </Label>
          <Input
            id="quick-customer-name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Nadia Hassan"
            required
            aria-invalid={Boolean(state.fieldErrors?.name)}
          />
          {state.fieldErrors?.name ? (
            <p className="text-xs text-danger">{state.fieldErrors.name}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="quick-customer-phone">Phone</Label>
            <Input
              id="quick-customer-phone"
              name="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+971 50 123 4567"
            />
            {state.fieldErrors?.phone ? (
              <p className="text-xs text-danger">{state.fieldErrors.phone}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-customer-ig">Instagram handle</Label>
            <Input
              id="quick-customer-ig"
              name="instagramHandle"
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              placeholder="@nadia.shop"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="quick-customer-email">Email</Label>
          <Input
            id="quick-customer-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nadia@example.com"
          />
          {state.fieldErrors?.email ? (
            <p className="text-xs text-danger">{state.fieldErrors.email}</p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : (
              "Save & select"
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function OrderForm({
  products,
  initialCustomers,
  currency,
}: OrderFormProps) {
  const [state, formAction, isPending] = useActionState(
    createOrderAction,
    initialOrderState
  );

  const [customers, setCustomers] =
    useState<OrderFormCustomerOption[]>(initialCustomers);
  const [customerId, setCustomerId] = useState("");
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);

  const [channel, setChannel] = useState<OrderChannel>("instagram");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxAmount, setTaxAmount] = useState("0");
  const [shippingFee, setShippingFee] = useState("0");
  const [notes, setNotes] = useState("");

  const availableProducts = products.filter((p) => p.stockQuantity > 0);
  const [lines, setLines] = useState<DraftLineItem[]>(() => [
    {
      rowKey: "row-1",
      productId: availableProducts[0]?.id ?? "",
      quantity: "1",
    },
  ]);

  const productMap = new Map(products.map((p) => [p.id, p]));

  if (products.length === 0) {
    return (
      <EmptyState
        title="No active products available"
        description="Create at least one active product with available stock before placing an order."
        action={
          <Link
            href="/products/new"
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            Add product
          </Link>
        }
      />
    );
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        rowKey: `row-${Date.now()}-${prev.length + 1}`,
        productId: availableProducts[0]?.id ?? "",
        quantity: "1",
      },
    ]);
  }

  function updateLine(index: number, patch: Partial<DraftLineItem>) {
    setLines((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, idx) => idx !== index));
  }

  // Compute live preview totals (authoritative totals & prices are still enforced on the server via RPC)
  const parsedLines = lines.map((line) => {
    const product = productMap.get(line.productId);
    const qty = Number(line.quantity);
    const validQty = Number.isInteger(qty) && qty > 0 ? qty : 0;
    const unitPrice = product?.price ?? 0;
    return {
      product,
      quantity: validQty,
      unitPrice,
      lineTotal: Math.round(unitPrice * validQty * 100) / 100,
    };
  });

  const discountNum = Math.max(0, Number(discountAmount) || 0);
  const taxNum = Math.max(0, Number(taxAmount) || 0);
  const shippingNum = Math.max(0, Number(shippingFee) || 0);

  const { subtotal, total } = calculateOrderTotals({
    items: parsedLines.map((l) => ({
      unitPrice: l.unitPrice,
      quantity: l.quantity,
    })),
    discountAmount: discountNum,
    taxAmount: taxNum,
    shippingFee: shippingNum,
  });

  // Check requested totals per product against available stock
  const requestedTotalsByProduct = new Map<string, number>();
  for (const line of lines) {
    const qty = Number(line.quantity);
    if (line.productId && Number.isInteger(qty) && qty > 0) {
      requestedTotalsByProduct.set(
        line.productId,
        (requestedTotalsByProduct.get(line.productId) ?? 0) + qty
      );
    }
  }

  const hasStockConflict = Array.from(requestedTotalsByProduct.entries()).some(
    ([pid, requestedQty]) => {
      const prod = productMap.get(pid);
      return !prod || requestedQty > prod.stockQuantity;
    }
  );

  const serializedItems = JSON.stringify(
    lines
      .filter((l) => l.productId)
      .map((l) => ({
        productId: l.productId,
        quantity: Number(l.quantity),
      }))
  );

  return (
    <>
      <form action={formAction} className="space-y-5" noValidate>
        <input type="hidden" name="itemsJson" value={serializedItems} />

        {state.status === "error" && state.message ? (
          <AuthAlert variant="error" message={state.message} />
        ) : null}

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Customer & Channel</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="order-customer">Customer</Label>
                    <button
                      type="button"
                      onClick={() => setQuickCustomerOpen(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      <UserPlus className="h-3 w-3" aria-hidden="true" />
                      New customer
                    </button>
                  </div>
                  <Select
                    id="order-customer"
                    name="customerId"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">Walk-in / Direct customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.phone ? ` (${c.phone})` : ""}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="order-channel">Sales channel</Label>
                  <Select
                    id="order-channel"
                    name="channel"
                    value={channel}
                    onChange={(e) =>
                      setChannel(e.target.value as OrderChannel)
                    }
                  >
                    {ORDER_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {formatOrderChannel(ch)}
                      </option>
                    ))}
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Order Items</CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addLine}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add item
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Product</TableHead>
                      <TableHead className="w-28 text-right">Stock</TableHead>
                      <TableHead className="w-28">Quantity</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      <TableHead className="text-right">Line Total</TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((line, index) => {
                      const lineComputed = parsedLines[index];
                      const prod = lineComputed.product;
                      const totalRequestedForProduct = line.productId
                        ? (requestedTotalsByProduct.get(line.productId) ?? 0)
                        : 0;
                      const overStock =
                        Boolean(prod) &&
                        totalRequestedForProduct > (prod?.stockQuantity ?? 0);

                      return (
                        <TableRow
                          key={line.rowKey}
                          className="hover:bg-transparent"
                        >
                          <TableCell className="min-w-52">
                            <Select
                              aria-label={`Product for line ${index + 1}`}
                              value={line.productId}
                              onChange={(e) =>
                                updateLine(index, { productId: e.target.value })
                              }
                            >
                              <option value="">Select a product</option>
                              {products.map((p) => (
                                <option
                                  key={p.id}
                                  value={p.id}
                                  disabled={p.stockQuantity === 0}
                                >
                                  {p.name}
                                  {p.sku ? ` (${p.sku})` : ""}
                                  {p.stockQuantity === 0
                                    ? " — Out of stock"
                                    : ""}
                                </option>
                              ))}
                            </Select>
                          </TableCell>

                          <TableCell className="text-right tabular-nums">
                            {prod ? (
                              <Badge
                                variant={
                                  overStock
                                    ? "danger"
                                    : prod.stockQuantity <= 5
                                      ? "warning"
                                      : "neutral"
                                }
                              >
                                {prod.stockQuantity} left
                              </Badge>
                            ) : (
                              "—"
                            )}
                          </TableCell>

                          <TableCell>
                            <Input
                              type="number"
                              min={1}
                              max={prod ? Math.max(1, prod.stockQuantity) : undefined}
                              step={1}
                              aria-label={`Quantity for line ${index + 1}`}
                              value={line.quantity}
                              onChange={(e) =>
                                updateLine(index, { quantity: e.target.value })
                              }
                              className="w-24 tabular-nums"
                              aria-invalid={overStock}
                            />
                          </TableCell>

                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {prod
                              ? formatCurrency(prod.price, currency)
                              : "—"}
                          </TableCell>

                          <TableCell className="text-right font-medium tabular-nums">
                            {formatCurrency(lineComputed.lineTotal, currency)}
                          </TableCell>

                          <TableCell className="text-right">
                            {lines.length > 1 ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Remove line ${index + 1}`}
                                onClick={() => removeLine(index)}
                                className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {hasStockConflict ? (
                  <div className="border-t border-danger/20 bg-danger-soft px-4 py-2.5 text-xs text-danger">
                    One or more products exceed available stock. Reduce
                    quantity or restock in Inventory first.
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>Order Totals</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="order-discount">
                      Discount ({currency})
                    </Label>
                    <Input
                      id="order-discount"
                      name="discountAmount"
                      type="number"
                      min={0}
                      step="0.01"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="order-tax">Tax ({currency})</Label>
                    <Input
                      id="order-tax"
                      name="taxAmount"
                      type="number"
                      min={0}
                      step="0.01"
                      value={taxAmount}
                      onChange={(e) => setTaxAmount(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="order-shipping">
                      Shipping fee ({currency})
                    </Label>
                    <Input
                      id="order-shipping"
                      name="shippingFee"
                      type="number"
                      min={0}
                      step="0.01"
                      value={shippingFee}
                      onChange={(e) => setShippingFee(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>
                </div>

                <dl className="space-y-2 border-t border-border pt-3 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Subtotal</dt>
                    <dd>{formatCurrency(subtotal, currency)}</dd>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Discount</dt>
                    <dd>-{formatCurrency(discountNum, currency)}</dd>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Tax</dt>
                    <dd>{formatCurrency(taxNum, currency)}</dd>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <dt>Shipping</dt>
                    <dd>{formatCurrency(shippingNum, currency)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2 font-heading text-base font-bold text-foreground">
                    <dt>Total</dt>
                    <dd>{formatCurrency(total, currency)}</dd>
                  </div>
                </dl>

                <p className="text-xs text-muted-foreground">
                  Unit prices and stock availability are verified atomically on
                  the server when placing the order.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Order Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  id="order-notes"
                  name="notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery instructions, gift message, DM reference..."
                />
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
          <Link
            href="/orders"
            className="inline-flex h-9 items-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={isPending || hasStockConflict || availableProducts.length === 0}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Placing order...
              </>
            ) : (
              "Create order"
            )}
          </Button>
        </div>
      </form>

      {quickCustomerOpen ? (
        <QuickCustomerDialog
          key="quick-customer-dialog"
          open={quickCustomerOpen}
          onClose={() => setQuickCustomerOpen(false)}
          onCreated={(created) => {
            setCustomers((prev) =>
              [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
            );
            setCustomerId(created.id);
          }}
        />
      ) : null}
    </>
  );
}
