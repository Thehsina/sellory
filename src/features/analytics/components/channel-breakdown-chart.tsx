"use client";

import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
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
import type { ChannelPerformancePoint } from "@/features/analytics/schemas";
import { formatCurrency } from "@/lib/utils/format";

interface ChannelBreakdownChartProps {
  channels: ChannelPerformancePoint[];
  currency: string;
}

export function ChannelBreakdownChart({
  channels,
  currency,
}: ChannelBreakdownChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sales by Channel</CardTitle>
        <CardDescription>
          Order revenue attribution across active commerce channels
        </CardDescription>
      </CardHeader>
      <CardContent>
        {channels.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
            title="No channel orders yet"
            description="Non-cancelled orders in this period will populate channel attribution."
          />
        ) : (
          <div className="space-y-4">
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height={220} minWidth={0}>
                <BarChart
                  data={channels}
                  margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                >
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
                  />
                  <YAxis
                    tick={{ fill: "#64748B", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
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
                    formatter={(value) => [
                      formatCurrency(Number(value ?? 0), currency),
                      "Revenue",
                    ]}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="divide-y divide-border border-t border-border text-xs">
              {channels.map((row) => (
                <div
                  key={row.channel}
                  className="flex items-center justify-between py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      {row.label}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.ordersCount} order{row.ordersCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-muted-foreground">
                      {row.sharePercent}%
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatCurrency(row.revenue, currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
