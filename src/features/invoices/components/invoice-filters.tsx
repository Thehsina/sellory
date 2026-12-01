"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type {
  InvoiceListFilters,
  InvoiceStatusFilter,
} from "@/features/invoices/queries";
import { INVOICE_STATUSES } from "@/features/invoices/schemas";

interface InvoiceFiltersProps {
  filters: InvoiceListFilters;
}

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  issued: "Issued",
  partially_paid: "Partially Paid",
  paid: "Paid",
  overdue: "Overdue",
  void: "Void",
};

export function InvoiceFilters({ filters }: InvoiceFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.query);

  function pushFilters(next: Partial<InvoiceListFilters>) {
    const merged: InvoiceListFilters = {
      query: next.query ?? query,
      status: next.status ?? filters.status,
      dateFrom: next.dateFrom ?? filters.dateFrom,
      dateTo: next.dateTo ?? filters.dateTo,
      page: 1,
    };

    const params = new URLSearchParams();
    if (merged.query.trim()) params.set("q", merged.query.trim());
    if (merged.status !== "all") params.set("status", merged.status);
    if (merged.dateFrom) params.set("from", merged.dateFrom);
    if (merged.dateTo) params.set("to", merged.dateTo);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/invoices?${qs}` : "/invoices");
    });
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    pushFilters({ query });
  }

  function handleClear() {
    setQuery("");
    startTransition(() => {
      router.push("/invoices");
    });
  }

  const hasActiveFilters =
    Boolean(filters.query) ||
    filters.status !== "all" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 lg:flex-row lg:items-center">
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
            placeholder="Search by invoice #, order #, or customer..."
            aria-label="Search invoices"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="outline" disabled={isPending}>
          Search
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Filter by invoice status"
          value={filters.status}
          disabled={isPending}
          onChange={(e) =>
            pushFilters({ status: e.target.value as InvoiceStatusFilter })
          }
          className="w-full sm:w-40"
        >
          <option value="all">All statuses</option>
          {INVOICE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st] ?? st}
            </option>
          ))}
        </Select>

        <Input
          type="date"
          aria-label="Issue date from"
          value={filters.dateFrom}
          disabled={isPending}
          onChange={(e) => pushFilters({ dateFrom: e.target.value })}
          className="w-full sm:w-36"
        />

        <Input
          type="date"
          aria-label="Issue date to"
          value={filters.dateTo}
          disabled={isPending}
          onChange={(e) => pushFilters({ dateTo: e.target.value })}
          className="w-full sm:w-36"
        />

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
