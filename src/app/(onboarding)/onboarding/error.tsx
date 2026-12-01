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

export default function OnboardingError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader>
            <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg bg-danger-soft text-danger">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle>Unable to load onboarding</CardTitle>
            <CardDescription>
              Something went wrong while preparing your workspace setup.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={reset} className="w-full">
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
