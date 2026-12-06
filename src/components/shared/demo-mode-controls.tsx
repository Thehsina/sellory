"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import { resetDemoAction } from "@/features/businesses/actions";

/**
 * Header indicator and reset control displayed when browsing in Demo Mode.
 */
export function DemoModeControls() {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleReset() {
    setError(null);
    startTransition(async () => {
      const result = await resetDemoAction();
      if (!result.ok) {
        setError(result.error ?? "Unable to reset demo data.");
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Badge
          variant="warning"
          className="px-2 py-0.5 text-[11px] font-semibold tracking-wide"
        >
          DEMO MODE
        </Badge>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setError(null);
            setConfirmOpen(true);
          }}
          className="h-8 gap-1.5 px-2.5 text-xs"
          title="Restore the original demo dataset"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Reset demo</span>
        </Button>
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => !isPending && setConfirmOpen(false)}
        title="Reset demo dataset?"
        description="This restores the original Bloom & Co. Atelier products, stock counts, customers, orders, invoices, and payments, removing any changes made during exploration."
      >
        <div className="space-y-4">
          {error ? <AuthAlert variant="error" message={error} /> : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={isPending}
              onClick={handleReset}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Resetting...
                </>
              ) : (
                "Restore original data"
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
