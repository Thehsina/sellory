"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  ANALYTICS_PRESETS,
  ORDER_CHANNEL_OPTIONS,
  type AnalyticsChannelFilter,
  type AnalyticsFilters as AnalyticsFiltersType,
} from "@/features/analytics/schemas";

interface AnalyticsFiltersProps {
  filters: AnalyticsFiltersType;
}

const CHANNEL_NAMES: Record<string, string> = {
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  website: "Website",
  in_person: "In-Person",
  other: "Other",
};

export function AnalyticsFilters({ filters }: AnalyticsFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [from, setFrom] = useState(filters.dateFrom);
  const [to, setTo] = useState(filters.dateTo);

  function pushParams(params: URLSearchParams) {
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/analytics?${qs}` : "/analytics");
    });
  }

  function handlePreset(preset: string) {
    const params = new URLSearchParams();
    params.set("range", preset);
    if (filters.channel !== "all") params.set("channel", filters.channel);
    pushParams(params);
  }

  function handleCustomDates(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    if (!nextFrom || !nextTo) return;
    const params = new URLSearchParams();
    params.set("from", nextFrom);
    params.set("to", nextTo);
    if (filters.channel !== "all") params.set("channel", filters.channel);
    pushParams(params);
  }

  function handleChannel(channel: AnalyticsChannelFilter) {
    const params = new URLSearchParams();
    if (filters.preset === "custom") {
      params.set("from", filters.dateFrom);
      params.set("to", filters.dateTo);
    } else if (filters.preset !== "30d") {
      params.set("range", filters.preset);
    }
    if (channel !== "all") {
      params.set("channel", channel);
    }
    pushParams(params);
  }

  const hasCustom =
    filters.preset !== "30d" || filters.channel !== "all";

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        {ANALYTICS_PRESETS.map((preset) => {
          const active = filters.preset === preset.value;
          return (
            <Button
              key={preset.value}
              type="button"
              size="sm"
              variant={active ? "primary" : "outline"}
              disabled={isPending}
              onClick={() => handlePreset(preset.value)}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          aria-label="Analytics start date"
          value={from}
          disabled={isPending}
          onChange={(e) => handleCustomDates(e.target.value, to)}
          className="w-full sm:w-36"
        />
        <Input
          type="date"
          aria-label="Analytics end date"
          value={to}
          disabled={isPending}
          onChange={(e) => handleCustomDates(from, e.target.value)}
          className="w-full sm:w-36"
        />

        <Select
          aria-label="Filter by sales channel"
          value={filters.channel}
          disabled={isPending}
          onChange={(e) =>
            handleChannel(e.target.value as AnalyticsChannelFilter)
          }
          className="w-full sm:w-36"
        >
          <option value="all">All channels</option>
          {ORDER_CHANNEL_OPTIONS.map((ch) => (
            <option key={ch} value={ch}>
              {CHANNEL_NAMES[ch] ?? ch}
            </option>
          ))}
        </Select>

        {hasCustom ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() => pushParams(new URLSearchParams())}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  );
}
