"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AuthError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg bg-danger-soft text-danger">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
        </div>
        <CardTitle>Something went wrong</CardTitle>
        <CardDescription>
          We encountered an unexpected error while loading authentication.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={reset} className="w-full">
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}
