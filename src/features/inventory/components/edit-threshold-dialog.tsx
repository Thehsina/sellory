"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  updateLowStockThresholdAction,
  type InventoryActionState,
} from "@/features/inventory/actions";
import type { InventoryItem } from "@/features/inventory/queries";

const initialState: InventoryActionState = { status: "idle" };

interface EditThresholdDialogProps {
  item: InventoryItem | null;
  onClose: () => void;
}

export function EditThresholdDialog({
  item,
  onClose,
}: EditThresholdDialogProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    updateLowStockThresholdAction,
    initialState
  );
  const [threshold, setThreshold] = useState(
    item ? String(item.lowStockThreshold) : "5"
  );

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    }
  }, [state.status, onClose, router]);

  if (!item) {
    return null;
  }

  return (
    <Dialog
      open={Boolean(item)}
      onClose={() => !isPending && onClose()}
      title={`Low-stock threshold — ${item.name}`}
      description="Products with stock at or below this threshold are flagged as Low stock."
    >
      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="productId" value={item.id} />

        {state.status === "error" && state.message ? (
          <AuthAlert variant="error" message={state.message} />
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="low-stock-threshold">Minimum stock threshold</Label>
          <Input
            id="low-stock-threshold"
            name="lowStockThreshold"
            type="number"
            min={0}
            step={1}
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="tabular-nums"
            required
            aria-invalid={Boolean(state.fieldErrors?.lowStockThreshold)}
          />
          {state.fieldErrors?.lowStockThreshold ? (
            <p className="text-xs text-danger">
              {state.fieldErrors.lowStockThreshold}
            </p>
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
              "Save threshold"
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
