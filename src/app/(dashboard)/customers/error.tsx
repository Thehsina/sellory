"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function CustomersError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-md bg-danger-soft text-danger">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
        </div>
        <CardTitle>Unable to load customers</CardTitle>
        <CardDescription>
          An error occurred while loading your customer directory.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex items-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center rounded-md border border-border-strong bg-surface px-4 text-sm font-medium text-foreground hover:bg-surface-muted"
        >
          Back to Overview
        </Link>
      </CardContent>
    </Card>
  );
}
