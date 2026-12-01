"use client";

import { TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { DailyRevenuePoint } from "@/features/analytics/schemas";
import { formatCurrency } from "@/lib/utils/format";

interface RevenueTrendChartProps {
  data: DailyRevenuePoint[];
  currency: string;
  rangeLabel: string;
}

export function RevenueTrendChart({
  data,
  currency,
  rangeLabel,
}: RevenueTrendChartProps) {
  const hasAnyActivity = data.some(
    (point) =>
      point.bookedRevenue > 0 ||
      point.collectedPayments > 0 ||
      point.orderCount > 0
  );

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Revenue & Collections Trend</CardTitle>
          <CardDescription>
            Daily booked order value vs. completed cash collections ({rangeLabel})
          </CardDescription>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            Booked orders
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full bg-success"
              aria-hidden="true"
            />
            Collected payments
          </span>
        </div>
      </CardHeader>
      <CardContent>
        {!hasAnyActivity ? (
          <EmptyState
            icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
            title="No revenue activity in this window"
            description="Orders and completed payments within the selected dates will plot automatically here."
          />
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height={280} minWidth={0}>
              <AreaChart
                data={data}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="selloryBookedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="selloryCollectedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#E5E7EB"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={{ stroke: "#E5E7EB" }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `${Math.round(val / 100) / 10}k` : String(val)
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E5E7EB",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(23, 32, 51, 0.08)",
                    fontSize: "12px",
                    color: "#172033",
                  }}
                  formatter={(value, name) => [
                    formatCurrency(Number(value ?? 0), currency),
                    name === "bookedRevenue"
                      ? "Booked Orders"
                      : "Collected Payments",
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="bookedRevenue"
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="url(#selloryBookedFill)"
                />
                <Area
                  type="monotone"
                  dataKey="collectedPayments"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fill="url(#selloryCollectedFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
