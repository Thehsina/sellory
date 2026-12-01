import { Badge } from "@/components/ui/badge";
import type { PaymentMethod, PaymentStatus } from "@/types/database";

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  {
    label: string;
    variant: "success" | "warning" | "danger" | "neutral";
  }
> = {
  completed: { label: "Completed", variant: "success" },
  pending: { label: "Pending", variant: "warning" },
  failed: { label: "Failed", variant: "danger" },
  refunded: { label: "Refunded", variant: "neutral" },
};

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  card: "Card",
  mobile_wallet: "Mobile Wallet",
  payment_link: "Payment Link",
  other: "Other",
};

export function PaymentRecordStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function formatPaymentMethod(method: PaymentMethod): string {
  return METHOD_LABELS[method] ?? method;
}
