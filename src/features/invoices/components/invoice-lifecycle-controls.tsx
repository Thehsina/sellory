"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, FilePlus2, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  issueInvoiceAction,
  voidInvoiceAction,
} from "@/features/invoices/actions";
import { RecordPaymentDialog } from "@/features/payments/components/record-payment-dialog";
import type { InvoiceStatus, OrderStatus } from "@/types/database";

interface InvoiceLifecycleControlsProps {
  invoiceId: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  status: InvoiceStatus;
  amountPaid: number;
  pendingReserved: number;
  remainingCollectible: number;
  currency: string;
  canIssueOrPay: boolean;
  canVoid: boolean;
}

export function InvoiceLifecycleControls({
  invoiceId,
  invoiceNumber,
  orderId,
  orderNumber,
  orderStatus,
  status,
  amountPaid,
  pendingReserved,
  remainingCollectible,
  currency,
  canIssueOrPay,
  canVoid,
}: InvoiceLifecycleControlsProps) {
  const router = useRouter();
  const [isIssuing, startIssueTransition] = useTransition();
  const [isVoiding, startVoidTransition] = useTransition();
  const [voidOpen, setVoidOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isActionableInvoice =
    status === "issued" || status === "partially_paid" || status === "overdue";
  const hasBlockingPayments = amountPaid > 0 || pendingReserved > 0;
  const canVoidNow =
    canVoid &&
    status !== "void" &&
    status !== "paid" &&
    !hasBlockingPayments;
  const canRecordPayment =
    canIssueOrPay &&
    isActionableInvoice &&
    orderStatus !== "cancelled" &&
    remainingCollectible > 0;

  function handleIssue() {
    setError(null);
    startIssueTransition(async () => {
      const res = await issueInvoiceAction(invoiceId);
      if (!res.ok) {
        setError(res.error ?? "Unable to issue invoice.");
        return;
      }
      router.refresh();
    });
  }

  function handleConfirmVoid() {
    setError(null);
    startVoidTransition(async () => {
      const res = await voidInvoiceAction(invoiceId, reason);
      if (!res.ok) {
        setError(res.error ?? "Unable to void invoice.");
        return;
      }
      setVoidOpen(false);
      setReason("");
      router.refresh();
    });
  }

  return (
    <>
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="text-base">Invoice Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <div className="flex flex-wrap items-center gap-2">
            {status === "draft" && canIssueOrPay ? (
              <Button
                type="button"
                size="sm"
                disabled={isIssuing || isVoiding}
                onClick={handleIssue}
              >
                {isIssuing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Issue invoice
              </Button>
            ) : null}

            {canRecordPayment ? (
              <RecordPaymentDialog
                currency={currency}
                fixedTarget={{
                  orderId,
                  orderNumber,
                  invoiceId,
                  invoiceNumber,
                  remainingPayable: remainingCollectible,
                }}
                triggerVariant="primary"
                triggerSize="sm"
              />
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print invoice
            </Button>

            {status !== "void" && status !== "paid" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canVoidNow || isIssuing || isVoiding}
                onClick={() => {
                  setError(null);
                  setVoidOpen(true);
                }}
                className={
                  canVoidNow
                    ? "border-danger/30 text-danger hover:bg-danger-soft"
                    : undefined
                }
              >
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                Void invoice
              </Button>
            ) : null}

            {status === "void" && orderStatus !== "cancelled" ? (
              <Link
                href={`/invoices/new?orderId=${orderId}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
              >
                <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                Create replacement invoice
              </Link>
            ) : null}
          </div>

          {status === "draft" ? (
            <p className="text-xs text-muted-foreground">
              Draft invoices cannot receive payments until issued.
            </p>
          ) : null}

          {status !== "void" && status !== "paid" && !canVoidNow ? (
            <p className="text-xs text-muted-foreground">
              {!canVoid
                ? "Only business owners and admins can void invoices."
                : hasBlockingPayments
                  ? "Invoices with completed or pending payments cannot be voided directly."
                  : null}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={voidOpen}
        onClose={() => !isVoiding && setVoidOpen(false)}
        title={`Void ${invoiceNumber}`}
        description="Voiding marks this invoice permanently void while preserving order history and allowing a replacement invoice."
      >
        <div className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <div className="space-y-1.5">
            <Label htmlFor="void-invoice-reason">Void reason (optional)</Label>
            <Textarea
              id="void-invoice-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Incorrect due date or customer requested updated invoice"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isVoiding}
              onClick={() => setVoidOpen(false)}
            >
              Keep invoice
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isVoiding}
              onClick={handleConfirmVoid}
            >
              {isVoiding ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Voiding...
                </>
              ) : (
                "Confirm void invoice"
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
