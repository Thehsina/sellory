"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { updatePaymentStatusAction } from "@/features/payments/actions";
import { formatCurrency } from "@/lib/utils/format";
import type { PaymentStatus } from "@/types/database";

interface PaymentRowActionsProps {
  paymentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  canSettle: boolean;
  canRefund: boolean;
}

export function PaymentRowActions({
  paymentId,
  amount,
  currency,
  status,
  canSettle,
  canRefund,
}: PaymentRowActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundNote, setRefundNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleStatusChange(nextStatus: "completed" | "failed" | "refunded") {
    setError(null);
    startTransition(async () => {
      const res = await updatePaymentStatusAction(
        paymentId,
        nextStatus,
        nextStatus === "refunded" ? refundNote : undefined
      );
      if (!res.ok) {
        setError(res.error ?? "Unable to update payment.");
        return;
      }
      setRefundOpen(false);
      setRefundNote("");
      router.refresh();
    });
  }

  if (status === "failed" || status === "refunded") {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center justify-end gap-1.5">
          {status === "pending" && canSettle ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleStatusChange("completed")}
                className="h-7 px-2 text-xs text-success hover:bg-success-soft"
              >
                {isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3 w-3" aria-hidden="true" />
                )}
                Complete
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleStatusChange("failed")}
                className="h-7 px-2 text-xs text-danger hover:bg-danger-soft"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Fail
              </Button>
            </>
          ) : null}

          {status === "completed" && canRefund ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => {
                setError(null);
                setRefundOpen(true);
              }}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-danger"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Refund
            </Button>
          ) : null}

          {status === "completed" && !canRefund ? (
            <span className="text-xs text-muted-foreground">Owner/Admin</span>
          ) : null}
        </div>

        {error && !refundOpen ? (
          <p className="max-w-[200px] text-right text-[11px] text-danger">
            {error}
          </p>
        ) : null}
      </div>

      <Dialog
        open={refundOpen}
        onClose={() => !isPending && setRefundOpen(false)}
        title="Confirm Full Payment Refund"
        description={`This will mark the ${formatCurrency(amount, currency)} payment as refunded and recalculate invoice & order balances.`}
      >
        <div className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <div className="space-y-1.5">
            <Label htmlFor={`refund-note-${paymentId}`}>
              Refund reason (optional)
            </Label>
            <Textarea
              id={`refund-note-${paymentId}`}
              rows={2}
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
              placeholder="e.g. Customer refund issued via original payment method"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setRefundOpen(false)}
            >
              Keep payment
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isPending}
              onClick={() => handleStatusChange("refunded")}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Refunding...
                </>
              ) : (
                `Refund ${formatCurrency(amount, currency)}`
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
