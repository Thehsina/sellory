"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type {
  InventoryProductOption,
  MovementListFilters,
  MovementTypeFilter,
} from "@/features/inventory/queries";

interface MovementFiltersProps {
  filters: MovementListFilters;
  products: InventoryProductOption[];
}

export function MovementFilters({ filters, products }: MovementFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function pushFilters(next: Partial<MovementListFilters>) {
    const merged: MovementListFilters = {
      productId: next.productId ?? filters.productId,
      movementType: next.movementType ?? filters.movementType,
      page: 1,
    };

    const params = new URLSearchParams();
    if (merged.productId !== "all") params.set("product", merged.productId);
    if (merged.movementType !== "all") params.set("type", merged.movementType);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/inventory/movements?${qs}` : "/inventory/movements");
    });
  }

  const hasActiveFilters =
    filters.productId !== "all" || filters.movementType !== "all";

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3">
      <Select
        aria-label="Filter movements by product"
        value={filters.productId}
        disabled={isPending}
        onChange={(e) => pushFilters({ productId: e.target.value })}
        className="w-full sm:w-64"
      >
        <option value="all">All products</option>
        {products.map((prod) => (
          <option key={prod.id} value={prod.id}>
            {prod.name}
            {prod.sku ? ` (${prod.sku})` : ""}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter by movement type"
        value={filters.movementType}
        disabled={isPending}
        onChange={(e) =>
          pushFilters({ movementType: e.target.value as MovementTypeFilter })
        }
        className="w-full sm:w-44"
      >
        <option value="all">All movement types</option>
        <option value="restock">Restock</option>
        <option value="initial">Initial stock</option>
        <option value="adjustment">Adjustment</option>
        <option value="return">Return</option>
        <option value="sale">Sale</option>
      </Select>

      {hasActiveFilters ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={() =>
            startTransition(() => router.push("/inventory/movements"))
          }
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Clear
        </Button>
      ) : null}
    </div>
  );
}
