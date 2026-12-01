"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  cancelOrderAction,
  updateOrderStatusAction,
} from "@/features/orders/actions";
import {
  ALLOWED_ORDER_STATUS_TRANSITIONS,
  canCancelOrderStatus,
} from "@/features/orders/schemas";
import type { OrderPaymentStatus, OrderStatus } from "@/types/database";

const TRANSITION_LABELS: Record<
  Exclude<OrderStatus, "pending" | "cancelled">,
  string
> = {
  confirmed: "Mark as Confirmed",
  processing: "Start Processing",
  shipped: "Mark as Shipped",
  delivered: "Mark as Delivered",
};

interface OrderLifecycleControlsProps {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  hasActiveInvoice: boolean;
  hasBlockingPayment: boolean;
  canUpdateStatus: boolean;
  canCancelByRole: boolean;
}

export function OrderLifecycleControls({
  orderId,
  orderNumber,
  status,
  paymentStatus,
  hasActiveInvoice,
  hasBlockingPayment,
  canUpdateStatus,
  canCancelByRole,
}: OrderLifecycleControlsProps) {
  const router = useRouter();
  const [isUpdating, startUpdateTransition] = useTransition();
  const [isCancelling, startCancelTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");

  const allowedNextStatuses = canUpdateStatus
    ? ALLOWED_ORDER_STATUS_TRANSITIONS[status]
    : [];
  const isCancellableStatus = canCancelOrderStatus(status);
  const blockedByPayment =
    paymentStatus === "paid" ||
    paymentStatus === "partially_paid" ||
    hasBlockingPayment;
  const canCancel =
    canCancelByRole &&
    isCancellableStatus &&
    !blockedByPayment &&
    !hasActiveInvoice;

  function handleTransition(
    nextStatus: Exclude<OrderStatus, "pending" | "cancelled">
  ) {
    setError(null);
    startUpdateTransition(async () => {
      const result = await updateOrderStatusAction(orderId, nextStatus);
      if (!result.ok) {
        setError(result.error ?? "Unable to update order status.");
        return;
      }
      router.refresh();
    });
  }

  function handleConfirmCancel() {
    setError(null);
    startCancelTransition(async () => {
      const result = await cancelOrderAction(orderId, reason);
      if (!result.ok) {
        setError(result.error ?? "Unable to cancel order.");
        return;
      }
      setCancelOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Order Lifecycle</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          {allowedNextStatuses.length === 0 && !isCancellableStatus ? (
            <p className="text-sm text-muted-foreground">
              {status === "delivered"
                ? "This order has been delivered and is complete."
                : "This order was cancelled and its item stock has been restored."}
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {allowedNextStatuses.map((nextStatus) => (
                <Button
                  key={nextStatus}
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isUpdating || isCancelling}
                  onClick={() => handleTransition(nextStatus)}
                >
                  {isUpdating ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {TRANSITION_LABELS[nextStatus]}
                </Button>
              ))}

              {isCancellableStatus ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canCancel || isUpdating || isCancelling}
                  onClick={() => {
                    setError(null);
                    setCancelOpen(true);
                  }}
                  className={
                    canCancel
                      ? "border-danger/30 text-danger hover:bg-danger-soft"
                      : undefined
                  }
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel order
                </Button>
              ) : null}
            </div>
          )}

          {isCancellableStatus && !canCancel ? (
            <p className="text-xs text-muted-foreground">
              {!canCancelByRole
                ? "Only business owners and admins can cancel orders."
                : blockedByPayment
                  ? "Orders with pending or completed payments cannot be cancelled directly."
                  : "Void the active invoice before cancelling this order."}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={cancelOpen}
        onClose={() => !isCancelling && setCancelOpen(false)}
        title={`Cancel ${orderNumber}`}
        description="Cancelling this order atomically restores its product stock and records return movements."
      >
        <div className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <div className="space-y-1.5">
            <Label htmlFor="cancel-order-reason">
              Cancellation reason (optional)
            </Label>
            <Textarea
              id="cancel-order-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Customer requested cancellation before dispatch"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isCancelling}
              onClick={() => setCancelOpen(false)}
            >
              Keep order
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isCancelling}
              onClick={handleConfirmCancel}
            >
              {isCancelling ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Cancelling...
                </>
              ) : (
                "Confirm cancellation & restore stock"
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
