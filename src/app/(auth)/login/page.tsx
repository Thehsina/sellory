import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ExploreDemoButton } from "@/features/auth/components/explore-demo-button";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSafeRedirectPath } from "@/features/auth/redirect";

export const metadata: Metadata = {
  title: "Sign in",
};

const NOTICE_MESSAGES: Record<string, string> = {
  password_updated: "Your password has been updated. Sign in with your new password.",
  signed_out: "You have been signed out.",
};

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    "The confirmation or recovery link is invalid or has expired. Please try again.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nextRaw = typeof params.next === "string" ? params.next : undefined;
  const messageKey =
    typeof params.message === "string" ? params.message : undefined;
  const errorKey = typeof params.error === "string" ? params.error : undefined;

  return (
    <LoginForm
      nextPath={nextRaw ? getSafeRedirectPath(nextRaw) : undefined}
      initialNotice={messageKey ? NOTICE_MESSAGES[messageKey] : undefined}
      initialError={errorKey ? ERROR_MESSAGES[errorKey] : undefined}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in to Sellory</CardTitle>
        <CardDescription>
          Access your businesses, orders, inventory, and analytics.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Suspense fallback={<LoginForm />}>
          <LoginContent searchParams={searchParams} />
        </Suspense>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase tracking-wider">
            <span className="bg-surface px-2.5 text-muted-foreground">
              Interactive preview
            </span>
          </div>
        </div>

        <ExploreDemoButton className="w-full" />
      </CardContent>
    </Card>
  );
}
