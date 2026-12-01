"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type {
  InventoryListFilters,
  StockStatusFilter,
} from "@/features/inventory/queries";
import type { CategoryOption } from "@/features/products/queries";

interface InventoryFiltersProps {
  filters: InventoryListFilters;
  categories: CategoryOption[];
}

export function InventoryFilters({
  filters,
  categories,
}: InventoryFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.query);

  function pushFilters(next: Partial<InventoryListFilters>) {
    const merged: InventoryListFilters = {
      query: next.query ?? query,
      category: next.category ?? filters.category,
      stockStatus: next.stockStatus ?? filters.stockStatus,
      page: 1,
    };

    const params = new URLSearchParams();
    if (merged.query.trim()) params.set("q", merged.query.trim());
    if (merged.category && merged.category !== "all") {
      params.set("category", merged.category);
    }
    if (merged.stockStatus && merged.stockStatus !== "all") {
      params.set("status", merged.stockStatus);
    }

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/inventory?${qs}` : "/inventory");
    });
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    pushFilters({ query });
  }

  function handleClear() {
    setQuery("");
    startTransition(() => {
      router.push("/inventory");
    });
  }

  const hasActiveFilters =
    Boolean(filters.query) ||
    filters.category !== "all" ||
    filters.stockStatus !== "all";

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center">
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-1 items-center gap-2"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search inventory by name or SKU..."
            aria-label="Search inventory"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="outline" disabled={isPending}>
          Search
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Filter by category"
          value={filters.category}
          disabled={isPending}
          onChange={(e) => pushFilters({ category: e.target.value })}
          className="w-full sm:w-44"
        >
          <option value="all">All categories</option>
          <option value="uncategorized">Uncategorized</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by stock status"
          value={filters.stockStatus}
          disabled={isPending}
          onChange={(e) =>
            pushFilters({
              stockStatus: e.target.value as StockStatusFilter,
            })
          }
          className="w-full sm:w-40"
        >
          <option value="all">All stock levels</option>
          <option value="in_stock">In stock</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
        </Select>

        {hasActiveFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={handleClear}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}
