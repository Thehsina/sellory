import type { Metadata } from "next";
import { Suspense } from "react";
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
  TableRow,
} from "@/components/ui/table";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Settings",
};

async function SettingsContent() {
  const { business, role, user } = await requireBusinessContext();

  const profileRows = [
    { label: "Business name", value: business.name },
    { label: "Workspace slug", value: business.slug, mono: true },
    { label: "Business category", value: business.businessType ?? "Not set" },
    { label: "Business email", value: business.email ?? "Not set" },
    { label: "Phone / WhatsApp", value: business.phone ?? "Not set" },
    {
      label: "Currency & timezone",
      value: `${business.currency} · ${business.timezone}`,
    },
    { label: "Description", value: business.description ?? "No description provided." },
    { label: "Signed-in account", value: user.email },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Active business configuration and membership access details."
        actions={
          <Badge variant="primary" className="capitalize">
            {role}
          </Badge>
        }
      />

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Active business profile</CardTitle>
          <CardDescription>
            Server-verified configuration for {business.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableBody>
              {profileRows.map((row) => (
                <TableRow key={row.label} className="hover:bg-transparent">
                  <TableCell className="w-48 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:w-64">
                    {row.label}
                  </TableCell>
                  <TableCell
                    className={
                      row.mono ? "font-mono text-xs" : "tabular-nums"
                    }
                  >
                    {row.value}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-64 w-full rounded-lg border border-border bg-surface" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
