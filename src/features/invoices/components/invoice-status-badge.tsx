import { Badge } from "@/components/ui/badge";
import type { InvoiceStatus } from "@/types/database";

const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  {
    label: string;
    variant: "neutral" | "primary" | "warning" | "success" | "danger";
  }
> = {
  draft: { label: "Draft", variant: "neutral" },
  issued: { label: "Issued", variant: "primary" },
  partially_paid: { label: "Partially Paid", variant: "warning" },
  paid: { label: "Paid", variant: "success" },
  overdue: { label: "Overdue", variant: "danger" },
  void: { label: "Void", variant: "neutral" },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const meta = INVOICE_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
