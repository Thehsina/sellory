"use client";

import { useEffect } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function OrdersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Orders route error:", error);
  }, [error]);

  return (
    <Card className="border-danger/30">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base text-text-primary">
          <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
          Unable to load orders
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-text-secondary">
          Something went wrong while loading your order records. Please try again.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={reset}>
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}
