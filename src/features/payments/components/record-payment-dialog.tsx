"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  recordPaymentAction,
  type PaymentActionState,
} from "@/features/payments/actions";
import { formatPaymentMethod } from "@/features/payments/components/payment-badges";
import type { PayableTargetOption } from "@/features/payments/queries";
import {
  INITIAL_PAYMENT_STATUSES,
  PAYMENT_METHODS,
} from "@/features/payments/schemas";
import { formatCurrency } from "@/lib/utils/format";

interface RecordPaymentDialogProps {
  currency: string;
  targets?: PayableTargetOption[];
  fixedTarget?: {
    orderId: string;
    orderNumber: string;
    invoiceId?: string | null;
    invoiceNumber?: string | null;
    remainingPayable: number;
  };
  triggerLabel?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  disabled?: boolean;
}

const initialState: PaymentActionState = { status: "idle" };

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `pay-${crypto.randomUUID()}`;
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getLocalDateTimeValue(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function RecordPaymentDialog({
  currency,
  targets = [],
  fixedTarget,
  triggerLabel = "Record payment",
  triggerVariant = "primary",
  triggerSize = "sm",
  disabled = false,
}: RecordPaymentDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(
    fixedTarget?.orderId ?? targets[0]?.orderId ?? ""
  );
  const [amount, setAmount] = useState(
    fixedTarget
      ? String(fixedTarget.remainingPayable)
      : targets[0]
        ? String(targets[0].remainingPayable)
        : ""
  );
  const [method, setMethod] = useState<string>("cash");
  const [status, setStatus] = useState<string>("completed");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(() => getLocalDateTimeValue());
  const [notes, setNotes] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    generateIdempotencyKey()
  );
  const [state, setState] = useState<PaymentActionState>(initialState);
  const [isPending, startTransition] = useTransition();

  const activeTarget = fixedTarget
    ? {
        orderId: fixedTarget.orderId,
        orderNumber: fixedTarget.orderNumber,
        invoiceId: fixedTarget.invoiceId ?? null,
        invoiceNumber: fixedTarget.invoiceNumber ?? null,
        remainingPayable: fixedTarget.remainingPayable,
      }
    : targets.find((t) => t.orderId === selectedOrderId) ?? targets[0] ?? null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setState({ status: "idle" });
    startTransition(async () => {
      const result = await recordPaymentAction(initialState, formData);
      if (result.status === "success") {
        setOpen(false);
        setState(initialState);
        router.refresh();
        return;
      }
      setState(result);
    });
  }

  function handleOpen() {
    const first = fixedTarget ?? targets[0] ?? null;
    if (first) {
      setSelectedOrderId(first.orderId);
      setAmount(String(first.remainingPayable));
    } else {
      setSelectedOrderId("");
      setAmount("");
    }
    setMethod("cash");
    setStatus("completed");
    setReference("");
    setPaidAt(getLocalDateTimeValue());
    setNotes("");
    setState(initialState);
    setIdempotencyKey(generateIdempotencyKey());
    setOpen(true);
  }

  function handleTargetChange(nextOrderId: string) {
    setSelectedOrderId(nextOrderId);
    const match = targets.find((t) => t.orderId === nextOrderId);
    if (match) {
      setAmount(String(match.remainingPayable));
    }
  }

  const noTargetsAvailable = !fixedTarget && targets.length === 0;

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        disabled={disabled || noTargetsAvailable}
        onClick={handleOpen}
      >
        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
        {triggerLabel}
      </Button>

      <Dialog
        open={open}
        onClose={() => !isPending && setOpen(false)}
        title="Record Payment"
        description={
          activeTarget?.invoiceNumber
            ? `Apply payment to ${activeTarget.invoiceNumber} (${activeTarget.orderNumber}).`
            : activeTarget
              ? `Apply payment to ${activeTarget.orderNumber}.`
              : "Select an eligible order or issued invoice."
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
          <input
            type="hidden"
            name="invoiceId"
            value={activeTarget?.invoiceId ?? ""}
          />

          {state.status === "error" && state.message ? (
            <AuthAlert variant="error" message={state.message} />
          ) : null}

          {!fixedTarget ? (
            <div className="space-y-1.5">
              <Label htmlFor="payment-target-order">Invoice / Order</Label>
              <Select
                id="payment-target-order"
                name="orderId"
                value={activeTarget?.orderId ?? ""}
                onChange={(e) => handleTargetChange(e.target.value)}
                required
              >
                {targets.map((target) => (
                  <option key={target.orderId} value={target.orderId}>
                    {target.invoiceNumber
                      ? `${target.invoiceNumber} (${target.orderNumber})`
                      : target.orderNumber}
                    {target.customerName ? ` — ${target.customerName}` : ""} ·{" "}
                    {formatCurrency(target.remainingPayable, currency)} open
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <input
              type="hidden"
              name="orderId"
              value={activeTarget?.orderId ?? ""}
            />
          )}

          {activeTarget ? (
            <div className="flex items-center justify-between rounded-md border border-border bg-background/60 px-3 py-2 text-xs">
              <span className="text-muted-foreground">
                Remaining collectible balance
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(activeTarget.remainingPayable, currency)}
              </span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="payment-amount">Amount ({currency})</Label>
              <Input
                id="payment-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                max={activeTarget?.remainingPayable ?? undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              {state.fieldErrors?.amount ? (
                <p className="text-xs text-danger">{state.fieldErrors.amount}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="payment-method">Payment method</Label>
              <Select
                id="payment-method"
                name="method"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((item) => (
                  <option key={item} value={item}>
                    {formatPaymentMethod(item)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="payment-status">Payment status</Label>
              <Select
                id="payment-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {INITIAL_PAYMENT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item.charAt(0).toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="payment-date">Payment date</Label>
              <Input
                id="payment-date"
                name="paidAt"
                type="datetime-local"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-reference">Reference / transaction ID</Label>
            <Input
              id="payment-reference"
              name="reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. TXN-49201 or Receipt #12"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-notes">Notes (optional)</Label>
            <Textarea
              id="payment-notes"
              name="notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional internal note for this payment"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !activeTarget}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Save payment"
              )}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
