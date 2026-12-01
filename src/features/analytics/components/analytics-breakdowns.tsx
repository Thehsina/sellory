import Link from "next/link";
import { CreditCard, Package, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  OrderStatusBreakdownPoint,
  PaymentMethodBreakdownPoint,
  TopCustomerPoint,
  TopProductPerformance,
} from "@/features/analytics/schemas";
import { formatCurrency } from "@/lib/utils/format";

interface AnalyticsBreakdownsProps {
  topProducts: TopProductPerformance[];
  paymentMethods: PaymentMethodBreakdownPoint[];
  orderStatuses: OrderStatusBreakdownPoint[];
  topCustomers: TopCustomerPoint[];
  currency: string;
}

const STATUS_BADGE_MAP: Record<
  string,
  "neutral" | "primary" | "warning" | "success" | "danger"
> = {
  pending: "warning",
  confirmed: "primary",
  processing: "primary",
  shipped: "primary",
  delivered: "success",
  cancelled: "danger",
};

export function AnalyticsBreakdowns({
  topProducts,
  paymentMethods,
  orderStatuses,
  topCustomers,
  currency,
}: AnalyticsBreakdownsProps) {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              Top Products by Revenue
            </CardTitle>
            <CardDescription>
              Units sold and gross line revenue from non-cancelled orders
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {topProducts.length === 0 ? (
              <div className="px-5 py-8 text-sm text-muted-foreground">
                No product sales recorded in the selected date range.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead className="hidden sm:table-cell">
                      Category
                    </TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="hidden text-right md:table-cell">
                      Est. Profit
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.map((product) => (
                    <TableRow key={product.key}>
                      <TableCell>
                        {product.productId ? (
                          <Link
                            href={`/products/${product.productId}`}
                            className="font-medium text-foreground hover:text-primary"
                          >
                            {product.name}
                          </Link>
                        ) : (
                          <span className="font-medium text-foreground">
                            {product.name}
                          </span>
                        )}
                        {product.sku ? (
                          <div className="font-mono text-xs text-muted-foreground">
                            {product.sku}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                        {product.categoryName}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-foreground">
                        {product.unitsSold}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-foreground">
                        {formatCurrency(product.revenue, currency)}
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums md:table-cell">
                        {product.grossProfit !== null ? (
                          <span
                            className={
                              product.grossProfit >= 0
                                ? "font-medium text-success"
                                : "font-medium text-danger"
                            }
                          >
                            {formatCurrency(product.grossProfit, currency)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Cost N/A
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                Collections by Method
              </CardTitle>
              <CardDescription>
                Completed payments in selected window
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {paymentMethods.length === 0 ? (
                <div className="px-5 py-6 text-sm text-muted-foreground">
                  No completed payments in this range.
                </div>
              ) : (
                <div className="divide-y divide-border px-5">
                  {paymentMethods.map((item) => (
                    <div
                      key={item.method}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-medium text-foreground">
                          {item.label}
                        </span>
                        <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                          ({item.count})
                        </span>
                      </div>
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatCurrency(item.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Order Status Mix</CardTitle>
              <CardDescription>
                Fulfillment breakdown across orders
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {orderStatuses.length === 0 ? (
                <div className="px-5 py-6 text-sm text-muted-foreground">
                  No orders in this range.
                </div>
              ) : (
                <div className="divide-y divide-border px-5">
                  {orderStatuses.map((item) => (
                    <div
                      key={item.status}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={STATUS_BADGE_MAP[item.status] ?? "neutral"}
                        >
                          {item.label}
                        </Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {item.count} order{item.count === 1 ? "" : "s"}
                        </span>
                      </div>
                      <span className="font-medium tabular-nums text-foreground">
                        {formatCurrency(item.revenue, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users
              className="h-4 w-4 text-muted-foreground"
              aria-hidden="true"
            />
            Top Customers
          </CardTitle>
          <CardDescription>
            Highest spending linked customers in the selected period
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {topCustomers.length === 0 ? (
            <div className="px-5 py-6 text-sm text-muted-foreground">
              No linked customer orders in this date range.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Total Spend</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCustomers.map((customer) => (
                  <TableRow key={customer.customerId ?? customer.name}>
                    <TableCell className="font-medium">
                      {customer.customerId ? (
                        <Link
                          href={`/customers/${customer.customerId}`}
                          className="text-foreground hover:text-primary"
                        >
                          {customer.name}
                        </Link>
                      ) : (
                        customer.name
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {customer.ordersCount}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-foreground">
                      {formatCurrency(customer.totalSpend, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
