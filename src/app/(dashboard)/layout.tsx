import { Suspense, type ReactNode } from "react";
import { BusinessSwitcher } from "@/components/shared/business-switcher";
import { DashboardShell } from "@/components/shared/dashboard-shell";
import { DemoModeControls } from "@/components/shared/demo-mode-controls";
import { UserMenu } from "@/components/shared/user-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { getOptionalBusinessContext } from "@/lib/auth/dal";

// Auth and business membership are read dynamically per request inside leaf slots.
export const instant = false;

async function SidebarBusinessSummary() {
  const context = await getOptionalBusinessContext();
  if (!context) return null;

  return (
    <div className="border-t border-border px-4 py-3 text-xs">
      <p className="truncate font-semibold text-foreground">
        {context.business.name}
      </p>
      <p className="mt-0.5 truncate capitalize text-muted-foreground">
        {context.business.businessType ?? "Commerce"} · {context.role}
      </p>
    </div>
  );
}

async function HeaderBusinessSwitcher() {
  const context = await getOptionalBusinessContext();
  if (!context) return null;

  return (
    <BusinessSwitcher
      activeBusiness={context.business}
      businesses={context.businesses}
      isDemo={context.isDemo}
    />
  );
}

async function HeaderDemoControls() {
  const context = await getOptionalBusinessContext();
  if (!context?.isDemo) return null;

  return <DemoModeControls />;
}

async function HeaderUserMenu() {
  const context = await getOptionalBusinessContext();
  if (!context) return null;

  return (
    <UserMenu
      user={context.user}
      role={context.role}
      isDemo={context.isDemo}
    />
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DashboardShell
      sidebarFooter={
        <Suspense
          fallback={
            <div className="border-t border-border px-4 py-3">
              <Skeleton className="h-8 w-full" />
            </div>
          }
        >
          <SidebarBusinessSummary />
        </Suspense>
      }
      businessSwitcher={
        <Suspense fallback={<Skeleton className="h-9 w-40" />}>
          <HeaderBusinessSwitcher />
        </Suspense>
      }
      demoControls={
        <Suspense fallback={null}>
          <HeaderDemoControls />
        </Suspense>
      }
      userMenu={
        <Suspense fallback={<Skeleton className="h-9 w-28" />}>
          <HeaderUserMenu />
        </Suspense>
      }
    >
      {children}
    </DashboardShell>
  );
}
