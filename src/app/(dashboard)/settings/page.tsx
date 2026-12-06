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
import { BusinessSettingsForm } from "@/features/businesses/components/business-settings-form";
import { requireBusinessContext } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Settings",
};

async function SettingsContent() {
  const { business, role, user, isDemo } = await requireBusinessContext();
  const canEdit = !isDemo && (role === "owner" || role === "admin");

  const profileRows = [
    { label: "Workspace slug", value: business.slug, mono: true },
    { label: "Currency", value: business.currency },
    { label: "Timezone", value: business.timezone },
    { label: "Signed-in account", value: user.email },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Manage your active business profile, currency, and timezone."
        actions={
          <Badge variant="primary" className="capitalize">
            {role}
          </Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Business details & regional settings</CardTitle>
            <CardDescription>
              Update your store profile, default currency, and timezone for{" "}
              {business.name}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BusinessSettingsForm
              key={`${business.id}:${business.name}:${business.currency}:${business.timezone}`}
              business={business}
              canEdit={canEdit}
            />
          </CardContent>
        </Card>

        <Card className="h-fit overflow-hidden">
          <CardHeader>
            <CardTitle>Workspace summary</CardTitle>
            <CardDescription>
              Server-verified identifiers and access level.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableBody>
                {profileRows.map((row) => (
                  <TableRow key={row.label} className="hover:bg-transparent">
                    <TableCell className="w-36 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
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
