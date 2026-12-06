import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, CreditCard } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDashboardFinanceSummary } from "@/features/dashboard/queries";
import {
  formatPaymentMethod,
  PaymentRecordStatusBadge,
} from "@/features/payments/components/payment-badges";
import { requireBusinessContext } from "@/lib/auth/dal";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Overview",
};

const WORKSPACE_MODULES = [
  {
    name: "Products & Categories",
    href: "/products",
    phase: "Active",
    summary: "Catalog items, SKUs, pricing, and image storage",
  },
  {
    name: "Inventory Ledger",
    href: "/inventory",
    phase: "Active",
    summary: "Stock levels, low-stock thresholds, and movement logs",
  },
  {
    name: "Customer Directory",
    href: "/customers",
    phase: "Active",
    summary: "Buyer records, WhatsApp numbers, and Instagram handles",
  },
  {
    name: "Orders & Fulfillment",
    href: "/orders",
    phase: "Active",
    summary: "Line items, atomic stock deduction, and order tracking",
  },
  {
    name: "Invoices & Payments",
    href: "/invoices",
    phase: "Active",
    summary: "Invoice generation, printable bills, and payment ledger",
  },
  {
    name: "Revenue Analytics",
    href: "/analytics",
    phase: "Active",
    summary: "Sales trends, channel attribution, and top products",
  },
] as const;

async function DashboardOverviewContent() {
  const { business, role, businesses } = await requireBusinessContext();
  const finance = await getDashboardFinanceSummary(business.id);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Overview"
        description={
          business.description ||
          `Workspace administration and multi-tenant summary for ${business.name}.`
        }
        actions={
          <>
            <Link
              href="/invoices/new"
              className="inline-flex h-9 items-center rounded-md border border-border-strong bg-surface px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              New invoice
            </Link>
            <Link
              href="/orders/new"
              className="inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              New order
            </Link>
          </>
        }
      />

      {/* Structured 4-Cell Financial & Workspace KPI Bar */}
      <section
        aria-label="Workspace metrics"
        className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(23,32,51,0.04)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Collected
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-success">
            {formatCurrency(finance.totalCollected, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Completed payments ({business.currency})
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Outstanding Invoices
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-foreground">
            {formatCurrency(
              finance.outstandingInvoicesAmount,
              business.currency
            )}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {finance.outstandingInvoicesCount} open
            {finance.overdueInvoicesCount > 0 ? (
              <span className="font-medium text-danger">
                {" "}
                · {finance.overdueInvoicesCount} overdue
              </span>
            ) : null}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pending Payments
          </p>
          <p className="mt-1.5 font-heading text-xl font-bold tabular-nums text-warning">
            {formatCurrency(finance.pendingPaymentsAmount, business.currency)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {finance.unpaidOrdersCount} unpaid order
            {finance.unpaidOrdersCount === 1 ? "" : "s"}
            {finance.pendingPaymentsCount > 0
              ? ` · ${finance.pendingPaymentsCount} awaiting settlement`
              : ""}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Active Business
          </p>
          <p className="mt-1.5 truncate font-heading text-lg font-bold text-foreground">
            {business.name}
          </p>
          <p className="mt-0.5 truncate text-xs capitalize text-muted-foreground tabular-nums">
            {role} · {finance.activeOrdersCount} active orders ·{" "}
            {businesses.length} workspace{businesses.length === 1 ? "" : "s"}
          </p>
        </div>
      </section>

      {/* Recent Payment Activity & Workspace Profile */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                Recent Payment Activity
              </CardTitle>
              <CardDescription>
                Latest recorded payment transactions for {business.name}.
              </CardDescription>
            </div>
            <Link
              href="/payments"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View ledger
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {finance.recentPayments.length === 0 ? (
              <div className="px-5 py-8 text-sm text-muted-foreground">
                No payments recorded yet. Create an order or invoice and record
                your first payment.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Date</TableHead>
                    <TableHead>Order / Invoice</TableHead>
                    <TableHead className="hidden sm:table-cell">
                      Customer
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      Method
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {finance.recentPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                        {formatDate(payment.paidAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <Link
                            href={`/orders/${payment.orderId}`}
                            className="font-mono text-xs font-semibold text-foreground hover:text-primary"
                          >
                            {payment.orderNumber}
                          </Link>
                          {payment.invoiceId && payment.invoiceNumber ? (
                            <Link
                              href={`/invoices/${payment.invoiceId}`}
                              className="font-mono text-[11px] text-primary hover:underline"
                            >
                              {payment.invoiceNumber}
                            </Link>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-sm text-foreground sm:table-cell">
                        {payment.customerName ?? "Walk-in customer"}
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                        {formatPaymentMethod(payment.method)}
                      </TableCell>
                      <TableCell>
                        <PaymentRecordStatusBadge status={payment.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-foreground">
                        {formatCurrency(payment.amount, business.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workspace Modules</CardTitle>
            <CardDescription>
              Direct navigation scoped to {business.name}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableBody>
                {WORKSPACE_MODULES.map((mod) => (
                  <TableRow key={mod.href}>
                    <TableCell className="font-medium">
                      <div className="text-sm">{mod.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {mod.summary}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col items-end gap-1">
                        <Badge
                          variant={
                            mod.phase === "Active" ? "success" : "neutral"
                          }
                        >
                          {mod.phase}
                        </Badge>
                        <Link
                          href={mod.href}
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Open
                          <ArrowUpRight
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-24 w-full rounded-lg border border-border bg-surface" />
          <Skeleton className="h-64 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <DashboardOverviewContent />
    </Suspense>
  );
}
