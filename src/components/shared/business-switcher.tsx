"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  ChevronsUpDown,
  Loader2,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { switchBusinessAction } from "@/features/businesses/actions";
import { BusinessOnboardingForm } from "@/features/businesses/components/onboarding-form";
import type {
  BusinessSummary,
  UserBusinessMembership,
} from "@/lib/auth/business-context";
import { cn } from "@/lib/utils/cn";

interface BusinessSwitcherProps {
  activeBusiness: BusinessSummary;
  businesses: UserBusinessMembership[];
  isDemo?: boolean;
}

export function BusinessSwitcher({
  activeBusiness,
  businesses,
  isDemo = false,
}: BusinessSwitcherProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function handleSelect(businessId: string) {
    if (businessId === activeBusiness.id) {
      setOpen(false);
      return;
    }

    setErrorMessage(null);
    startTransition(async () => {
      const result = await switchBusinessAction(businessId);
      if (!result.ok) {
        setErrorMessage(result.error ?? "Unable to switch business.");
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Switch active business"
          className={cn(
            "flex h-9 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-sm font-medium text-foreground",
            "transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 cursor-pointer"
          )}
        >
          <Building2
            className="h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <span className="max-w-36 truncate sm:max-w-48">
            {activeBusiness.name}
          </span>
          {isPending ? (
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          ) : (
            <ChevronsUpDown
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </button>

        {open ? (
          <div
            role="listbox"
            aria-label="Your businesses"
            className="absolute left-0 z-40 mt-1.5 w-72 rounded-lg border border-border bg-surface p-1.5 shadow-md"
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspaces ({businesses.length})
            </div>

            {errorMessage ? (
              <p className="mx-2 mb-1.5 rounded-md bg-danger-soft px-2.5 py-1.5 text-xs text-danger">
                {errorMessage}
              </p>
            ) : null}

            <div className="max-h-60 space-y-0.5 overflow-y-auto">
              {businesses.map(({ business, role }) => {
                const isActive = business.id === activeBusiness.id;
                return (
                  <button
                    key={business.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    disabled={isPending}
                    onClick={() => handleSelect(business.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                      isActive
                        ? "bg-primary-soft text-foreground"
                        : "text-foreground hover:bg-surface-muted"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{business.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {business.businessType ?? "Business"} ·{" "}
                        <span className="capitalize">{role}</span>
                      </p>
                    </div>
                    {isActive ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    ) : (
                      <Badge variant="neutral" className="capitalize">
                        {role}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>

            {!isDemo ? (
              <div className="mt-1.5 border-t border-border pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setCreateOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary-soft cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create another business
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {!isDemo ? (
        <Dialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Create a new business"
          description="Each workspace maintains completely isolated catalog, orders, and financial records."
        >
          <BusinessOnboardingForm submitLabel="Create & switch workspace" />
        </Dialog>
      ) : null}
    </>
  );
}
