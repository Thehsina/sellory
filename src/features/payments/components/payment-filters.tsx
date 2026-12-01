"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatPaymentMethod } from "@/features/payments/components/payment-badges";
import type {
  PaymentListFilters,
  PaymentMethodFilter,
  PaymentStatusFilter,
} from "@/features/payments/queries";
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "@/features/payments/schemas";

interface PaymentFiltersProps {
  filters: PaymentListFilters;
}

export function PaymentFilters({ filters }: PaymentFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.query);

  function pushFilters(next: Partial<PaymentListFilters>) {
    const merged: PaymentListFilters = {
      query: next.query ?? query,
      method: next.method ?? filters.method,
      status: next.status ?? filters.status,
      dateFrom: next.dateFrom ?? filters.dateFrom,
      dateTo: next.dateTo ?? filters.dateTo,
      page: 1,
    };

    const params = new URLSearchParams();
    if (merged.query.trim()) params.set("q", merged.query.trim());
    if (merged.method !== "all") params.set("method", merged.method);
    if (merged.status !== "all") params.set("status", merged.status);
    if (merged.dateFrom) params.set("from", merged.dateFrom);
    if (merged.dateTo) params.set("to", merged.dateTo);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/payments?${qs}` : "/payments");
    });
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    pushFilters({ query });
  }

  function handleClear() {
    setQuery("");
    startTransition(() => {
      router.push("/payments");
    });
  }

  const hasActiveFilters =
    Boolean(filters.query) ||
    filters.method !== "all" ||
    filters.status !== "all" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 xl:flex-row xl:items-center">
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
            placeholder="Search by reference, invoice #, order #, or customer..."
            aria-label="Search payments"
            className="pl-9"
          />
        </div>
        <Button type="submit" variant="outline" disabled={isPending}>
          Search
        </Button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Filter by payment method"
          value={filters.method}
          disabled={isPending}
          onChange={(e) =>
            pushFilters({ method: e.target.value as PaymentMethodFilter })
          }
          className="w-full sm:w-36"
        >
          <option value="all">All methods</option>
          {PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {formatPaymentMethod(method)}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by payment status"
          value={filters.status}
          disabled={isPending}
          onChange={(e) =>
            pushFilters({ status: e.target.value as PaymentStatusFilter })
          }
          className="w-full sm:w-36"
        >
          <option value="all">All statuses</option>
          {PAYMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.charAt(0).toUpperCase() + st.slice(1)}
            </option>
          ))}
        </Select>

        <Input
          type="date"
          aria-label="From date"
          value={filters.dateFrom}
          disabled={isPending}
          onChange={(e) => pushFilters({ dateFrom: e.target.value })}
          className="w-full sm:w-36"
        />

        <Input
          type="date"
          aria-label="To date"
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
