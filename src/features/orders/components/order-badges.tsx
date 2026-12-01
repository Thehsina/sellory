import { Badge } from "@/components/ui/badge";
import type {
  OrderChannel,
  OrderPaymentStatus,
  OrderStatus,
} from "@/types/database";

const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    variant: "neutral" | "primary" | "success" | "warning" | "danger";
  }
> = {
  pending: { label: "Pending", variant: "warning" },
  confirmed: { label: "Confirmed", variant: "primary" },
  processing: { label: "Processing", variant: "primary" },
  shipped: { label: "Shipped", variant: "primary" },
  delivered: { label: "Delivered", variant: "success" },
  cancelled: { label: "Cancelled", variant: "danger" },
};

const PAYMENT_STATUS_META: Record<
  OrderPaymentStatus,
  {
    label: string;
    variant: "neutral" | "success" | "warning" | "danger";
  }
> = {
  unpaid: { label: "Unpaid", variant: "danger" },
  partially_paid: { label: "Partially paid", variant: "warning" },
  paid: { label: "Paid", variant: "success" },
  refunded: { label: "Refunded", variant: "neutral" },
};

const CHANNEL_LABELS: Record<OrderChannel, string> = {
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  website: "Website",
  in_person: "In person",
  other: "Other",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function OrderPaymentBadge({
  paymentStatus,
}: {
  paymentStatus: OrderPaymentStatus;
}) {
  const meta = PAYMENT_STATUS_META[paymentStatus];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function formatOrderChannel(channel: OrderChannel): string {
  return CHANNEL_LABELS[channel];
}
