"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { deleteCustomerAction } from "@/features/customers/actions";

interface DeleteCustomerDialogProps {
  customerId: string;
  customerName: string;
  redirectAfter?: boolean;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerLabel?: string;
}

export function DeleteCustomerDialog({
  customerId,
  customerName,
  redirectAfter = false,
  triggerVariant = "ghost",
  triggerSize = "sm",
  triggerLabel,
}: DeleteCustomerDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deleteCustomerAction(customerId, redirectAfter);
      if (!result?.ok) {
        setError(result?.error ?? "Unable to delete customer.");
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={`Delete ${customerName}`}
        className={
          triggerVariant === "ghost"
            ? "text-muted-foreground hover:bg-danger-soft hover:text-danger"
            : undefined
        }
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        {triggerLabel ? <span>{triggerLabel}</span> : null}
      </Button>

      <Dialog
        open={open}
        onClose={() => !isPending && setOpen(false)}
        title="Delete customer"
        description="Historical orders remain preserved even after removing a customer record."
      >
        <div className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <p className="text-sm text-foreground">
            Are you sure you want to delete{" "}
            <span className="font-semibold">{customerName}</span>? Any past
            orders and invoices linked to this customer will remain in your
            records without a customer link.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={isPending}
              onClick={handleConfirmDelete}
            >
              {isPending ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Deleting...
                </>
              ) : (
                "Delete customer"
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
