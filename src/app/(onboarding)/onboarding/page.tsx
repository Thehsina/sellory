import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { BusinessOnboardingForm } from "@/features/businesses/components/onboarding-form";
import { getUserBusinesses, requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Set up your business",
};

async function OnboardingGate() {
  const user = await requireUser();
  const businesses = await getUserBusinesses(user.id);

  // Authenticated users who already belong to a business cannot re-enter onboarding directly.
  if (businesses.length > 0) {
    redirect("/dashboard");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Set up your business</CardTitle>
        <CardDescription>
          Create your Sellory workspace for {user.email}. You can add team
          members and configure store preferences later.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <BusinessOnboardingForm />
      </CardContent>
    </Card>
  );
}

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
              S
            </span>
            <span className="font-heading text-base font-bold tracking-tight text-foreground">
              Sellory
            </span>
          </Link>
          <SignOutButton />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-12">
        <Suspense
          fallback={
            <Card>
              <CardHeader className="space-y-2">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-72" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          }
        >
          <OnboardingGate />
        </Suspense>
      </main>
    </div>
  );
}
