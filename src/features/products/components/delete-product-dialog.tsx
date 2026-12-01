"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  deactivateProductAction,
  deleteProductAction,
} from "@/features/products/actions";

interface DeleteProductDialogProps {
  productId: string;
  productName: string;
  redirectAfter?: boolean;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerLabel?: string;
}

export function DeleteProductDialog({
  productId,
  productName,
  redirectAfter = false,
  triggerVariant = "ghost",
  triggerSize = "sm",
  triggerLabel,
}: DeleteProductDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canDeactivate, setCanDeactivate] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isDeactivating, startDeactivateTransition] = useTransition();

  function handleConfirmDelete() {
    setError(null);
    setCanDeactivate(false);
    startTransition(async () => {
      const result = await deleteProductAction(productId, redirectAfter);
      if (!result?.ok) {
        setError(result?.error ?? "Unable to delete product.");
        setCanDeactivate(Boolean(result?.canDeactivate));
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  function handleDeactivate() {
    setError(null);
    startDeactivateTransition(async () => {
      const result = await deactivateProductAction(productId);
      if (!result.ok) {
        setError(result.error ?? "Unable to deactivate product.");
        return;
      }
      setOpen(false);
      setCanDeactivate(false);
      router.refresh();
    });
  }

  const busy = isPending || isDeactivating;

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        onClick={() => {
          setError(null);
          setCanDeactivate(false);
          setOpen(true);
        }}
        aria-label={`Delete ${productName}`}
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
        onClose={() => !busy && setOpen(false)}
        title="Delete product"
        description="Unused catalog drafts can be permanently removed. Products with order or stock history are protected."
      >
        <div className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <p className="text-sm text-foreground">
            Are you sure you want to delete{" "}
            <span className="font-semibold">{productName}</span>? If it has
            existing stock, inventory movements, or orders, deactivate it instead
            to preserve your records.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            {canDeactivate ? (
              <Button
                type="button"
                variant="primary"
                disabled={busy}
                onClick={handleDeactivate}
              >
                {isDeactivating ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Deactivating...
                  </>
                ) : (
                  "Deactivate product instead"
                )}
              </Button>
            ) : (
              <Button
                type="button"
                variant="danger"
                disabled={busy}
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
                  "Delete product"
                )}
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
