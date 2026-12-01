"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

const tabs = [
  { label: "Stock Overview", href: "/inventory" },
  { label: "Movement History", href: "/inventory/movements" },
];

export function InventorySubnav() {
  const pathname = usePathname();

  return (
    <div className="mb-5 flex items-center gap-6 border-b border-border">
      {tabs.map((tab) => {
        const isActive =
          tab.href === "/inventory"
            ? pathname === "/inventory"
            : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 pb-2.5 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
