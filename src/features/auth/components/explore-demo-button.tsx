"use client";

import { useActionState } from "react";
import { Loader2, Play } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { enterDemoAction, type AuthActionState } from "@/features/auth/actions";
import { AuthAlert } from "@/features/auth/components/auth-alert";

const initialState: AuthActionState = { status: "idle" };

interface ExploreDemoButtonProps {
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}

/**
 * One-click server-authenticated entry into the dedicated Sellory demo workspace.
 */
export function ExploreDemoButton({
  label = "Explore Demo",
  variant = "outline",
  size = "md",
  className,
}: ExploreDemoButtonProps) {
  const [state, formAction, isPending] = useActionState(
    enterDemoAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-2">
      <Button
        type="submit"
        variant={variant}
        size={size}
        disabled={isPending}
        className={className}
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Opening demo...
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </>
        )}
      </Button>

      {state.status === "error" && state.message ? (
        <AuthAlert variant="error" message={state.message} />
      ) : null}
    </form>
  );
}
