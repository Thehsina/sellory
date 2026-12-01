import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface AuthAlertProps {
  variant: "error" | "success";
  message: string;
}

/**
 * Accessible feedback banner for authentication forms and route notices.
 */
export function AuthAlert({ variant, message }: AuthAlertProps) {
  const isError = variant === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm",
        isError
          ? "border-danger/25 bg-danger-soft text-danger"
          : "border-success/25 bg-success-soft text-success"
      )}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
