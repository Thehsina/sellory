"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthAlert } from "@/features/auth/components/auth-alert";
import {
  updateBusinessSettingsAction,
  type BusinessActionState,
} from "@/features/businesses/actions";
import {
  BusinessFormFields,
  type BusinessFormValues,
} from "@/features/businesses/components/business-form-fields";
import type { BusinessSummary } from "@/lib/auth/business-context";

const initialState: BusinessActionState = { status: "idle" };

interface BusinessSettingsFormProps {
  business: BusinessSummary;
  canEdit: boolean;
}

export function BusinessSettingsForm({
  business,
  canEdit,
}: BusinessSettingsFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateBusinessSettingsAction,
    initialState
  );

  const [values, setValues] = useState<BusinessFormValues>({
    name: business.name,
    businessType: business.businessType ?? "",
    currency: business.currency || "USD",
    timezone: business.timezone || "UTC",
    email: business.email ?? "",
    phone: business.phone ?? "",
    description: business.description ?? "",
  });

  function handleChange<K extends keyof BusinessFormValues>(
    field: K,
    value: BusinessFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <AuthAlert variant="error" message={state.message} />
      ) : null}
      {state.status === "success" && state.message ? (
        <AuthAlert variant="success" message={state.message} />
      ) : null}

      {!canEdit ? (
        <p className="rounded-md border border-border bg-surface-muted px-3 py-2 text-xs text-muted-foreground">
          Only workspace owners and admins can edit business settings.
        </p>
      ) : null}

      <BusinessFormFields
        idPrefix="settings-business"
        values={values}
        onChange={handleChange}
        fieldErrors={state.fieldErrors}
        disabled={!canEdit || isPending}
      />

      {canEdit ? (
        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving changes...
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
