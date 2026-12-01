"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  adjustInventoryAction,
  type InventoryActionState,
} from "@/features/inventory/actions";
import type { InventoryItem } from "@/features/inventory/queries";
import type { AdjustmentMode } from "@/features/inventory/schemas";
import { cn } from "@/lib/utils/cn";

const initialState: InventoryActionState = { status: "idle" };

interface AdjustStockDialogProps {
  item: InventoryItem | null;
  onClose: () => void;
}

export function AdjustStockDialog({ item, onClose }: AdjustStockDialogProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    adjustInventoryAction,
    initialState
  );

  const [mode, setMode] = useState<AdjustmentMode>("add");
  const [quantity, setQuantity] = useState("1");
  const [movementType, setMovementType] = useState<
    "restock" | "initial" | "return" | "adjustment"
  >("restock");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onClose();
    }
  }, [state.status, onClose, router]);

  if (!item) {
    return null;
  }

  const parsedQty = Number(quantity);
  const isValidInt = Number.isInteger(parsedQty) && parsedQty >= 0;

  let previewStock: number | null = null;
  let previewDelta = 0;

  if (isValidInt) {
    if (mode === "add") {
      previewStock = item.stockQuantity + parsedQty;
      previewDelta = parsedQty;
    } else if (mode === "remove") {
      previewStock = item.stockQuantity - parsedQty;
      previewDelta = -parsedQty;
    } else {
      previewStock = parsedQty;
      previewDelta = parsedQty - item.stockQuantity;
    }
  }

  const wouldBeNegative = previewStock !== null && previewStock < 0;

  function handleModeChange(nextMode: AdjustmentMode) {
    setMode(nextMode);
    if (nextMode === "add") {
      setMovementType("restock");
      setQuantity("1");
    } else if (nextMode === "remove") {
      setMovementType("adjustment");
      setQuantity("1");
    } else {
      setMovementType("adjustment");
      setQuantity(String(item?.stockQuantity ?? 0));
    }
  }

  return (
    <Dialog
      open={Boolean(item)}
      onClose={() => !isPending && onClose()}
      title={`Adjust stock — ${item.name}`}
      description={
        item.sku
          ? `SKU: ${item.sku} · Current stock: ${item.stockQuantity} unit(s)`
          : `Current stock: ${item.stockQuantity} unit(s)`
      }
    >
      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="productId" value={item.id} />
        <input type="hidden" name="mode" value={mode} />
        <input
          type="hidden"
          name="expectedStock"
          value={String(item.stockQuantity)}
        />

        {state.status === "error" && state.message ? (
          <AuthAlert variant="error" message={state.message} />
        ) : null}

        <div className="space-y-1.5">
          <Label>Adjustment operation</Label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { value: "add", label: "Add stock" },
                { value: "remove", label: "Remove stock" },
                { value: "set", label: "Correct count" },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleModeChange(option.value)}
                className={cn(
                  "h-9 rounded-md border text-xs font-medium transition-colors cursor-pointer",
                  mode === option.value
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border-strong bg-surface text-foreground hover:bg-surface-muted"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="adjust-quantity">
              {mode === "set" ? "New stock quantity" : "Quantity"}
            </Label>
            <Input
              id="adjust-quantity"
              name="quantity"
              type="number"
              min={mode === "set" ? 0 : 1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="tabular-nums"
              required
              aria-invalid={Boolean(state.fieldErrors?.quantity)}
            />
            {state.fieldErrors?.quantity ? (
              <p className="text-xs text-danger">
                {state.fieldErrors.quantity}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adjust-movement-type">Movement type</Label>
            <Select
              id="adjust-movement-type"
              name="movementType"
              value={movementType}
              onChange={(e) =>
                setMovementType(
                  e.target.value as
                    | "restock"
                    | "initial"
                    | "return"
                    | "adjustment"
                )
              }
            >
              {mode === "add" ? (
                <>
                  <option value="restock">Restock</option>
                  <option value="initial">Initial stock</option>
                  <option value="return">Customer return</option>
                  <option value="adjustment">Manual adjustment</option>
                </>
              ) : (
                <option value="adjustment">Manual adjustment</option>
              )}
            </Select>
          </div>
        </div>

        <div
          className={cn(
            "flex items-center justify-between rounded-md border px-3.5 py-2.5 text-xs tabular-nums",
            wouldBeNegative
              ? "border-danger/30 bg-danger-soft text-danger"
              : "border-border bg-surface-muted text-foreground"
          )}
        >
          <span>
            Current: <strong className="font-semibold">{item.stockQuantity}</strong>
          </span>
          <span>
            {wouldBeNegative
              ? "Resulting stock cannot be negative"
              : previewStock !== null
                ? `Resulting: ${previewStock} (${previewDelta >= 0 ? `+${previewDelta}` : previewDelta})`
                : "Enter a whole number"}
          </span>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adjust-notes">Reason / Note</Label>
          <Textarea
            id="adjust-notes"
            name="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              mode === "add"
                ? "e.g. Supplier shipment #104"
                : mode === "remove"
                  ? "e.g. Damaged unit removed"
                  : "e.g. Physical shelf count reconciliation"
            }
            aria-invalid={Boolean(state.fieldErrors?.notes)}
          />
          {state.fieldErrors?.notes ? (
            <p className="text-xs text-danger">{state.fieldErrors.notes}</p>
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
          <Button type="submit" disabled={isPending || wouldBeNegative}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Updating...
              </>
            ) : (
              "Apply stock change"
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
