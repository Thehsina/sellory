import type { InventorySummary } from "@/features/inventory/queries";

interface InventoryKpisProps {
  summary: InventorySummary;
}

export function InventoryKpis({ summary }: InventoryKpisProps) {
  return (
    <section
      aria-label="Inventory summary metrics"
      className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-surface shadow-[0_1px_2px_rgba(23,32,51,0.04)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
    >
      <div className="px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Products Tracked
        </p>
        <p className="mt-1.5 font-heading text-2xl font-bold tabular-nums text-foreground">
          {summary.totalProducts}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Active & archived SKUs
        </p>
      </div>

      <div className="px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Units In Stock
        </p>
        <p className="mt-1.5 font-heading text-2xl font-bold tabular-nums text-foreground">
          {summary.totalUnits.toLocaleString("en-US")}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Total available inventory
        </p>
      </div>

      <div className="px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Low Stock
        </p>
        <p
          className={`mt-1.5 font-heading text-2xl font-bold tabular-nums ${
            summary.lowStockCount > 0 ? "text-[#9A630E]" : "text-foreground"
          }`}
        >
          {summary.lowStockCount}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          At or below product threshold
        </p>
      </div>

      <div className="px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Out of Stock
        </p>
        <p
          className={`mt-1.5 font-heading text-2xl font-bold tabular-nums ${
            summary.outOfStockCount > 0 ? "text-danger" : "text-foreground"
          }`}
        >
          {summary.outOfStockCount}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Zero units remaining
        </p>
      </div>
    </section>
  );
}
