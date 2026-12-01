"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Boxes,
  CreditCard,
  FileText,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { BusinessSwitcher } from "@/components/shared/business-switcher";
import {
  DASHBOARD_NAV_ITEMS,
  NAV_SECTIONS,
  type NavItem,
} from "@/components/shared/navigation";
import { UserMenu } from "@/components/shared/user-menu";
import { Button } from "@/components/ui/button";
import type {
  BusinessSummary,
  UserBusinessMembership,
} from "@/lib/auth/business-context";
import type { AuthenticatedUser } from "@/lib/auth/dal";
import { cn } from "@/lib/utils/cn";
import type { BusinessRole } from "@/types/database";

interface DashboardShellProps {
  user: AuthenticatedUser;
  activeBusiness: BusinessSummary;
  role: BusinessRole;
  businesses: UserBusinessMembership[];
  children: ReactNode;
}

const NAV_ICONS: Record<NavItem["iconName"], typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  products: Package,
  inventory: Boxes,
  customers: Users,
  orders: ShoppingBag,
  invoices: FileText,
  payments: CreditCard,
  analytics: BarChart3,
  settings: Settings,
};

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold tracking-tight text-primary-foreground">
        S
      </span>
      <span className="font-heading text-base font-bold tracking-tight text-foreground">
        Sellory
      </span>
    </div>
  );
}

function SidebarLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav
      aria-label="Primary navigation"
      className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
    >
      {NAV_SECTIONS.map((section) => {
        const items = DASHBOARD_NAV_ITEMS.filter(
          (item) => item.section === section
        );
        return (
          <div key={section} className="space-y-1">
            <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {section}
            </p>
            <div className="space-y-0.5">
              {items.map((item) => {
                const Icon = NAV_ICONS[item.iconName];
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary-soft text-primary"
                        : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-primary"
                      />
                    ) : null}
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function DashboardShell({
  user,
  activeBusiness,
  role,
  businesses,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex print:hidden">
        <div className="flex h-14 items-center border-b border-border px-4">
          <Link href="/dashboard">
            <BrandMark />
          </Link>
        </div>

        <SidebarLinks pathname={pathname} />

        <div className="border-t border-border px-4 py-3 text-xs">
          <p className="truncate font-semibold text-foreground">
            {activeBusiness.name}
          </p>
          <p className="mt-0.5 truncate capitalize text-muted-foreground">
            {activeBusiness.businessType ?? "Commerce"} · {role}
          </p>
        </div>
      </aside>

      {/* Tablet / Mobile Navigation Drawer */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/35"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-lg"
          >
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Link
                href="/dashboard"
                onClick={() => setMobileNavOpen(false)}
              >
                <BrandMark />
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <SidebarLinks
              pathname={pathname}
              onNavigate={() => setMobileNavOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 print:hidden">
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>

            <BusinessSwitcher
              activeBusiness={activeBusiness}
              businesses={businesses}
            />
          </div>

          <UserMenu user={user} role={role} />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:px-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
