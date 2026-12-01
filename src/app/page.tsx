import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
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
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { createClient } from "@/lib/supabase/server";

const platformCapabilities = [
  {
    module: "Multi-Tenant Isolation",
    scope: "PostgreSQL RLS + server membership validation",
    status: "Active",
  },
  {
    module: "Products & Inventory",
    scope: "Catalog, SKUs, stock levels, movement ledger",
    status: "Shell Ready",
  },
  {
    module: "Orders & Customers",
    scope: "Instagram, WhatsApp, and direct order workflows",
    status: "Shell Ready",
  },
  {
    module: "Invoices & Payments",
    scope: "Invoice generation and payment reconciliation",
    status: "Shell Ready",
  },
  {
    module: "Sales Analytics",
    scope: "Revenue, channel mix, and top-product reports",
    status: "Shell Ready",
  },
];

async function AuthStatusBar() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/login"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_rgba(23,32,51,0.08)] transition-colors hover:bg-primary-hover"
        >
          Sign in
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/signup"
          className="inline-flex h-9 items-center justify-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
        >
          Create account
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="flex flex-col">
        <span className="text-xs font-medium text-muted-foreground">
          Signed in as
        </span>
        <span className="text-sm font-medium text-foreground">
          {user.email}
        </span>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <Link
          href="/dashboard"
          className="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          Open Dashboard
        </Link>
        <SignOutButton />
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              S
            </span>
            <span className="font-heading text-base font-bold tracking-tight text-foreground">
              Sellory
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary-hover"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-12">
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            Multi-Tenant Commerce Operations
          </div>

          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Structured commerce administration for growing sellers.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Manage products, stock movements, customer records, orders,
            invoices, and financial analytics in one isolated business
            workspace.
          </p>

          <div className="pt-1">
            <Suspense fallback={<Skeleton className="h-9 w-48" />}>
              <AuthStatusBar />
            </Suspense>
          </div>
        </div>

        <Card className="mt-10 overflow-hidden">
          <CardHeader>
            <CardTitle>Platform Architecture</CardTitle>
            <CardDescription>
              Core modules engineered for strict tenant isolation and daily
              operations.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Module</TableHead>
                  <TableHead>Capabilities</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {platformCapabilities.map((item) => (
                  <TableRow key={item.module}>
                    <TableCell className="font-medium">{item.module}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.scope}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          item.status === "Active" ? "success" : "primary"
                        }
                      >
                        {item.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
